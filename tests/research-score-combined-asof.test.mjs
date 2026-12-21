import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {loadCombined} from '../server/ml/combined/combined-model.mjs';
import {researchScoreCombinedAsOf} from '../scripts/research-score-combined-asof.mjs';
const model=loadCombined(resolve(fileURLToPath(new URL('../models/combined/v2/',import.meta.url))));
const input={carrier:'AA',flight:'AA100',origin:'ORD',dest:'LAX',date:'2026-12-20',
 depMin:1200,distanceMiles:1750,
 extra:{z_o_gs:1,z_tail30_rate:.25,z_o_nws_wind:3}};
const valid=(time='2026-12-20T21:00:00Z')=>({
 originalSha256:'b'.repeat(64),observedAtUtc:time,publishedAtUtc:time,
 receivedAtUtc:time,durableAtUtc:time,
 validFromUtc:null,validToUtc:null,rightsScope:'RESEARCH_ONLY'});
const cfg={scheduledDepartureUtc:'2026-12-21T02:00:00Z',horizonMinutes:120};
test('genuine 9-head frozen model scored only as research with original schedule envelope',()=>{
 const p={schedule:valid(),'extra.z_o_gs':valid(),
  'extra.z_tail30_rate':valid()};
 const r=researchScoreCombinedAsOf(model,input,p,cfg);
 assert.equal(r.status,'SOURCE_CLOCK_GATED_RESEARCH_SCORE_ONLY');
 assert.equal(r.customerReady,false);
 assert.equal(r.qualifiedLivePrediction,false);
 assert.equal(r.sourceProvenanceIndependentlyVerified,false);
 assert.ok(r.includedInputPaths.includes('extra.z_o_gs'));
 assert.ok(r.includedInputPaths.includes('extra.z_tail30_rate'));
 assert.ok(r.maskedInputPaths.some(x=>x.path==='extra.z_o_nws_wind'&&
    x.reason==='NO_ORIGINAL_SOURCE_PROOF'));
 assert.ok([r.score.dot,r.score.cancel,r.score.material].every(p=>p>=0&&p<=1));
 assert.equal(r.score.horizonHours,2);
});
test('actual v2 2h/6h model with future or unproven aircraft facts abstains rather than inventing a calibrated forecast',()=>{
 const future={schedule:valid(),'extra.z_o_gs':valid(),
   'extra.z_tail30_rate':valid('2026-12-21T00:01:00Z')};
 const a=researchScoreCombinedAsOf(model,input,future,cfg);
 assert.equal(a.status,'CRITICAL_AIRCRAFT_PROVENANCE_MISSING_RESEARCH_ABSTAIN');
 assert.equal(a.noModelScore,true);
 assert.equal(a.rejectedAircraftFeaturePaths[0].reason,'NOT_DURABLE_BY_ISSUE_CUTOFF');
 const b=researchScoreCombinedAsOf(model,{...input,extra:{z_o_gs:1}},
  {schedule:valid('2026-12-20T19:00:00Z'),
    'extra.z_o_gs':valid('2026-12-20T19:00:00Z')},
  {...cfg,horizonMinutes:360});
 assert.equal(b.status,'CRITICAL_AIRCRAFT_PROVENANCE_MISSING_RESEARCH_ABSTAIN');
 assert.equal(b.noModelScore,true);
});
test('unproven final BTS schedule and untrained genuine T90 cannot claim prediction',()=>{
 const a=researchScoreCombinedAsOf(model,input,{},cfg);
 assert.equal(a.status,'NO_QUALIFIED_ORIGINAL_SCHEDULE_AT_ISSUE');
 assert.equal(a.noModelScore,true);
 const b=researchScoreCombinedAsOf(model,input,{schedule:valid()},{...cfg,horizonMinutes:90});
 assert.equal(b.status,'UNTRAINED_INDEPENDENT_HORIZON');
 assert.equal(b.noModelScore,true);
});
test('explicit bad original chrono/rights/forged forecast validity/PII refuse',()=>{
 assert.throws(()=>researchScoreCombinedAsOf(model,input,
  {schedule:{...valid(),observedAtUtc:'2026-12-20T22:00:00Z'}},cfg),/chronology/);
 assert.throws(()=>researchScoreCombinedAsOf(model,input,
  {schedule:{...valid(),rightsScope:'PAID_PROVIDER_FOR_LIVE'}},cfg),/research-only rights/);
 const late=researchScoreCombinedAsOf(model,input,
  {schedule:{...valid(),validFromUtc:'2026-12-21T04:00:00Z',
  validToUtc:'2026-12-21T08:00:00Z'}},cfg);
 assert.equal(late.noModelScore,true);
 assert.throws(()=>researchScoreCombinedAsOf(model,{...input,PNR:'secret'},
  {schedule:valid()},cfg),/allowlisted inputs/);
});
