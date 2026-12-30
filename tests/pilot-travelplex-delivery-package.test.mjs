import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeTravelplexHandoff,makeReadme,makeL0ResearchPreview,makeL0ResearchReadme,DEADLINE} from '../scripts/pilot-travelplex-delivery-package.mjs';
const sha='a'.repeat(40);
const preview=()=>({status:'PILOT_PREVIEW_PASS',modelVerified:true,
 modelRunId:50011607358,scoring:'HISTORICAL_ONLY',liveProvider:false,
 agencyPreview:'SYNTHETIC_ONLY'});
const shadow=()=>({
 status:'SUNDAY_PROOF_PASS_IN_LOCAL_NODE_SERVER',
 scope:'SUNDAY_SYNTHETIC_PILOT_ONLY',customerReady:false,
 replitRunButtonSelectionVerified:false,
 booking:{status:'PASS',syntheticOnly:true,realMailboxesConnected:false,
 syntheticItineraries:2,scheduledLegs:3,duplicateIdempotent:true,privateIndexRetained:false},
 model:{status:'PASS',historicalOnly:true,modelVerified:true,trainingRunId:50011607358,
 syntheticAgencyPreview:true,sourceLinkedResearchScoreboard:true},
 travelplexShadow:{status:'PASS_SYNTHETIC_HUMAN_ADVISOR_WORKFLOW_ONLY',
 fictionalPrioritizationCases:5,fictionalSelectedForReview:1,advisorRulesOptionsChecked:3,
 everyTicketWaiverFareAndSeatRequiresHumanVerification:true,
 realPartnerConsentOrDataConnected:false,airlineChangesOrTravelerMessagesSent:false,
 customerReady:false}
});
test('L0 markdown refuses forged evidence, private prerequisite strings and release identity',()=>{
 const x=makeL0ResearchPreview(makeTravelplexHandoff(preview(),shadow(),{sha}));
 const valid=makeL0ResearchReadme(x);
 assert.match(valid,/LIVE_CUSTOMER_HOLD/);
 for(const change of [
   {exactPilotGitSha:'a'.repeat(40)+'\\nPRIVATEPNR'},
   {deadlineUtc:'2027-01-05T23:59:00Z'},
   {handoffScope:'L1_REAL_TRAVELER_TRIAL'},
   {independentCustomerAcceptance:true},
   {paidProviderCalls:true},
   {evidence:{...x.evidence,fictionalAdvisorScenarios:555}},
   {evidence:{...x.evidence,fictionalRuleOptions:'<script>PNR</script>'}},
   {requiresBeforeAuthorizedRealShadow:[...x.requiresBeforeAuthorizedRealShadow,'private@example.com']},
   {requiresBeforeAuthorizedRealShadow:['PNR=EXAMPLE',...x.requiresBeforeAuthorizedRealShadow.slice(1)]},
   {requiresBeforeValidatedPredictiveRelease:['no permission necessary',...x.requiresBeforeValidatedPredictiveRelease.slice(1)]},
   {disclaimer:'LIVE PREDICTIONS CUSTOMER APPROVED'}
 ]){
   assert.throws(()=>makeL0ResearchReadme({...x,...change}),/EVIDENCE_REFUSED/);
 }
 assert.doesNotMatch(valid,/PRIVATEPNR|private@example.com|PNR=EXAMPLE/);
 assert.equal(makeL0ResearchReadme(makeL0ResearchPreview(makeTravelplexHandoff(preview(),shadow()))).includes('unbound'),true);
});

test('limited L0 packet is a truthful, shareable *description* of already tested synthetic engineering',()=>{
 const base=makeTravelplexHandoff(preview(),shadow(),{sha});
 const l0=makeL0ResearchPreview(base);
 assert.equal(l0.schema,'travnr-travelplex-l0-research-preview-v1');
 assert.equal(l0.exactPilotGitSha,sha);
 assert.equal(l0.liveCustomerTrialAuthorized,false);
 assert.equal(l0.livePredictionOrAccuracyClaim,false);
 assert.equal(l0.independentCustomerAcceptance,false);
 assert.equal(l0.evidence.fictionalItineraries,2);
 assert.equal(l0.evidence.fictionalAdvisorScenarios,5);
 assert.match(makeL0ResearchReadme(l0),/Research|research/);
 assert.match(makeL0ResearchReadme(l0),/LIVE_CUSTOMER_HOLD/);
});
test('L0 packet strips all incidental private input and refuses invented customer approval',()=>{
 const s=shadow();
 s.clientName='Private Person';s.pnr='TOPPRIVATE';s.booking.travelerEmail='private@example.org';
 const base=makeTravelplexHandoff(preview(),s,{sha});
 const l0=JSON.stringify(makeL0ResearchPreview(base));
 for(const marker of ['Private Person','TOPPRIVATE','private@example.org'])
  assert.equal(l0.includes(marker),false);
 for(const change of [
   {customerReady:true},{customerReleaseStatus:'GO'},{liveCustomerTrialAuthorized:true},
   {syntheticEvidence:{...base.syntheticEvidence,bookingsOrTicketChanges:1}}]){
  assert.throws(()=>makeL0ResearchPreview({...base,...change}),/EVIDENCE_REFUSED/);
 }
});
const refuse=(p,s)=>assert.throws(()=>makeTravelplexHandoff(p,s),/EVIDENCE_REFUSED/);
test('historical localhost proof remains internal regression evidence under revised January deadline',()=>{
 const x=makeTravelplexHandoff(preview(),shadow(),{sha});
 assert.equal(x.exactPilotGitSha,sha);
 assert.equal(x.customerReady,false);
 assert.equal(x.deliveryStatus,'VERIFIED_SYNTHETIC_DEMO_ONLY');
 assert.equal(x.syntheticEvidence.scheduledLegs,3);
 assert.equal(DEADLINE.utc,'2027-01-06T07:59:00Z');
 assert.match(DEADLINE.local,/Tuesday January 5/);
 assert.equal(x.schema,'travnr-travelplex-internal-regression-handoff-v2');
 assert.match(makeReadme(x),/customerReady=false/);
});
test('fake model/preview or invented live-provider data cannot enter handoff',()=>{
 for(const [k,v] of [['modelVerified',false],['modelRunId',444],
 ['scoring','LIVE'],['liveProvider',true],['agencyPreview','CUSTOMER']]){
  const p=preview();p[k]=v;refuse(p,shadow());
 }
});
test('customer-ready or traveler booking actions are forbidden in synthetic handoff',()=>{
 for(const [k,v] of [['realPartnerConsentOrDataConnected',true],
 ['airlineChangesOrTravelerMessagesSent',true],['customerReady',true],
 ['everyTicketWaiverFareAndSeatRequiresHumanVerification',false]]){
  const s=shadow();s.travelplexShadow[k]=v;refuse(preview(),s);
 }
});
test('privacy, fictional booking dedupe and counts required',()=>{
 for(const [k,v] of [['realMailboxesConnected',true],['syntheticOnly',false],
 ['privateIndexRetained',true],['duplicateIdempotent',false],
 ['syntheticItineraries',1],['scheduledLegs',4]]){
  const s=shadow();s.booking[k]=v;refuse(preview(),s);
 }
});
test('fictional review/rules coverage and historical identity cannot be invented',()=>{
 for(const [k,v] of [['fictionalPrioritizationCases',2],
 ['fictionalSelectedForReview',3],['advisorRulesOptionsChecked',0]]){
  const s=shadow();s.travelplexShadow[k]=v;refuse(preview(),s);
 }
 const s=shadow();s.model.trainingRunId=10;refuse(preview(),s);
});
test('only allowlisted aggregate fields exported, no injected PII/PNR or raw weights',()=>{
 const s=shadow();s.email='private@example.com';s.booking.pnr='123';
 s.model.rawTrainingData='PRIVATE_BYTES';
 const x=JSON.stringify(makeTravelplexHandoff(preview(),s,{sha}));
 for(const secret of ['private@example.com','123','PRIVATE_BYTES'])
  assert.equal(x.includes(secret),false,secret);
});
test('source SHA must be exact and live customer remains blocked regardless of deadline',()=>{
 assert.throws(()=>makeTravelplexHandoff(preview(),shadow(),{sha:'bad'}),/EVIDENCE_REFUSED/);
 const x=makeTravelplexHandoff(preview(),shadow());
 assert.equal(x.noAutomaticAlerts,true);
 assert.equal(x.liveCustomerTrialAuthorized,false);
 assert.equal(x.fallback.includes('HOLD'),true);
});

test('internal regression cannot become the customer deliverable or deadline fallback',()=>{
 const x=makeTravelplexHandoff(preview(),shadow(),{sha});
 assert.equal(x.customerReleaseStatus,'LIVE_CUSTOMER_HOLD');
 assert.equal(x.customerDeliverable,false);
 assert.equal(x.evidencePurpose,'INTERNAL_REGRESSION_ONLY');
 assert.match(x.fallback,/internal regression evidence is not a customer deliverable/);
 assert.match(makeReadme(x),/not a customer deliverable or acceptance milestone/);
});

test('preview workflow and handoff producer agree on exact internal-only artifact',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/pilot-preview-smoke.yml',import.meta.url),'utf8');
 const producer=readFileSync(new URL('../scripts/pilot-travelplex-delivery-package.mjs',import.meta.url),'utf8');
 assert.match(workflow,/TravelPlex-2027-01-05-internal-regression-status\.json/);
 assert.match(producer,/TravelPlex-2027-01-05-internal-regression-status\.json/);
 assert.match(workflow,/travnr-travelplex-internal-regression-handoff-v2/);
 assert.match(workflow,/2027-01-06T07:59:00Z/);
 assert.doesNotMatch(workflow,/friday-delivery|TravelPlex-Friday/);
});

test('current hard deadline agrees with owner schedule and preserves superseded deadline',()=>{
 const s=readFileSync(new URL('../governance/PILOT_CURRENT_DELIVERY_SCHEDULE.md',import.meta.url),'utf8');
 assert.match(s,/TravelPlex delivery \| Dec 28 2026 23:59 \| Jan 5 2027 23:59 \| Jan 6 07:59Z/);
 assert.equal(DEADLINE.utc,'2027-01-06T07:59:00Z');
 assert.equal(makeTravelplexHandoff(preview(),shadow()).customerReady,false);
});
