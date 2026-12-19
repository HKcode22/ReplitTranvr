import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync,existsSync} from "node:fs";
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

test("C009: configured catalog verification isolates the read-only child from app and paid credentials",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-catalog-fixture-"));
 try{
  const code="a".repeat(40),marker=join(dir,"child-checked");
  // The shim checks only the child environment, never connects to a database.
  writeFileSync(join(dir,"git"),`#!/bin/sh
if [ "$ADB_AUTO_COLLECT" = 0 ]; then
  test -z "$DATABASE_URL$AERODATABOX_API_KEY$RAPIDAPI_KEY$NODE_OPTIONS" || exit 9
  test "$V39_PHASE6_PROCESS_ARMED" = 0 || exit 9
  test "$UV022_TEST_DAY_URL" = fixture-invalid-dsn || exit 9
  touch "${marker}"
fi
case "$1" in branch) echo phase6b/uv022-clean-restart;; rev-parse) echo ${code};; *) exit 2;; esac
`,{mode:0o755});
  const plan={schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,
   roles:{DAY_READER:{actor:"PRIVATE_READER",databaseUrlEnv:"UV022_TEST_DAY_URL",
    endpointSha256:"b".repeat(64),functions:[],tables:[{relation:"clean.fixture",select:true}]}}};
  const bytes=Buffer.from(JSON.stringify(plan)),pin=createHash("sha256").update(bytes).digest("hex");
  const env={PATH:dir+":"+process.env.PATH,ADB_AUTO_COLLECT:"1",V39_PHASE6_PROCESS_ARMED:"1",
   DATABASE_URL:"unrelated-app-secret",AERODATABOX_API_KEY:"unrelated-paid-secret",
   UV022_TEST_DAY_URL:"fixture-invalid-dsn",UV022_PROTECTED_ROLE_PLAN_BASE64:bytes.toString("base64"),
   UV022_PROTECTED_ROLE_PLAN_SHA256:pin};
  const run=extra=>spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--verify-configured-catalog"],
   {encoding:"utf8",env:{...env,...extra},timeout:10000});
  const out=run({});
  assert.equal(out.status,2,out.stderr);
  const result=JSON.parse(out.stdout);
  assert.equal(result.status,"ROLE_CATALOG_PARTIAL_HOLD_NO_GO");
  assert.deepEqual(result.heldAliases,["DAY_READER"]);
  assert.equal(result.databaseWrites,0);assert.equal(result.providerCalls,0);
  assert.ok(!out.stdout.includes("secret")&&!out.stdout.includes("fixture-invalid-dsn"));
  assert.equal(existsSync(marker),true);
  const bad=run({NODE_TLS_REJECT_UNAUTHORIZED:"0"});
  assert.equal(bad.status,2);assert.match(bad.stderr,/UNARMED_PROCESS_ENV_REQUIRED/);
  const reserved={...plan,roles:{DAY_READER:{...plan.roles.DAY_READER,databaseUrlEnv:"NODE_OPTIONS"}}};
  const raw=Buffer.from(JSON.stringify(reserved));
  const blocked=run({UV022_PROTECTED_ROLE_PLAN_BASE64:raw.toString("base64"),
   UV022_PROTECTED_ROLE_PLAN_SHA256:createHash("sha256").update(raw).digest("hex")});
  assert.equal(blocked.status,2);assert.equal(blocked.stdout,"");
 }finally{rmSync(dir,{recursive:true,force:true})}
});
