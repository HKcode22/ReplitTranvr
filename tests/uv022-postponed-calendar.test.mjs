import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url),"utf8"));
const settings=read("config/phase6b/cycle-02/stage-settings.json");

// Owner direction of 2026-12-29: no paid Cycle 2 request before Monday
// 2027-01-04 Pacific, on any horizon.
test("the postponed calendar makes no request before 4 January Pacific, T-24h included",{skip:!settings.nextGeometry},()=>{
 const geometry=read(settings.nextGeometry),first=Math.min(...geometry.days.map(d=>Date.parse(d.conservativeStartUtc)));
 assert.equal(geometry.days.length,31);
 assert.ok(first-(24*60+15)*60000>=Date.parse("2027-01-04T08:00:00.000Z"));
 assert.equal(geometry.days.filter(d=>d.pairId!==null).length,10);
});
