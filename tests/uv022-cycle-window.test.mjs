// The wake starts collection jobs only near a configured cycle, and never
// goes quiet because a settings file is broken.
import test from "node:test";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {collectionWindow,readCycleWindows} from "../server/collection/cycle-window.mjs";

const day=(a,b)=>({conservativeStartUtc:a,conservativeEndUtc:b});
const files={
 "config/phase6b/cycle-02/stage-settings.json":{cycle:2,geometry:"g2.json"},
 "config/phase6b/cycle-03/stage-settings.json":{cycle:3,geometry:"g3.json",wakeLeadHours:24,wakeTailHours:0},
 "g2.json":{days:[day("2027-01-02T00:00:00.000Z","2027-01-02T06:00:00.000Z"),day("2027-02-14T00:00:00.000Z","2027-02-14T06:00:00.000Z")]},
 "g3.json":{days:[day("2027-03-01T00:00:00.000Z","2027-03-31T06:00:00.000Z")]}
};
const reader=(table,names=["cycle-01","cycle-02","cycle-03","pairs"])=>({list:()=>names,read:p=>{
 if(!(p in table))throw Object.assign(Error("missing"),{code:"ENOENT"});
 return typeof table[p]==="string"?table[p]:JSON.stringify(table[p]);
}});
const at=(table,when)=>collectionWindow(readCycleWindows(".",reader(table)),Date.parse(when));

test("closed between cycles, open near each one, any number of cycles",()=>{
 assert.deepEqual(at(files,"2026-12-27T12:00:00Z"),{open:false,reason:"BETWEEN_CYCLES",nextOpensUtc:"2026-12-29T00:00:00.000Z"});
 assert.equal(at(files,"2026-12-29T00:00:00Z").cycle,2);
 assert.equal(at(files,"2027-02-18T05:59:00Z").cycle,2,"tail after the last day");
 assert.equal(at(files,"2027-02-20T00:00:00Z").nextOpensUtc,"2027-02-28T00:00:00.000Z","cycle 3 uses its own lead");
 assert.equal(at(files,"2027-03-31T06:00:00Z").open,false,"cycle 3 set no tail");
 assert.equal(at(files,"2027-04-02T00:00:00Z").nextOpensUtc,null);
});
test("anything unreadable keeps the jobs running",()=>{
 for(const broken of [{...files,"g2.json":"{"},{...files,"config/phase6b/cycle-02/stage-settings.json":{cycle:2}},
  {...files,"config/phase6b/cycle-02/stage-settings.json":{cycle:2,geometry:"g2.json",wakeLeadHours:-1}}])
  assert.equal(at(broken,"2026-12-27T12:00:00Z").open,true);
 assert.equal(at({},"2026-12-27T12:00:00Z").open,true,"no settings at all");
});
test("the committed Cycle 2 settings give a window that covers its first draw",()=>{
 const {windows,unreadable}=readCycleWindows(new URL("..",import.meta.url).pathname);
 if(!windows.length&&!unreadable.length)return; // settings are not copied into the overlay build
 assert.deepEqual(unreadable,[]);
 const two=windows.find(w=>w.cycle===2);
 // Read from the calendar the settings name, so a moved cycle moves the test.
 const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url),"utf8"));
 const days=read(read("config/phase6b/cycle-02/stage-settings.json").geometry).days;
 assert.ok(two.fromMs<=Date.parse(days[0].conservativeStartUtc)-3*86400000&&two.toMs>Date.parse(days.at(-1).conservativeEndUtc));
});
