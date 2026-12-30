import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {EXPECTED,clockRules,offsetMinutes} from "../scripts/uv022-clock-rules.mjs";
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

test("no zone changes its clocks during Cycle 2, under current rules",()=>{
 const days=["2027-01-01T00:00:00Z","2027-01-20T00:00:00Z","2027-02-06T00:00:00Z","2027-02-08T00:00:00Z","2027-02-17T06:00:00Z"].map(at);
 // Rules older than tz 2026c still have Morocco moving on February 7.
 const old=clockRules().outdated.includes("Africa/Casablanca")?["Africa/Casablanca","Africa/El_Aaiun"]:[];
 assert.deepEqual(zones.filter(z=>new Set(days.map(d=>offset(d,z))).size>1),old);
});

test("outdated time zone rules are named, and Cuba is reported without failing",()=>{
 const right=(ms,z)=>EXPECTED[z];
 assert.deepEqual([clockRules(right).status,clockRules(right).outdated,clockRules(right).awaited],["UV022_CLOCK_RULES_OK",[],[]]);
 const winnipeg=clockRules((ms,z)=>z==="America/Winnipeg"?-360:right(ms,z));
 assert.deepEqual([winnipeg.status,winnipeg.outdated],["UV022_CLOCK_RULES_OUTDATED",["America/Winnipeg"]]);
 const havana=clockRules((ms,z)=>z==="America/Havana"?-300:right(ms,z));
 assert.deepEqual([havana.status,havana.awaited],["UV022_CLOCK_RULES_OK",["America/Havana"]]);
 assert.equal(offsetMinutes(at("2027-01-15T12:00:00Z"),"Asia/Kolkata"),330);
});

test("no Cycle 2 service window starts or ends at an unclear local time",()=>{
 assert.equal(cycle2.length,31);
 const ends=cycle2.flatMap(d=>d.activeSegments.flatMap(s=>[s.startUtc,s.endUtc])).map(at);
 assert.equal(ends.length,2*34);
 for(const zone of ["Africa/Casablanca","Africa/El_Aaiun"])for(const end of ends)assert.equal(clearLocalCut(end,zone),end);
});

test("outcome requests are never cut inside a repeated hour, and still cover the window once",()=>{
 const s=outcomeSettings(),from=at("2027-04-03T14:00:00Z"),to=from+4*hour,parts=outcomeRequestParts(from,to,s.queryMinutes,s),zone="Australia/Sydney";
 assert.deepEqual(clearLocalParts(parts,zone).map(p=>[p.from,p.to].map(x=>new Date(x).toISOString().slice(11,16)).join("-")),["14:00-14:59","14:59-17:00","17:00-18:00"]);
 for(const p of clearLocalParts(parts,zone))assert.ok(localMinute(p.from,zone)<localMinute(p.to,zone));
 for(const same of ["Asia/Dubai","America/Los_Angeles"])assert.deepEqual(clearLocalParts(parts,same),parts);
});

// Both cycles draw only from the signed pair selection, so this is every airport
// whose local time a request can be written in.
test("no airport that can be drawn changed its clock rules in 2026 or lies in Chile",()=>{
 const read=f=>fs.readFileSync(new URL("../config/phase6b/"+f,import.meta.url),"utf8");
 const codes=[...new Set([...read("pairs/owner-corrected-five-pair-selection.json").matchAll(/"([A-Z]{4})"/g)].map(m=>m[1]))];
 const reference=JSON.parse(read("reference/airports.json")),at_=reference.columns.indexOf("country");
 assert.equal(codes.length,20);
 const countries=codes.map(c=>reference.airports[c][at_]);
 assert.deepEqual(countries.filter(c=>["CA","CU","MA","EH","CL"].includes(c)),[]);
 assert.equal(countries.every(Boolean),true);
});
