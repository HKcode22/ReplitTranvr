import test from 'node:test';
import assert from 'node:assert/strict';
import {exportFamilyDevelopmentRow} from '../scripts/export-family-cohort.mjs';
import {normalizeFlight} from '../server/ml/model.mjs';
import {FAMILY_NAMES,FAMILY_SCHEMA} from '../server/ml/family-training.mjs';
const raw={FlightDate:'2024-01-15',Reporting_Airline:'AA',
 Flight_Number_Reporting_Airline:'55',Origin:'STL',Dest:'BOS',
 CRSDepTime:'0615',Cancelled:'0',DepDel15:'0',DepDelay:'0'};
const sample=normalizeFlight(raw);
test('candidate training export contains only schedule and observed-label families',()=>{
 const a=exportFamilyDevelopmentRow(sample,'train');
 assert.deepEqual(Object.keys(a).sort(),['date','fields','identity','labels','split'].sort());
 assert.equal(a.split,'train');
 assert.equal(a.labels.cancellation,0);
 assert.equal(a.labels.material_60,0);
 assert.deepEqual(Object.keys(a.fields).sort(),
  ['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'].sort());
 assert.equal('nodeReference' in a,false);
});
test('Python research export cannot serialize protected cohorts or extra outcome columns',()=>{
 assert.throws(()=>exportFamilyDevelopmentRow(sample,'sealed'),/Protected/);
 assert.throws(()=>exportFamilyDevelopmentRow(sample,'test'),/Protected/);
 assert.throws(()=>exportFamilyDevelopmentRow({...sample,tokens:[...sample.tokens,'Tail_Number:N9']},'train'),/nine-token/);
 const model={schema:FAMILY_SCHEMA,featureVariant:'BASELINE_9',
  holdoutEvaluated:false,customerReady:false,
  fitted:Object.fromEntries(FAMILY_NAMES.map(k=>[k,{weights:Array(8192).fill(0)}]))};
 const dev=exportFamilyDevelopmentRow(sample,'comparison',model);
 assert.deepEqual(Object.keys(dev.nodeReference).sort(),[...FAMILY_NAMES].sort());
 assert.ok(Object.values(dev.nodeReference).every(v=>v===.5));
});

test('external model transfer cannot accidentally unseal April or accept a changed future month',()=>{
 const may=normalizeFlight({...raw,FlightDate:'2024-05-11'});
 const ok=exportFamilyDevelopmentRow(may,'temporal_transfer');
 assert.equal(ok.split,'temporal_transfer');
 assert.equal('nodeReference' in ok,false);
 assert.throws(()=>exportFamilyDevelopmentRow(normalizeFlight({...raw,FlightDate:'2024-04-11'}),'temporal_transfer'),/April SEALED/);
 assert.throws(()=>exportFamilyDevelopmentRow(normalizeFlight({...raw,FlightDate:'2024-07-11'}),'temporal_transfer'),/April SEALED/);
});
