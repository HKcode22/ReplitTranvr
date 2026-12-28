// A flight is identified by its airport and departure time, and its split comes
// from the run day. It stays in one split and one cycle if no two planned days
// ever cover the same time, whichever airports are drawn.
import test from "node:test";
import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";

const base="config/phase6b";
const windows=[];
for(const cycle of readdirSync(base).filter(n=>/^cycle-\d{2}$/.test(n)))
 for(const file of readdirSync(base+"/"+cycle).filter(n=>/^phase6-source-day-\d{2}\.json$/.test(n))){
  const day=JSON.parse(readFileSync(base+"/"+cycle+"/"+file,"utf8"));
  for(const t of day.templates)windows.push({key:cycle+" day "+day.runDayIndex,
   from:Date.parse(t.serviceWindowStartUtc),to:Date.parse(t.serviceWindowEndUtc)});
 }

test("no two planned days, in any cycle, cover the same departure time",()=>{
 assert.ok(windows.length>0&&windows.every(w=>w.from<w.to));
 windows.sort((a,b)=>a.from-b.from||a.to-b.to);
 let end=windows[0];
 for(const w of windows.slice(1)){
  assert.ok(w.from>=end.to||w.key===end.key,end.key+" overlaps "+w.key);
  if(w.to>end.to)end=w;
 }
});
