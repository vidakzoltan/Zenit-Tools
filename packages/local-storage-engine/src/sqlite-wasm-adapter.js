// Candidate adapter for a host-supplied, pinned SQLite WASM runtime.
const SQL_FUNCTIONS = new Set(["abs","avg","char","coalesce","count","date","datetime","glob",
    "group_concat","ifnull","instr","julianday","length","like","lower","ltrim","max","min",
    "nullif","printf","replace","round","rtrim","strftime","substr","substring","sum","time",
    "total","trim","typeof","unicode","upper","concat","current_timestamp","current_date"]);
const MAX_DB = 256 * 1024 * 1024;
const MAX_ROWS = 10000;
function check(condition,message) { if(!condition) throw new Error(message); }
function cancelled(context) { if(context?.signal?.aborted) throw context.signal.reason ?? new Error("Cancelled"); }
function maxBytes(context) { return Math.min(context?.maxBytes ?? MAX_DB,MAX_DB); }
function header(raw,definition) {
    check(raw.length>=100 && new TextDecoder().decode(raw.slice(0,16))==="SQLite format 3\0"
        && raw[18]===1 && raw[19]===1,"Invalid rollback-mode SQLite snapshot");
    const v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
    check(v.getUint32(60)===definition.schema.version && v.getUint32(68)===definition.sqliteApplicationId,"SQLite identity mismatch");
}
export function createSqliteWasmAdapter({sqlite3, schemas}) {
    const {capi,wasm,oo1}=sqlite3??{};
    check(typeof oo1?.DB==="function" && typeof capi?.sqlite3_deserialize==="function" &&
        typeof capi?.sqlite3_js_db_export==="function" && typeof capi?.sqlite3_set_authorizer==="function" &&
        typeof capi?.sqlite3_db_config==="function" && typeof capi?.sqlite3_progress_handler==="function" &&
        typeof capi?.sqlite3_malloc==="function" && typeof capi?.sqlite3_limit==="function" &&
        typeof wasm?.heap8u==="function" && schemas instanceof Map,"Missing trusted SQLite WASM runtime or schema registry");
    const registry=new Map();
    for(const [key,value] of schemas) {
        check(typeof key==="string" && typeof value?.ddl==="string" && value.ddl.length>0,"Invalid trusted schema");
        registry.set(key,Object.freeze({ddl:value.ddl,createAttachments:value.createAttachments}));
    }
    function entry(definition) {
        const schema=registry.get(definition.schema.id+"@"+definition.schema.version);
        check(schema,"Unsupported trusted schema");
        return schema;
    }
    function configure(db,context) {
        cancelled(context);
        db.checkRc(capi.sqlite3_db_config(db.pointer,capi.SQLITE_DBCONFIG_DEFENSIVE,1,0));
        db.checkRc(capi.sqlite3_db_config(db.pointer,capi.SQLITE_DBCONFIG_TRUSTED_SCHEMA,0,0));
        db.exec("PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF");
        for(const [id,n] of [[capi.SQLITE_LIMIT_ATTACHED,0],[capi.SQLITE_LIMIT_LENGTH,Math.min(maxBytes(context),8*1024*1024)],
            [capi.SQLITE_LIMIT_SQL_LENGTH,1024*1024],[capi.SQLITE_LIMIT_COLUMN,256],[capi.SQLITE_LIMIT_EXPR_DEPTH,100]]) {
            check(Number.isInteger(id),"SQLite resource limits unavailable");
            capi.sqlite3_limit(db.pointer,id,n);
        }
        let ticks=0;
        capi.sqlite3_progress_handler(db.pointer,1000,()=> (++ticks>50000 || context?.signal?.aborted) ? 1:0,0);
    }
    function boundedRows(db,sql,params=[],limit=MAX_ROWS) {
        check(typeof sql==="string" && !sql.includes("\0") && Array.isArray(params),"Invalid SQL binding");
        const stmt=db.prepare(sql);
        try {
            check(stmt.parameterCount===params.length,"Parameter count mismatch");
            if(params.length) stmt.bind(params);
            const rows=[];
            while(stmt.step()) {
                check(rows.length<limit,"Result row limit");
                rows.push(stmt.get(Object.create(null)));
            }
            return rows;
        } finally { stmt.finalize(); }
    }
    function schemaRows(db) {
        return boundedRows(db,"SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name");
    }
    function pragma(db,name) {
        const row=boundedRows(db,"PRAGMA "+name,[],1)[0];
        return row && Object.values(row)[0];
    }
    function checkDb(db,definition,expected) {
        check(pragma(db,"application_id")===definition.sqliteApplicationId && pragma(db,"user_version")===definition.schema.version,"SQLite identity mismatch");
        check(pragma(db,"foreign_keys")===1 && pragma(db,"trusted_schema")===0,"SQLite security settings mismatch");
        const actual=schemaRows(db);
        check(JSON.stringify(actual)===JSON.stringify(expected),"Unsupported or altered SQLite schema");
        check(pragma(db,"integrity_check")==="ok","SQLite integrity check failed");
        check(boundedRows(db,"PRAGMA foreign_key_check",[],1).length===0,"SQLite foreign key check failed");
    }
    function trustedDatabase(definition,context) {
        const db=new oo1.DB(":memory:","c");
        try {
            configure(db,context);
            db.exec(entry(definition).ddl);
            db.exec("PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF");
            return db;
        } catch(e) { db.close();throw e; }
    }
    function expectedRows(definition,context) {
        const db=trustedDatabase(definition,context);
        try { const rows=schemaRows(db); checkDb(db,definition,rows); return rows; }
        finally { db.close(); }
    }
    function serialize(db,definition,context) {
        cancelled(context);
        const raw=capi.sqlite3_js_db_export(db.pointer);
        check(raw.byteLength<=maxBytes(context),"SQLite snapshot limit");
        header(raw,definition);
        return new Blob([raw],{type:"application/vnd.sqlite3"});
    }
    async function imported(database,definition,writable,context) {
        check(database instanceof Blob && database.size<=maxBytes(context),"SQLite snapshot limit");
        const raw=new Uint8Array(await database.arrayBuffer());
        header(raw,definition);
        const expected=expectedRows(definition,context);
        const db=new oo1.DB(":memory:","c");
        try {
            configure(db,context);
            const p=capi.sqlite3_malloc(raw.length);
            check(p,"SQLite allocation failed");
            try { wasm.heap8u().set(raw,p); }
            catch(e) { capi.sqlite3_free(p);throw e; }
            // SQLite takes responsibility for the malloc buffer on success and on a returned failure code.
            const flags=capi.SQLITE_DESERIALIZE_FREEONCLOSE |
                (writable?capi.SQLITE_DESERIALIZE_RESIZEABLE:capi.SQLITE_DESERIALIZE_READONLY);
            db.checkRc(capi.sqlite3_deserialize(db.pointer,"main",p,raw.length,raw.length,flags));
            db.exec("PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF; PRAGMA query_only=ON");
            checkDb(db,definition,expected);
            if(writable) {
                db.exec("PRAGMA query_only=OFF");
                const pageSize=pragma(db,"page_size"),limit=Math.floor(maxBytes(context)/pageSize);
                check(limit>=pragma(db,"page_count"),"SQLite page limit");
                db.exec("PRAGMA max_page_count="+limit);
            }
            return {db,expected};
        } catch(e) { db.close();throw e; }
    }
    function authorize(db,expected,writable) {
        const readable=new Set(expected.filter(r=>r.type==="table"||r.type==="view").map(r=>r.name));
        const tables=new Set(expected.filter(r=>r.type==="table"&&!r.name.startsWith("sqlite_")).map(r=>r.name));
        db.checkRc(capi.sqlite3_set_authorizer(db.pointer,(_ignored,action,a,b,dbName)=>{
            if(action===capi.SQLITE_SELECT) return capi.SQLITE_OK;
            // SQLite reports no database name for a columnless table read (e.g. COUNT(*)); the pinned WASM wrapper uses numeric 0.
            // ATTACH and TEMP creation are denied, and the known main-schema allowlist still applies.
            if(action===capi.SQLITE_READ && (dbName==="main" || ((dbName===0 || dbName==null) && b==="")) && readable.has(a) && !a.startsWith("sqlite_")) return capi.SQLITE_OK;
            if(action===capi.SQLITE_FUNCTION && SQL_FUNCTIONS.has((b??"").toLowerCase())) return capi.SQLITE_OK;
            if(writable && dbName==="main" && tables.has(a) &&
                [capi.SQLITE_INSERT,capi.SQLITE_UPDATE,capi.SQLITE_DELETE].includes(action)) return capi.SQLITE_OK;
            return capi.SQLITE_DENY;
        },0));
    }
    function removeAuthorizer(db) { db.checkRc(capi.sqlite3_set_authorizer(db.pointer,null,0)); }
    async function invoke(db,expected,writable,callback,context) {
        let active=true;
        const assertActive=()=>{check(active,"SQLite transaction is closed");cancelled(context);};
        const tx=Object.freeze({
            all(sql,params=[]) { assertActive();return boundedRows(db,sql,params); },
            get(sql,params=[]) { assertActive();return boundedRows(db,sql,params,1)[0]??null; },
            run(sql,params=[]) {
                assertActive();check(writable,"Read-only transaction");
                check(typeof sql==="string" && !sql.includes("\0") && Array.isArray(params),"Invalid SQL binding");
                const stmt=db.prepare(sql);
                try {
                    check(!stmt.isReadOnly() && stmt.columnCount===0 && stmt.parameterCount===params.length,"Expected a parameterized write");
                    if(params.length) stmt.bind(params);
                    check(!stmt.step(),"Unexpected write result");
                    return {changes:db.changes()};
                } finally { stmt.finalize(); }
            }
        });
        authorize(db,expected,writable);
        try { const result=await callback(tx);cancelled(context);return result; }
        finally { active=false;removeAuthorizer(db); }
    }
    return Object.freeze({
        async create(definition,context={}) {
            const db=trustedDatabase(definition,context);
            try {
                checkDb(db,definition,schemaRows(db));
                const attachments=await entry(definition).createAttachments?.(definition)??new Map();
                check(attachments instanceof Map,"Invalid initial attachments");
                return {database:serialize(db,definition,context),attachments};
            } finally { db.close(); }
        },
        async verify(database,definition,context={}) {
            const {db}=await imported(database,definition,false,context);
            db.close();
        },
        async read(database,callback,definition,context={}) {
            const {db,expected}=await imported(database,definition,false,context);
            try { return await invoke(db,expected,false,callback,context); }
            finally { db.close(); }
        },
        async edit(database,callback,definition,context={}) {
            const {db,expected}=await imported(database,definition,true,context);
            try {
                db.exec("BEGIN IMMEDIATE");
                const value=await invoke(db,expected,true,callback,context);
                checkDb(db,definition,expected);
                db.exec("COMMIT");
                return {database:serialize(db,definition,context),value};
            } catch(e) {
                try { db.exec("ROLLBACK"); } catch {}
                throw e;
            } finally { db.close(); }
        }
    });
}
