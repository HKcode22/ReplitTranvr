import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {audit,analyze,parseGit,ROUND} from '../scripts/pilot-round-lineage.mjs';
test('similar Round2 filenames are distinct actual Git source blobs',()=>{
 const a=audit();assert.notEqual(a.trainer.old.sha,a.trainer.second.sha);
 assert.notEqual(a.firstLgbmSha,a.secondLgbmSha);
 assert.equal(a.sameNamedTrainersAreDifferentGitObjects,true);
});
test('saved combined V3 at 24 hours really reuses original V2 bytes without changing manifest',()=>{
 const a=audit();
 assert.equal(a.v3T24ReusesV2Weights,true);
 assert.equal(a.sharedExactModelBlobGroups,7);
 assert.equal(a.extraIdenticalOriginalVersionPaths,8);
 assert.deepEqual(Object.keys(a.versions).sort(),['v1','v2','v3']);
 assert.equal(a.noOriginalFilesModified,true);
});
test('a forged trainer SHA is not incorrectly accepted as distinct second generation',()=>{
 const m=parseGit('100644 blob '+'a'.repeat(40)+'\t'+ROUND.firstTrainer+'\n'+
 '100644 blob '+'a'.repeat(40)+'\t'+ROUND.secondTrainer);
 assert.equal(m.get(ROUND.firstTrainer).sha,m.get(ROUND.secondTrainer).sha);
});
test('version metadata is binding and not falsely customer-ready',()=>{
 const a=audit();assert.equal(a.customerReady,false);
 for(const v of ['v1','v2','v3']){
  const original=JSON.parse(readFileSync(new URL('../models/combined/'+v+'/manifest.json',import.meta.url)));
  assert.equal(original.version,'travnr-combined-'+v);
  assert.deepEqual(original.horizons.map(x=>x.hours),[2,6,24]);
 }
});
