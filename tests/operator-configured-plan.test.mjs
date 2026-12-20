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
  // Multiple aliases of one actor may share the same scoped credential.
  const sourceRole={actor:"SOURCE",databaseUrlEnv:"UV022_TEST_DAY_URL",
   endpointSha256:"b".repeat(64),functions:[],tables:[{relation:"clean.fixture",select:true}]};
  const shared=Buffer.from(JSON.stringify({...plan,roles:{SOURCE_WRITE:sourceRole,SOURCE_READ:sourceRole}}));
  const sharedOut=run({UV022_PROTECTED_ROLE_PLAN_BASE64:shared.toString("base64"),UV022_PROTECTED_ROLE_PLAN_SHA256:createHash("sha256").update(shared).digest("hex")});
  assert.equal(sharedOut.status,2,sharedOut.stderr);
  assert.deepEqual(JSON.parse(sharedOut.stdout).heldAliases,["SOURCE_READ","SOURCE_WRITE"]);
  const bad=run({NODE_TLS_REJECT_UNAUTHORIZED:"0"});
  assert.equal(bad.status,2);assert.match(bad.stderr,/UNARMED_PROCESS_ENV_REQUIRED/);
  const reserved={...plan,roles:{DAY_READER:{...plan.roles.DAY_READER,databaseUrlEnv:"NODE_OPTIONS"}}};
  const raw=Buffer.from(JSON.stringify(reserved));
  const blocked=run({UV022_PROTECTED_ROLE_PLAN_BASE64:raw.toString("base64"),
   UV022_PROTECTED_ROLE_PLAN_SHA256:createHash("sha256").update(raw).digest("hex")});
  assert.equal(blocked.status,2);assert.equal(blocked.stdout,"");
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("C009: catalog diagnosis reports safe local blockers without connecting or exposing secrets",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-diagnostic-fixture-"));
 try{
  const code="a".repeat(40),hash=x=>createHash("sha256").update(x).digest("hex");
  writeFileSync(join(dir,"git"),`#!/bin/sh
case "$1" in branch) echo phase6b/uv022-clean-restart;; rev-parse) echo ${code};; *) exit 2;; esac
`,{mode:0o755});
  const raw="postgres://phase5_p5_source_login_20261108:fixture-password@db.example.org:5432/study?sslmode=verify-full";
  const plan={schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,roles:{
   SOURCE_WRITE:{actor:"SOURCE",databaseUrlEnv:"UV022_TEST_SOURCE_URL",endpointSha256:hash("db.example.org:5432/study"),functions:[],tables:[{relation:"clean.fixture",select:true}]},
   SOURCE_READ:{actor:"SOURCE",databaseUrlEnv:"UV022_TEST_SOURCE_URL",endpointSha256:hash("db.example.org:5432/study"),functions:[],tables:[{relation:"clean.fixture",select:true}]}
  }};
  const bytes=Buffer.from(JSON.stringify(plan)),wire={UV022_PROTECTED_ROLE_PLAN_BASE64:bytes.toString("base64"),UV022_PROTECTED_ROLE_PLAN_SHA256:hash(bytes)};
  const run=extra=>spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--diagnose-configured-catalog"],{encoding:"utf8",env:{PATH:dir+":"+process.env.PATH,DATABASE_URL:"unrelated-private",...extra}});
  let out=run({}),r=JSON.parse(out.stdout);
  assert.equal(out.status,2);assert.equal(r.reason,"EXISTING_REVIEWED_ROLE_PLAN_NOT_CONFIGURED");
  out=run({...wire,UV022_TEST_SOURCE_URL:raw});r=JSON.parse(out.stdout);
  assert.equal(r.planValidated,true);assert.equal(r.roleCatalogQueried,false);
  assert.equal(r.credentialShapeByAlias.SOURCE_WRITE,"LOCAL_SHAPE_VALID_CATALOG_UNVERIFIED");
  assert.equal(r.credentialShapeByAlias.SOURCE_READ,"LOCAL_SHAPE_VALID_CATALOG_UNVERIFIED");
  assert.ok(r.missingRoleAliases.includes("PRE_WRITER"));assert.equal(r.databaseWrites,0);
  assert.ok(!out.stdout.includes("fixture-password")&&!out.stdout.includes("db.example.org")&&!out.stdout.includes("unrelated-private"));
  out=run({...wire,UV022_TEST_SOURCE_URL:"invalid-secret"});r=JSON.parse(out.stdout);
  assert.equal(r.credentialShapeByAlias.SOURCE_WRITE,"LOCAL_SHAPE_OR_PIN_REFUSED");
  out=run({...wire,UV022_PROTECTED_ROLE_PLAN_SHA256:"b".repeat(64)});r=JSON.parse(out.stdout);
  assert.equal(r.reason,"REVIEWED_PLAN_PIN_OR_CONTRACT_REFUSED");
  const stale=Buffer.from(JSON.stringify({...plan,reviewedCodeSha:"c".repeat(40)}));
  out=run({UV022_PROTECTED_ROLE_PLAN_BASE64:stale.toString("base64"),UV022_PROTECTED_ROLE_PLAN_SHA256:hash(stale)});
  assert.equal(JSON.parse(out.stdout).reason,"REVIEWED_CODE_SHA_MISMATCH");
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("C009: scoped catalog checks isolate existing actor credentials and missing horizons",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-scoped-catalog-"));
 try{
  const code="a".repeat(40),marker=join(dir,"scoped-child");
  writeFileSync(join(dir,"git"),`#!/bin/sh
if [ "$ADB_AUTO_COLLECT" = 0 ]; then
 test "$UV022_TEST_DAY_URL" = fixture-invalid-day || exit 9
 test -z "$UV022_TEST_SOURCE_URL$DATABASE_URL$AERODATABOX_API_KEY" || exit 9
 touch "${marker}"
fi
case "$1" in branch) echo phase6b/uv022-clean-restart;; rev-parse) echo ${code};; *) exit 2;; esac
`,{mode:0o755});
  const role=(actor,databaseUrlEnv)=>({actor,databaseUrlEnv,endpointSha256:"b".repeat(64),functions:[],tables:[{relation:"clean.fixture",select:true}]});
  const plan=Buffer.from(JSON.stringify({schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,
   roles:{DAY_READER:role("PRIVATE_READER","UV022_TEST_DAY_URL"),SOURCE_WRITE:role("SOURCE","UV022_TEST_SOURCE_URL")}}));
  const env={PATH:dir+":"+process.env.PATH,UV022_PROTECTED_ROLE_PLAN_BASE64:plan.toString("base64"),
   UV022_PROTECTED_ROLE_PLAN_SHA256:createHash("sha256").update(plan).digest("hex"),
   UV022_TEST_DAY_URL:"fixture-invalid-day",UV022_TEST_SOURCE_URL:"fixture-invalid-source",
   DATABASE_URL:"unrelated-private",AERODATABOX_API_KEY:"unrelated-paid"};
  const run=scope=>spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--verify-configured-catalog-scope",scope],{encoding:"utf8",env,timeout:10000});
  const out=run("lane:PREPARE");assert.equal(out.status,2,out.stderr);
  const result=JSON.parse(out.stdout);
  assert.equal(result.status,"SCOPED_ACTOR_CATALOG_PARTIAL_HOLD_NO_GO");
  assert.deepEqual(result.heldAliases,["DAY_READER","PREPARE"]);
  assert.equal(result.databaseWrites,0);assert.equal(result.providerCalls,0);assert.ok(existsSync(marker));
  assert.ok(!out.stdout.includes("fixture-invalid")&&!out.stdout.includes("unrelated"));
  const invalid=run("lane:UNKNOWN");assert.equal(invalid.status,2);assert.match(invalid.stderr,/PLAN_ARGUMENTS_MISSING/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("I412/T409: scoped local role catalog diagnosis isolates independent actors with no SQL or leaked URLs",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-scope-diagnose-"));
 try{
  const code="a".repeat(40),hash=x=>createHash("sha256").update(x).digest("hex");
  writeFileSync(join(dir,"git"),'#!/bin/sh\ncase "$1" in branch) echo phase6b/uv022-clean-restart;; rev-parse) echo '+code+';; *) exit 2;; esac\n',{mode:0o755});
  const endpoint="db.example.org:5432/study",pin=hash(endpoint);
  const sourceUrl="postgres://phase5_p5_source_login_20261108:source-private@"+endpoint+"?sslmode=verify-full";
  const researchUrl="postgres://phase7_expiry_reader_prod20261120:research-private@"+endpoint+"?sslmode=verify-full";
  const role=(actor,name)=>({actor,databaseUrlEnv:name,endpointSha256:pin,functions:[],tables:[{relation:"clean.fixture",select:true}]});
  const plan=Buffer.from(JSON.stringify({schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,roles:{
   SOURCE_WRITE:role("SOURCE","UV022_TEST_SOURCE_URL"),
   SOURCE_READ:role("SOURCE","UV022_TEST_SOURCE_URL"),
   RESEARCH_EXPIRY_READER:role("RESEARCH_EXPIRY_READER","UV022_TEST_RESEARCH_URL")
  }}));
  const wire={UV022_PROTECTED_ROLE_PLAN_BASE64:plan.toString("base64"),UV022_PROTECTED_ROLE_PLAN_SHA256:hash(plan)};
  const env={PATH:dir+":"+process.env.PATH,DATABASE_URL:"not-a-credential-to-echo",
   AERODATABOX_API_KEY:"not-a-provider-token-to-echo",UV022_TEST_SOURCE_URL:sourceUrl,
   UV022_TEST_RESEARCH_URL:researchUrl,...wire};
  const run=(scope,more={})=>spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--diagnose-configured-catalog-scope",scope],{env:{...env,...more},encoding:"utf8",timeout:10000});
  let out=run("science:RESEARCH_RETENTION_VERIFY");let result=JSON.parse(out.stdout);
  assert.equal(out.status,0,out.stderr);
  assert.equal(result.status,"CATALOG_LOCAL_CHECKS_PASSED_NOT_COMMISSIONED");
  assert.equal(result.scope,"science:RESEARCH_RETENTION_VERIFY");
  assert.deepEqual(Object.keys(result.credentialShapeByAlias),["RESEARCH_EXPIRY_READER"]);
  assert.deepEqual(result.missingRoleAliases,[]);
  assert.equal(result.roleCatalogQueried,false);assert.equal(result.providerCalls,0);
  assert.equal(result.databaseWrites,0);assert.equal(result.productionCommissioned,false);
  assert.equal(result.paidGo,false);
  assert.ok(!out.stdout.includes("source-private")&&!out.stdout.includes("research-private")&&!out.stdout.includes("db.example.org"));
  out=run("lane:SOURCE");result=JSON.parse(out.stdout);
  assert.equal(out.status,2,out.stderr);
  assert.equal(result.status,"CATALOG_DIAGNOSTIC_NO_GO");
  assert.equal(result.scope,"lane:SOURCE");
  assert.deepEqual(result.missingRoleAliases,["DAY_READER","HTTP_RECEIPT_READER"]);
  assert.deepEqual(Object.keys(result.credentialShapeByAlias),["SOURCE_WRITE"]);
  assert.ok(!out.stdout.includes("RESEARCH_EXPIRY_READER")&&!out.stdout.includes("research-private"));
  out=run("science:RESEARCH_RETENTION_VERIFY",{UV022_TEST_RESEARCH_URL:"invalid-dsn-secret"});
  result=JSON.parse(out.stdout);assert.equal(out.status,2);
  assert.equal(result.credentialShapeByAlias.RESEARCH_EXPIRY_READER,"LOCAL_SHAPE_OR_PIN_REFUSED");
  assert.ok(!out.stdout.includes("invalid-dsn-secret"));
  out=run("science:RESEARCH_RETENTION_VERIFY",{UV022_PROTECTED_ROLE_PLAN_SHA256:"f".repeat(64)});
  result=JSON.parse(out.stdout);assert.equal(out.status,2);
  assert.equal(result.reason,"REVIEWED_PLAN_PIN_OR_CONTRACT_REFUSED");
  assert.equal(result.roleCatalogQueried,false);
  const invalid=run("science:NOT_AN_APPROVED_SCOPE");
  assert.equal(invalid.status,2);
  assert.equal(invalid.stdout,"");
  assert.match(invalid.stderr,/PLAN_ARGUMENTS_MISSING/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
