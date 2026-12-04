import { sameIdentity } from "./memory-target.js";

const DEFAULT_MAX_BYTES = 64 * 1024 * 1024;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SHA256 = /^[0-9a-f]{64}$/;

export class StorageError extends Error {
    constructor(code, message, cause) {
        super(message, { cause });
        this.name = "StorageError";
        this.code = code;
    }
}

function checkCancelled(signal) {
    if (signal?.aborted) {
        throw new StorageError("CANCELLED", "The operation was cancelled.", signal.reason);
    }
}

function copyDefinition(definition) {
    const profile = structuredClone(definition);
    const isVersionedId = value => typeof value?.id === "string" && Number.isSafeInteger(value.version);
    if (typeof profile?.applicationId !== "string" || !Number.isSafeInteger(profile.formatVersion)
        || !isVersionedId(profile.profile) || !isVersionedId(profile.schema)
        || typeof profile.databasePath !== "string" || !Array.isArray(profile.requiredCapabilities)) {
        throw new TypeError("A trusted application definition is required.");
    }
    return profile;
}

function exactMatch(manifest, definition) {
    const sameVersion = (left, right) => left?.id === right.id && left.version === right.version;
    const capabilities = manifest.requiredCapabilities;
    return manifest.formatVersion === definition.formatVersion
        && manifest.applicationId === definition.applicationId
        && sameVersion(manifest.profile, definition.profile)
        && sameVersion(manifest.schema, definition.schema)
        && manifest.databasePath === definition.databasePath
        && Array.isArray(capabilities)
        && capabilities.length === definition.requiredCapabilities.length
        && capabilities.every((item, index) => item === definition.requiredCapabilities[index]);
}

function archiveIdentity(manifest, integrityDigest) {
    if (typeof manifest.packageId !== "string" || manifest.packageId.length !== 36
        || !UUID_V4.test(manifest.packageId) || !Number.isSafeInteger(manifest.revision)
        || manifest.revision < 1 || typeof integrityDigest !== "string"
        || integrityDigest.length !== 64 || !SHA256.test(integrityDigest)) {
        throw new StorageError("INVALID_PACKAGE", "The archive identity is invalid.");
    }
    return Object.freeze({ packageId: manifest.packageId, revision: manifest.revision, integrityDigest });
}

async function useTransaction(transaction, attachments, writable, callback) {
    let active = true;
    function access() {
        if (!active) {
            throw new StorageError("TRANSACTION_CLOSED", "The attachment transaction has ended.");
        }
        return attachments;
    }
    const files = {
        get: path => access().get(path),
        list: () => [...access().keys()],
    };
    if (writable) {
        files.add = (path, file) => {
            if (typeof path !== "string" || !(file instanceof Blob)) {
                throw new TypeError("An attachment must have a string path and be a Blob.");
            }
            access().set(path, file);
        };
        files.remove = path => access().delete(path);
    }
    try {
        return await callback(transaction, Object.freeze(files));
    } finally {
        active = false;
    }
}

export class LocalStorageEngine {
    #format;
    #database;
    #maxBytes;
    #sessions = new WeakMap();
    #active = new Set();

    constructor({ format, database, maxBytes = DEFAULT_MAX_BYTES }) {
        if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
            throw new TypeError("maxBytes must be a positive safe integer.");
        }
        if (!["read", "write", "checkLayout"].every(method => typeof format?.[method] === "function")
            || !["create", "verify", "read", "edit"].every(method => typeof database?.[method] === "function")) {
            throw new TypeError("Format and database adapters are required.");
        }
        this.#format = format;
        this.#database = database;
        this.#maxBytes = maxBytes;
    }

    async validate(source, definition, options = {}) {
        const profile = definition === undefined ? undefined : copyDefinition(definition);
        const { manifest, identity } = await this.#inspect(source, profile, options);
        return { kind: profile === undefined ? "container" : "application", manifest, identity };
    }

    async create(definition, options = {}) {
        const profile = copyDefinition(definition);
        checkCancelled(options.signal);
        const snapshot = await this.#checkSnapshot(
            await this.#database.create(profile, this.#context(options)), profile, options,
        );
        return this.#openWorkspace(profile, snapshot, crypto.randomUUID());
    }

    async open(source, definition, options = {}) {
        const profile = copyDefinition(definition);
        const { snapshot, identity } = await this.#inspect(source, profile, options);
        return this.#openWorkspace(profile, snapshot, identity.packageId, Object.freeze({ archive: source, identity }));
    }

    async restore(source, definition, options = {}) {
        const profile = copyDefinition(definition);
        const { snapshot } = await this.#inspect(source, profile, options);
        return this.#openWorkspace(profile, snapshot, crypto.randomUUID());
    }

    state(workspace) {
        const session = this.#session(workspace);
        return {
            packageId: session.packageId,
            revision: session.saved?.identity.revision ?? null,
            dirty: session.snapshot !== session.savedSnapshot,
            commitUnknown: session.pending !== null,
        };
    }

    read(workspace, callback, options = {}) {
        return this.#run(workspace, options, async session => {
            const value = await this.#database.read(
                session.snapshot.database,
                transaction => useTransaction(transaction, session.snapshot.attachments, false, callback),
                session.definition,
                this.#context(options),
            );
            checkCancelled(options.signal);
            return value;
        });
    }

    edit(workspace, callback, options = {}) {
        return this.#run(workspace, options, async session => {
            const attachments = new Map(session.snapshot.attachments);
            const { database, value } = await this.#database.edit(
                session.snapshot.database,
                transaction => useTransaction(transaction, attachments, true, callback),
                session.definition,
                this.#context(options),
            );
            session.snapshot = await this.#checkSnapshot({ database, attachments }, session.definition, options);
            return value;
        });
    }

    save(workspace, target, options = {}) {
        return this.#run(workspace, options, async session => {
            this.#checkTarget(target);
            if (session.pending) {
                throw new StorageError("COMMIT_UNKNOWN", "Resolve the previous save before saving again.");
            }
            if (session.target !== null && session.target !== target) {
                throw new StorageError("TARGET_CHANGED", "Use saveAs to create an independent package.");
            }
            const expected = session.saved?.identity ?? null;
            const revision = (expected?.revision ?? 0) + 1;
            if (!Number.isSafeInteger(revision)) {
                throw new StorageError("REVISION_EXHAUSTED", "Create an independent package to continue.");
            }
            const candidate = await this.#encode(session, session.packageId, revision, options);
            checkCancelled(options.signal);
            session.pending = { target, expected, candidate, snapshot: session.snapshot };
            return this.#commit(session);
        });
    }

    adopt(workspace, target, options = {}) {
        return this.#run(workspace, options, session => {
            this.#checkTarget(target);
            if (session.pending) {
                throw new StorageError("COMMIT_UNKNOWN", "Resolve the previous save before adopting a snapshot.");
            }
            if (session.saved === null || session.target !== null) {
                throw new StorageError("NO_UNBOUND_SNAPSHOT", "An imported, unbound snapshot is required.");
            }
            session.pending = {
                target, expected: null, candidate: session.saved, snapshot: session.savedSnapshot,
            };
            return this.#commit(session);
        });
    }

    resolveSave(workspace, options = {}) {
        return this.#run(workspace, options, async session => {
            const pending = session.pending;
            if (pending === null) {
                throw new StorageError("NO_PENDING_SAVE", "There is no uncertain save to resolve.");
            }
            let actual;
            try {
                actual = await pending.target.readIdentity(this.#context(options));
                if (actual !== null) {
                    actual = archiveIdentity(actual, actual.integrityDigest);
                }
            } catch (error) {
                checkCancelled(options.signal);
                throw new StorageError("COMMIT_UNKNOWN", "The target could not be verified.", error);
            }
            checkCancelled(options.signal);
            if (sameIdentity(actual, pending.candidate.identity)) {
                return this.#confirm(session);
            }
            if (sameIdentity(actual, pending.expected)) {
                return this.#commit(session);
            }
            return this.#conflict(session);
        });
    }

    saveAs(workspace, options = {}) {
        return this.#run(workspace, options, session => this.#encode(session, crypto.randomUUID(), 1, options));
    }

    backup(workspace) {
        const saved = this.#session(workspace).saved;
        if (saved === null) {
            throw new StorageError("NO_SAVED_SNAPSHOT", "Save the workspace before making a backup.");
        }
        return saved;
    }

    close(workspace, { discard = false } = {}) {
        const session = this.#session(workspace);
        if (session.busy) {
            throw new StorageError("WORKSPACE_BUSY", "A workspace operation is in progress.");
        }
        if (!discard && (session.snapshot !== session.savedSnapshot || session.pending !== null)) {
            throw new StorageError("UNSAVED_CHANGES", "Save or explicitly discard the unsaved state.");
        }
        this.#sessions.delete(workspace);
        this.#active.delete(session.key);
    }

    #context({ signal, onProgress }) {
        return { signal, onProgress, maxBytes: this.#maxBytes };
    }

    #checkTarget(target) {
        if (typeof target?.commit !== "function" || typeof target.readIdentity !== "function") {
            throw new TypeError("A conditional save target is required.");
        }
    }

    #checkBlob(blob) {
        if (!(blob instanceof Blob)) {
            throw new TypeError("Archive and workspace files must be Blobs.");
        }
        if (blob.size > this.#maxBytes) {
            throw new StorageError("RESOURCE_LIMIT", "The file exceeds the configured byte limit.");
        }
    }

    async #checkSnapshot({ database, attachments }, definition, options) {
        checkCancelled(options.signal);
        this.#checkBlob(database);
        if (!(attachments instanceof Map)) {
            throw new TypeError("Attachments must be a Map of paths to Blobs.");
        }
        const files = new Map(attachments);
        let total = database.size;
        for (const file of files.values()) {
            this.#checkBlob(file);
            total += file.size;
            if (total > this.#maxBytes) {
                throw new StorageError("RESOURCE_LIMIT", "The workspace exceeds the configured byte limit.");
            }
        }
        const snapshot = { database, attachments: files };
        await this.#format.checkLayout({ database, attachments: new Map(files) }, definition, this.#context(options));
        checkCancelled(options.signal);
        await this.#database.verify(database, definition, this.#context(options));
        checkCancelled(options.signal);
        return snapshot;
    }

    async #inspect(archive, definition, options) {
        checkCancelled(options.signal);
        this.#checkBlob(archive);
        const contents = await this.#format.read(archive, definition, this.#context(options));
        const manifest = structuredClone(contents.manifest);
        const identity = archiveIdentity(manifest, contents.integrityDigest);
        let snapshot;
        if (definition !== undefined) {
            if (!exactMatch(manifest, definition)) {
                throw new StorageError("INCOMPATIBLE_PROFILE", "The archive does not match the application definition.");
            }
            snapshot = await this.#checkSnapshot(contents, definition, options);
        }
        checkCancelled(options.signal);
        return { manifest, identity, snapshot };
    }

    async #encode(session, packageId, revision, options) {
        const { definition, snapshot } = session;
        const archive = await this.#format.write({
            packageId, revision, database: snapshot.database, attachments: new Map(snapshot.attachments),
        }, definition, this.#context(options));
        const { identity, snapshot: verified } = await this.#inspect(archive, definition, options);
        if (identity.packageId !== packageId || identity.revision !== revision) {
            throw new StorageError("INVALID_PACKAGE", "The written archive has an unexpected identity.");
        }
        await this.#compareSnapshots(snapshot, verified, options);
        return Object.freeze({ archive, identity });
    }

    async #compareSnapshots(expected, actual, options) {
        const sameBlob = async (left, right) => {
            if (!(right instanceof Blob) || left.size !== right.size) return false;
            const chunk = 1024 * 1024;
            for (let offset=0; offset<left.size; offset+=chunk) {
                checkCancelled(options.signal);
                const a=new Uint8Array(await left.slice(offset,offset+chunk).arrayBuffer());
                const b=new Uint8Array(await right.slice(offset,offset+chunk).arrayBuffer());
                if (!a.every((byte,i)=>byte===b[i])) return false;
            }
            return true;
        };
        if (!(await sameBlob(expected.database, actual.database)) || expected.attachments.size !== actual.attachments.size) {
            throw new StorageError("INVALID_PACKAGE", "The written archive differs from the staged snapshot.");
        }
        for (const [path,file] of expected.attachments) {
            if (!(await sameBlob(file,actual.attachments.get(path)))) throw new StorageError("INVALID_PACKAGE", "The written attachment differs from the staged snapshot.");
        }
    }

    #openWorkspace(definition, snapshot, packageId, saved = null) {
        const key = JSON.stringify([definition.applicationId, packageId]);
        if (this.#active.has(key)) {
            throw new StorageError("WORKSPACE_BUSY", "This package is already open in this engine.");
        }
        const workspace = Object.freeze({});
        this.#sessions.set(workspace, {
            definition, key, packageId, snapshot, saved,
            savedSnapshot: saved === null ? null : snapshot,
            busy: false, target: null, pending: null,
        });
        this.#active.add(key);
        return workspace;
    }

    #session(workspace) {
        const session = this.#sessions.get(workspace);
        if (!session) {
            throw new StorageError("WORKSPACE_CLOSED", "The workspace is unavailable in this engine.");
        }
        return session;
    }

    async #run(workspace, options, operation) {
        const session = this.#session(workspace);
        if (session.busy) {
            throw new StorageError("WORKSPACE_BUSY", "A workspace operation is in progress.");
        }
        checkCancelled(options.signal);
        session.busy = true;
        try {
            return await operation(session);
        } finally {
            session.busy = false;
        }
    }

    async #commit(session) {
        const { target, expected, candidate } = session.pending;
        let result;
        try {
            result = await target.commit(expected, candidate);
        } catch (error) {
            throw new StorageError("COMMIT_UNKNOWN", "The target may have committed the save.", error);
        }
        if (result === "saved") {
            return this.#confirm(session);
        }
        if (result === "conflict") {
            return this.#conflict(session);
        }
        throw new StorageError("COMMIT_UNKNOWN", "The target did not confirm the save.");
    }

    #confirm(session) {
        const { target, candidate, snapshot } = session.pending;
        session.target = target;
        session.saved = candidate;
        session.savedSnapshot = snapshot;
        session.pending = null;
        return candidate.identity;
    }

    #conflict(session) {
        session.pending = null;
        throw new StorageError("REVISION_CONFLICT", "The target no longer has the expected snapshot.");
    }
}
