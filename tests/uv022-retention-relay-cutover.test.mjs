import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,mkdtempSync,writeFileSync,chmodSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
const path="scripts/uv022-retention-relay-cutover.sh";
const current=()=>{
 if(existsSync(path))return readFileSync(path,"utf8");
 // The offline complete-main overlay retains its original native
 // controller and may exclude branch-only owner-release helpers.
 const main=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 assert.match(main,/^name: Phase6 autonomous GitHub controller heartbeat \\(NO PROVIDER, NO GO\\)$/m);
 return null;
};
test("S048/T430: existing relay PR and scoped executable pin cutover is syntax-safe",()=>{
 const s=current();if(s===null)return;
 const q=spawnSync("bash",["-n",path],{timeout:3000,encoding:"utf8"});
 assert.equal(q.status,0,q.stderr);
 for(const marker of ["TARGET_SHA='7c17d960b1188ae5ef48dc0cb3021007d9402016'",
 "RELAY_BASE='e22cd1bca36a93bbb46bc22962a13b982b01ffec'",
 "PR_HEAD='4e01eb2cbc3b3f021124ffca899126c51c141301'",
 "PIN='P6_RELAY_APPROVED_EXECUTABLE_SHA'","gh pr merge",
 "--match-head-commit","gh api --method PATCH",
 "50745393920","50696116863 50696116870 50696116861 50696116869",
 "RELAY_MAIN_CHANGED_DURING_CUTOVER","TARGET_MAIN_CHANGED_DURING_CUTOVER",
 "NEXT rolling-root retention receipt"])assert.ok(s.includes(marker),marker);
 assert.doesNotMatch(s,/gh workflow run|gh run cancel|gh run rerun|--force|CREATE ROLE|TRUNCATE|DATABASE_URL|AERODATABOX_API_KEY/);
});
test("S048/T430: failed GitHub auth cannot merge or mutate the relay",()=>{
 const s=current();if(s===null)return;
 const dir=mkdtempSync(join(tmpdir(),"uv022-relay-cli-failure-"));
 try{
  const mock=join(dir,"gh");
  writeFileSync(mock,"#!/bin/sh\\nexit 17\\n".replaceAll("\\\\n","\\n"));
  chmodSync(mock,0o755);
  const out=spawnSync("bash",[path],{encoding:"utf8",timeout:3000,
   env:{...process.env,PATH:dir+":"+process.env.PATH,HOME:dir,GH_TOKEN:"",GITHUB_TOKEN:""}});
  assert.notEqual(out.status,0);
  assert.doesNotMatch(out.stdout,/UV022_RETENTION_BACKSTOP_RELAY_CODE_AND_PIN_ADOPTED/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
