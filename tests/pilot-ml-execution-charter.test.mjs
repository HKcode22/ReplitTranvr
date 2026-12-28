import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GOVERNANCE_PLAN_MOVES,verifyGovernancePlanMoves} from '../scripts/pilot-repository-map.mjs';
const root=new URL('../',import.meta.url);
const json=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
test('preserved combined model baseline counts distinct weights, not refits',()=>{
 const counts=[];const hashes=new Set();
 for(const version of ['v1','v2','v3']){
  const dir='models/combined/'+version+'/';const manifest=json(dir+'manifest.json');
  const names=readdirSync(new URL(dir,root)).filter(n=>n.endsWith('.model.json.gz'));
  counts.push(names.length);
  for(const n of names)hashes.add(createHash('sha256').update(readFileSync(new URL(dir+n,root))).digest('hex'));
  for(const h of manifest.horizons)for(const entries of Object.values(h.heads))for(const e of entries){
   assert.ok(names.includes(e.model+'.gz'));
   assert.ok(readFileSync(new URL(dir+e.meta+'.gz',root)).length>0);
  }
 }
 assert.deepEqual(counts,[13,9,9]);assert.equal(hashes.size,28);
});
test('governing execution queue records ordered freezes and conservative release scope',()=>{
 const q=json('governance/PILOT_ML_EXECUTION_QUEUE.json');
 assert.ok(Date.parse(q.scienceFreezeUtc)<Date.parse(q.codeFreezeUtc));
 assert.ok(Date.parse(q.codeFreezeUtc)<Date.parse(q.deliveryUtc));
 assert.equal(q.noPaidAeroDataBox,true);assert.equal(q.noAutomaticPromotion,true);assert.equal(q.customerReady,false);
 assert.equal(new Set(q.lanes.map(l=>l.id)).size,8);
 assert.equal(new Set(q.research.map(r=>r.runId)).size,q.research.length);
 assert.equal(q.research.reduce((n,r)=>n+r.actualFits,0),24);
 for(const n of [...q.planningDocuments,'PILOT_MODEL_EVIDENCE_BASELINE_2026_12_27.md']){
  assert.ok(readFileSync(new URL('governance/'+n,root),'utf8').length>2000);
 }
});

test('four canonical documents and exactly fourteen byte-preserved retired originals',()=>{
 const q=json('governance/PILOT_ML_EXECUTION_QUEUE.json');
 assert.deepEqual(q.planningDocuments,["01_COMBINED_PRODUCT/EXECUTION_PLAN.md","01_COMBINED_PRODUCT/PRODUCT_DIRECTION.md","02_ML_SCIENCE/ML_METHODS.md","02_ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md"]);
 assert.equal(GOVERNANCE_PLAN_MOVES.length,14);
 const rows=GOVERNANCE_PLAN_MOVES.map(r=>({type:'blob',path:r.to,mode:r.mode,sha:r.sha}));
 assert.equal(verifyGovernancePlanMoves(rows),14);
 assert.throws(()=>verifyGovernancePlanMoves(rows.slice(1)),/GOVERNANCE_ORIGINAL_BLOB_LOSS/);
 assert.throws(()=>verifyGovernancePlanMoves(rows.map((r,i)=>i===0?{...r,sha:'a'.repeat(40)}:r)),/GOVERNANCE_ORIGINAL_BLOB_LOSS/);
 assert.throws(()=>verifyGovernancePlanMoves([...rows,{...rows[0],path:GOVERNANCE_PLAN_MOVES[0].from}]),/GOVERNANCE_ORIGINAL_BLOB_LOSS/);
 for(const r of GOVERNANCE_PLAN_MOVES){const b=readFileSync(new URL(r.to,root));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),r.sha);}
});
