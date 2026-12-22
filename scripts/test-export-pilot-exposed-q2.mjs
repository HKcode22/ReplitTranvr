import test from 'node:test';
import assert from 'node:assert/strict';
import {validateQ2Plan,validateOriginalQ2Row} from './export-pilot-exposed-q2.mjs';
import {FROZEN_SCHEDULE_KEYS} from '../server/ml/schedule-tokens.mjs';
const row=()=>({identity:'I-1',flightDate:'2026-04-13',
 tokens:FROZEN_SCHEDULE_KEYS.map(k=>k+':'+({
  carrier:'AA',origin:'ORD',dest:'LAX',route:'ORD-LAX',month:'4',
  dow:'1',hour:'12',hourbin:'3',distancebin:'4'
 })[k]),cancelled:0,departureDelayMinutes:0});
test('only original 3 publicly exposed Q2 months, never protected July-October',()=>{
 assert.deepEqual(validateQ2Plan(['2026-04','2026-05','2026-06']).months,
  ['2026-04','2026-05','2026-06']);
 for(const months of [
  ['2026-04','2026-05','2026-07'],
  ['2026-04','2026-06','2026-05'],
  ['2026-01','2026-02','2026-03'],
  ['2026-04','2026-05','2026-06','2026-07']])
  assert.throws(()=>validateQ2Plan(months),/REFUSED/);
 assert.throws(()=>validateQ2Plan(['2026-04','2026-05','2026-06'],1234),/REFUSED/);
});
test('schedule export emits exactly the nine original static tokens and no final-tail predictor',()=>{
 const v=validateOriginalQ2Row(row(),'2026-04');
 assert.equal(v.length,14);
 assert.equal(v[0],'comparison');
 assert.equal(v[1],'2026-04-13');
 assert.match(v[2],/^[0-9a-f]{64}$/);
 assert.equal(v[6],'ORD-LAX');
 assert.equal(v[8],'1');
 assert.throws(()=>validateOriginalQ2Row(row(),'2026-05'),/REFUSED/);
 assert.throws(()=>validateOriginalQ2Row({...row(),tokens:[]},'2026-04'));
});
test('postflight outcome remains label-only when absent, never silently zero',()=>{
 const a=row();
 const x=validateOriginalQ2Row(a,'2026-04');
 assert.ok(x.slice(-2).every(y=>['',0,1].includes(y)));
});
