import { sameIdentity } from "./memory-target.js";

function cancelled(context) {
    if (context?.signal?.aborted) throw context.signal.reason ?? new Error("Cancelled");
}
function notFound(error) { return error?.name === "NotFoundError"; }
function validIdentity(value) {
    return value !== null && typeof value === "object" &&
        typeof value.packageId === "string" && value.packageId.length === 36 &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value.packageId) &&
        Number.isSafeInteger(value.revision) && value.revision >= 1 &&
        typeof value.integrityDigest === "string" && value.integrityDigest.length === 64 &&
        /^[0-9a-f]{64}$/.test(value.integrityDigest);
}
async function scopeHash(parts) {
    const raw = new TextEncoder().encode(JSON.stringify(parts));
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
    return Array.from(hash, b => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Managed OPFS target for cooperating writers in the same origin.
 * verifyArchive must return the identity of a fully application-validated archive.
 * The application supplies the authenticated local user scope, not an imported path.
 * This is not a security boundary against arbitrary code running on the same origin.
 */
export async function createOpfsTarget({
    applicationId, userScope, targetId, verifyArchive,
    storage = globalThis.navigator?.storage, locks = globalThis.navigator?.locks,
}) {
    for (const id of [applicationId, userScope, targetId]) {
        if (typeof id !== "string" || id.length < 1 || id.length > 256) throw new TypeError("Invalid local target scope");
    }
    if (typeof storage?.getDirectory !== "function" || typeof locks?.request !== "function"
        || typeof verifyArchive !== "function") {
        throw new TypeError("OPFS, Web Locks and a trusted archive verifier are required");
    }
    const key = await scopeHash([applicationId, userScope, targetId]);
    const lockName = "zenit-local-storage:" + key;
    async function directory(create) {
        const root = await storage.getDirectory();
        try { return await root.getDirectoryHandle("zenit-local-storage-v1", {create}); }
        catch (error) { if (!create && notFound(error)) return null; throw error; }
    }
    async function fileHandle(create) {
        const dir = await directory(create);
        if (dir === null) return null;
        try { return await dir.getFileHandle(key + ".zpf", {create}); }
        catch (error) { if (!create && notFound(error)) return null; throw error; }
    }
    async function verify(archive, context) {
        cancelled(context);
        const identity = await verifyArchive(archive, context);
        if (!validIdentity(identity)) throw new Error("The target archive was not verified");
        cancelled(context);
        return Object.freeze({packageId:identity.packageId, revision:identity.revision, integrityDigest:identity.integrityDigest});
    }
    async function readUnlocked(context) {
        const handle = await fileHandle(false);
        if (handle === null) return null;
        const archive = await handle.getFile();
        return Object.freeze({ archive, identity: await verify(archive, context) });
    }
    const lock = callback => locks.request(lockName, {mode:"exclusive"}, callback);
    return Object.freeze({
        async read(context={}) {
            return lock(async () => { cancelled(context); return readUnlocked(context); });
        },
        async readIdentity(context={}) {
            const saved = await lock(async () => { cancelled(context); return readUnlocked(context); });
            return saved?.identity ?? null;
        },
        async commit(expected, candidate) {
            if (!(candidate?.archive instanceof Blob) || !validIdentity(candidate.identity)
                || (expected !== null && !validIdentity(expected))) throw new TypeError("Invalid conditional commit");
            // Verify before taking the write lock; the current target is always verified under the lock.
            const candidateIdentity = await verify(candidate.archive, {});
            if (!sameIdentity(candidateIdentity, candidate.identity)) throw new Error("Candidate identity mismatch");
            return lock(async () => {
                const previous = await readUnlocked({});
                if (!sameIdentity(previous?.identity ?? null, expected)) return "conflict";
                const handle = await fileHandle(true);
                if (typeof handle.createWritable !== "function") throw new Error("OPFS writable streams are unavailable");
                // createWritable stages a replacement until close; never truncate an existing target explicitly.
                let writable;
                try {
                    writable = await handle.createWritable({keepExistingData:false, mode:"exclusive"});
                    await writable.write(candidate.archive);
                    await writable.close();
                } catch (error) {
                    if (writable) { try { await writable.abort(); } catch {} }
                    // If close failed or a new empty placeholder was created, the outcome must not be reported as saved.
                    throw error;
                }
                const confirmed = await readUnlocked({});
                return sameIdentity(confirmed?.identity ?? null,candidateIdentity) ? "saved" : "unknown";
            });
        },
    });
}
