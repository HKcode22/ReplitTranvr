import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pairedComparison} from '../server/ml/paired-comparison.mjs';
const fixture=JSON.parse(readFileSync(new URL('../examples/paired-synthetic.json',import.meta.url),'utf8'));
test('paired lead time does not impute missing competitor notice as a win',()=>{
 const r=pairedComparison(fixture.cases);
 assert.deepEqual(r.pairedLeadMinutes,{n:1,median:60,min:60,max:60});
 assert.equal(r.counts.unknownMonitoring,1);assert.equal(r.counts.incumbentOnly,1);
 assert.equal(r.counts.travnrOnly,1);assert.equal(r.counts.materialObserved,2);
 assert.equal(r.counts.materialTravnrNotice,1);assert.equal(r.counts.materialIncumbentNotice,2);
 assert.equal(r.counts.nonmaterialTravnrNotice,1);
 assert.deepEqual(r.matchedKnownOutcome,{
  bothMonitoringComplete:3,knownOutcomeBothComplete:3,materialCases:2,nonmaterialCases:1,
  travnrMaterialNotices:1,incumbentMaterialNotices:2,
  travnrNonmaterialNotices:1,incumbentNonmaterialNotices:0,
  travnrMaterialNoticeRate:.5,incumbentMaterialNoticeRate:1,
  travnrNonmaterialNoticeRate:1,incumbentNonmaterialNoticeRate:0
 });
 assert.throws(()=>pairedComparison([...fixture.cases,fixture.cases[0]]),/duplicate/);
 assert.throws(()=>pairedComparison([{...fixture.cases[0],travnr:{status:'COMPARABLE_NOTICE',noticeUtc:'2026-04-01T08:00:00Z'}}]),/outside/);
});
test('unknown monitoring and unknown outcomes cannot improve matched notice-rate denominators',()=>{
 const [a]=fixture.cases;
 const result=pairedComparison([
  {...a,caseId:'CASE-UNKNOWN-MON',outcome:'MATERIAL',incumbent:{status:'UNKNOWN_MONITORING',noticeUtc:null}},
  {...a,caseId:'CASE-UNKNOWN-OUTCOME',outcome:'UNKNOWN'},
  {...a,caseId:'CASE-KNOWN',outcome:'MATERIAL'}
 ]);
 assert.equal(result.counts.materialObserved,2);
 assert.equal(result.counts.unknownMonitoring,1);
 assert.equal(result.matchedKnownOutcome.bothMonitoringComplete,2);
 assert.equal(result.matchedKnownOutcome.knownOutcomeBothComplete,1);
 assert.equal(result.matchedKnownOutcome.materialCases,1);
 assert.equal(result.matchedKnownOutcome.travnrMaterialNoticeRate,1);
 assert.equal(result.matchedKnownOutcome.nonmaterialCases,0);
 assert.equal(result.matchedKnownOutcome.travnrNonmaterialNoticeRate,null);
});
test('comparison rejects private case or notice fields and noncanonical clocks',()=>{
 const [r]=fixture.cases;
 for(const bad of [
  {...r,passengerName:'not allowed'},
  {...r,pnr:'not allowed'},
  {...r,travnr:{...r.travnr,privateIdentifier:'not allowed'}},
  {...r,incumbent:{...r.incumbent,sourceToken:'not allowed'}},
  {...r,windowStartUtc:'2026-02-30T09:00:00Z'},
  {...r,windowStartUtc:'2026-04-01T09:00:00+00:00'},
  null
 ])assert.throws(()=>pairedComparison([bad]));
});
test('long paired samples calculate median and bounds without spreading huge arrays',()=>{
 const [r]=fixture.cases;
 const many=Array.from({length:130000},(_,i)=>({...r,caseId:'CASE-'+String(i).padStart(8,'0')}));
 const result=pairedComparison(many);
 assert.deepEqual(result.pairedLeadMinutes,{n:130000,median:60,min:60,max:60});
 assert.equal(result.matchedKnownOutcome.materialCases,130000);
});

test('paired discordance and missing-monitoring bounds cannot turn unknown into a win',()=>{
 const [a]=fixture.cases;
 const yes=a.travnr,no={status:'NO_NOTICE_COMPLETE_MONITORING',noticeUtc:null},
  unknown={status:'UNKNOWN_MONITORING',noticeUtc:null};
 const row=(n,outcome,travnr,incumbent)=>({...a,caseId:'CASE-BND-'+n,outcome,travnr,incumbent});
 const r=pairedComparison([row(1,'MATERIAL',yes,no),row(2,'MATERIAL',no,yes),
  row(3,'MATERIAL',yes,unknown),row(4,'MATERIAL',unknown,unknown),
  row(5,'NOT_MATERIAL',no,yes),row(6,'UNKNOWN',yes,no)]);
 const m=r.pairedOutcomeNoticeContrast.byOutcome.MATERIAL;
 assert.equal(m.knownOutcomes,4);assert.equal(m.bothComplete,2);
 assert.equal(m.travnrOnly,1);assert.equal(m.incumbentOnly,1);
 assert.equal(m.unknownMonitoring,2);assert.equal(m.completePairNoticeRateDifference,0);
 assert.deepEqual(m.allKnownOutcomeNoticeRateDifferenceBounds,{lower:-.25,upper:.5});
 const n=r.pairedOutcomeNoticeContrast.byOutcome.NOT_MATERIAL;
 assert.deepEqual(n.allKnownOutcomeNoticeRateDifferenceBounds,{lower:-1,upper:-1});
 const only=pairedComparison([row(7,'UNKNOWN',yes,no)]).pairedOutcomeNoticeContrast.byOutcome.MATERIAL;
 assert.deepEqual(only.allKnownOutcomeNoticeRateDifferenceBounds,{lower:null,upper:null});
 assert.equal(only.completePairNoticeRateDifference,null);
});
