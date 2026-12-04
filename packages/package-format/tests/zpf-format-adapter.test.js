import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createZpfFormatAdapter } from "../src/index.js";
const adapter=createZpfFormatAdapter();
const d=JSON.parse(readFileSync(new URL("../examples/task-list.definition.json",import.meta.url),"utf8"));
const python=(script,input)=>execFileSync("python3",["-c",script],{input,maxBuffer:16*1024*1024});
function sqlite() {
    return new Blob([python("import sqlite3,sys; c=sqlite3.connect(':memory:'); c.execute('PRAGMA application_id="+d.sqliteApplicationId+"'); c.execute('PRAGMA user_version=1'); c.execute('CREATE TABLE tasks(id INTEGER PRIMARY KEY, title TEXT)'); c.execute(\"INSERT INTO tasks(title) VALUES('Synthetic')\"); c.commit(); sys.stdout.buffer.write(c.serialize())")]);
}
const packageId="11111111-1111-4111-8111-111111111111";
const sample=()=>({packageId,revision:1,database:sqlite(),attachments:new Map([[d.requiredFiles[0],new Blob(["Example"])]])});
const transcode=(blob,script)=>blob.arrayBuffer().then(raw=>new Blob([python(script,Buffer.from(raw))]));
test("writes a standard ZIP and round-trips SQLite bytes and attachments",async()=>{
    const s=sample(), zip=await adapter.write(s,d);
    const read=await adapter.read(zip,d);
    assert.deepEqual(read.manifest.profile,d.profile);
    assert.equal(read.manifest.packageId,packageId);
    assert.equal(await read.attachments.get(d.requiredFiles[0]).text(),"Example");
    assert.deepEqual(new Uint8Array(await read.database.arrayBuffer()),new Uint8Array(await s.database.arrayBuffer()));
    const names=python("import sys,zipfile,io,json; z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); assert z.testzip() is None; print(json.dumps(sorted(z.namelist())))",Buffer.from(await zip.arrayBuffer())).toString();
    assert.deepEqual(JSON.parse(names),["integrity.sha256","manifest.json",d.requiredFiles[0],d.databasePath].sort());
    assert.equal((await adapter.read(zip)).database,undefined);
});
test("reads Deflate ZIP created by an independent implementation",async()=>{
    const zip=await adapter.write(sample(),d);
    const deflated=await transcode(zip,"import sys,zipfile,io; a=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); b=io.BytesIO(); z=zipfile.ZipFile(b,'w',compression=zipfile.ZIP_DEFLATED); [z.writestr(n,a.read(n)) for n in a.namelist()]; z.close(); sys.stdout.buffer.write(b.getvalue())");
    assert.equal(await (await adapter.read(deflated,d)).attachments.get(d.requiredFiles[0]).text(),"Example");
});
test("rejects malformed, incompatible and tampered packages",async()=>{
    const zip=await adapter.write(sample(),d);
    const wrong={...d,sqliteApplicationId:d.sqliteApplicationId+1};
    await assert.rejects(adapter.read(zip,wrong),{code:"INVALID_PACKAGE"});
    await assert.rejects(adapter.read(new Blob([zip,"x"]),d),{code:"INVALID_PACKAGE"});
    const altered=new Uint8Array(await zip.arrayBuffer()); altered[45]^=1;
    await assert.rejects(adapter.read(new Blob([altered]),d),{code:"INVALID_PACKAGE"});
    const bad=sample();bad.attachments.set("notes/../bad",new Blob(["x"]));
    await assert.rejects(adapter.write(bad,d),{code:"INVALID_PACKAGE"});
    await assert.rejects(adapter.read(zip,d,{maxBytes:100}),{code:"INVALID_PACKAGE"});
});
test("checks exact SHA inventory and rejects duplicate JSON keys even with recalculated hashes",async()=>{
    const zip=await adapter.write(sample(),d);
    const altered=await transcode(zip,"import sys,io,zipfile,hashlib; a=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); files={n:a.read(n) for n in a.namelist() if n!='integrity.sha256'}; files['manifest.json']=files['manifest.json'].replace(b'\"formatVersion\":1',b'\"formatVersion\":1,\"formatVersion\":1'); files['integrity.sha256']=''.join(hashlib.sha256(files[n]).hexdigest()+'  '+n+'\\n' for n in sorted(files)).encode(); b=io.BytesIO(); z=zipfile.ZipFile(b,'w'); [z.writestr(n,v) for n,v in files.items()]; z.close(); sys.stdout.buffer.write(b.getvalue())");
    await assert.rejects(adapter.read(altered,d),{code:"INVALID_PACKAGE"});
});
