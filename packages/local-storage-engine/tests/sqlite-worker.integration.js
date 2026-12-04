import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { MessageChannel, Worker } from "node:worker_threads";
import { LocalStorageEngine, createMemoryTarget, createSqliteWorkerAdapter } from "../src/index.js";
import { createZpfFormatAdapter } from "../../package-format/src/index.js";

const definitions = ["task-list", "field-log"].map(name =>
    JSON.parse(readFileSync(new URL(`../../package-format/examples/${name}.definition.json`, import.meta.url), "utf8")));

test("one isolated worker runs two synthetic ZPF/SQLite profiles", async () => {
    const thread = new Worker(new URL("./sqlite-worker.entry.mjs", import.meta.url), { type: "module" });
    try {
        await new Promise((resolve, reject) => {
            thread.once("message", message => message?.ready ? resolve() : reject(new Error("Worker failed to initialize")));
            thread.once("error", reject);
        });
        const worker = {
            postMessage: (message, transfer) => thread.postMessage(message, transfer),
            addEventListener: (type, callback) => thread.on(type, callback),
            removeEventListener: (type, callback) => thread.off(type, callback),
        };
        const database = createSqliteWorkerAdapter({ worker, MessageChannelCtor: MessageChannel });
        for (const definition of definitions) {
            const engine = new LocalStorageEngine({ format: createZpfFormatAdapter(), database });
            const workspace = await engine.create(definition);
            const target = createMemoryTarget();
            let leaked;
            await engine.edit(workspace, async (tx, files) => {
                leaked = tx;
                if (definition.applicationId === "example.task-list") {
                    assert.equal((await tx.run("INSERT INTO tasks(title) VALUES(?)", ["synthetic"])).changes, 1);
                } else {
                    assert.equal((await tx.run("INSERT INTO observations(reading) VALUES(?)", [7.25])).changes, 1);
                }
                files.add(definition.requiredFiles[0], new Blob(["updated"]));
            });
            await assert.rejects(leaked.all("SELECT 1"), { code: "TRANSACTION_CLOSED" });
            await assert.rejects(engine.edit(workspace, async tx => {
                await tx.run("DROP TABLE " + (definition.applicationId === "example.task-list" ? "tasks" : "observations"));
            }), { code: "SQLITE_QUERY_FAILED" });
            await engine.save(workspace, target);
            engine.close(workspace);
            const opened = await engine.open(target.read(), definition);
            const table = definition.applicationId === "example.task-list" ? "tasks" : "observations";
            assert.equal((await engine.read(opened, tx => tx.get(`SELECT count(*) AS n FROM ${table}`))).n, 1);
            assert.equal(await engine.read(opened, (_, files) => files.get(definition.requiredFiles[0]).text()), "updated");
            engine.close(opened);
        }
    } finally { await thread.terminate(); }
});
