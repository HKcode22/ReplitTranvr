import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCombined} from '../server/ml/combined/combined-model.mjs';
import {researchScoreCombinedAsOf} from '../scripts/research-score-combined-asof.mjs';
const dir=resolve(fileURLToPath(new URL('../models/combined/v3/',import.meta.url)));
const model=loadCombined(dir);
const input={carrier:'AA',flight:'AA100',origin:'ORD',dest:'LAX',
 date:'2026-12-20',depMin:1200,distanceMiles:1750,
 extra:{z_in_turn:42,z_in_left:0,z_in_late_vs_turn:-42,z_in_overdue:0,
        z_in_o_gdp:1,z_in_o_nws_winter:2}};
const valid=(time='2026-12-20T19:00:00Z')=>({
 originalSha256:'b'.repeat(64),observedAtUtc:time,publishedAtUtc:time,
 receivedAtUtc:time,durableAtUtc:time,
 validFromUtc:null,validToUtc:null,rightsScope:'RESEARCH_ONLY'
});
const config={scheduledDepartureUtc:'2026-12-21T02:00:00Z',horizonMinutes:120};
const witnesses=()=>({
 schedule:valid(),operatingTailAssignment:valid(),
 'extra.z_in_turn':valid(),'extra.z_in_left':valid(),
 'extra.z_in_late_vs_turn':valid(),'extra.z_in_overdue':valid(),
 'extra.z_in_o_gdp':valid(),'extra.z_in_o_nws_winter':valid()
});
test('v3 T2 never yields a numerical research score with only a final BTS tail',()=>{
 const result=researchScoreCombinedAsOf(model,input,{schedule:valid()},config);
 assert.equal(result.status,'V3_ORIGINAL_OPERATING_TAIL_ASSIGNMENT_NOT_EVIDENCED');
 assert.equal(result.noModelScore,true);
 assert.equal(result.customerReady,false);
});
test('v3 T2 original source assignment after horizon cutoff is NOT prediction-time tail',()=>{
 const proof={...witnesses(),operatingTailAssignment:valid('2026-12-21T00:00:01Z')};
 const r=researchScoreCombinedAsOf(model,input,proof,config);
 assert.equal(r.status,'V3_ORIGINAL_OPERATING_TAIL_ASSIGNMENT_NOT_EVIDENCED');
 assert.equal(r.reason,'NOT_DURABLE_BY_ISSUE_CUTOFF');
 assert.equal(r.noModelScore,true);
});
test('new v3 T2 and T6 have explicit inbound source-clock self-declared research-only scoring',()=>{
 const p=witnesses();
 for(const h of [120,360]){
  const r=researchScoreCombinedAsOf(model,input,p,{...config,horizonMinutes:h});
  assert.equal(r.status,'SOURCE_CLOCK_GATED_RESEARCH_SCORE_ONLY');
  assert.equal(r.noOriginalUnqualifiedSourceUsedAsIfKnown,true);
  assert.equal(r.customerReady,false);
  assert.equal(r.qualifiedLivePrediction,false);
  assert.equal(r.sourceProvenanceIndependentlyVerified,false);
  assert.ok(r.includedInputPaths.includes('extra.z_in_left'));
  assert.ok(r.includedInputPaths.includes('extra.z_in_o_gdp'));
  assert.ok([r.score.dot,r.score.cancel,r.score.material].every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  assert.equal(r.score.horizonHours,h/60);
 }
});
test('new v3 2h unverified or late inbound operating status never silently scores as a genuine forecast',()=>{
 const missing=witnesses();delete missing['extra.z_in_left'];
 const a=researchScoreCombinedAsOf(model,input,missing,config);
 assert.equal(a.status,'CRITICAL_AIRCRAFT_PROVENANCE_MISSING_RESEARCH_ABSTAIN');
 assert.equal(a.noModelScore,true);
 const b=researchScoreCombinedAsOf(model,{...input,extra:{z_in_turn:42,z_in_left:0}},
  {schedule:valid(),operatingTailAssignment:valid(),
   'extra.z_in_turn':valid(),'extra.z_in_left':valid()},config);
 assert.equal(b.status,'V3_INBOUND_ORIGINAL_STATUS_OR_CLOCK_NOT_QUALIFIED');
 assert.equal(b.noModelScore,true);
 assert.ok(b.missingCoreInboundPaths.includes('extra.z_in_late_vs_turn'));
});
test('v3 no contradictory observed departure and overdue status, or material head implied by model accuracy',()=>{
 const contradicted={...input,extra:{...input.extra,z_in_depdelay:40}};
 const proof={...witnesses(),'extra.z_in_depdelay':valid()};
 const r=researchScoreCombinedAsOf(model,contradicted,proof,config);
 assert.equal(r.status,'V3_INBOUND_ORIGINAL_STATUS_OR_CLOCK_NOT_QUALIFIED');
 assert.equal(r.inconsistentDepartedAndOverdueState,true);
 assert.equal(r.noModelScore,true);
});
test('24h v3 uses the original v2 model, and 90min remains genuinely untrained',()=>{
 const old=researchScoreCombinedAsOf(model,{...input,extra:{}},
   {schedule:valid('2026-12-19T19:00:00Z')},{...config,horizonMinutes:1440});
 assert.equal(old.status,'SOURCE_CLOCK_GATED_RESEARCH_SCORE_ONLY');
 assert.equal(old.score.horizonHours,24);
 assert.equal(old.customerReady,false);
 const untrained=researchScoreCombinedAsOf(model,input,witnesses(),
   {...config,horizonMinutes:90});
 assert.equal(untrained.status,'UNTRAINED_INDEPENDENT_HORIZON');
 assert.equal(untrained.noModelScore,true);
});

test('v3 predecessor-derived values must satisfy observed delay arithmetic',()=>{
 const mismatch={...input,extra:{...input.extra,z_in_late_vs_turn:99}};
 const a=researchScoreCombinedAsOf(model,mismatch,witnesses(),config);
 assert.equal(a.status,'V3_INBOUND_ORIGINAL_STATUS_OR_CLOCK_NOT_QUALIFIED');
 assert.equal(a.inboundDerivedArithmeticMismatch,true);
 assert.equal(a.noModelScore,true);
 const neg={...input,extra:{...input.extra,z_in_overdue:-4}};
 const b=researchScoreCombinedAsOf(model,neg,witnesses(),config);
 assert.equal(b.inconsistentDepartedAndOverdueState,true);
 assert.equal(b.noModelScore,true);
 const partial={...input,extra:{...input.extra,z_in_left:0.5}};
 const c=researchScoreCombinedAsOf(model,partial,witnesses(),config);
 assert.equal(c.inboundStateNotBinary,true);
 assert.equal(c.noModelScore,true);
});
test('v3 departed inbound needs original departure delay and no stale overdue flag',()=>{
 const departed={...input,extra:{...input.extra,z_in_left:1,z_in_depdelay:12,z_in_late_vs_turn:-30}};
 delete departed.extra.z_in_overdue;
 const p=witnesses();delete p['extra.z_in_overdue'];
 p['extra.z_in_depdelay']=valid();
 const permitted=researchScoreCombinedAsOf(model,departed,p,config);
 assert.equal(permitted.status,'SOURCE_CLOCK_GATED_RESEARCH_SCORE_ONLY');
 assert.equal(permitted.customerReady,false);
 const absent={...departed,extra:{...departed.extra}};
 delete absent.extra.z_in_depdelay;
 const withheld=researchScoreCombinedAsOf(model,absent,p,config);
 assert.equal(withheld.status,'V3_INBOUND_ORIGINAL_STATUS_OR_CLOCK_NOT_QUALIFIED');
 assert.equal(withheld.noModelScore,true);
 const stale={...input,extra:{...input.extra,z_in_left:1,z_in_depdelay:12,z_in_late_vs_turn:-30}};
 const contradictory=researchScoreCombinedAsOf(model,stale,
    {...witnesses(),'extra.z_in_depdelay':valid()},config);
 assert.equal(contradictory.inconsistentDepartedAndOverdueState,true);
 assert.equal(contradictory.noModelScore,true);
});
test('absent optional predecessor FAA/NWS original receipts mask, not block core inbound',()=>{
 const p=witnesses();
 delete p['extra.z_in_o_gdp'];delete p['extra.z_in_o_nws_winter'];
 const r=researchScoreCombinedAsOf(model,input,p,config);
 assert.equal(r.status,'SOURCE_CLOCK_GATED_RESEARCH_SCORE_ONLY');
 assert.ok(r.maskedInputPaths.some(x=>x.path==='extra.z_in_o_gdp'&&
    x.reason==='NO_ORIGINAL_SOURCE_PROOF'));
 assert.ok(r.maskedInputPaths.some(x=>x.path==='extra.z_in_o_nws_winter'));
 assert.ok(!r.includedInputPaths.includes('extra.z_in_o_gdp'));
 assert.equal(r.customerReady,false);
});
