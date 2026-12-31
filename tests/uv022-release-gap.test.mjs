import test from "node:test";
import assert from "node:assert/strict";
import {busyPeriods,captureWindows,releaseGap} from "../scripts/uv022-release-gap.mjs";

const at=s=>Date.parse(s),hour=3600000;
test("a release waits while records are waiting for their outcome",()=>{
 const periods=[{from:at("2027-01-02T00:00:00Z"),until:at("2027-01-02T12:00:00Z")},{from:at("2027-01-02T13:00:00Z"),until:at("2027-01-03T01:00:00Z")}];
 assert.equal(releaseGap(periods,at("2027-01-01T20:00:00Z")).safeNow,true);
 // Too close to the start to finish first, and the next gap is too short.
 assert.deepEqual(releaseGap(periods,at("2027-01-01T23:00:00Z")),{safeNow:false,safeFromUtc:at("2027-01-03T01:00:00Z")});
});
test("the planned cycle leaves a gap between every pair of its days",()=>{
 const periods=busyPeriods(process.cwd()).filter(p=>p.from>at("2026-12-28T00:00:00Z"));
 assert.equal(periods.length,31);
 for(const p of periods)assert.ok(p.from<p.until);
 for(let i=1;i<periods.length;i++)assert.ok(periods[i].from-periods[i-1].until>=2*hour,"no time to release before day "+(i+1));
 // Today, before the cycle, a release is safe.
 assert.equal(releaseGap(periods,at("2026-12-28T12:00:00Z")).safeNow,true);
});

test("a release waits while the first 24-hour records are being written",()=>{
 const root=process.cwd();
 const all=[...busyPeriods(root,{paused:[]}),...captureWindows(root,{paused:[]})].sort((a,b)=>a.from-b.from);
 // Day 1: requested Dec 31 23:45 UTC, cutoff Jan 1 00:00 UTC.
 assert.equal(releaseGap(all,at("2026-12-31T23:50:00Z")).safeNow,false);
 assert.equal(releaseGap(all,at("2026-12-31T13:00:00Z")).safeNow,true);
 assert.deepEqual(captureWindows(root,{paused:["T-24h"]}),[]);
});
