import test from 'node:test';
import assert from 'node:assert/strict';
import {MONTHS,ADDED_TRAIN_MONTHS,role,compactRow} from '../scripts/export-expanded-priority.mjs';
const H='2024-04';
test('expanded seasons never load protected April 2024 or heldout July-Oct 2026',()=>{
 assert.equal(MONTHS.length,25);
 assert.deepEqual(ADDED_TRAIN_MONTHS,['2024-09','2024-10','2024-11','2024-12']);
 assert.equal(new Set(MONTHS).size,25);
 assert.ok(!MONTHS.includes(H));
 for(const month of ['2026-07','2026-08','2026-09','2026-10'])
  assert.ok(!MONTHS.includes(month));
 assert.equal(role('2024-01'),'history');
 assert.equal(role('2024-09'),'train');
 assert.equal(role('2025-12'),'train');
 assert.equal(role('2026-01'),'calibration');
 assert.equal(role('2026-06'),'comparison');
 for(const forbidden of ['2024-04','2024-05','2026-07','2023-03'])
  assert.throws(()=>role(forbidden),/Protected or unplanned/);
});
test('unchanged static schedule encoding rejects wrong month and postflight features',()=>{
 const row={identity:'AA|1234|2024-09-03',flightDate:'2024-09-03',
  tokens:['carrier:AA','origin:STL','dest:BOS','route:STL-BOS',
   'month:9','dow:2','hour:6','hourbin:1','distancebin:4'],
  cancelled:0,operatedDelayMinutes:62};
 const out=compactRow(row,'2024-09');
 assert.equal(out[0],'train');
 assert.equal(out.slice(-2).join(','),'0,1');
 assert.match(out[2],/^[0-9a-f]{64}$/);
 assert.throws(()=>compactRow({...row,flightDate:'2024-08-03'},'2024-09'),/month mismatch/);
 assert.throws(()=>compactRow({...row,tokens:[...row.tokens,'cancelled:1']},'2024-09'));
});
