import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";

const workflow=new URL("../.github/workflows/uv022-offline.yml",import.meta.url);
// The additive application fixture deliberately excludes the development CI workflow.
test("complete-main staging connects the same paths in the same order as offline CI",{skip:!existsSync(workflow)},()=>{
 const stage=readFileSync(new URL("../scripts/uv022-integration-plan.sh",import.meta.url),"utf8");
 const ci=readFileSync(workflow,"utf8");
 const stageTail=stage.slice(stage.lastIndexOf('ROOT=$(git rev-parse --show-toplevel)'));
 const ciBlock=ci.split('test "${#added[@]}" -gt 0')[1]?.split('test "$(git -C .uv022-main diff')[0];
 assert.ok(ciBlock,"complete-main CI overlay block must exist");
 const names=s=>[...s.matchAll(/bash [^\n]*? --connect-([a-z0-9-]+) /g)].map(m=>m[1]);
 const expected=names(ciBlock);
 assert.ok(expected.length>=12,"complete-main CI must contain the reviewed connections");
 assert.equal(new Set(expected).size,expected.length,"duplicate CI connection");
 assert.deepEqual(names(stageTail),expected);
});

test("complete-main modified paths have one shared, bounded source for staging and CI",()=>{
 const {execFileSync}=process.getBuiltinModule("node:child_process");
 const script="scripts/uv022-integration-plan.sh";
 const paths=execFileSync("bash",[script,"--expected-modified-paths"],{encoding:"utf8"}).trim().split("\n");
 assert.equal(paths.length,31);
 assert.equal(new Set(paths).size,paths.length);
 assert.ok(paths.every(p=>/^(?:\.github\/workflows|scripts|server\/lib\/disruption|tests)\/[A-Za-z0-9_.-]+$/.test(p)));
 assert.ok(paths.includes("scripts/v39_phase6_private_current_t24_worker_v39.mjs"));
 assert.ok(paths.includes("server/lib/disruption/phase7ContinuousGateOutTarget_v39.ts"));
 const source=readFileSync(new URL("../"+script,import.meta.url),"utf8");
 const stage=source.slice(source.lastIndexOf("ROOT=$(git rev-parse --show-toplevel)"));
 assert.match(stage,/--expected-modified-paths/);
 assert.doesNotMatch(stage,/\bmapfile\b[^\n]*<|\$\(realpath\s/);
 if(existsSync(workflow)){
  const ci=readFileSync(workflow,"utf8");
  assert.match(ci,/uv022-integration-plan\.sh --expected-modified-paths/);
 }
});
