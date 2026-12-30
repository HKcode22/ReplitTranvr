import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {loadModel,score} from '../server/live/scoring.mjs';
import {maskNonFaaExtraFamily} from '../scripts/audit-pilot-e08-v31-nonfaa-family-stress.mjs';
import {buildAlert,researchOnlyAdvisorCard,deliveries,levelOf,
  inconsistentNestedRiskHeads} from '../server/live/alerts.mjs';
import {matchesAdvisorSchedule} from '../server/booking/advisor-schedule-binding.mjs';

const ARCHIVE=new URL('../models/combined/v3/parity.json.gz',import.meta.url);
const syntheticTrip={id:'a'.repeat(24),flights:[{carrier:'EX',flightNumber:'123',date:'2026-12-29',
  origin:'STL',dest:'ATL',departureLocal:'17:00',arrivalLocal:'19:00',arrivalDateKnown:false,
  scheduleVersion:'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS',status:'UNVERIFIED',source:'operator-file'}]};
const syntheticLeg={key:'SYNTHETIC-EX123-STL-ATL',carrier:'EX',marketing:'EX',
  digits:'123',flight:'EX123',origin:'STL',dest:'ATL',status:'UNKNOWN',
  schedDep:Date.parse('2026-12-29T23:00:00Z')};

test('E12 actual native V3.1 missing national-feed incoherence never opens predicted-policy handoff',()=>{
 const bytes=readFileSync(ARCHIVE);
 assert.ok(bytes.length>0&&bytes.length<30_000_000);
 const group=JSON.parse(gunzipSync(bytes).toString('utf8')).find(
  g=>g.hours===6&&g.head==='material');
 assert.equal(group?.rows?.length,40);
 const model=loadModel();
 let detected=0;
 for(const original of group.rows){
  const before=JSON.stringify(original.input);
  const x=maskNonFaaExtraFamily(original.input,'nationalFeed');
  const native=score(model,x.input,6);
  assert.equal(JSON.stringify(original.input),before,'original saved archive input remains unchanged');
  if(!inconsistentNestedRiskHeads(native))continue;
  detected++;
  assert.equal(levelOf(native),'unscored');
  const card=buildAlert({trip:syntheticTrip,flightIndex:0,leg:syntheticLeg,
    input:null,missing:native.missingInputs,score:native,
    scoredAt:Date.parse('2026-12-29T17:00:00Z')});
  assert.equal(card.level,'unscored');
  assert.equal(card.rulesCheck,null,'cannot hand off incoherent numeric risk to ticket-policy review');
  assert.equal(card.precisionNote,null);
  assert.equal(card.qualifiedLivePrediction,false);
  assert.deepEqual(deliveries(null,card,{mode:'send'}),[{channel:'screen'}]);
  const legacy={...card,rulesCheck:{tripId:syntheticTrip.id,check:{
    affectedFlight:0,disruption:{kind:'cancellation',status:'confirmed',cause:'weather'}}}};
  assert.equal(researchOnlyAdvisorCard(legacy).rulesCheck,null,
    'legacy unscored card cannot restore old predicted-rule handoff');
 }
 assert.equal(detected,3,'regression binds three saved-model T6 national-feed stress incoherences');
});

test('E12 valid watch review still preserves safe human-only policy handoff',()=>{
 const x={dot:.65,material:.35,cancel:.15,horizonHours:6};
 const a=buildAlert({trip:syntheticTrip,flightIndex:0,leg:syntheticLeg,
  score:x,input:null,missing:[],scoredAt:Date.parse('2026-12-29T17:00:00Z')});
 assert.equal(a.level,'watch');
 assert.equal(a.rulesCheck.tripId,syntheticTrip.id);
 assert.match(a.rulesCheck.scheduleBinding,/^[a-f0-9]{64}$/);
 assert.equal(matchesAdvisorSchedule(a,syntheticTrip),true,'valid synthetic watch itinerary remains reviewable');
 assert.equal(a.rulesCheck.check.disruption.cause,'unknown');
 assert.equal(a.rulesCheck.check.disruption.status,'predicted');
 assert.equal(a.qualifiedLivePrediction,false);
 const badLegacy={...a,level:'unscored',rulesCheck:a.rulesCheck};
 assert.equal(researchOnlyAdvisorCard(badLegacy).rulesCheck,null);
});
