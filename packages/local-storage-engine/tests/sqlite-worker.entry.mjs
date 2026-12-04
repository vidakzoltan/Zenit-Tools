// Test-only Node Worker. Browser consumers provide their own origin-local
// module worker with the pinned SQLite runtime and trusted schema registry.
import { parentPort } from "node:worker_threads";
import { readFileSync } from "node:fs";
import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import { createSqliteWasmAdapter, installSqliteWorkerHost } from "../src/index.js";

const definitions = ["task-list", "field-log"].map(name =>
    JSON.parse(readFileSync(new URL(`../../package-format/examples/${name}.definition.json`, import.meta.url), "utf8")));
const schemas = new Map(definitions.map((definition, index) => {
    const ddl = `PRAGMA application_id=${definition.sqliteApplicationId};PRAGMA user_version=${definition.schema.version};` +
        (index === 0
            ? "CREATE TABLE tasks(id INTEGER PRIMARY KEY,title TEXT NOT NULL);"
            : "CREATE TABLE observations(id INTEGER PRIMARY KEY,reading REAL NOT NULL);");
    return [definition.schema.id + "@" + definition.schema.version, {
        ddl,
        createAttachments: () => new Map([[definition.requiredFiles[0], new Blob(["initial"])]]),
    }];
}));
const sqlite3 = await sqlite3InitModule();
const scope = { addEventListener(_type, callback) { parentPort.on("message", data => callback({ data })); } };
installSqliteWorkerHost({ scope, databaseAdapter: createSqliteWasmAdapter({ sqlite3, schemas }) });
parentPort.postMessage({ ready: true });
