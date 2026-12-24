import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,chmodSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readBoundedAuditFile,parseAuditJson,decodeAuditUtf8,noaaOriginalInventory} from '../scripts/read-bounded-audit-file.mjs';
const withDir=fn=>{const p=mkdtempSync(join(tmpdir(),'travnr-audit-'));try{fn(p)}finally{rmSync(p,{recursive:true,force:true})}};
test('bounded exact private file bytes and strict JSON',()=>withDir(dir=>{
 const p=join(dir,'data');writeFileSync(p,'{}',{mode:0o600});
 assert.deepEqual(parseAuditJson(readBoundedAuditFile(p,2,{privateOnly:true})),{});
 assert.throws(()=>readBoundedAuditFile(p,1),/oversized/);
 chmodSync(p,0o644);assert.throws(()=>readBoundedAuditFile(p,2,{privateOnly:true}),/permissive/);
 assert.deepEqual(readBoundedAuditFile(p,2),Buffer.from('{}'));
 writeFileSync(p,'');assert.throws(()=>readBoundedAuditFile(p,2),/empty/);
}));
test('strict UTF-8 and JSON errors never echo raw private content',()=>{
 assert.throws(()=>decodeAuditUtf8(Buffer.from([0xff])),/^Error: Audit input is not valid UTF-8$/);
 assert.throws(()=>parseAuditJson(Buffer.from('PRIVATE_SECRET')), /^Error: Audit input is not valid JSON$/);
});
test('no symlink, directory or FIFO audit read',()=>withDir(dir=>{
 const p=join(dir,'data'),link=join(dir,'link'),fifo=join(dir,'fifo');writeFileSync(p,'{}');symlinkSync(p,link);
 assert.throws(()=>readBoundedAuditFile(link,2),e=>e.code==='ELOOP');
 assert.throws(()=>readBoundedAuditFile(dir,4096),/nonregular/);
 execFileSync('mkfifo',[fifo]);
 const url=new URL('../scripts/read-bounded-audit-file.mjs',import.meta.url).href;
 execFileSync(process.execPath,['--input-type=module','-e',`import assert from 'node:assert/strict';import {readBoundedAuditFile} from ${JSON.stringify(url)};assert.throws(()=>readBoundedAuditFile(process.argv[1],4096),/nonregular/);`,fifo],{timeout:3000});
}));
test('NOAA inventory rejects traversal, duplicate names, non-string names and wrong filenames before any body read',()=>{
 const good={product:'taf',status:'ORIGINAL_FETCHED_RESEARCH_ONLY',originalFile:'taf.json'};
 const other={product:'metar',status:'SOURCE_UNAVAILABLE',originalFile:null};
 assert.deepEqual(noaaOriginalInventory({products:[good,other]}),[{product:'taf',filename:'taf.json'}]);
 for(const bad of [{...good,product:'../private',originalFile:'../private.json'},{...good,product:['taf']},{...good,originalFile:'../taf.json'},{...good,product:'metar'}])
  assert.throws(()=>noaaOriginalInventory({products:[bad,other]}));
});
