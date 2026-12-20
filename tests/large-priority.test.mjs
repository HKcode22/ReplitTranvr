import test from 'node:test';
import assert from 'node:assert/strict';
import {MONTHS,CAP,role,compactRow} from '../scripts/export-large-priority.mjs';
const row={identity:'leg',flightDate:'2025-01-02',tokens:['carrier:AA','origin:STL','dest:BOS','route:STL-BOS','month:1','dow:4','hour:6','hourbin:1','distancebin:4'],cancelled:0,operatedDelayMinutes:70};
test('large experiment predeclares chronological disjoint periods and never reads protected months',()=>{
 assert.equal(MONTHS.length,21);assert.equal(CAP*MONTHS.length,1999998);
 assert.equal(role('2024-03'),'history');assert.equal(role('2025-12'),'train');assert.equal(role('2026-03'),'calibration');assert.equal(role('2026-06'),'comparison');
 for(const x of ['2024-04','2026-07','2026-10','2026-11'])assert.throws(()=>role(x),/protected/);
});
test('compact export permits only schedule predictors and preserves unknown targets',()=>{
 const r=compactRow(row,'2025-01');
 assert.equal(r.length,14);assert.deepEqual(r.slice(-2),[0,1]);assert.match(r[2],/^[a-f0-9]{64}$/);
 assert.deepEqual(compactRow({...row,actualTail:'DO_NOT_EXPORT',actualDeparture:123},'2025-01'),r);
 assert.deepEqual(compactRow({...row,operatedDelayMinutes:null},'2025-01').slice(-2),[0,'']);
 assert.deepEqual(compactRow({...row,cancelled:1,operatedDelayMinutes:null},'2025-01').slice(-2),[1,1]);
 assert.throws(()=>compactRow(row,'2024-04'),/protected/);
});
