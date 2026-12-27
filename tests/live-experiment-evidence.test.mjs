import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryStore,writeJson,appendJsonl} from '../server/live/store.mjs';
import {freeze,OFFICIAL_SHADOW_POLICY,OFFICIAL_SHADOW_ARTIFACT_SHA256,LIVE_UNKNOWN_INPUT_DEFAULTS} from '../server/live/scoring.mjs';
import {readExperimentEvidence,frozenShadowInputCoverage} from '../server/live/experiment-evidence.mjs';
const dep=Date.parse('2026-12-27T18:00:00Z'),at=dep+3600000;
const binding={policy:OFFICIAL_SHADOW_POLICY,artifactSetSha256:OFFICIAL_SHADOW_ARTIFACT_SHA256};
const score={dot:.7,cancel:.2,material:.4,abstain:false,outOfSupport:[]};
async function fixture(){
 const store=memoryStore();
 await writeJson(store,'experiment/state.json',{modelBinding:binding});
 const frozen=await freeze(store,{flightKey:'fictional-flight',horizon:2,scoredAt:dep-7200000,departure:dep,
 modelVersion:binding.policy,modelArtifactSetSha256:binding.artifactSetSha256,score,
 input:{origin:'STL',dest:'ORD',flight:'AA100',carrier:'AA'}});
 const grade={hash:frozen.hash,flightKey:frozen.flightKey,horizon:2,departure:dep,scoredAt:frozen.scoredAt,
 modelVersion:binding.policy,modelArtifactSetSha256:binding.artifactSetSha256,score,outcome:{dot:1,cancel:0,material:1},gradedAt:at};
 return {store,frozen,grade};
}
test('verified report joins actual frozen bytes, includes pending denominator and does not persist pointer repair',async()=>{
 const {store,frozen,grade}=await fixture();
 await appendJsonl(store,'grades/2026-12-27.jsonl',[grade]);
 await freeze(store,{flightKey:'pending-flight',horizon:2,scoredAt:dep-7200000,departure:dep,modelVersion:binding.policy,modelArtifactSetSha256:binding.artifactSetSha256,score,input:{origin:'STL',dest:'ORD',flight:'AA101',carrier:'AA'}});
 const prior=new Map(store.files);
 const r=await readExperimentEvidence(store,{at});
 assert.equal(r.evidence.chain.count,2);assert.equal(r.evidence.admittedGradeRecords,1);
 assert.equal(r.evidence.readOnlyRecoveredGradePointers,1);
 assert.equal(r.frozenOutcomeCoverage.byHorizon[2].frozenFlightHorizons,2);
 assert.equal(r.frozenOutcomeCoverage.byHorizon[2].pendingOutcome,1);
 assert.equal(r.summary.byHorizon[2].material.positives,1);
 assert.deepEqual(store.files,prior);assert.equal(r.customerReady,false);
});
test('orphan grades, mismatched scores, contradictory labels and stale cached summaries cannot contribute accuracy',async()=>{
 const {store,frozen,grade}=await fixture();
 await appendJsonl(store,'grades/2026-12-27.jsonl',[{...grade,hash:'e'.repeat(64)},{...grade,score:{...score,cancel:.9}}, {...grade,hash:null}]);
 await writeJson(store,'grades/summary.json',{gradedFlights:9999});
 const r=await readExperimentEvidence(store,{at});
 assert.equal(r.evidence.admittedGradeRecords,0);assert.equal(r.evidence.orphanGradeRecords,1);
 assert.equal(r.evidence.missingOrMalformedGradeHashRecords,1);
 assert.equal(r.summary.gradedFlights,0);
 const other=await fixture();
 await appendJsonl(other.store,'grades/2026-12-27.jsonl',[{...other.grade,outcome:{cancel:1,dot:0,material:1}}]);
 assert.equal((await readExperimentEvidence(other.store,{at})).evidence.admittedGradeRecords,0);
});
test('tampered frozen chain refuses report; mismatched experiment binding withholds pooled metrics',async()=>{
 const {store,frozen,grade}=await fixture();
 await appendJsonl(store,'grades/2026-12-27.jsonl',[grade]);
 await writeJson(store,'experiment/state.json',{modelBinding:{...binding,policy:'old-v2'}});
 const r=await readExperimentEvidence(store,{at});
 assert.equal(r.summary,null);assert.equal(r.calibration,null);
 const path='scores/2026-12-27.jsonl';
 await store.write(path,JSON.stringify({...frozen,score:{...score,cancel:.9}})+'\n');
 await assert.rejects(()=>readExperimentEvidence(store,{at}),/chain failed/);
});
test('empty new store reports no actual results and no writes',async()=>{
 const store=memoryStore(),r=await readExperimentEvidence(store,{at});
 assert.equal(r.evidence.chain.count,0);assert.equal(r.summary,null);
 assert.equal(store.files.size,0);
});

test('frozen input census preserves zeros and unknown, separates per-head explicit coverage and T24 scope',()=>{
 const a={horizon:2,flightKey:'fictional-a',score:{dot:.6,material:.4,cancel:.1,abstain:false},input:{extra:{z_in_turn:0,z_in_left:0,z_o_plan:null,z_d_plan:0}},
  coverageByHead:{cancel:{known:8,total:10,explicitInputKnown:5}}};
 const b={horizon:2,flightKey:'fictional-b',score:{dot:.1,material:.2,cancel:.3},input:{extra:{z_in_left:null,z_in_turn:NaN}}};
 const r=frozenShadowInputCoverage([a,b,{...a,horizon:24}]);
 const h=r.byHorizon[2];
 assert.equal(h.frozenRecords,2);assert.equal(h.distinctFlightKeyCount,2);
 assert.equal(h.numericalInbound.z_in_left.finiteNumericRecords,1);
 assert.equal(h.numericalInbound.z_in_turn.unknownOrNonNumericRecords,1);
 assert.equal(h.finitePlanValueRecords,1);
 assert.equal(h.advisorUnscoredRecords,1);
 assert.equal(h.allHeadCoverage.cancel.numericFeatureShare,.8);
 assert.equal(h.allHeadCoverage.cancel.explicitInputFeatureShare,.5);
 assert.equal(h.allHeadCoverage.cancel.missingOrInvalidCoverageRecords,1);
 assert.equal(r.byHorizon[24].numericalInbound,null);
 assert.equal(r.byHorizon[6].planFields.z_o_plan.finiteShare,null);
 assert.equal(r.sourceReceiptQualificationEstablished,false);
});

test('same artifact but changed input policy cannot silently pool; compare preserved scores against same known outcome',async()=>{
 const {store,grade}=await fixture();
 await appendJsonl(store,'grades/2026-12-27.jsonl',[grade]);
 const raw={dot:.9,cancel:.7,material:.8};
 const row=await freeze(store,{flightKey:'median-flight',horizon:2,scoredAt:dep-7200000,departure:dep,
  modelVersion:binding.policy,modelArtifactSetSha256:binding.artifactSetSha256,score,
  unknownInputPolicy:'parity-row-median-v1',defaultedInputs:['z_tail30_rate'],scoreWithoutDefaults:raw,
  input:{origin:'STL',dest:'ORD',flight:'AA101',carrier:'AA',extra:{z_tail30_rate:LIVE_UNKNOWN_INPUT_DEFAULTS.z_tail30_rate}}});
 await appendJsonl(store,'grades/2026-12-27.jsonl',[{...grade,hash:row.hash,flightKey:row.flightKey}]);
 const r=await readExperimentEvidence(store,{at});
 assert.equal(r.summary,null);assert.equal(r.calibration,null);assert.equal(r.frozenReviewCapacity,null);
 assert.equal(r.frozenInputPolicyComparison.mixedPolicy,true);
 const m=r.frozenInputPolicyComparison.partitions.find(p=>p.policy==='parity-row-median-v1');
 assert.equal(m.byHorizon[2].defaultedRecords,1);
 assert.equal(m.byHorizon[2].pairedOutcomeMetrics.cancel.matchedKnownOutcomes,1);
 assert.ok(Math.abs(m.byHorizon[2].pairedOutcomeMetrics.cancel.pairedBrierDifference+.45)<1e-10);
 assert.equal(m.byHorizon[2].pairedOutcomeMetrics.cancel.positives,0);
});
test('malformed claimed median record withholds pooled scores, not a real observation',async()=>{
 const {store,grade}=await fixture();
 const row=await freeze(store,{flightKey:'bad-policy',horizon:2,scoredAt:dep-7200000,departure:dep,
  modelVersion:binding.policy,modelArtifactSetSha256:binding.artifactSetSha256,score,
  unknownInputPolicy:'parity-row-median-v1',defaultedInputs:['z_tail30_rate'],scoreWithoutDefaults:score,
  input:{extra:{z_tail30_rate:999}}});
 await appendJsonl(store,'grades/2026-12-27.jsonl',[{...grade,hash:row.hash,flightKey:row.flightKey}]);
 const r=await readExperimentEvidence(store,{at});
 assert.equal(r.summary,null);
 assert.ok(r.frozenInputPolicyComparison.partitions.some(p=>p.policy==='UNKNOWN_OR_INVALID'&&p.summary===null));
});

test('imputation outcome effect on affected records is not diluted by unchanged records',async()=>{
 const {store,grade}=await fixture();
 const freezePolicy=async (flightKey,defaulted,raw)=>{
  const r=await freeze(store,{flightKey,horizon:2,scoredAt:dep-7200000,departure:dep,modelVersion:binding.policy,
    modelArtifactSetSha256:binding.artifactSetSha256,score,unknownInputPolicy:'parity-row-median-v1',
    defaultedInputs:defaulted,scoreWithoutDefaults:raw,input:{origin:'STL',dest:'ORD',flight:'AA101',carrier:'AA',
      extra:{z_tail30_rate:LIVE_UNKNOWN_INPUT_DEFAULTS.z_tail30_rate}}});
  await appendJsonl(store,'grades/2026-12-27.jsonl',[{...grade,hash:r.hash,flightKey:r.flightKey}]);
 };
 await freezePolicy('affected-one',['z_tail30_rate'],{dot:.9,cancel:.7,material:.8});
 await freezePolicy('unchanged-two',[],{dot:score.dot,cancel:score.cancel,material:score.material});
 const result=await readExperimentEvidence(store,{at});
 const h=result.frozenInputPolicyComparison.partitions.find(p=>p.policy==='parity-row-median-v1').byHorizon[2];
 assert.equal(h.defaultedRecords,1);
 assert.equal(h.pairedOutcomeMetrics.cancel.matchedKnownOutcomes,2);
 assert.equal(h.defaultedRecordsOnlyPairedOutcomeMetrics.cancel.matchedKnownOutcomes,1);
 assert.ok(Math.abs(h.defaultedRecordsOnlyPairedOutcomeMetrics.cancel.pairedBrierDifference-2*h.pairedOutcomeMetrics.cancel.pairedBrierDifference)<1e-12);
 assert.equal(h.defaultedRecordsProbabilityShift.cancel.changedProbabilityRecords,1);
 assert.ok(Math.abs(h.defaultedRecordsProbabilityShift.cancel.meanAbsoluteChange-Math.abs(score.cancel-.7))<1e-12);
 assert.equal(result.customerReady,false);
});
