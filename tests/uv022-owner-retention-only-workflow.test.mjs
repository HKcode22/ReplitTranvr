import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const path="scripts/uv022-owner-restore-independent-retention-only.sh";
const script=readFileSync(path,"utf8");
test("S112 syntax is valid bash and all mutable actions are restricted to one no-provider original retention workflow",()=>{
 const check=spawnSync("bash",["-n",path],{encoding:"utf8",timeout:5000});
 assert.equal(check.status,0,check.stderr);
 assert.match(script,/MAIN='7c17d960b1188ae5ef48dc0cb3021007d9402016'/);
 assert.match(script,/ID=420741885/);
 assert.match(script,/NAME='phase5-primary-fids-expiry-no-provider.yml'/);
 assert.match(script,/repos\/\$R\/actions\/workflows\/\$ID\/enable/);
 assert.doesNotMatch(script,/gh (?:workflow run|secret set|variable set|pr merge|run rerun|repo delete)/);
 assert.doesNotMatch(script,/-X (?:POST|PATCH|DELETE) /);
 assert.doesNotMatch(script,/\b(?:AERODATABOX_API_KEY|RAPIDAPI_KEY)=['"]?[^'"]{2,}/);
});
test("S112 never enables a paid main SOURCE, POST or scheduled old root workflow",()=>{
 for(const workflow of [
 "phase5-one-signed-day-source-child-dispatch.yml",
 "phase5-one-signed-future-post-v0083-main-manual.yml",
 "phase6-autonomous-gh-controller-heartbeat-no-provider.yml"])
   assert.ok(script.includes(workflow));
 assert.match(script,/PAID_OR_CONTROLLER_MAIN_NOT_DISABLED/);
 assert.match(script,/POSTENABLE_MAIN_OVERLAP/);
 for(const name of ["AERODATABOX_API_KEY: ''","RAPIDAPI_KEY: ''",
 "ADB_AUTO_COLLECT: '0'","V39_PHASE6_PROCESS_ARMED: '0'"])
   assert.ok(script.includes(name));
 assert.match(script,/P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA/);
 assert.match(script,/P5_PRIMARY_FIDS_EXPIRY_APPROVAL/);
 assert.match(script,/P5_PRIMARY_FIDS_EXPIRY_ENABLED/);
 assert.match(script,/S112_ACTUAL_DUE_SQL_AND_PRIVATE_P7_READBACK_STILL_REQUIRED/);
});
