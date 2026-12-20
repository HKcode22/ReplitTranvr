import test from 'node:test';
import assert from 'node:assert/strict';
import {severityRow,MONTHS,makeSeverityManifest} from '../scripts/export-weather-severity.mjs';
const row={identity:'leg',flightDate:'2025-01-02',tokens:['carrier:AA','origin:STL','dest:BOS','route:STL-BOS','month:1','dow:4','hour:6','hourbin:1','distancebin:4'],cancelled:0,operatedDelayMinutes:-7,rich:{scheduled_departure_minute:370}};
test('conditional minutes retain negative delays and never impute cancellation or unknown',()=>{
 assert.equal(severityRow(row,'2025-01').at(-1),-7);
 for(const r of [{...row,cancelled:1},{...row,cancelled:null},{...row,operatedDelayMinutes:null},{...row,operatedDelayMinutes:9999}])assert.equal(severityRow(r,'2025-01').at(-1),'');
 assert.equal(severityRow({...row,operatedDelayMinutes:0},'2025-01').at(-1),0);
 assert.throws(()=>severityRow({...row,rich:{}},'2025-01'),/local minute/);
 assert.ok(!MONTHS.includes('2024-04')&&!MONTHS.includes('2026-07'));
});

test('full seasonal export manifest uses correct MONTHS and reconciles every source month',()=>{
 const sources=MONTHS.map((month,i)=>({month,airportRows:i+1,sha256:'b'.repeat(64)}));
 const parts={train:10,calibration:18,comparison:27};
 // Four 2025 months total 1+2+3+4=10, three calibration 5+6+7=18,
 // three comparison 8+9+10=27. Protect all other months.
 const args={sources,parts,codeSha:'a'.repeat(40),exportSha256:'c'.repeat(64)};
 const m=makeSeverityManifest(args);
 assert.deepEqual(m.months,MONTHS);
 assert.equal(m.receiptVerified,false);
 assert.equal(m.holdoutExported,false);
 assert.equal(m.status,'RETROSPECTIVE_SEVERITY_RESEARCH_ONLY');
 assert.throws(()=>makeSeverityManifest({...args,sources:sources.slice(1)}),/MANIFEST_REFUSED/);
 assert.throws(()=>makeSeverityManifest({...args,parts:{...parts,comparison:0}}),/MANIFEST_REFUSED/);
 assert.throws(()=>makeSeverityManifest({...args,codeSha:'bad'}),/MANIFEST_REFUSED/);
});
