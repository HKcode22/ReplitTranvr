import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const FILE="scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh";
const config=readFileSync(".replit","utf8");
const pins=[...config.matchAll(/^build = \["bash", "scripts\/v39_phase5_callback_release_v6_reviewed_build_v39\.sh", "([0-9a-f]{40})"\]$/gm)];
const PIN=pins[0]?.[1]??"";
describe("V6 candidate callback-only source release (no publication)",()=>{
 it("pins the committed source ancestor and keeps strict source equivalence",()=>{
  const source=readFileSync(FILE,"utf8"),cfg=readFileSync(".replit","utf8");
  expect(pins).toHaveLength(1);
  expect(PIN).toMatch(/^[0-9a-f]{40}$/);
  expect(cfg).toContain('build = ["bash", "'+FILE+'", "'+PIN+'"]');
  expect(source).toContain('git merge-base --is-ancestor "$PIN" HEAD');
  expect(source).toContain("client server shared package.json package-lock.json scripts");
  expect(source).toContain('git show "$PIN:.replit"');
  expect(source).toContain("cmp -s - .replit");
  expect(source).toContain("phase6_paid_launch_authorized:false");
  expect(spawnSync("bash",["-n",FILE],{timeout:10000}).status).toBe(0);
  const invalidMode=spawnSync("bash",[FILE,PIN,"--publish"],{encoding:"utf8",timeout:10000});
  expect(invalidMode.status).toBe(2);expect(invalidMode.stderr).toContain("reason=INVALID_BUILD_MODE");
  const invalidPin=spawnSync("bash",[FILE,"main","--verify-only"],{encoding:"utf8",timeout:10000});
  expect(invalidPin.status).toBe(2);expect(invalidPin.stderr).toContain("reason=INVALID_REVIEWED_PIN");
 });
 it("requires exact committed pin whenever the full history is available",()=>{
  const ancestor=spawnSync("git",["merge-base","--is-ancestor",PIN,"HEAD"],{timeout:10000});
  const result=spawnSync("bash",[FILE,PIN,"--verify-only"],{encoding:"utf8",timeout:20000});
  if(ancestor.status===0){expect(result.status).toBe(0);expect(result.stdout).toContain("PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED");}
  else expect(result.status).toBe(2);
  if(ancestor.status===0&&result.status===0){
   const invalidOverride=spawnSync("bash",[FILE,PIN,"--verify-only"],{encoding:"utf8",timeout:20000,env:{...process.env,V39_BUILD_GIT_HEAD:"invalid-ci-only-override"}});
   expect(invalidOverride.status).toBe(2);expect(invalidOverride.stderr).toContain("reason=BUILD_GIT_HEAD_OVERRIDE_MISMATCH");
   expect(invalidOverride.stderr).not.toContain("invalid-ci-only-override");
  }
 });
});
