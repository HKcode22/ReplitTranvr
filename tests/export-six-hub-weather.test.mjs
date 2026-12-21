import test from 'node:test';
import assert from 'node:assert/strict';
import {MONTHS,AIRPORTS,PER_MONTH_SOURCE_SAMPLE_CAP,sixHubRow} from '../scripts/export-six-hub-weather.mjs';
const r={flightDate:'2025-01-03',identity:'original flight',
 tokens:['carrier:AA','origin:LAX','dest:DEN','route:LAX-DEN',
  'month:1','dow:5','hour:12','hourbin:3','distancebin:3'],
 rich:{scheduled_departure_minute:725},cancelled:0,operatedDelayMinutes:80};
test('independent source-scoped six hub and ten original month calendar',()=>{
 assert.deepEqual(AIRPORTS,['STL','ORD','ATL','DEN','DFW','LAX']);
 assert.equal(MONTHS.length,10);
 assert.equal(PER_MONTH_SOURCE_SAMPLE_CAP,120000);
 assert.equal(sixHubRow(r,'2025-01').at(-1),725);
 assert.deepEqual(sixHubRow(r,'2025-01').slice(-3),[0,1,725]);
 assert.deepEqual(sixHubRow({...r,cancelled:1,operatedDelayMinutes:null},'2025-01').slice(-3),[1,1,725]);
 assert.throws(()=>sixHubRow(r,'2026-07'),/Six-hub/);
 assert.throws(()=>sixHubRow({...r,tokens:r.tokens.map(x=>x==='origin:LAX'?'origin:NUL':x)},'2025-01'),/Six-hub/);
 assert.throws(()=>sixHubRow({...r,rich:{scheduled_departure_minute:null}},'2025-01'),/Invalid/);
});
