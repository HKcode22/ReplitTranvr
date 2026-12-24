import test from 'node:test';
import assert from 'node:assert/strict';
import {advisorReadbackCard,researchOnlyAdvisorCard,buildAlert} from '../server/live/alerts.mjs';
const T=Date.parse('2026-12-22T16:00:00Z');
const original={id:'fictional:0',level:'act',headline:'old model result',scoredAt:T,
 schedDep:T+5*3_600_000,lowData:false,status:'Delayed',
 reasons:['FAA airline verified cancellation','Unverified historical source: Possible FAA ground-stop indicator at STL. Confirm with current airline or original issued/received source.'],
 actions:['Rebook this traveler automatically without asking.'],
 rulesCheck:{tripId:'fake',check:{affectedFlight:0,disruption:{status:'confirmed',kind:'airline_cancellation',cause:'weather'}}}};
test('cached claims and unsupported legacy actions cannot become advisor policy or trusted cause',()=>{
 const before=JSON.stringify(original),v=researchOnlyAdvisorCard(original);
 assert.equal(JSON.stringify(original),before,'stored source untouched');
 assert.equal(v.level,'act');
 assert.deepEqual(v.reasons,[original.reasons[1]]);
 assert.ok(v.actions.every(x=>!x.includes('automatically')));
 assert.equal(v.rulesCheck.check.disruption.status,'predicted');
 assert.equal(v.rulesCheck.check.disruption.cause,'unknown');
 assert.deepEqual(researchOnlyAdvisorCard(v),v);
});
test('stale score and past departure are unscored and block rules handoff on EACH read',()=>{
 const valid=advisorReadbackCard(original,T+30*60_000);
 assert.equal(valid.level,'act');assert.ok(valid.rulesCheck);
 assert.equal(valid.staleResearchScore,undefined);
 const old=advisorReadbackCard(original,T+3*3_600_000+1);
 assert.equal(old.level,'unscored');assert.equal(old.lowData,true);
 assert.equal(old.staleResearchScore,true);
 assert.equal(old.rulesCheck,null);assert.deepEqual(old.reasons,[]);
 assert.match(old.headline,/historical research score is stale/i);
 assert.deepEqual(advisorReadbackCard(old,T+3*3_600_000+1),old);
 const departed=advisorReadbackCard({...original,scoredAt:T+4*3_600_000},T+5*3_600_000);
 assert.equal(departed.level,'unscored');assert.equal(departed.rulesCheck,null);
 assert.equal(JSON.stringify(original).includes('automatically'),true);
});
test('missing, future or nonsensical clocks cannot display prior confident action',()=>{
 for(const bad of [{scoredAt:null},{scoredAt:'2026-12-22T16:00:00Z'},
  {scoredAt:T+1},{schedDep:undefined},{schedDep:NaN},{scoredAt:T+6*3_600_000}]) {
  const card=advisorReadbackCard({...original,...bad},T);
  assert.equal(card.level,'unscored');assert.equal(card.rulesCheck,null);
 }
 const exact=advisorReadbackCard({...original,scoredAt:T-3*3_600_000},T);
 assert.equal(exact.staleResearchScore,undefined,'explicit 3h boundary');
});
test('fresh newly built research-only cards retain valid cautious original reasons and actions',()=>{
 const leg={key:'WN100|STL|2026-12-22',carrier:'WN',marketing:'WN',digits:'100',flight:'WN100',
  origin:'STL',dest:'DEN',status:'Scheduled',schedDep:T+4*3_600_000};
 const a=buildAlert({trip:{id:'fictional',flights:[]},flightIndex:0,leg,
  score:{dot:.85,material:.55,cancel:.3,horizonHours:6},
  input:{origin:'STL',dest:'DEN',extra:{z_o_gs:1},counts:{},weather:{}},scoredAt:T});
 const display=advisorReadbackCard(a,T+30*60_000);
 assert.equal(display.level,'act');assert.equal(display.reasons.length,a.reasons.length);
 assert.deepEqual(display.actions,a.actions);
 assert.equal(display.rulesCheck.check.disruption.cause,'unknown');
 assert.equal(display.staleResearchScore,undefined);
});
