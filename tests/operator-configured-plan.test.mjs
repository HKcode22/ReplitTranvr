import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
// Hosted checkout is detached. A disposable git shim supplies the same exact
// branch and HEAD strings used by the CLI, without modifying the test checkout.
test("C009: configured role-plan preflight uses existing protected bytes and never opens SQL",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-audit-fixture-"));
 try{
  const code="a".repeat(40);
  writeFileSync(join(dir,"git"),'#!/bin/sh\ncase "$1" in branch) echo phase6b/uv022-clean-restart;; rev-parse) echo '+code+';; *) exit 2;; esac\n',{mode:0o755});
  const plan=Buffer.from(JSON.stringify({schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,roles:{DAY_READER:{actor:"PRIVATE_READER",databaseUrlEnv:"UV022_TEST_DAY_URL",endpointSha256:"b".repeat(64),functions:[],tables:[{relation:"clean.fixture",select:true}]}}}));
  const pin=createHash("sha256").update(plan).digest("hex"),path=join(dir,"role-plan.json");
  writeFileSync(path,plan);
  const base={PATH:dir+":"+process.env.PATH,UV022_TEST_DAY_URL:"secret-fixture-not-a-real-dsn",DATABASE_URL:"unrelated-secret",AERODATABOX_API_KEY:"unrelated-paid-secret"};
  const run=more=>spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--preflight-configured-plan"],{encoding:"utf8",env:{...base,...more}});
  const none=run({});assert.equal(none.status,2);assert.match(none.stderr,/EXISTING_REVIEWED_ROLE_PLAN_NOT_CONFIGURED/);
  const wire={UV022_PROTECTED_ROLE_PLAN_BASE64:plan.toString("base64"),UV022_PROTECTED_ROLE_PLAN_SHA256:pin};
  for(const more of [wire,{UV022_REVIEWED_ROLE_PLAN_PATH:path,UV022_REVIEWED_ROLE_PLAN_SHA256:pin}]){
   const out=run(more);assert.equal(out.status,0,out.stderr);const result=JSON.parse(out.stdout);
   assert.equal(result.roleCatalogQueried,false);assert.equal(result.providerCalls,0);assert.equal(result.databaseWrites,0);
   assert.deepEqual(result.configuredAliases,["DAY_READER"]);assert.equal(result.preHorizonConfiguration["T-6h"],"CONFIG_MISSING_NO_GO");
   assert.ok(!out.stdout.includes("secret-fixture")&&!out.stdout.includes("unrelated-secret"));
  }
  const conflict=run({...wire,UV022_REVIEWED_ROLE_PLAN_PATH:path,UV022_REVIEWED_ROLE_PLAN_SHA256:"c".repeat(64)});
  assert.equal(conflict.status,2);assert.match(conflict.stderr,/CONFIGURATION_CONFLICT/);
  const bad=run({...wire,UV022_PROTECTED_ROLE_PLAN_BASE64:"bad!"});assert.equal(bad.status,2);assert.match(bad.stderr,/ENCODING_INVALID/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
