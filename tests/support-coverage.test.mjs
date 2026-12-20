import test from 'node:test';
import assert from 'node:assert/strict';
import {auditFamilyDevelopmentSupport,auditAllFamilyScheduleSupport,allSixTrainSupportEligibility} from '../server/ml/support-coverage.mjs';
const make=(id,date,y,carrier='AA',origin='STL',dest='BOS')=>({
 identity:id,flightDate:date,label:y,
 tokens:['carrier:'+carrier,'origin:'+origin,'dest:'+dest,
  'route:'+origin+'-'+dest,'month:3','dow:4','hour:6','hourbin:1','distancebin:4']});
const support=()=>({carrier:{AA:100},origin:{STL:100},dest:{BOS:100},route:{'STL-BOS':100}});
const minimum={carrier:50,origin:25,dest:25,route:10};
const weights=Array(8192).fill(0);
test('per-head support abstentions do not become low-risk predictions or get counted as scored',()=>{
 const rows=[make('a','2024-03-04',1),make('b','2024-03-04',0),
  make('c','2024-03-05',1,'DL','STL','BOS')];
 const x=auditFamilyDevelopmentSupport(rows,weights,support(),minimum,{trainPrevalence:0.2});
 assert.equal(x.eligibleLabeledRows,3);assert.equal(x.supportQualifiedRows,2);
 assert.equal(x.abstainedRows,1);assert.equal(x.missingSupportByDimension.carrier,1);
 assert.equal(x.supportedRowsModelBrier,.25);
 assert.ok(Math.abs(x.supportedRowsTrainConstantBrier-.34)<1e-12);
 assert.equal(x.supportQualifiedFraction,2/3);
 assert.equal(x.abstentionNeverImputedAsLowRisk,true);
 assert.equal(x.customerReady,false);
});
test('no support means no meaningful supported Brier rather than an invented zero',()=>{
 const rows=[make('a','2024-03-04',1,'DL','LAX','SFO')];
 const a=auditFamilyDevelopmentSupport(rows,weights,support(),minimum,{trainPrevalence:.2});
 assert.equal(a.supportQualifiedRows,0);
 assert.equal(a.supportedRowsModelBrier,null);
 assert.equal(a.supportedRowsTrainConstantBrier,null);
 assert.equal(a.abstainedRows,1);
});
test('full six-head schedule coverage makes no claims about outcome availability',()=>{
 const rows=[make('a','2024-03-04',1),make('b','2024-03-05',null),
  make('c','2024-03-06',0,'DL','STL','BOS')];
 const names=['cancellation','operated_15','operated_30','operated_60','operated_120','material_60'];
 const s=Object.fromEntries(names.map(n=>[n,support()]));
 s.operated_120.route['STL-BOS']=2;
 const x=auditAllFamilyScheduleSupport(rows,support(),s,minimum,names);
 assert.equal(x.scheduledDevelopmentRows,3);
 assert.equal(x.allSixSupportQualifiedRows,0);
 assert.equal(x.sixFamilyScoreAbstentions,3);
 assert.equal(x.perHeadTrainingSupportAbstentions.operated_120,3);
 assert.equal(x.noOutcomeFieldsInspected,true);
 assert.equal(x.customerReady,false);
 s.operated_120.route['STL-BOS']=100;
 const y=auditAllFamilyScheduleSupport(rows,support(),s,minimum,names);
 assert.equal(y.allSixSupportQualifiedRows,2);
 assert.equal(y.sixFamilyScoreAbstentions,1);
});
test('duplicate identities, invalid known binary labels or malformed training counts fail closed',()=>{
 const a=make('a','2024-03-04',1);
 assert.throws(()=>auditFamilyDevelopmentSupport([a,a],weights,support(),minimum,
  {trainPrevalence:.2}),/unique labeled/);
 assert.throws(()=>auditFamilyDevelopmentSupport([{...a,label:null}],weights,
  support(),minimum,{trainPrevalence:.2}),/unique labeled/);
 const s=support();s.carrier.AA=-1;
 assert.throws(()=>auditFamilyDevelopmentSupport([a],weights,s,minimum,
  {trainPrevalence:.2}),/Malformed nonnegative/);
 assert.throws(()=>auditFamilyDevelopmentSupport([a],weights,support(),
  {...minimum,origin:0},{trainPrevalence:.2}),/Incomplete fitted/);
});

test('coverage bottlenecks count global and head-specific misses once per schedule dimension and preserve daily denominators',()=>{
 const names=['cancellation','operated_15','operated_30','operated_60','operated_120','material_60'];
 const g=support(),s=Object.fromEntries(names.map(n=>[n,support()]));
 s.operated_120.route['STL-BOS']=2;
 const rows=[make('a','2024-03-04',1),make('b','2024-03-04',null),
  make('c','2024-03-05',0,'DL')];
 const result=auditAllFamilyScheduleSupport(rows,g,s,minimum,names);
 const b=result.supportBottlenecks;
 assert.equal(b.globalMissingByDimension.carrier,1);
 assert.equal(b.perHeadMissingByDimension.operated_120.route,3);
 assert.equal(b.perHeadMissingByDimension.cancellation.route,0);
 assert.equal(b.anyMissingByDimension.route,3);
 assert.equal(b.anyMissingByDimension.carrier,1);
 assert.equal(b.soleMissingDimension.route,2);
 assert.equal(b.soleMissingDimension.carrier,0);
 assert.deepEqual(b.byServiceDay,[
  {flightDate:'2024-03-04',scheduledRows:2,qualifiedRows:0,abstainedRows:2},
  {flightDate:'2024-03-05',scheduledRows:1,qualifiedRows:0,abstainedRows:1}
 ]);
 const changed=rows.map(r=>({...r,label:r.label===1?0:1}));
 assert.deepEqual(auditAllFamilyScheduleSupport(changed,g,s,minimum,names),result);
 assert.equal(b.soleDimensionDoesNotAuthorizeLowerSupport,true);
 assert.equal(result.customerReady,false);
});
test('support census rejects invented six-head identities and normalized invalid civil dates',()=>{
 const names=['cancellation','operated_15','operated_30','operated_60','operated_120','material_60'];
 const row=make('a','2024-03-04',1),g=support();
 const invalidNames=[...names.slice(0,5),'invented_material'];
 const wrong=Object.fromEntries(invalidNames.map(n=>[n,support()]));
 assert.throws(()=>auditAllFamilyScheduleSupport([row],g,wrong,minimum,invalidNames),/Six-head/);
 assert.throws(()=>allSixTrainSupportEligibility(row.tokens,g,wrong,minimum,invalidNames),/All six/);
 const s=Object.fromEntries(names.map(n=>[n,support()]));
 const invalid={...row,flightDate:'2024-02-30'};
 assert.throws(()=>auditAllFamilyScheduleSupport([invalid],g,s,minimum,names),/Unique scheduled/);
 assert.throws(()=>auditFamilyDevelopmentSupport([invalid],weights,g,minimum,{trainPrevalence:.2}),/unique labeled/);
});
