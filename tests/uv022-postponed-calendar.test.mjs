import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url),"utf8"));
const settings=read("config/phase6b/cycle-02/stage-settings.json");

// Owner direction of 2026-12-29 (evening), replacing "not before 4 January":
// start on 2 January UTC if ready, so no paid request before 31 December Pacific.
test("the replacement calendar makes no request before 31 December Pacific, T-24h included",{skip:!settings.nextGeometry},()=>{
 const geometry=read(settings.nextGeometry),first=Math.min(...geometry.days.map(d=>Date.parse(d.conservativeStartUtc)));
 assert.equal(geometry.days.length,31);
 assert.ok(first-(24*60+15)*60000>=Date.parse("2026-12-31T08:00:00.000Z"));
 assert.equal(geometry.days.filter(d=>d.pairId!==null).length,10);
});

// The complete-main job copies only listed files. A calendar file that is not
// listed fails that job after the release has started.
test("every file the cycle settings name is carried into the complete-main job",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 const named=[settings.geometry,settings.nextGeometry,settings.frame,settings.seed,settings.seedWitness,...Object.values(settings.next??{}),
  "config/phase6b/cycle-02/frame-readback-x.json","config/phase6b/cycle-02/seed-witness-x.json"].filter(Boolean);
 for(const file of [".github/workflows/uv022-offline.yml","scripts/uv022-integration-plan.sh"]){
  const text=readFileSync(new URL("../"+file,import.meta.url),"utf8");
  const line=text.split("\n").find(l=>l.includes("config/phase6b/cycle-02/stage-settings.json|"));
  const listed=line.trim().replace(/\)\s.*$|\)$/,"").split("|").map(p=>new RegExp("^"+p.replace(/\./g,"\\.").replace(/\*/g,".*")+"$"));
  const trees=text.split("\n").filter(l=>l.includes("ls-tree -r")).join(" ");
  for(const name of named){
   assert.ok(listed.some(r=>r.test(name)),file+" does not copy "+name);
   assert.ok(trees.split(/\s+/).some(t=>name===t||name.startsWith(t+"/")),file+" does not list "+name);
  }
 }
});
