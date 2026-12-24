import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateEvidenceCatalog,checkRunMetadata} from '../scripts/verify-ml-ci-links.mjs';
const get=()=>JSON.parse(readFileSync('governance/ML_CI_RUNS.json','utf8'));
const checkpoint=()=>readFileSync('governance/CHECKPOINTS.md','utf8');
const index=()=>readFileSync('governance/ML_CI_EVIDENCE.md','utf8');
test('checkpoint direct CI links include all successful source-backend runs and failed history',()=>{
 const c=get();const r=validateEvidenceCatalog(c,checkpoint(),index());
 assert.ok(r.successes>=8);assert.ok(r.failures>=5);
 assert.equal(r.customerModelPromoted,false);
 assert.equal(r.allSuccessfulRunsLinkedInCheckpoints,true);
});
test('missing checkpoint run, changed SHA and duplicate IDs fail before publication',()=>{
 const c=get();const e=c.runs.find(r=>r.conclusion==='success');assert.ok(e);const id=e.runId;
 assert.throws(()=>validateEvidenceCatalog(c,checkpoint().replaceAll(
  'https://github.com/HKcode22/ReplitTranvr/actions/runs/'+id,'absent'),index()),
  /CHECKPOINTS missing/);
 e.sha='bad';
 assert.throws(()=>validateEvidenceCatalog(c,checkpoint(),index()),/immutable commit SHA/);
 const d=get();d.runs.push({...d.runs[0],stage:'other'});
 assert.throws(()=>validateEvidenceCatalog(d,checkpoint(),index()),/duplicated/);
});
test('online GitHub run metadata cannot silently misstate branch, SHA, failure or success',()=>{
 const entries=get().runs;
 // Catalog order is not semantic; preserve failed runs at any position.
 for(const conclusion of ['success','failure']){
  const e=entries.find(r=>r.conclusion===conclusion);assert.ok(e);
  const m={id:e.runId,head_sha:e.sha,head_branch:'pilot',
   status:'completed',conclusion:e.conclusion,repository:{full_name:'HKcode22/ReplitTranvr'}};
  assert.equal(checkRunMetadata(e,m),true);
  for(const changed of [
   {...m,head_sha:'x'.repeat(40)},
   {...m,head_branch:'main'},
   {...m,status:'queued'},
   {...m,conclusion:conclusion==='success'?'failure':'success'},
   {...m,repository:{full_name:'other/repo'}}])
   assert.throws(()=>checkRunMetadata(e,changed),/metadata differs/);
 }
});
