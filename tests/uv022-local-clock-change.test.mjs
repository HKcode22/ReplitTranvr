import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {clearLocalCut,clearLocalParts,localMinute,outcomeRequestParts,outcomeSettings} from "../scripts/uv022-outcome-request-compose.mjs";

const at=x=>Date.parse(x),hour=3600000;
const localHours=(from,zone,hours)=>(at(localMinute(at(from)+hours*hour,zone)+"Z")-at(localMinute(at(from),zone)+"Z"))/hour;

test("a skipped local hour is never named, and the window still starts and ends at the right moments",()=>{
 assert.equal(localMinute(at("2027-03-14T09:59:00Z"),"America/Los_Angeles"),"2027-03-14T01:59");
 assert.equal(localMinute(at("2027-03-14T10:00:00Z"),"America/Los_Angeles"),"2027-03-14T03:00");
 assert.equal(localMinute(at("2027-03-28T01:00:00Z"),"Europe/Paris"),"2027-03-28T03:00");
 assert.equal(localHours("2027-03-14T08:00:00Z","America/Los_Angeles",4),5);
});

test("a repeated local hour names two moments: Cycle 3 must not place a window there",()=>{
 assert.equal(localMinute(at("2027-04-03T15:30:00Z"),"Australia/Sydney"),localMinute(at("2027-04-03T16:30:00Z"),"Australia/Sydney"));
 assert.equal(localHours("2027-04-03T14:00:00Z","Australia/Sydney",4),3);
});

test("a UTC window crossing local midnight changes the local date",()=>{
 assert.equal(localMinute(at("2027-01-02T07:59:00Z"),"America/Los_Angeles"),"2027-01-01T23:59");
 assert.equal(localMinute(at("2027-01-02T08:00:00Z"),"America/Los_Angeles"),"2027-01-02T00:00");
});

const zones=Intl.supportedValuesOf("timeZone"),offset=(ms,zone)=>at(localMinute(ms,zone)+"Z")-ms;
const cycle2=JSON.parse(fs.readFileSync(new URL("../config/phase6b/cycle-02/phase6-source-day-17.json",import.meta.url))).reviewedOrdinaryDayEnvelope.envelope.days;

test("only Morocco and Western Sahara change clocks during Cycle 2",()=>{
 const days=["2027-01-01T00:00:00Z","2027-01-20T00:00:00Z","2027-02-06T00:00:00Z","2027-02-08T00:00:00Z","2027-02-17T06:00:00Z"].map(at);
 assert.deepEqual(zones.filter(z=>new Set(days.map(d=>offset(d,z))).size>1),["Africa/Casablanca","Africa/El_Aaiun"]);
});

test("no Cycle 2 service window starts or ends at an unclear local time",()=>{
 assert.equal(cycle2.length,31);
 const ends=cycle2.flatMap(d=>d.activeSegments.flatMap(s=>[s.startUtc,s.endUtc])).map(at);
 assert.equal(ends.length,2*34);
 for(const zone of ["Africa/Casablanca","Africa/El_Aaiun"])for(const end of ends)assert.equal(clearLocalCut(end,zone),end);
});

test("outcome requests are never cut inside a repeated hour, and still cover the window once",()=>{
 const s=outcomeSettings(),from=at("2027-02-07T00:00:00Z"),to=from+4*hour,parts=outcomeRequestParts(from,to,s.queryMinutes,s);
 const show=zone=>clearLocalParts(parts,zone).map(p=>[p.from,p.to].map(x=>new Date(x).toISOString().slice(11,16)).join("-"));
 assert.deepEqual(show("Africa/Casablanca"),["00:00-00:59","00:59-03:00","03:00-04:00"]);
 assert.deepEqual(clearLocalParts(parts,"Asia/Dubai"),parts);
 assert.deepEqual(clearLocalParts(parts,"America/Los_Angeles"),parts);
 for(const p of clearLocalParts(parts,"Africa/Casablanca"))assert.ok(localMinute(p.from,"Africa/Casablanca")<localMinute(p.to,"Africa/Casablanca"));
});
