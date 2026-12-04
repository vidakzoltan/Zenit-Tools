// ZPF v1 candidate format adapter. No application schema or network access.
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const MIB = 1024 * 1024;
const MAX_ARCHIVE = 512 * MIB;
const MAX_TOTAL = 1024 * MIB;
const MAX_FILE = 256 * MIB;
const MAX_ENTRIES = 4096;
const MANIFEST = "manifest.json";
const INTEGRITY = "integrity.sha256";
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SEGMENT = /^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9_-])?$/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/;
const fail = message => { throw Object.assign(new Error(message), { code: "INVALID_PACKAGE" }); };
const require = (condition, message) => { if (!condition) fail(message); };
const bytes = value => new Uint8Array(value);
const view = data => new DataView(data.buffer, data.byteOffset, data.byteLength);
const u16 = (v, p) => v.getUint16(p, true);
const u32 = (v, p) => v.getUint32(p, true);
const put16 = (v, p, n) => v.setUint16(p, n, true);
const put32 = (v, p, n) => v.setUint32(p, n, true);
const eq = (a,b) => a.length === b.length && a.every((v,i) => v === b[i]);
const isInt = (n, max = 2147483647) => Number.isSafeInteger(n) && n >= 1 && n <= max;
const maxBytes = (ctx, max) => Math.min(ctx?.maxBytes ?? max, max);
function cancelled(ctx) {
    if (ctx?.signal?.aborted) throw Object.assign(new Error("Cancelled"), {code:"CANCELLED"});
}
function canonicalPath(path) {
    return typeof path === "string" && path.length <= 240 &&
        path.split("/").every(s => SEGMENT.test(s) && !RESERVED.test(s.split(".")[0]) && !/[\r\n]/.test(s));
}
function checkPaths(paths) {
    const set = new Set(paths);
    require(set.size === paths.length, "Duplicate entry");
    for (const p of paths) {
        require(canonicalPath(p), "Noncanonical path");
        const parts = p.split("/");
        for (let i=1;i<parts.length;i++) require(!set.has(parts.slice(0,i).join("/")), "File/directory collision");
    }
}
function exactKeys(obj, keys) {
    require(obj && typeof obj === "object" && !Array.isArray(obj) &&
        Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj,k)), "Unexpected JSON fields");
}
function versioned(obj) {
    exactKeys(obj, ["id","version"]);
    require(typeof obj.id === "string" && obj.id.length <= 128 && ID.test(obj.id) &&
        !/[\r\n]/.test(obj.id) && isInt(obj.version), "Invalid versioned identifier");
}
function common(obj) {
    require(obj.formatVersion === 1 && typeof obj.applicationId === "string" &&
        obj.applicationId.length <= 128 && ID.test(obj.applicationId) && !/[\r\n]/.test(obj.applicationId), "Invalid format/application identifier");
    versioned(obj.profile); versioned(obj.schema);
    require(canonicalPath(obj.databasePath) && ![MANIFEST,INTEGRITY].includes(obj.databasePath.split("/")[0]), "Invalid database path");
    require(Array.isArray(obj.requiredCapabilities) && obj.requiredCapabilities.length === 1 &&
        obj.requiredCapabilities[0] === "sqlite3", "Unsupported capabilities");
}
function definitionCheck(d) {
    exactKeys(d, ["definitionVersion","formatVersion","applicationId","profile","schema","databasePath",
        "requiredCapabilities","fileExtension","sqliteApplicationId","attachmentRoots","requiredFiles"]);
    common(d);
    require(d.definitionVersion === 1 && typeof d.fileExtension === "string" &&
        /^\.[a-z0-9]{1,16}$/.test(d.fileExtension) && !/[\r\n]/.test(d.fileExtension) &&
        isInt(d.sqliteApplicationId), "Invalid definition");
    require(Array.isArray(d.attachmentRoots) && d.attachmentRoots.length <= 128 &&
        d.attachmentRoots.every(p => canonicalPath(p) && !p.includes("/") && ![MANIFEST,INTEGRITY,d.databasePath.split("/")[0]].includes(p)), "Invalid attachment roots");
    require(new Set(d.attachmentRoots).size === d.attachmentRoots.length, "Duplicate roots");
    require(Array.isArray(d.requiredFiles) && d.requiredFiles.length <= 4093 &&
        d.requiredFiles.every(p => typeof p === "string" && p.includes("/") && d.attachmentRoots.includes(p.split("/")[0])), "Invalid required files");
    checkPaths(d.requiredFiles);
}
function manifestCheck(m,d) {
    exactKeys(m, ["format","formatVersion","applicationId","profile","schema","databasePath","requiredCapabilities","packageId","revision"]);
    common(m);
    require(m.format === "zenit-package-format" && typeof m.packageId === "string" &&
        m.packageId.length === 36 && UUID.test(m.packageId) && isInt(m.revision,Number.MAX_SAFE_INTEGER), "Invalid manifest identity");
    if (d) {
        definitionCheck(d);
        require(m.applicationId === d.applicationId && m.databasePath === d.databasePath &&
            m.profile.id === d.profile.id && m.profile.version === d.profile.version &&
            m.schema.id === d.schema.id && m.schema.version === d.schema.version, "Incompatible profile");
    }
}
// Only the JSON grammar needed by the v1 manifest is accepted. Object keys must be unique.
function parseManifest(raw) {
    const s = decoder.decode(raw);
    let pos = 0;
    function space() { while (pos < s.length && /[ \t\r\n]/.test(s[pos])) pos++; }
    function consume(c) { space(); if (s[pos] === c) { pos++; return true; } return false; }
    function string() {
        space();
        const match = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
        match.lastIndex = pos;
        const found = match.exec(s);
        require(found, "Invalid JSON string");
        pos = match.lastIndex;
        return JSON.parse(found[0]);
    }
    function value(depth) {
        require(depth < 16, "JSON depth exceeded");
        space();
        if (s[pos] === '"') return string();
        if (consume("{")) {
            const result = Object.create(null);
            if (consume("}")) return result;
            do {
                const key = string();
                require(!Object.hasOwn(result,key) && consume(":"), "Duplicate or invalid JSON key");
                result[key] = value(depth+1);
            } while (consume(","));
            require(consume("}"), "Invalid JSON object");
            return result;
        }
        if (consume("[")) {
            const result = [];
            if (consume("]")) return result;
            do { require(result.length < MAX_ENTRIES,"JSON array limit"); result.push(value(depth+1)); } while (consume(","));
            require(consume("]"),"Invalid JSON array");
            return result;
        }
        const num = /[1-9][0-9]*/y;
        num.lastIndex = pos;
        const found = num.exec(s);
        require(found && isInt(Number(found[0]),Number.MAX_SAFE_INTEGER), "Invalid JSON number/token");
        pos = num.lastIndex;
        return Number(found[0]);
    }
    const result = value(0);
    space();
    require(pos === s.length, "Trailing JSON data");
    return result;
}
const crcTable = Uint32Array.from({length:256}, (_,n) => {
    for(let i=0;i<8;i++) n = (n & 1) ? (0xedb88320 ^ (n >>> 1)) : (n >>> 1);
    return n >>> 0;
});
function crc(data) {
    let n=0xffffffff;
    for(const b of data) n = crcTable[(n ^ b) & 255] ^ (n >>> 8);
    return (n ^ 0xffffffff) >>> 0;
}
async function sha(data) {
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)), b => b.toString(16).padStart(2,"0")).join("");
}
function fileLimit(path) {
    return path === MANIFEST ? 64*1024 : path === INTEGRITY ? 2*MIB : MAX_FILE;
}
function headerCheck(data,d) {
    require(data.length >= 100 && eq(data.subarray(0,16),encoder.encode("SQLite format 3\0")) &&
        data[18] === 1 && data[19] === 1,"Invalid SQLite snapshot header");
    if(d) {
        const h=view(data);
        require(h.getUint32(68) === d.sqliteApplicationId && h.getUint32(60) === d.schema.version,"SQLite identifier/version mismatch");
    }
}
function layout(database,attachments,d,ctx) {
    definitionCheck(d);
    require(database instanceof Blob && attachments instanceof Map,"Invalid snapshot");
    const paths=[MANIFEST,INTEGRITY,d.databasePath,...attachments.keys()];
    require(paths.length<=MAX_ENTRIES,"Entry limit");
    checkPaths(paths);
    let size=database.size;
    require(size<=MAX_FILE,"Database size limit");
    for(const [p,b] of attachments) {
        require(p.includes("/") && d.attachmentRoots.includes(p.split("/")[0]) && b instanceof Blob && b.size<=MAX_FILE,"Invalid attachment");
        size+=b.size;
    }
    require(size<=maxBytes(ctx,MAX_TOTAL),"Expanded size limit");
    require(d.requiredFiles.every(p=>attachments.has(p)),"Missing required file");
}
async function inflate(raw, size, ctx) {
    require(typeof DecompressionStream==="function","Deflate is unavailable");
    const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const out=new Uint8Array(size);
    let offset=0;
    try {
        for (;;) {
            cancelled(ctx);
            const {done,value}=await reader.read();
            if(done) break;
            require(offset+value.length<=size,"Deflate expanded beyond declared length");
            out.set(value,offset); offset+=value.length;
        }
        require(offset===size,"Deflate size mismatch");
        return out;
    } finally { await reader.cancel().catch(()=>{}); reader.releaseLock(); }
}
async function readArchive(archive,d,ctx={}) {
    cancelled(ctx);
    require(archive instanceof Blob && archive.size>=22 && archive.size<=maxBytes(ctx,MAX_ARCHIVE),"Archive size limit");
    const data=bytes(await archive.arrayBuffer()), v=view(data), end=data.length-22;
    require(u32(v,end)===0x06054b50 && u16(v,end+4)===0 && u16(v,end+6)===0 &&
        u16(v,end+20)===0,"Invalid ZIP end");
    const count=u16(v,end+10), cdSize=u32(v,end+12), cdStart=u32(v,end+16);
    require(count>=3 && count<=MAX_ENTRIES && u16(v,end+8)===count && cdStart+cdSize===end,"Invalid ZIP directory");
    const entries=[];
    let pos=cdStart,total=0;
    for(let i=0;i<count;i++) {
        require(pos+46<=end && u32(v,pos)===0x02014b50,"Invalid central entry");
        const flags=u16(v,pos+8),method=u16(v,pos+10),checksum=u32(v,pos+16),compressed=u32(v,pos+20),
            size=u32(v,pos+24),nameSize=u16(v,pos+28),ext=u32(v,pos+38),offset=u32(v,pos+42);
        require((method===0 || method===8) && !(flags & ~(method===8?0x0806:0x0800)) &&
            !u16(v,pos+30) && !u16(v,pos+32) && !u16(v,pos+34) && !(ext&0x10) &&
            (!((ext>>>16)&0xf000) || ((ext>>>16)&0xf000)===0x8000),"Unsupported ZIP entry features");
        require(nameSize>0 && nameSize<=240 && pos+46+nameSize<=end,"Invalid ZIP name");
        const name=data.subarray(pos+46,pos+46+nameSize);
        require(name.every(b=>b<128),"Non-ASCII path");
        const path=decoder.decode(name);
        require(canonicalPath(path) && size<=fileLimit(path) && (method!==0 || compressed===size),"Invalid entry size/path");
        total+=size;
        require(total<=maxBytes(ctx,MAX_TOTAL),"Expanded size limit");
        entries.push({path,name,flags,method,checksum,compressed,size,offset});
        pos+=46+nameSize;
    }
    require(pos===end,"Unaccounted central records");
    checkPaths(entries.map(e=>e.path));
    entries.sort((a,b)=>a.offset-b.offset);
    pos=0;
    const files=new Map();
    for(const e of entries) {
        cancelled(ctx);
        require(e.offset===pos && pos+30<=cdStart && u32(v,pos)===0x04034b50 &&
            u16(v,pos+6)===e.flags && u16(v,pos+8)===e.method && u32(v,pos+14)===e.checksum &&
            u32(v,pos+18)===e.compressed && u32(v,pos+22)===e.size && u16(v,pos+26)===e.name.length &&
            u16(v,pos+28)===0,"Local/central mismatch");
        const start=pos+30+e.name.length;
        require(start+e.compressed<=cdStart && eq(data.subarray(pos+30,start),e.name),"Invalid ZIP record range");
        const raw=data.subarray(start,start+e.compressed);
        const content=e.method===0?raw:await inflate(raw,e.size,ctx);
        require(content.length===e.size && crc(content)===e.checksum,"CRC or size mismatch");
        files.set(e.path,content);
        pos=start+e.compressed;
    }
    require(pos===cdStart && files.has(MANIFEST) && files.has(INTEGRITY),"Unaccounted entries or missing control files");
    const integrity=files.get(INTEGRITY);
    const paths=[...files.keys()].filter(p=>p!==INTEGRITY).sort();
    const lines=[];
    for(const path of paths) {
        cancelled(ctx);
        lines.push((await sha(files.get(path)))+"  "+path+"\n");
    }
    require(eq(integrity,encoder.encode(lines.join(""))),"SHA-256 inventory mismatch");
    const manifest=parseManifest(files.get(MANIFEST));
    manifestCheck(manifest,d);
    require(files.has(manifest.databasePath),"Missing database");
    require(!["-wal","-shm","-journal"].some(suffix=>files.has(manifest.databasePath+suffix)), "SQLite companion files forbidden");
    headerCheck(files.get(manifest.databasePath),d);
    const identity={manifest:JSON.parse(JSON.stringify(manifest)),integrityDigest:await sha(integrity)};
    if(d===undefined) return identity;
    const database=new Blob([files.get(manifest.databasePath)]);
    const attachments=new Map([...files].filter(([p])=>![MANIFEST,INTEGRITY,manifest.databasePath].includes(p)).map(([p,b])=>[p,new Blob([b])]));
    layout(database,attachments,d,ctx);
    return {...identity,database,attachments};
}
async function writeArchive(snapshot,d,ctx={}) {
    cancelled(ctx);
    layout(snapshot.database,snapshot.attachments,d,ctx);
    const manifest={format:"zenit-package-format",formatVersion:d.formatVersion,applicationId:d.applicationId,
        profile:d.profile,schema:d.schema,databasePath:d.databasePath,requiredCapabilities:d.requiredCapabilities,
        packageId:snapshot.packageId,revision:snapshot.revision};
    manifestCheck(manifest,d);
    const content=new Map([[MANIFEST,new Blob([JSON.stringify(manifest)])],[d.databasePath,snapshot.database],...snapshot.attachments]);
    const lines=[];
    for(const path of [...content.keys()].sort()) {
        cancelled(ctx);
        const raw=bytes(await content.get(path).arrayBuffer());
        if(path===d.databasePath) headerCheck(raw,d);
        lines.push((await sha(raw))+"  "+path+"\n");
    }
    content.set(INTEGRITY,new Blob([lines.join("")]));
    let offset=0,cdSize=0,expanded=0;
    const local=[],central=[];
    for(const [path,blob] of content) {
        cancelled(ctx);
        require(blob.size<=fileLimit(path),"Entry size limit");
        expanded+=blob.size;
        require(expanded<=maxBytes(ctx,MAX_TOTAL),"Expanded size limit");
        const name=encoder.encode(path),checksum=crc(bytes(await blob.arrayBuffer()));
        const l=new Uint8Array(30+name.length),lv=view(l);
        put32(lv,0,0x04034b50); put16(lv,4,20); put16(lv,12,33); put32(lv,14,checksum);
        put32(lv,18,blob.size); put32(lv,22,blob.size); put16(lv,26,name.length); l.set(name,30);
        const c=new Uint8Array(46+name.length),cv=view(c);
        put32(cv,0,0x02014b50); put16(cv,4,20); put16(cv,6,20); put16(cv,14,33);
        put32(cv,16,checksum); put32(cv,20,blob.size); put32(cv,24,blob.size); put16(cv,28,name.length);
        put32(cv,42,offset); c.set(name,46);
        local.push(l,blob); central.push(c);
        offset+=l.length+blob.size; cdSize+=c.length;
        require(offset+cdSize+22<=maxBytes(ctx,MAX_ARCHIVE),"Archive size limit");
    }
    const end=new Uint8Array(22),ev=view(end);
    put32(ev,0,0x06054b50); put16(ev,8,content.size); put16(ev,10,content.size);
    put32(ev,12,cdSize); put32(ev,16,offset);
    return new Blob([...local,...central,end],{type:"application/zip"});
}
export function createZpfFormatAdapter() {
    return Object.freeze({
        checkLayout({database,attachments},definition,context) { layout(database,attachments,definition,context); },
        async read(archive,definition,context) {
            try { return await readArchive(archive,definition,context); }
            catch(error) {
                if(error?.code) throw error;
                throw Object.assign(new Error("Invalid ZPF archive",{cause:error}),{code:"INVALID_PACKAGE"});
            }
        },
        write:writeArchive
    });
}
