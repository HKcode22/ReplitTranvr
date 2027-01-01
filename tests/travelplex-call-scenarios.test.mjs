// X40/X41: the December 15 TravelPlex call asks, as checks on the existing rules engine (synthetic only).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rulesCheck,loadBundledRuleSet} from '../server/booking/rules-engine.mjs';

const example=JSON.parse(readFileSync(new URL('../examples/rules-check-synthetic.json',import.meta.url),'utf8'));
const waiver=loadBundledRuleSet().waivers.find?.(w=>w.id==='DL-2025-11-MIDWEST')??Object.values(loadBundledRuleSet().waivers).flat().find(w=>w?.id==='DL-2025-11-MIDWEST');
function run(change=()=>{},asOf=example.asOf){
 const x=structuredClone(example);change(x);
 const out=rulesCheck(x.trip,x.check,asOf);assert.ok(out.ok,JSON.stringify(out.errors));
 return {...out.result,by:Object.fromEntries(out.result.options.map(o=>[o.optionId,o]))};
}
const neverFree=r=>{for(const o of r.options){assert.notEqual(o.verdict,'covered_by_waiver',o.optionId);assert.notEqual(o.money.costToCompanyUsd,0,o.optionId);}};

test('no waiver for the route: nothing is free and the same-airline change carries the fare difference',()=>{
 const r=run(x=>{Object.assign(x.trip.flights[0],{origin:'LAX',dest:'SFO',arrivalLocal:'08:30'});for(const o of x.check.options)Object.assign(o.segments[0],{origin:'LAX',dest:'SFO',arrivalLocal:'23:00'});});
 neverFree(r);assert.equal(r.by['SAME-AIRLINE'].verdict,'allowed_with_fee');assert.equal(r.by['SAME-AIRLINE'].money.costToCompanyUsd,90);
});
test('a past waiver does not carry over to a later year',()=>{
 neverFree(run(x=>{x.trip.flights[0].date='2026-11-29';for(const o of x.check.options)for(const s of o.segments)s.date=s.date.replace('2025','2026');x.check.ticket.issueDate='2026-10-01';},'2026-11-28T20:00:00Z'));
});
test('a ticket issued after the waiver ticketed-by date is not covered',()=>{
 assert.match(waiver.ticketedOnOrBefore,/^2025-/);
 const after=new Date(Date.parse(waiver.ticketedOnOrBefore+'T00:00:00Z')+864e5).toISOString().slice(0,10);
 neverFree(run(x=>{x.check.ticket.issueDate=after;},after+'T06:00:00Z'));
});
test('another airline is a new ticket at full price, never covered by this waiver',()=>{
 const o=run().by['OTHER-AIRLINE'];assert.equal(o.verdict,'allowed_with_fee');assert.equal(o.money.costToCompanyUsd,380);assert.equal(o.waiverId,null);
});
test('unknown price or no seats goes to the agent with no cost claimed',()=>{
 const noPrice=run(x=>{delete x.check.options[2].priceUsd;}).by['OTHER-AIRLINE'];
 const noSeats=run(x=>{x.check.options[0].seatsAvailable=0;}).by['SAME-AIRLINE'];
 for(const o of [noPrice,noSeats]){assert.equal(o.verdict,'agent_must_verify');assert.equal(o.money.costToCompanyUsd,null);}
});
test('client travel policy: first class needs approval for the named client',()=>{
 assert.equal(run().by['FIRST-CLASS'].verdict,'allowed_needs_approval');
});
test('time of day: office hours go to the desk, night goes after hours',()=>{
 assert.equal(run().handoff.route,'agency_desk');
 assert.equal(run(()=>{},'2025-11-29T04:00:00Z').handoff.route,'after_hours_desk');
});
