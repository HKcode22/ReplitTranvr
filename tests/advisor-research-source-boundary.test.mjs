import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAlert,deliveries,emailText,reasons,suggestedCause,researchOnlyAdvisorCard,advisorModelInputEvidence} from '../server/live/alerts.mjs';
const leg={key:'fake-leg',flight:'EX123',carrier:'EX',marketing:'EX',
 origin:'STL',dest:'ATL',schedDep:Date.parse('2026-12-23T20:00:00Z')};
const base={dot:.2,material:.1,cancel:.02,horizonHours:6};
const alert=(score=base,input=null)=>buildAlert({trip:null,flightIndex:0,leg,
 score,input,scoredAt:Date.parse('2026-12-23T14:00:00Z')});

test('NORMAL with unqualified source data never says no action is required',()=>{
 const s={...base,coverageByHead:Object.fromEntries(['dot','material','cancel'].map(k=>[
 k,{share:1,explicitInputShare:.95,implicitDefaultNames:['inbound_bucket']}]))};
 const a=alert(s);
 assert.equal(a.level,'normal');assert.equal(a.lowData,true);
 assert.ok(a.actions.some(t=>/verify current airline status manually/i.test(t)));
 assert.ok(!a.actions.includes('No action needed now.'));
 assert.equal(a.researchOnly,true);
 assert.equal(a.qualifiedLivePrediction,false);
});
test('ALERT_EMAIL_MODE send cannot dispatch unqualified historical probability',()=>{
 const a=alert({...base,dot:.9,material:.6,cancel:.3});
 assert.equal(a.level,'act');
 const d=deliveries(null,a,{mode:'send',now:100000});
 assert.deepEqual(d.map(x=>[x.channel,x.send]),[['screen',undefined],['email',false]]);
 assert.match(d[1].heldReason,/NO_SOURCE_OR_PARTNER_RIGHTS/);
 assert.match(emailText(a).text,/Historical research only/);
 assert.equal(deliveries({level:'act',emailedAt:99999},a,{mode:'send',now:100000}).length,1);
});
test('FAA weather and predecessor facts are suggestions, not confirmed operational data',()=>{
 const input={origin:'STL',dest:'ATL',inboundBucket:'prev_cancelled',
  extra:{z_o_gs:1,z_o_nws_winter:3},weather:{wxfo:{ts:true}},counts:{}};
 const a=alert({...base,dot:.9,material:.6,cancel:.2},input);
 assert.ok(a.reasons.some(x=>x.includes('winter weather')));
 assert.ok(a.reasons.every(x=>x.startsWith('Unverified historical source: ')));
 assert.ok(a.reasons.every(x=>x.includes('Confirm with current airline')));
 assert.ok(!a.reasons.some(x=>x.startsWith('FAA ground stop in effect')));
 assert.equal(suggestedCause(input),'weather');
 assert.equal(a.rulesCheck,null);
});
test('invalid denominator or predecessor minutes cannot create NaN reason or false fact',()=>{
 const input={origin:'STL',dest:'ATL',inboundBucket:'left_60_120',inboundDelayMin:NaN,
  counts:{o_today:{n:20,bad:21}},extra:{z_o_gs:'1'}};
 assert.deepEqual(reasons(input),[]);
 assert.deepEqual(reasons({...input,counts:{o_today:{n:20}},inboundDelayMin:Infinity}),[]);
 const ok=reasons({...input,inboundDelayMin:72,counts:{o_today:{n:20,bad:8}},extra:{}});
 assert.ok(ok.some(x=>x.includes('72 minutes')));
 assert.ok(ok.some(x=>x.includes('40%')));
 assert.ok(!JSON.stringify(ok).includes('NaN'));
});

// The difference between research signals and *actual ticket-policy facts*
// must hold across freshly built cards and previously stored older cards.
test('unverified research weather/FAA source cannot prefill a ticket or waiver policy cause',()=>{
 const trip={id:'synthetic-private-test',flights:[{carrier:'EX',flightNumber:'123'}]};
 for(const input of [
   {origin:'STL',dest:'ATL',extra:{z_o_gs:1},weather:{}},
   {origin:'STL',dest:'ATL',extra:{z_o_nws_winter:3},weather:{wxfo:{ts:1}}},
   {origin:'STL',dest:'ATL',inboundBucket:'prev_cancelled',extra:{},weather:{}},
 ]) {
   const a=buildAlert({trip,leg,flightIndex:0,input,scoredAt:0,
      score:{dot:.85,material:.55,cancel:.3,horizonHours:6}});
   assert.equal(a.rulesCheck.check.disruption.status,'predicted');
   assert.equal(a.rulesCheck.check.disruption.kind,'predicted_disruption');
   assert.equal(a.rulesCheck.check.disruption.cause,'unknown');
   assert.match(a.rulesCheck.causeNote,/Cause is UNKNOWN for policy checking/);
   assert.equal(a.qualifiedLivePrediction,false);
   assert.equal(a.partnerOutboundApproved,false);
 }
});

test('older cached cards with claimed airline confirmation or controllable cause are sanitized on read',()=>{
 const cached={id:'fake',level:'act',headline:'old model result',
  qualifiedLivePrediction:true,sourceReceiptsIndependentlyVerified:true,
  rulesCheck:{tripId:'fictional-trip',check:{affectedFlight:2,
   disruption:{kind:'cancellation',status:'confirmed',
    cause:'airline_controllable'},
   ticket:{issueDate:'fake'},bypass:'should never travel to engine'},
   causeNote:'FAA stop verified'}};
 const old=JSON.stringify(cached);
 const safe=researchOnlyAdvisorCard(cached);
 assert.equal(JSON.stringify(cached),old,'pure sanitizer never rewrites original evidence');
 assert.equal(safe.level,'act');
 assert.equal(safe.headline,cached.headline);
 assert.equal(safe.rulesCheck.tripId,'fictional-trip');
 assert.deepEqual(safe.rulesCheck.check,{affectedFlight:2,disruption:{
   kind:'predicted_disruption',status:'predicted',cause:'unknown'}});
 assert.equal(safe.researchOnly,true);
 assert.equal(safe.qualifiedLivePrediction,false);
 assert.equal(safe.sourceReceiptsIndependentlyVerified,false);
 assert.equal(safe.partnerOutboundApproved,false);
 assert.deepEqual(researchOnlyAdvisorCard(safe),safe,'idempotent even for prior cached artifacts');
});

test('advisor refuses malformed stored policy handoff and does not infer missing evidence',()=>{
 for(const card of [{id:'old',rulesCheck:{check:null}},
    {id:'older',rulesCheck:{tripId:'old'}},
    {id:'broken',rulesCheck:false}, {id:'missing'}]){
   assert.equal(researchOnlyAdvisorCard(card).rulesCheck,null);
 }
 assert.throws(()=>researchOnlyAdvisorCard(null),/PILOT_ADVISOR_CARD_INVALID/);
});

import {advisorScheduleBinding,matchesAdvisorSchedule} from '../server/booking/advisor-schedule-binding.mjs';
test('advisor alert binds full ordered itinerary and selected index; revised trips and legacy alerts cannot hand off',()=>{
 const f={carrier:'EX',flightNumber:'123',date:'2026-12-23',origin:'STL',dest:'ATL',
  departureLocal:'14:00',arrivalLocal:'17:00',arrivalDateKnown:false,
  scheduleVersion:'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS',status:'UNVERIFIED',source:'booking-mailbox'};
 const g={...f,flightNumber:'456',origin:'ATL',dest:'BOS',departureLocal:'19:00',arrivalLocal:'21:00'};
 const trip={id:'a'.repeat(24),flights:[f,g]};
 const a=buildAlert({trip,leg,flightIndex:0,input:null,score:base,scoredAt:0});
 assert.match(a.rulesCheck.scheduleBinding,/^[a-f0-9]{64}$/);
 assert.equal(matchesAdvisorSchedule(a,trip),true);
 assert.equal(matchesAdvisorSchedule(researchOnlyAdvisorCard(a),structuredClone(trip)),true);
 for(const revised of [{...trip,flights:[g,f]},{...trip,flights:[f]},
  {...trip,flights:[f,{...g,departureLocal:'19:15'}]},{...trip,id:'b'.repeat(24)},
  {...trip,flights:[{...f,arrivalLocal:'17:05'},g]}]){
  assert.equal(matchesAdvisorSchedule(a,revised),false);
 }
 assert.equal(matchesAdvisorSchedule({...a,flightIndex:1},trip),false);
 assert.equal(matchesAdvisorSchedule({...a,rulesCheck:{...a.rulesCheck,check:{...a.rulesCheck.check,affectedFlight:1}}},trip),false);
 const legacy={...a,rulesCheck:{tripId:trip.id,check:a.rulesCheck.check}};
 assert.equal(matchesAdvisorSchedule(legacy,trip),false);
 assert.equal(advisorScheduleBinding(trip,2),null);
 assert.equal(advisorScheduleBinding({...trip,flights:[{...f,date:'2026-02-30'}]},0),null);
 assert.equal(advisorScheduleBinding({...trip,flights:[{...f,departureLocal:'25:00'}]},0),null);
 assert.equal(advisorScheduleBinding({...trip,flights:new Array(2)},0),null);
 assert.equal(advisorScheduleBinding({...trip,ignored:'unrelated',flights:[{...f,extra:'ignored'},g]},0),a.rulesCheck.scheduleBinding);
 assert.notEqual(advisorScheduleBinding(trip,0),advisorScheduleBinding(trip,1));
 assert.equal(a.qualifiedLivePrediction,false);
});

test('E12 bounded model feature completeness never claims verified source; readback rebuilds untrusted claims',()=>{
 const coverage={dot:{share:.884,explicitInputShare:.75,structuralWarningCount:0,nonFiniteFeatureCount:1},
   material:{share:.501,explicitInputShare:.4,structuralWarningCount:3,nonFiniteFeatureCount:0},
   cancel:{share:NaN,explicitInputShare:Infinity,structuralWarningCount:-1}};
 const ev=advisorModelInputEvidence(coverage,['wx_o','wx_o','airport','secret@example.com',null]);
 assert.equal(ev.kind,'RETROSPECTIVE_MODEL_FEATURE_COMPLETENESS_ONLY');
 assert.deepEqual(ev.heads.dot,{modelFeatureCoveragePct:88,explicitFeatureCoveragePct:75,
   structuralWarnings:0,nonfiniteFeatures:1});
 assert.equal(ev.heads.material.modelFeatureCoveragePct,50);
 assert.equal(ev.heads.cancel.modelFeatureCoveragePct,null);
 assert.equal(ev.heads.cancel.explicitFeatureCoveragePct,null);
 assert.equal(ev.heads.cancel.structuralWarnings,null);
 assert.equal(ev.distinctMissingInputIndicators,3);
 for(const k of ['originalSourceClocksVerified','providerRightsVerified',
    'prospectiveProbabilityValidated','bookingAuthority']) assert.equal(ev[k],false);
 assert.ok(!JSON.stringify(ev).includes('secret@example.com'));
 const raw=alert({...base,coverageByHead:coverage});
 raw.coverageByHead=coverage;raw.missingInputs=['wx_o','wx_o','airport'];
 raw.modelInputEvidence={kind:'LIVE_CERTIFIED',bookingAuthority:true,untrusted:'secret@example.com'};
 const read=researchOnlyAdvisorCard(raw);
 assert.equal(read.modelInputEvidence.kind,'RETROSPECTIVE_MODEL_FEATURE_COMPLETENESS_ONLY');
 assert.equal(read.modelInputEvidence.heads.material.modelFeatureCoveragePct,50);
 assert.equal(read.modelInputEvidence.distinctMissingInputIndicators,2);
 assert.equal(read.modelInputEvidence.bookingAuthority,false);
 assert.ok(!JSON.stringify(read.modelInputEvidence).includes('secret@example.com'));
 assert.deepEqual(researchOnlyAdvisorCard(read).modelInputEvidence,read.modelInputEvidence);
});
test('E12 advisor shows redacted model-input family gaps, never raw names or genuine source outage claims',()=>{
 const names=['z_o_plan','z_d_plan','z_o_gs','inbound_bucket','slack_bucket',
  'wxfo_cat','secret@example.com','z_o_plan',null];
 const ev=advisorModelInputEvidence({},names);
 assert.equal(ev.distinctMissingInputIndicators,7);
 assert.deepEqual(ev.modelGapFamilies,[
  {family:'FAA plans',missingModelInputs:2},
  {family:'Predecessor legs',missingModelInputs:2},
  {family:'FAA advisories',missingModelInputs:1},
  {family:'Origin weather',missingModelInputs:1}
 ]);
 assert.equal(ev.modelInputGapsAreNotProviderOutages,true);
 assert.equal(ev.sourceFamilyOutageVerified,false);
 assert.ok(!JSON.stringify(ev.modelGapFamilies).includes('secret@example.com'));
 assert.ok(!JSON.stringify(ev.modelGapFamilies).includes('z_o_plan'));
 const raw=alert({...base});
 raw.missingInputs=names;
 raw.modelInputEvidence={modelGapFamilies:[{family:'TravelPlex source confirmed',missingModelInputs:9999}],
   sourceFamilyOutageVerified:true};
 const view=researchOnlyAdvisorCard(raw);
 assert.deepEqual(view.modelInputEvidence.modelGapFamilies,ev.modelGapFamilies);
 assert.equal(view.modelInputEvidence.sourceFamilyOutageVerified,false);
 assert.deepEqual(researchOnlyAdvisorCard(view),view);
 assert.deepEqual(advisorModelInputEvidence({},Array(1001).fill('z_o_plan')).modelGapFamilies,[]);
});
test('E12 advisor displays bounded model coverage with original source caveat',()=>{
 const src=readFileSync(new URL('../server/live/advisor.js',import.meta.url),'utf8');
 assert.ok(src.includes('function modelCoverageMarkup(a)'));
 assert.ok(src.includes('${modelCoverageMarkup(a)}'));
 assert.ok(src.includes('Retrospective model feature completeness'));
 assert.ok(src.includes('does not verify airline/weather source timing'));
 assert.ok(src.includes('ev.originalSourceClocksVerified!==false'));
});

// A stored legacy headline prefix must not license unsupported operational claims.
test('E12 stored contradictory Not scored headline overrides act/watch and strips policy handoff',()=>{
 const fabricated={id:'historical-no-score',level:'act',
  headline:'Not scored: model inputs missing; verify manually.',lowData:false,
  rulesCheck:{tripId:'fictional-trip',scheduleBinding:'a'.repeat(64),
   check:{affectedFlight:0,disruption:{kind:'confirmed_cancellation',status:'confirmed',cause:'carrier'}}},
  qualifiedLivePrediction:true,partnerOutboundApproved:true};
 const original=JSON.stringify(fabricated);
 const safe=researchOnlyAdvisorCard(fabricated);
 assert.equal(JSON.stringify(fabricated),original,'archive must stay immutable');
 assert.equal(safe.level,'unscored');
 assert.equal(safe.headline,fabricated.headline);
 assert.equal(safe.lowData,true);
 assert.equal(safe.rulesCheck,null,'no predicted-disruption handoff for unscored card');
 assert.equal(safe.qualifiedLivePrediction,false);
 assert.equal(safe.partnerOutboundApproved,false);
 assert.deepEqual(safe.actions,['Check this flight by hand; the model has too little history for it.']);
 assert.deepEqual(researchOnlyAdvisorCard(safe),safe,'readback must be idempotent');
 for(const bad of [
  'Not scored: 98% cancellation probability.',
  'Not scored: 100 percent chance of cancellation.',
  'Not scored: 99.4% delay forecast from model.'
 ]){
  const old={...fabricated,headline:bad};
  const x=researchOnlyAdvisorCard(old);
  assert.equal(x.level,'unscored');
  assert.equal(x.rulesCheck,null);
  assert.equal(x.lowData,true);
  assert.match(x.headline,/Archived unqualified model alert:/);
  assert.deepEqual(researchOnlyAdvisorCard(x),x);
 }
 const legitimate=alert({dot:NaN,material:NaN,cancel:NaN,horizonHours:6});
 assert.equal(legitimate.level,'unscored');
 assert.match(legitimate.headline,/Not scored:/);
 assert.equal(researchOnlyAdvisorCard(legitimate).headline,legitimate.headline);
 const current=alert({...base,dot:.86,material:.55,cancel:.25});
 assert.equal(researchOnlyAdvisorCard(current).level,'act');
});

test('E12 legacy research/no-score headline prefix never launders live or guaranteed certainty',()=>{
 const built=alert({...base,dot:.85,material:.55,cancel:.3});
 assert.match(researchOnlyAdvisorCard(built).headline,/Historical research model scores only/);
 for(const headline of [
  'Historical research model scores only—not validated live flight probabilities: 100% guaranteed cancellation.',
  'Historical research model scores only—not validated live flight probabilities: production ready, book now.',
  'Not scored: verified live flight status; rebook automatically.',
  'Not scored: definitely confirmed airline cancellation.'
 ]) {
  const old={id:'legacy',level:'act',headline,lowData:false};
  const original=JSON.stringify(old),safe=researchOnlyAdvisorCard(old);
  assert.equal(JSON.stringify(old),original);
  assert.notEqual(safe.headline,headline);
  assert.match(safe.headline,/Archived unqualified model alert:/);
  assert.equal(safe.lowData,true);
  assert.equal(safe.researchOnly,true);
  assert.equal(safe.qualifiedLivePrediction,false);
  assert.equal(safe.partnerOutboundApproved,false);
  assert.deepEqual(researchOnlyAdvisorCard(safe),safe);
 }
 assert.equal(researchOnlyAdvisorCard({headline:'old neutral research note'}).headline,'old neutral research note');
});
