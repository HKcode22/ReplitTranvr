import test from 'node:test';
import assert from 'node:assert/strict';
import {auditShadow6} from '../server/live/shadow-6h-audit.mjs';
import {canonical,sha256,HOUR} from '../server/live/util.mjs';
const T=Date.parse('2026-12-22T12:10:00Z'),asOf=T+12*HOUR;
function score(n=1,patch={}){
 const flight='WN'+(1000+n),departure=T+5.9*HOUR;
 return {schema:'travnr-shadow-6h-score-v1',evidenceVersion:'travnr-shadow-6h-artifact-v1',
  horizonHours:6,model:'candidate',modelArtifactSetSha256:'a'.repeat(64),independentlyQualified:false,promotionAllowed:false,
  flight,date:'2026-12-22',origin:'STL',dest:'DEN',flightKey:flight+'|STL|2026-12-22',
  identity:{flight,carrier:'WN',origin:'STL',dest:'DEN'},scoredAt:T,departure,scheduledArrival:departure+HOUR,hoursLeft:5.9,
  liveComplete:false,gaps:[],scoreStatus:'SCORED_RESEARCH_ONLY',abstain:false,p:{dot:.4,cancel:.2,material:.3},...patch};
}
function grade(s,patch={}){
 return {schema:'travnr-shadow-ui-grade-v1',evidenceVersion:s.evidenceVersion,horizonHours:6,
  model:s.model,modelArtifactSetSha256:s.modelArtifactSetSha256,scoreRecordSha256:sha256(canonical(s)),flightKey:s.flightKey,
  scoredAt:s.scoredAt,gradedAt:asOf,p:s.p,liveComplete:s.liveComplete,independentlyQualified:false,promotionAllowed:false,
  outcome:{dot:0,cancel:0,material:null},...patch};
}
test('shadow audit separates artifact cohorts and preserves unknown outcomes and ungraded denominator',()=>{
 const a=score(),b=score(2),c=score(3,{modelArtifactSetSha256:'b'.repeat(64)}),d=score(4,{scoreStatus:'ABSTAINED_RESEARCH_ONLY',abstain:true});
 const e=score(5,{scoreStatus:'INCOMPLETE_SOURCE_INPUTS',abstain:true,gaps:['missing']});delete e.p;
 const out=auditShadow6({scores:[a,b,c,d,e,a],grades:[grade(a),grade(a),grade(c,{outcome:{dot:1,cancel:1,material:1}})],asOf});
 assert.equal(out.duplicateScoreRecords,1);assert.equal(out.duplicateGradeRecords,1);
 assert.equal(out.byModel.length,2);assert.equal(out.pooledModelMetrics,null);
 const m=out.byModel[0];assert.equal(m.recordedFlights,4);assert.equal(m.graded,1);assert.equal(m.ungradedScored,1);
 assert.equal(m.incomplete,1);assert.equal(m.abstained,1);assert.equal(m.metrics.material,null);
 assert.equal(m.metrics.headCoverage.material.unknownLabel,1);assert.equal(m.metrics.cancel.count,1);
 assert.equal(out.totalEligibleFlights,null);assert.equal(out.promotionAllowed,false);
 assert.equal(JSON.stringify(out).includes(a.flightKey),false);
});
test('mismatched and contradictory score and grade receipts never become metrics',()=>{
 const a=score(),b=score(2),c=score(3),d=score(4),e=score(5);
 const out=auditShadow6({scores:[a,{...a,p:{dot:.8,cancel:.2,material:.3}},b,c,d,e],
  grades:[grade(a),grade(b),grade(b,{outcome:{dot:1,cancel:1,material:1}}),
   grade(c,{modelArtifactSetSha256:'b'.repeat(64)}),grade(d,{outcome:{dot:0,cancel:0,material:0}}),
   grade(e,{gradedAt:asOf+1}),{scoreRecordSha256:'c'.repeat(64)}],asOf});
 assert.equal(out.conflictingScoreFlights,1);assert.equal(out.conflictingGradeFlights,4);
 assert.equal(out.invalidGradeRecords,3);assert.equal(out.orphanGradeRecords,1);
 assert.equal(out.byModel[0].graded,0);assert.equal(out.byModel[0].metrics.cancel,null);
});
test('invalid or legacy rows stay unqualified; no future or missing clock',()=>{
 const a=score(),b=score(2,{evidenceVersion:undefined});
 const out=auditShadow6({scores:[a,b,{...a,modelArtifactSetSha256:undefined}],grades:[],asOf});
 assert.equal(out.invalidScoreRecords,2);assert.equal(out.conflictingScoreFlights,1);assert.equal(out.byModel.length,0);
 assert.throws(()=>auditShadow6({scores:[],grades:[]}),/REFUSED/);
});

test('raw score and grade dispositions reconcile even across rejected score groups',()=>{
 const a=score(),a2={...a,p:{dot:.9,cancel:.2,material:.3}},b=score(2),c=score(3),d=score(4),e=score(5,{scoreStatus:'ABSTAINED_RESEARCH_ONLY',abstain:true});
 const bad={...b,modelArtifactSetSha256:undefined};
 const scores=[a,a,a2,b,bad,c,c,d,e,null];
 const grades=[grade(a),grade(a),grade(a2),grade(b),grade(c),grade(c),grade(d),grade(d,{gradedAt:asOf+1}),grade(e),null,{scoreRecordSha256:'c'.repeat(64)}];
 const out=auditShadow6({scores,grades,asOf});
 assert.equal(out.invalidScoreRecords,2);assert.equal(out.rejectedValidScoreRecords,4);
 assert.equal(out.duplicateScoreRecords,1);assert.equal(out.admittedScoreRecords,3);
 assert.equal(out.quarantinedScoreConflictGradeRecords,4);assert.equal(out.conflictingValidGradeRecords,1);
 assert.equal(out.invalidGradeRecords,3);assert.equal(out.orphanGradeRecords,1);
 assert.equal(out.duplicateGradeRecords,1);assert.equal(out.admittedGradeRecords,1);
 assert.equal(out.scoreRecordsAccounted,scores.length);assert.equal(out.gradeRecordsAccounted,grades.length);
 assert.equal(out.byModel[0].metrics.cancel.count,1);
 assert.equal(JSON.stringify(out).includes(a.flightKey),false);
});
