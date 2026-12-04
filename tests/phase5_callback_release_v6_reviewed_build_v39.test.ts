import {describe,it,expect} from "vitest";
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
const FILE="scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh";
const config=readFileSync(".replit","utf8");
const pins=[...config.matchAll(/^build = \["bash", "scripts\/v39_phase5_callback_release_v6_reviewed_build_v39\.sh", "([0-9a-f]{40})"\]$/gm)];
const PIN=pins[0]?.[1]??"";
describe("V6 candidate callback-only source release (no publication)",()=>{
 it("S016/S017 existing path-limited V6 CI covers every guarded executable root and reviewed stacks",()=>{
  const workflow=readFileSync(".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml","utf8");
  const pr=workflow.split("  pull_request:\n")[1]?.split("\n  push:\n")[0]??"";
  const push=workflow.split("  push:\n")[1]?.split("\npermissions:\n")[0]??"";
  expect(pr).toContain("    branches: [main, 'phase5b/**']");
  expect(push).toContain("    branches: [main]");
  for(const event of [pr,push]){
   for(const path of [".replit","client/**","server/**","shared/**","scripts/**","package.json","package-lock.json",
     "vite.config.ts","tsconfig.json","postcss.config.js","tailwind.config.ts","tailwind.config.js","components.json","drizzle.config.ts"]){
    expect(event).toContain("      - '"+path+"'");
   }
   expect(event.split("      - 'scripts/build.ts'").length).toBe(2);
  }
  expect(workflow).not.toMatch(/^ {2}pull_request_target:/m);
  expect(workflow).toContain("contents: read");
  expect(workflow).toContain("V39_PHASE6_PROCESS_ARMED: '0'");
  expect(workflow).toContain("AERODATABOX_API_KEY: ''");
  expect(workflow).toContain("DATABASE_URL: ''");
  expect(workflow).toContain("fetch-depth: 0");
 });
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
  const source=readFileSync(FILE,"utf8");
  const guardedInputs=source.match(/git diff --quiet "\$PIN" HEAD -- \\\n([\s\S]*?) \|\| hold EXECUTABLE_DRIFT_AFTER_PIN/);
  expect(guardedInputs,"V6 executable-input list").not.toBeNull();
  const inputPaths=guardedInputs![1].trim().split(/\s+/);
  const executableDrift=spawnSync("git",["diff","--quiet",PIN,"HEAD","--",...inputPaths],{timeout:10000});
  const result=spawnSync("bash",[FILE,PIN,"--verify-only"],{encoding:"utf8",timeout:20000});
  // Surface only the wrapper's fixed diagnostic class, never arbitrary output.
  const reason=result.stderr?.match(/PHASE5_CALLBACK_REVIEWED_SOURCE_BUILD_HOLD reason=([A-Z_]+)/)?.[1]??"NO_FIXED_HOLD_REASON";
  if(ancestor.status===0&&executableDrift.status===0){
   expect(result.status,"V6 verify-only: "+reason).toBe(0);
   expect(result.stdout).toContain("PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED");
  }else if(ancestor.status===0&&executableDrift.status===1){
   expect(result.status).toBe(2);
   expect(reason).toBe("EXECUTABLE_DRIFT_AFTER_PIN");
  }else{
   expect(result.status).toBe(2);
  }
  if(ancestor.status===0&&result.status===0){
   const invalidOverride=spawnSync("bash",[FILE,PIN,"--verify-only"],{encoding:"utf8",timeout:20000,env:{...process.env,V39_BUILD_GIT_HEAD:"invalid-ci-only-override"}});
   expect(invalidOverride.status).toBe(2);expect(invalidOverride.stderr).toContain("reason=BUILD_GIT_HEAD_OVERRIDE_MISMATCH");
   expect(invalidOverride.stderr).not.toContain("invalid-ci-only-override");
  }
 });

 it("proves a stale ancestor refuses real executable drift without weakening the valid-pin path",()=>{
  const root=mkdtempSync(join(tmpdir(),"phase5-v6-pin-"));
  const git=(...args:string[])=>{
   const r=spawnSync("git",args,{cwd:root,encoding:"utf8",timeout:10000,env:{...process.env,GIT_AUTHOR_NAME:"Offline fixture",GIT_AUTHOR_EMAIL:"fixture@example.invalid",GIT_COMMITTER_NAME:"Offline fixture",GIT_COMMITTER_EMAIL:"fixture@example.invalid",GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null"}});
   expect(r.status,args.join(" ")+": "+r.stderr).toBe(0);
   return r.stdout.trim();
  };
  try{
   git("init","-q");mkdirSync(join(root,"scripts"));mkdirSync(join(root,"server"));
   writeFileSync(join(root,FILE),readFileSync(FILE));
   writeFileSync(join(root,"server","fixture.ts"),"export const value = 1;\n");
   writeFileSync(join(root,".replit"),'build = ["bash", "scripts/v39_phase5_callback_release_v5_reviewed_build_v39.sh"]\n');
   git("add",".");git("commit","-qm","reviewed original source");
   const pin=git("rev-parse","HEAD");
   writeFileSync(join(root,".replit"),'build = ["bash", "'+FILE+'", "'+pin+'"]\n');
   git("add",".replit");git("commit","-qm","reviewed pin");
   const run=()=>spawnSync("bash",[FILE,pin,"--verify-only"],{cwd:root,encoding:"utf8",timeout:10000,env:{...process.env,V39_BUILD_GIT_HEAD:""}});
   const good=run();
   expect(good.status,good.stderr).toBe(0);
   expect(good.stdout).toContain("PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED");
   writeFileSync(join(root,"server","fixture.ts"),"export const value = 2;\n");
   git("add","server/fixture.ts");git("commit","-qm","unreviewed executable drift");
   const stale=run();
   expect(stale.status,stale.stderr).toBe(2);
   expect(stale.stderr).toContain("reason=EXECUTABLE_DRIFT_AFTER_PIN");
   expect(stale.stdout).not.toContain("PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED");
  }finally{rmSync(root,{recursive:true,force:true});}
 });
});
