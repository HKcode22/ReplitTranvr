import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAlert,emailText,deliveries,researchOnlyAdvisorCard} from '../server/live/alerts.mjs';
const T=Date.parse('2026-12-22T16:00:00Z');
const trip={id:'synthetic-advisor-only',flights:[]};
const leg={key:'WN1234|STL|2026-12-22',flight:'WN1234',marketing:'WN',
 carrier:'WN',digits:'1234',origin:'STL',dest:'DEN',schedDep:T+2*3600000,status:'Expected'};
const make=score=>buildAlert({trip,flightIndex:0,leg,score,
 input:{origin:'STL',dest:'DEN',extra:{},weather:{},counts:{}},missing:[],scoredAt:T,frozen:[]});
test('realistically formatted but unqualified scores never claim a live calibrated chance',()=>{
 const a=make({dot:.8,material:.5,cancel:.2,horizonHours:2});
 assert.equal(a.researchOnly,true);
 assert.equal(a.qualifiedLivePrediction,false);
 assert.equal(a.sourceReceiptsIndependentlyVerified,false);
 assert.equal(a.partnerOutboundApproved,false);
 assert.match(a.headline,/Historical research model scores only/);
 assert.match(a.headline,/not validated live flight probabilities/);
 assert.match(a.headline,/cancellation-or-departure-60\+ proxy/);
 assert.doesNotMatch(a.headline,/\d+% chance of/);
 assert.match(a.precisionNote,/no independently verified original T-minus/);
 assert.match(emailText(a).text,/not validated live flight probabilities/);
});
test('unscored and contradictory heads never become apparently confident risk probabilities',()=>{
 const bad=make({dot:.1,material:.05,cancel:.2,horizonHours:2});
 assert.equal(bad.level,'unscored');
 assert.equal(bad.rulesCheck,null,'inconsistent native risk cannot carry policy handoff');
 assert.match(bad.headline,/Not scored:/);
 assert.equal(bad.precisionNote,null);
 const missing=make({dot:null,material:.2,cancel:.1,horizonHours:2});
 assert.equal(missing.level,'unscored');
 assert.match(missing.headline,/Not scored:/);
});
test('research-only delivery rejects send mode even when an email mode was configured',()=>{
 const a=make({dot:.9,material:.5,cancel:.4,horizonHours:2});
 const d=deliveries(null,a,{mode:'send',now:T});
 assert.deepEqual(d.map(x=>[x.channel,x.send??null]),[['screen',null],['email',false]]);
 assert.equal(d[1].heldReason,'RESEARCH_ONLY_NO_SOURCE_OR_PARTNER_RIGHTS');
});
test('older cards with apparently confirmed ticket cause remain unqualified after readback',()=>{
 const card=researchOnlyAdvisorCard({headline:'previous unqualified advisory',
  rulesCheck:{tripId:'synthetic-only',check:{affectedFlight:0,
   disruption:{kind:'airline_cancellation',status:'confirmed',cause:'weather'}}}});
 assert.equal(card.qualifiedLivePrediction,false);
 assert.equal(card.level,'unscored','missing or invalid legacy risk level has no model authority');
 assert.equal(card.rulesCheck,null,'unscored archive cannot pass a prediction handoff to ticket rules');
});

test('archived unsafe score claims and invalid levels are quarantined on readback, not rewritten',()=>{
 const original={headline:'87% chance of cancellation CONFIRMED by airline',level:'act',
  lowData:false,rulesCheck:{tripId:'fictional',check:{affectedFlight:0,
    disruption:{kind:'airline_cancellation',status:'confirmed',cause:'weather'}}}};
 const before=JSON.stringify(original);
 const readback=researchOnlyAdvisorCard(original);
 assert.equal(JSON.stringify(original),before);
 assert.match(readback.headline,/Archived unqualified model alert/);
 assert.doesNotMatch(readback.headline,/87% chance/);
 assert.equal(readback.lowData,true);
 assert.match(readback.precisionNote,/Historical research only/);
 assert.equal(readback.rulesCheck.check.disruption.status,'predicted');
 assert.equal(readback.rulesCheck.check.disruption.cause,'unknown');
 assert.equal(researchOnlyAdvisorCard({...original,level:'<img onerror=alert(1)>'}).level,'unscored');
 assert.equal(researchOnlyAdvisorCard(readback).headline,readback.headline);
});
test('invalid numeric coverage cannot pass as complete historical model inputs',()=>{
 const s={dot:.8,material:.5,cancel:.2,horizonHours:2};
 for(const v of [NaN,Infinity,-Infinity,-1,1.01,'1',null,undefined]){
   const card=make({...s,coverage:{share:v}});
   assert.equal(card.lowData,true,'legacy coverage '+String(v));
 }
 const by=share=>Object.fromEntries(['dot','cancel','material'].map(h=>
   [h,{share,explicitInputShare:share,structuralWarningCount:0,implicitDefaultNames:[]}]));
 assert.equal(make({...s,coverageByHead:by(1.25)}).lowData,true);
 assert.equal(make({...s,coverageByHead:by(1)}).lowData,false);
 assert.equal(make({...s,coverage:{share:1}}).lowData,false);
});

test('benign archived source-free headline stays unchanged and idempotent despite strict claim filtering',()=>{
 const old={id:'fictional',level:'act',headline:'old model result',
  rulesCheck:{tripId:'fictional',check:{affectedFlight:2,
    disruption:{kind:'cancellation',status:'confirmed',cause:'airline_controllable'}}}};
 const first=researchOnlyAdvisorCard(old);
 assert.equal(first.headline,'old model result');
 assert.deepEqual(researchOnlyAdvisorCard(first),first);
 for(const unsafe of ['86% model probability','Airline confirmed cancellation',
   'Guaranteed safe flight','Verified live cancellation']){
   const a=researchOnlyAdvisorCard({...old,headline:unsafe});
   assert.match(a.headline,/Archived unqualified model alert/);
 }
});
