import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,chmodSync,symlinkSync,mkdirSync,rmSync,truncateSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readPrivateProspectiveJournal,MAX_PRIVATE_JOURNAL_BYTES,assertPrivateJournalSnapshot} from '../scripts/read-private-prospective-journal.mjs';
function withDir(fn){const d=mkdtempSync(join(tmpdir(),'travnr-private-journal-'));try{fn(d)}finally{rmSync(d,{recursive:true,force:true})}}
test('missing and empty private journals mean no local evidence',()=>withDir(d=>{
 const p=join(d,'journal');assert.equal(readPrivateProspectiveJournal(p).length,0);
 writeFileSync(p,'',{mode:0o600});assert.equal(readPrivateProspectiveJournal(p).length,0);
}));
test('read only exact bytes from a private regular file',()=>withDir(d=>{
 const p=join(d,'journal');const raw=Buffer.from('{}\n');writeFileSync(p,raw,{mode:0o600});
 assert.deepEqual(readPrivateProspectiveJournal(p),raw);
}));
test('reject group and world permissions, symlinks and nonregular paths',()=>withDir(d=>{
 const p=join(d,'journal');writeFileSync(p,'{}\n',{mode:0o600});
 for(const mode of [0o640,0o604]){chmodSync(p,mode);assert.throws(()=>readPrivateProspectiveJournal(p),/refused/)}
 chmodSync(p,0o600);const link=join(d,'link');symlinkSync(p,link);
 assert.throws(()=>readPrivateProspectiveJournal(link),e=>e.code==='ELOOP');
 const directory=join(d,'directory');mkdirSync(directory,{mode:0o700});
 assert.throws(()=>readPrivateProspectiveJournal(directory),/refused/);
}));
test('refuse oversize journals before loading and allow exact bound',()=>withDir(d=>{
 const p=join(d,'journal');writeFileSync(p,'',{mode:0o600});
 truncateSync(p,MAX_PRIVATE_JOURNAL_BYTES);assert.equal(readPrivateProspectiveJournal(p).length,MAX_PRIVATE_JOURNAL_BYTES);
 truncateSync(p,MAX_PRIVATE_JOURNAL_BYTES+1);assert.throws(()=>readPrivateProspectiveJournal(p),/refused/);
}));


test('same-descriptor private journal snapshot refuses concurrent append, truncate or permission change',()=>{
 const before={size:17,mtimeMs:1,ctimeMs:1,mode:0o600,isFile:()=>true};
 assert.doesNotThrow(()=>assertPrivateJournalSnapshot(before,before,17));
 assert.doesNotThrow(()=>assertPrivateJournalSnapshot({...before,size:0},{...before,size:0},0));
 for(const [after,used] of [[{...before,size:18},18],[{...before,size:16},16],
  [{...before,mtimeMs:2},17],[{...before,ctimeMs:2},17],[{...before,mode:0o644},17],[before,16]])
  assert.throws(()=>assertPrivateJournalSnapshot(before,after,used),/changed during read/);
});
