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
