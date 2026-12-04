import assert from "node:assert/strict";
import test from "node:test";
import { MessageChannel } from "node:worker_threads";
import { createSqliteWorkerAdapter, installSqliteWorkerHost } from "../src/index.js";

function fixture() {
    let listener;
    const scope = {
        addEventListener(_type, callback) { listener = callback; },
        removeEventListener() { listener = null; },
    };
    const calls = [];
    const databaseAdapter = {
        async create() { return { database: new Blob(["initial"]), attachments: new Map() }; },
        async verify(blob) { if (!(blob instanceof Blob)) throw new Error("Invalid snapshot"); },
        async read(_blob, callback) {
            return callback({
                all(sql) { calls.push(sql); return [{ count: 1 }]; },
                get(sql) { calls.push(sql); return { count: 1 }; },
            });
        },
        async edit(_blob, callback) {
            const value = await callback({
                all(sql) { calls.push(sql); return []; },
                get(sql) { calls.push(sql); return null; },
                run(sql) { calls.push(sql); return { changes: 1 }; },
            });
            return { database: new Blob(["changed"]), value };
        },
    };
    const uninstall = installSqliteWorkerHost({ scope, databaseAdapter, sessionTimeoutMs: 2000 });
    const worker = { postMessage(data) { queueMicrotask(() => listener({ data })); } };
    return { adapter: createSqliteWorkerAdapter({ worker, MessageChannelCtor: MessageChannel, timeoutMs: 2000 }), calls, uninstall };
}

test("worker transport returns snapshots and scopes asynchronous queries", async () => {
    const { adapter, calls, uninstall } = fixture();
    try {
        const { database, attachments } = await adapter.create({});
        assert.equal(await database.text(), "initial");
        assert.equal(attachments.size, 0);
        await adapter.verify(database, {});
        let leaked;
        const count = await adapter.read(database, async tx => {
            leaked = tx;
            assert.deepEqual(await tx.all("SELECT count(*)"), [{ count: 1 }]);
            return (await tx.get("SELECT count(*)")).count;
        }, {});
        assert.equal(count, 1);
        await assert.rejects(leaked.get("SELECT 1"), { code: "TRANSACTION_CLOSED" });
        await assert.rejects(adapter.read(database, tx => tx.run("DELETE"), {}), { code: "READ_ONLY" });
        const edited = await adapter.edit(database, async tx => {
            assert.deepEqual(await tx.run("INSERT"), { changes: 1 });
            return "local callback value";
        }, {});
        assert.equal(await edited.database.text(), "changed");
        assert.equal(edited.value, "local callback value");
        assert.deepEqual(calls, ["SELECT count(*)", "SELECT count(*)", "INSERT"]);
    } finally { uninstall(); }
});

test("unawaited writes fail before a snapshot can be committed", async () => {
    const { adapter, uninstall } = fixture();
    try {
        const { database } = await adapter.create({});
        await assert.rejects(adapter.edit(database, tx => {
            tx.run("INSERT");
            return "unawaited";
        }, {}), { code: "UNAWAITED_QUERY" });
        const controller = new AbortController();
        controller.abort();
        await assert.rejects(adapter.verify(database, {}, { signal: controller.signal }));
    } finally { uninstall(); }
});
