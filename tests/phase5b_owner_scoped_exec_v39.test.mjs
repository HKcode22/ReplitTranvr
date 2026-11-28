import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {scopedOwnerEnvironment} from "../scripts/v39_phase5b_owner_scoped_exec_v39.mjs";
const env={PATH:process.env.PATH,HOME:process.env.HOME,GH_TOKEN:"fixture-gh",GITHUB_TOKEN:"fixture-github",DATABASE_URL:"fixture-owner-db",
 AERODATABOX_API_KEY:"fixture-provider",P6_PHASE7_POST_OUTCOME_ISSUER_PRIVATE_KEY_BASE64:"fixture-signer",
 P6_PHASE7_PRE_READBACK_DATABASE_URL:"fixture-reader",NODE_OPTIONS:"--no-warnings",NODE_PATH:"fixture-path",BASH_ENV:"fixture-bash",V39_PHASE6_OWNER_APPROVED:"1"};
for(const mode of ["GH_ONLY","DB_AND_GH","FREE_ACCOUNT_ONLY"])test(mode+" passes only its credential scope to a real child",()=>{
 const projected=scopedOwnerEnvironment(mode,env);
 const r=spawnSync(process.execPath,["-e","console.log(JSON.stringify(Object.fromEntries(Object.entries(process.env).filter(([k])=>!['PATH','HOME'].includes(k)))))"],{env:projected,encoding:"utf8"});
 assert.equal(r.status,0,r.stderr);const actual=JSON.parse(r.stdout);
 for(const k of ["P6_PHASE7_POST_OUTCOME_ISSUER_PRIVATE_KEY_BASE64","P6_PHASE7_PRE_READBACK_DATABASE_URL","NODE_OPTIONS","NODE_PATH","BASH_ENV"])assert(!Object.hasOwn(actual,k));
 assert.equal(Object.hasOwn(actual,"DATABASE_URL"),mode==="DB_AND_GH");
 assert.equal(Object.hasOwn(actual,"AERODATABOX_API_KEY"),mode==="FREE_ACCOUNT_ONLY");
 assert.equal(Object.hasOwn(actual,"GH_TOKEN"),mode!=="FREE_ACCOUNT_ONLY");
 assert.equal(actual.V39_PHASE6_OWNER_APPROVED,"0");assert.equal(actual.GH_HOST,"github.com");
});
test("unknown scopes cannot fall back to the ambient owner environment",()=>assert.throws(()=>scopedOwnerEnvironment("ALL",env),/HOLD_P5B_OWNER_ENV_SCOPE/));
