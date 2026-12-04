import test from "node:test";
import assert from "node:assert/strict";
import {createOpfsTarget} from "../src/index.js";
const uuid="11111111-1111-4111-8111-111111111111";
const missing=()=>Object.assign(new Error("not found"),{name:"NotFoundError"});
const candidate=revision=>{
    const identity={packageId:uuid,revision,integrityDigest:revision.toString(16).padStart(64,"0")};
    return {identity,archive:new Blob([JSON.stringify(identity)])};
};
function fakePlatform() {
    const directories=new Map(), queues=new Map();
    const flags={failWrite:false,failClose:false,loseAck:false};
    const storage={async getDirectory(){return {
        async getDirectoryHandle(name,{create}){
            if(!directories.has(name)) {if(!create) throw missing(); directories.set(name,new Map());}
            const files=directories.get(name);
            return {async getFileHandle(path,{create}){
                if(!files.has(path)) {if(!create) throw missing();files.set(path,new Blob());}
                return {
                    async getFile(){return files.get(path);},
                    async createWritable(){
                        let staged;
                        return {
                            async write(value){if(flags.failWrite) throw Error("write"); staged=value;},
                            async close(){if(flags.failClose) throw Error("close");files.set(path,staged);if(flags.loseAck) throw Error("ack");},
                            async abort(){}
                        };
                    }
                };
            }};
        }
    };}};
    const locks={async request(key,options,callback){
        assert.equal(options.mode,"exclusive");
        const previous=queues.get(key)??Promise.resolve();
        let release;
        const next=new Promise(r=>{release=r;});
        queues.set(key,next);
        await previous;
        try{return await callback();}finally{release();if(queues.get(key)===next)queues.delete(key);}
    }};
    const verifier=async blob=>JSON.parse(await blob.text());
    return {storage,locks,flags,verifier};
}
const target=(p,userScope="user-a",targetId="library-a")=>createOpfsTarget({applicationId:"example.local",userScope,targetId,verifyArchive:p.verifier,storage:p.storage,locks:p.locks});
test("conditional managed saves survive target re-creation and isolate local scopes",async()=>{
    const p=fakePlatform(), a=await target(p), b=await target(p);
    assert.equal(await a.readIdentity(),null);
    const one=candidate(1),two=candidate(2);
    assert.equal(await a.commit(null,one),"saved");
    assert.deepEqual(await b.readIdentity(),one.identity);
    assert.equal(await b.commit(null,two),"conflict");
    const results=await Promise.all([a.commit(one.identity,two),b.commit(one.identity,candidate(3))]);
    assert.deepEqual(results.sort(),["conflict","saved"]);
    assert.ok([2,3].includes((await a.readIdentity()).revision));
    assert.equal(await (await target(p,"user-b")).readIdentity(),null);
    assert.equal(await (await target(p,"user-a","library-b")).readIdentity(),null);
});
test("failed replacement retains previous valid snapshot; unknown acknowledgement is reconcilable",async()=>{
    const p=fakePlatform(), a=await target(p),one=candidate(1),two=candidate(2);
    assert.equal(await a.commit(null,one),"saved");
    p.flags.failWrite=true;
    await assert.rejects(a.commit(one.identity,two),/write/);
    assert.deepEqual(await a.readIdentity(),one.identity);
    p.flags.failWrite=false;p.flags.failClose=true;
    await assert.rejects(a.commit(one.identity,two),/close/);
    assert.deepEqual(await a.readIdentity(),one.identity);
    p.flags.failClose=false;p.flags.loseAck=true;
    await assert.rejects(a.commit(one.identity,two),/ack/);
    assert.deepEqual(await a.readIdentity(),two.identity);
});
test("invalid candidate cannot overwrite target and absent capabilities fail closed",async()=>{
    const p=fakePlatform(),a=await target(p),one=candidate(1);
    await a.commit(null,one);
    await assert.rejects(a.commit(one.identity,{identity:candidate(2).identity,archive:one.archive}),/identity mismatch/);
    assert.deepEqual(await a.readIdentity(),one.identity);
    await assert.rejects(createOpfsTarget({applicationId:"x",userScope:"y",targetId:"z",verifyArchive:p.verifier,storage:p.storage,locks:{}}),/Web Locks/);
});
