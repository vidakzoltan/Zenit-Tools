import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createMemoryTarget, LocalStorageEngine } from "../src/index.js";

const driver = fileURLToPath(new URL("./fixture-adapters.py", import.meta.url));
const readDefinition = name => JSON.parse(readFileSync(
    new URL(`../../package-format/examples/${name}.definition.json`, import.meta.url), "utf8",
));
const tasks = readDefinition("task-list");
const fieldLog = readDefinition("field-log");
const toBlob = value => new Blob([Buffer.from(value, "base64")]);
const encode = async blob => Buffer.from(await blob.arrayBuffer()).toString("base64");
const fixture = (operation, definition, input = {}) => JSON.parse(execFileSync("python3", [driver], {
    input: JSON.stringify({ operation, definition, ...input }), encoding: "utf8",
}));

const format = {
    async read(source, definition) {
        const { manifest, integrityDigest, database, attachments } = fixture("read-zip", definition, {
            archive: await encode(source),
        });
        if (definition === undefined) {
            return { manifest, integrityDigest };
        }
        return { manifest, integrityDigest, database: toBlob(database),
            attachments: new Map(attachments.map(([path, value]) => [path, toBlob(value)])) };
    },
    async write({ packageId, revision, database, attachments }, definition) {
        const files = [[definition.databasePath, await encode(database)]];
        for (const [path, file] of attachments) {
            files.push([path, await encode(file)]);
        }
        return toBlob(fixture("write-zip", definition, { packageId, revision, files }));
    },
    checkLayout({ attachments }, definition) {
        for (const path of attachments.keys()) {
            assert(definition.attachmentRoots.includes(path.split("/")[0]));
        }
        for (const path of definition.requiredFiles) {
            assert(attachments.has(path), `Missing ${path}`);
        }
    },
};

const database = {
    create(definition) {
        return {
            database: toBlob(fixture("create", definition)),
            attachments: new Map(definition.requiredFiles.map(path => [path, new Blob(["Initial attachment"])])),
        };
    },
    async verify(database, definition) {
        fixture("verify", definition, { database: await encode(database) });
    },
    async read(database, callback, definition) {
        return callback(Object.freeze({ value: fixture("read", definition, { database: await encode(database) }) }));
    },
    async edit(database, callback, definition) {
        const encoded = await encode(database);
        const transaction = { value: fixture("read", definition, { database: encoded }) };
        const value = await callback(transaction);
        return { database: toBlob(fixture("edit", definition, { database: encoded, value: transaction.value })), value };
    },
};

const newEngine = options => new LocalStorageEngine({ format, database, ...options });

for (const [definition, edited] of [[tasks, "Revised task"], [fieldLog, 23.75]]) {
    test(`save, reopen and restore a ZIP/SQLite snapshot for ${definition.applicationId}`, async () => {
        const engine = newEngine();
        const target = createMemoryTarget();
        const workspace = await engine.create(definition);
        const path = definition.requiredFiles[0];
        let leakedFiles;
        await engine.edit(workspace, (transaction, files) => {
            transaction.value = edited;
            files.add(path, new Blob(["Revised attachment"]));
            leakedFiles = files;
        });
        assert.throws(() => leakedFiles.list(), { code: "TRANSACTION_CLOSED" });
        assert.throws(() => engine.close(workspace), { code: "UNSAVED_CHANGES" });
        const first = await engine.save(workspace, target);
        assert.equal(first.revision, 1);
        assert.equal(engine.state(workspace).dirty, false);
        assert.deepEqual(engine.backup(workspace).identity, first);
        assert.equal((await engine.validate(target.read())).kind, "container");
        assert.equal((await engine.validate(target.read(), definition)).kind, "application");
        await assert.rejects(engine.open(target.read(), definition), { code: "WORKSPACE_BUSY" });
        engine.close(workspace);

        const restored = await engine.restore(target.read(), definition);
        assert.notEqual(engine.state(restored).packageId, first.packageId);
        assert.equal(engine.state(restored).revision, null);
        assert.equal(await engine.read(restored, transaction => transaction.value), edited);
        engine.close(restored, { discard: true });

        const opened = await engine.open(target.read(), definition);
        const verify = async (transaction, files) => {
            assert.equal(transaction.value, edited);
            assert.equal(await files.get(path).text(), "Revised attachment");
        };
        await engine.read(opened, verify);
        await assert.rejects(engine.edit(opened, (transaction, files) => {
            transaction.value = undefined;
            files.remove(path);
            throw new Error("Edit aborted by application");
        }), /Edit aborted by application/);
        await assert.rejects(engine.edit(opened, (_transaction, files) => {
            files.remove(path);
        }), /Missing /);
        await engine.read(opened, verify);
        assert.equal(engine.state(opened).dirty, false);
        const fork = await engine.saveAs(opened);
        assert.equal(fork.identity.revision, 1);
        assert.notEqual(fork.identity.packageId, first.packageId);
        assert.deepEqual(engine.backup(opened).identity, first);

        const localTarget = createMemoryTarget();
        await assert.rejects(engine.adopt(opened, target), { code: "REVISION_CONFLICT" });
        assert.deepEqual(await engine.adopt(opened, localTarget), first);
        await engine.edit(opened, (transaction, files) => {
            files.add(path, new Blob(["Local only"]));
        });
        const second = await engine.save(opened, localTarget);
        assert.equal(second.revision, 2);
        assert.equal(second.packageId, first.packageId);
        assert.deepEqual(target.readIdentity(), first);
    });
}

test("refuses a stale writer and keeps the previous verified backup", async () => {
    const firstEngine = newEngine();
    const target = createMemoryTarget();
    const first = await firstEngine.create(tasks);
    const saved = await firstEngine.save(first, target);
    const secondEngine = newEngine();
    const second = await secondEngine.open(target.read(), tasks);
    await secondEngine.edit(second, transaction => { transaction.value = "Stale edit"; });
    const newer = await firstEngine.save(first, target);
    await assert.rejects(secondEngine.save(second, target), { code: "REVISION_CONFLICT" });
    assert.deepEqual(target.readIdentity(), newer);
    assert.deepEqual(secondEngine.backup(second).identity, saved);
    assert.equal(secondEngine.state(second).dirty, true);
});

test("keeps the previous archive if preparing the replacement fails", async () => {
    let fail = false;
    const engine = newEngine({ format: {
        ...format,
        write(...args) {
            if (fail) {
                throw new Error("Cannot prepare the archive");
            }
            return format.write(...args);
        },
    } });
    const target = createMemoryTarget();
    const workspace = await engine.create(tasks);
    const baseline = await engine.save(workspace, target);
    await engine.edit(workspace, transaction => { transaction.value = "Pending edit"; });
    fail = true;
    await assert.rejects(engine.save(workspace, target), /Cannot prepare the archive/);
    assert.deepEqual(target.readIdentity(), baseline);
    assert.deepEqual(engine.backup(workspace).identity, baseline);
    assert.equal(engine.state(workspace).dirty, true);
    assert.equal(engine.state(workspace).commitUnknown, false);
});

test("reconciles an unacknowledged commit and retains later edits", async () => {
    const engine = newEngine();
    const saved = createMemoryTarget();
    const target = {
        commit(expected, candidate) {
            saved.commit(expected, candidate);
            throw new Error("Lost acknowledgement");
        },
        readIdentity: saved.readIdentity,
    };
    const workspace = await engine.create(tasks);
    await assert.rejects(engine.save(workspace, target), { code: "COMMIT_UNKNOWN" });
    await engine.edit(workspace, transaction => { transaction.value = "After the first save"; });
    const confirmed = await engine.resolveSave(workspace);
    assert.deepEqual(confirmed, saved.readIdentity());
    assert.equal(engine.state(workspace).dirty, true);
    assert.equal(engine.state(workspace).commitUnknown, false);
});

test("retries the same staged candidate after a confirmed unchanged target", async () => {
    const engine = newEngine();
    const storage = createMemoryTarget();
    let staged;
    const target = {
        commit(expected, candidate) {
            if (staged === undefined) {
                staged = candidate;
                return "unknown";
            }
            assert.equal(staged, candidate);
            return storage.commit(expected, candidate);
        },
        readIdentity: storage.readIdentity,
    };
    const workspace = await engine.create(tasks);
    await assert.rejects(engine.save(workspace, target), { code: "COMMIT_UNKNOWN" });
    const identity = await engine.resolveSave(workspace);
    assert.deepEqual(identity, staged.identity);
    assert.equal(engine.state(workspace).dirty, false);
});

test("rejects foreign profiles, over-limit sources and cancellation before attempting a save", async () => {
    const engine = newEngine();
    const target = createMemoryTarget();
    const workspace = await engine.create(tasks);
    const smallEngine = newEngine({ maxBytes: 16 });
    const cancellation = AbortSignal.abort();
    await assert.rejects(engine.save(workspace, target, { signal: cancellation }), { code: "CANCELLED" });
    assert.equal(target.read(), null);
    await engine.save(workspace, target);
    await assert.rejects(engine.open(target.read(), fieldLog), { code: "INCOMPATIBLE_PROFILE" });
    await assert.rejects(smallEngine.validate(target.read()), { code: "RESOURCE_LIMIT" });
});
