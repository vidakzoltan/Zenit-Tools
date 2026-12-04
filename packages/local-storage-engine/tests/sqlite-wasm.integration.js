import assert from "node:assert/strict";
import test from "node:test";
import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import {LocalStorageEngine,createMemoryTarget,createSqliteWasmAdapter} from "../src/index.js";
import {createZpfFormatAdapter} from "../../package-format/src/index.js";
import {readFileSync} from "node:fs";
const sqlite3=await sqlite3InitModule();
const d=JSON.parse(readFileSync(new URL("../../package-format/examples/task-list.definition.json",import.meta.url),"utf8"));
const ddl="PRAGMA application_id="+d.sqliteApplicationId+";PRAGMA user_version=1;CREATE TABLE tasks(id INTEGER PRIMARY KEY,title TEXT NOT NULL);CREATE TABLE notes(id INTEGER PRIMARY KEY,task_id INTEGER REFERENCES tasks(id),body TEXT);";
const db=createSqliteWasmAdapter({sqlite3,schemas:new Map([[d.schema.id+"@1",{ddl,createAttachments:()=>new Map([[d.requiredFiles[0],new Blob(["Welcome"])]])}]])});
test("real SQLite WASM + common ZIP and engine round trip",async()=>{
    const engine=new LocalStorageEngine({format:createZpfFormatAdapter(),database:db});
    const workspace=await engine.create(d),target=createMemoryTarget();
    let leaked;
    await engine.edit(workspace,(tx,files)=>{
        const id=tx.get("INSERT INTO tasks(title) VALUES(?) RETURNING id",["Synthetic"]).id;
        assert.equal(tx.run("INSERT INTO notes(task_id,body) VALUES(?,?)",[id,"note"]).changes,1);
        files.add(d.requiredFiles[0],new Blob(["Revised"]));
        leaked=tx;
    });
    assert.throws(()=>leaked.all("SELECT * FROM tasks"),/closed/);
    await assert.rejects(engine.edit(workspace,tx=>{tx.run("UPDATE tasks SET title=?",["bad"]);tx.run("INSERT INTO notes(task_id,body) VALUES(?,?)",[999,"bad"]);}));
    await assert.rejects(engine.read(workspace,tx=>tx.run("DELETE FROM tasks")));
    await assert.rejects(engine.edit(workspace,tx=>tx.run("DROP TABLE tasks")));
    await assert.rejects(engine.edit(workspace,tx=>tx.all("PRAGMA writable_schema=ON")));
    await assert.rejects(engine.edit(workspace,tx=>tx.all("ATTACH DATABASE ':memory:' AS other")));
    await engine.save(workspace,target);
    engine.close(workspace);
    const opened=await engine.open(target.read(),d);
    assert.equal(await engine.read(opened,(tx,files)=>tx.get("SELECT title FROM tasks").title),"Synthetic");
    assert.equal(await engine.read(opened,tx=>tx.get("SELECT count(*) AS n FROM tasks").n),1);
    await assert.rejects(engine.read(opened,tx=>tx.get("SELECT count(*) FROM sqlite_schema")));
    assert.equal(await engine.read(opened,(_,files)=>files.get(d.requiredFiles[0]).text()),"Revised");
});
test("rejects schema with an unexpected trigger even with the correct header",async()=>{
    const raw=new sqlite3.oo1.DB(":memory:","c");
    try {
        raw.exec(ddl+"CREATE TRIGGER unexpected AFTER INSERT ON tasks BEGIN DELETE FROM tasks; END;");
        const blob=new Blob([sqlite3.capi.sqlite3_js_db_export(raw.pointer)]);
        await assert.rejects(db.verify(blob,d),/altered SQLite schema/);
    } finally {raw.close();}
});

test("runtime authorizer columnless-read callback contract",()=>{
    const raw=new sqlite3.oo1.DB(":memory:","c");
    const observed=[];
    try {
        raw.exec("CREATE TABLE sample(id INTEGER)");
        raw.checkRc(sqlite3.capi.sqlite3_set_authorizer(raw.pointer,(_ignored,action,a,b,dbName,trigger)=>{
            observed.push({action,a,b,dbName,trigger});return sqlite3.capi.SQLITE_OK;
        },0));
        raw.exec("SELECT count(*) AS n FROM sample");
        console.log("Synthetic COUNT authorizer callbacks:",JSON.stringify(observed));
        assert.ok(observed.some(row=>row.action===sqlite3.capi.SQLITE_READ&&row.a==="sample"));
    } finally {raw.close();}
});
