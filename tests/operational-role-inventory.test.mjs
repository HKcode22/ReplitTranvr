
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {productionActors} from "../server/collection/roles.mjs";
import {protectedLaneRoleAliases,protectedScientificRoleAliases,protectedRoleActorAliases} from "../server/collection/protected-runtime.mjs";
import {runtimeLaneNames} from "../server/collection/runtime.mjs";

test("C009/S009: actual protected SOURCE/PRE/POST/retention actor map is one immutable operational inventory",()=>{
 const map=protectedLaneRoleAliases;
 assert.deepEqual(Object.keys(map),["SOURCE","PREPARE","PRE","POST_ACQUIRE","POST_RECOVER","PRIMARY_RETENTION","PRIVATE_RETENTION"]);
 for(const [lane,aliases] of Object.entries(map)){
  assert.ok(Object.isFrozen(aliases));
  assert.ok(runtimeLaneNames.includes(lane));
  assert.equal(aliases.length,new Set(aliases).size);
  for(const alias of aliases){
   assert.ok(Object.hasOwn(protectedRoleActorAliases,alias));
   assert.ok(Object.hasOwn(productionActors,protectedRoleActorAliases[alias]));
  }
 }
 assert.deepEqual(map.SOURCE,["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER"]);
 assert.deepEqual(map.PRE,["DAY_READER","PRE_WRITER","SOURCE_READ","FRAGMENT_READER"]);
 assert.deepEqual(map.POST_ACQUIRE,["SOURCE_WRITE","POST_REVIEW","POST_RESERVE","HTTP_RECEIPT_READER","DAY_READER"]);
 assert.deepEqual(map.POST_RECOVER,["DAY_READER","SOURCE_READ"]);
 assert.deepEqual(map.PRIMARY_RETENTION,["PRIMARY_WRITER","PRIMARY_READER"]);
 assert.deepEqual(map.PRIVATE_RETENTION,["PRIVATE_WRITER","PRIVATE_READER"]);
 assert.ok(Object.isFrozen(map));
});
test("C009/S009: offline operator inventory lists actual actor bindings without credential or commissioning claim",()=>{
 const cmd=spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--inventory"],{
  encoding:"utf8",env:{PATH:process.env.PATH??"",LANG:"C",HOME:process.env.HOME??""}
 });
 assert.equal(cmd.status,0,cmd.stderr);
 const out=JSON.parse(cmd.stdout);
 assert.equal(out.status,"UV022_OFFLINE_RUNTIME_INVENTORY");
 assert.deepEqual(out.lanes,runtimeLaneNames);
 assert.deepEqual(out.coreLaneRoleBindings.SOURCE.map(x=>x.alias),protectedLaneRoleAliases.SOURCE);
 assert.deepEqual(out.coreLaneRoleBindings.POST_ACQUIRE.map(x=>x.actor),protectedLaneRoleAliases.POST_ACQUIRE.map(a=>protectedRoleActorAliases[a]));
 assert.ok(out.modeDependentLanes.includes("PRE_REVIEW"));
 assert.ok(out.modeDependentLanes.includes("WEATHER"));
 assert.ok(out.modeDependentLanes.includes("ADS_B"));
 assert.deepEqual(out.scientificModeRoleBindings.POST_SETTLE.map(x=>x.alias),
  protectedScientificRoleAliases.POST_SETTLE);
 assert.deepEqual(out.scientificModeRoleBindings.P7_JOINT_RETAINED_CANDIDATE.map(x=>x.alias),
  ["FRAGMENT_READER","BUNDLE_READER"]);
 assert.equal(out.physicalGateOutSourceIdentityAndRightsNotEstablished,true);
 assert.equal(out.contractCommissioningVerified,false);
 assert.equal(out.roleGrantCreated,false);
 assert.equal(out.liveStartupEnabled,false);
 assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);
 assert.ok(!/postgresql:\/\//i.test(cmd.stdout));
 assert.ok(!/password|dsn|secret/i.test(cmd.stdout));
});

import {createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const operatorAuditExecutable=fileURLToPath(new URL("../scripts/uv022-operator-audit.mjs",import.meta.url));
const authorizedCheckout=()=>{
 const r=spawnSync("git",["branch","--show-current"],{encoding:"utf8"});
 return r.status===0&&r.stdout.trim()==="phase6b/uv022-clean-restart";
};
const assertDetachedMainFailClosed=result=>{
 // Original main is integrated into disposable CI at a detached HEAD:
 // the CLI must NOT accept that uncommissioned worktree as an owner role.
 assert.equal(result.status,2,result.stderr);
 assert.equal(result.stdout,"");
 assert.match(result.stderr,/AUTHORIZED_BRANCH_REQUIRED/);
};

test("C009/S009/F048: pinned read-only plan audit never opens an unreviewed role or reports activation",()=>{
 const actual=spawnSync("git",["rev-parse","HEAD"],{encoding:"utf8"});
 assert.equal(actual.status,0,actual.stderr);
 const sha=s=>createHash("sha256").update(s).digest("hex");
 const contract={actor:"SOURCE",databaseUrlEnv:"UV022_TEST_SOURCE_URL",
  endpointSha256:sha("reviewed endpoint pin"),functions:[],
  tables:[{relation:"clean.flight_population",select:true,insert:false,
   update:false,delete:false,truncate:false}]};
 const plan={schema:"v39.uv022.protected-role-plan.v1",
  reviewedCodeSha:actual.stdout.trim(),roles:{SOURCE_WRITE:contract}};
 const raw=JSON.stringify(plan),dir=mkdtempSync(join(tmpdir(),"uv022-role-plan-"));
 const file=join(dir,"approved-plan.json");writeFileSync(file,raw,{mode:0o600});
 try{
  const env={PATH:process.env.PATH??"",HOME:process.env.HOME??"",
   ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",LANG:"C"};
  const args=["scripts/uv022-operator-audit.mjs","--verify-plan",file,sha(raw)];
  const held=spawnSync(process.execPath,args,{encoding:"utf8",env});
  assert.equal(held.status,2,held.stderr);
  if(!authorizedCheckout()){
   assertDetachedMainFailClosed(held);
   return;
  }
  const out=JSON.parse(held.stdout);
  assert.equal(out.status,"ROLE_CATALOG_PARTIAL_HOLD_NO_GO");
  assert.deepEqual(out.heldAliases,["SOURCE_WRITE"]);
  assert.equal(out.laneRoleReadiness.SOURCE,"ACTOR_NOT_CONFIGURED_OR_HELD");
  assert.equal(out.allCoreRoleCatalogsVerified,false);
  assert.equal(out.scientificModeRoleReadiness.POST_SETTLE,
   "ACTOR_NOT_CONFIGURED_OR_HELD");
  assert.equal(out.scientificModeRoleReadiness.P7_JOINT_RETAINED_CANDIDATE,
   "ACTOR_NOT_CONFIGURED_OR_HELD");
  assert.equal(out.scientificModeRoleReadiness.PRE_ATTEST_ISSUE,
   "ACTOR_NOT_CONFIGURED_OR_HELD");
  assert.equal(out.actualPhysicalSourceSemanticsAndRightsNotVerified,true);
  assert.equal(out.livePaidSourceStopBudgetAdmissionNotVerified,true);
  assert.equal(out.roleGrantCreated,false);
  assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);
  assert.equal(out.productionCommissioned,false);
  assert.equal(out.releaseReady,false);
  assert.ok(!held.stdout.includes("postgresql://"));
  const paid=spawnSync(process.execPath,args,{encoding:"utf8",
   env:{...env,AERODATABOX_API_KEY:"never-echo-this-value"}});
  assert.equal(paid.status,2);assert.equal(paid.stdout,"");
  assert.ok(!paid.stderr.includes("never-echo-this-value"));
  const wrong=spawnSync(process.execPath,[...args.slice(0,3),sha("foreign")],{
   encoding:"utf8",env
  });
  assert.equal(wrong.status,2);assert.equal(wrong.stdout,"");
  const codeDrift={...plan,reviewedCodeSha:"0".repeat(40)};
  const stale=JSON.stringify(codeDrift);writeFileSync(file,stale,{mode:0o600});
  const staleResult=spawnSync(process.execPath,[...args.slice(0,3),sha(stale)],{
   encoding:"utf8",env
  });
  assert.equal(staleResult.status,2);assert.equal(staleResult.stdout,"");
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("C009/F026/F042: scientific modes share original immutable role aliases, not new permissions",()=>{
 for(const [mode,aliases] of Object.entries(protectedScientificRoleAliases)){
  assert.ok(Object.isFrozen(aliases),mode);
  assert.equal(aliases.length,new Set(aliases).size,mode);
  for(const alias of aliases){
   assert.ok(Object.hasOwn(protectedRoleActorAliases,alias),mode+" "+alias);
   assert.ok(Object.hasOwn(productionActors,protectedRoleActorAliases[alias]));
  }
 }
 assert.deepEqual(protectedScientificRoleAliases.POST_SETTLE,["BUNDLE_READER","BUNDLE_WRITER"]);
 assert.deepEqual(protectedScientificRoleAliases.POST_RECONCILE,["BUNDLE_READER"]);
 assert.deepEqual(protectedScientificRoleAliases.P7_JOINT_RETAINED_CANDIDATE,["FRAGMENT_READER","BUNDLE_READER"]);
 assert.deepEqual(protectedScientificRoleAliases.RESEARCH_RETENTION_APPLY,
  ["RESEARCH_EXPIRY_READER","RESEARCH_EXPIRY_WRITER"]);
});

test("F026/Phase7: bounded PRE reports all-family signed selection readback only as counts",async()=>{
 const {summarizeRuntimeResult}=await import("../server/collection/runtime.mjs");
 const sample={status:"PRE_TICK_COMPLETE",verified:1,snapshotVectorVerifiedRows:1,
  snapshotVectorUnreportedRows:0,snapshotObservedFeatureSlots:9,
  snapshotMissingFeatureSlots:7,selectedSourceVersionReadbackRows:1,
  selectedSourceVersionObservedSlots:9};
 const reported=summarizeRuntimeResult("PRE",sample);
 assert.equal(reported.selectedSourceVersionReadbackRows,1);
 assert.equal(reported.selectedSourceVersionObservedSlots,9);
 assert.equal(reported.sourceRightsIndependentlyVerifiedHere,undefined);
 assert.equal(summarizeRuntimeResult("PRE",{...sample,selectedSourceVersionObservedSlots:16}).selectedSourceVersionObservedSlots,undefined);
});

test("F026/F042/C009: approved exact role plan preflight locates missing operational aliases without DB checkout or secret output",()=>{
 const git=spawnSync("git",["rev-parse","HEAD"],{encoding:"utf8"});
 assert.equal(git.status,0);
 const sha=x=>createHash("sha256").update(x).digest("hex");
 const plan={schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:git.stdout.trim(),
  roles:{SOURCE_WRITE:{actor:"SOURCE",databaseUrlEnv:"UV022_TEST_SOURCE_URL",
   endpointSha256:sha("fixture endpoint"),functions:[],tables:[{relation:"clean.flight_population",select:true,insert:false,update:false,delete:false,truncate:false}]}}};
 const raw=JSON.stringify(plan),dir=mkdtempSync(join(tmpdir(),"uv022-preflight-"));
 const file=join(dir,"reviewed-role-plan.json");writeFileSync(file,raw,{mode:0o600});
 try{
  const args=["scripts/uv022-operator-audit.mjs","--preflight-plan",file,sha(raw)];
  const env={PATH:process.env.PATH??"",HOME:process.env.HOME??"",LANG:"C",
   ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
  const absent=spawnSync(process.execPath,args,{encoding:"utf8",env});
  if(!authorizedCheckout()){
   assertDetachedMainFailClosed(absent);
   return;
  }
  assert.equal(absent.status,0,absent.stderr);
  const x=JSON.parse(absent.stdout);
  assert.equal(x.status,"ROLE_PLAN_PREFLIGHT_NOT_COMMISSIONED_NO_GO");
  assert.deepEqual(x.missingOrEmptyCredentialAliases,["SOURCE_WRITE"]);
  assert.equal(x.coreLaneConfiguration.SOURCE,"CONFIG_MISSING_NO_GO");
  assert.ok(x.missingRoleAliases.includes("BUNDLE_WRITER"));
  assert.equal(x.roleCatalogQueried,false);
  assert.equal(x.productionCommissioned,false);
  assert.equal(x.databaseWrites,0);
  const available=spawnSync(process.execPath,args,{encoding:"utf8",
   env:{...env,UV022_TEST_SOURCE_URL:"postgresql://user:do-not-log@test.example.invalid/fake"}});
  assert.equal(available.status,0,available.stderr);
  const y=JSON.parse(available.stdout);
  assert.deepEqual(y.configuredAliases,["SOURCE_WRITE"]);
  assert.deepEqual(y.missingOrEmptyCredentialAliases,[]);
  assert.equal(y.roleCatalogQueried,false);
  assert.ok(!available.stdout.includes("do-not-log"));
  assert.ok(!available.stdout.includes("postgresql://"));
  // Replit inherits ordinary app DB/HTTP secrets. They must never be
  // necessary to erase for a name-only zero-I/O preflight: only the LIVE
  // restricted SQL catalog verifier is allowed to impose a disarmed shell.
  const replitInherited=spawnSync(process.execPath,args,{encoding:"utf8",
   env:{...env,DATABASE_URL:"postgresql://private:do-not-echo@invalid.example/actual",
    V39_DATABASE_RUNTIME_URL:"postgresql://private:also-hide@invalid.example/actual",
    AERODATABOX_API_KEY:"secret-provider-token",
    AERODATABOX_WEBHOOK_SECRET:"secret-webhook-token",
    ADB_AUTO_COLLECT:"1",V39_PHASE6_PROCESS_ARMED:"1",
    UV022_TEST_SOURCE_URL:"postgresql://user:source-secret@invalid.example/unused"}});
  assert.equal(replitInherited.status,0,replitInherited.stderr);
  const ambient=JSON.parse(replitInherited.stdout);
  assert.equal(ambient.status,"ROLE_PLAN_PREFLIGHT_NOT_COMMISSIONED_NO_GO");
  assert.deepEqual(ambient.configuredAliases,["SOURCE_WRITE"]);
  assert.equal(ambient.roleCatalogQueried,false);
  assert.equal(ambient.providerCalls,0);
  assert.equal(ambient.databaseWrites,0);
  assert.equal(ambient.roleGrantCreated,false);
  assert.equal(ambient.productionCommissioned,false);
  for(const secret of ["do-not-echo","also-hide","secret-provider-token",
   "secret-webhook-token","source-secret"])assert.ok(
    !replitInherited.stdout.includes(secret)&&!replitInherited.stderr.includes(secret));
  const drift=spawnSync(process.execPath,[...args.slice(0,3),sha("wrong")],{encoding:"utf8",env});
  assert.equal(drift.status,2);
  assert.equal(drift.stdout,"");
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test("F048/C009: Replit preflight diagnostics reveal only bounded refusal conditions, not secrets",()=>{
 const base={PATH:process.env.PATH??"",HOME:process.env.HOME??"",LANG:"C"};
 const args=[operatorAuditExecutable,"--diagnose-preflight"];
 const probe=(env,cwd)=>spawnSync(process.execPath,args,{
  encoding:"utf8",env,cwd
 });
 const missing=probe(base);
 assert.equal(missing.status,0,missing.stderr);
 const empty=JSON.parse(missing.stdout);
 assert.equal(empty.status,"UV022_PREFLIGHT_DIAGNOSTIC_NO_GO");
 assert.equal(empty.currentBranchAuthorized,authorizedCheckout());
 assert.match(empty.currentCodeSha40,/^[a-f0-9]{40}$/);
 assert.equal(empty.planPathConfigured,false);
 assert.equal(empty.planSha256Configured,false);
 assert.equal(empty.readOnlyPreflightMayInspectConfiguredCredentialNamesWithInheritedSecrets,true);
 assert.equal(empty.liveRoleCatalogVerificationRequiresDisarmedChildProcess,true);
 assert.ok(empty.unsafeEnvironmentConditions.includes("PAID_AUTO_COLLECT_NOT_EXPLICITLY_OFF"));
 assert.ok(empty.unsafeEnvironmentConditions.includes("PAID_PROCESS_NOT_EXPLICITLY_DISARMED"));
 assert.equal(empty.planValidated,false);assert.equal(empty.databaseWrites,0);
 const secret="postgresql://never:echo@private.example.invalid/not_a_real_db";
 const configured=probe({...base,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
  DATABASE_URL:secret,
  UV022_REVIEWED_ROLE_PLAN_PATH:"/not/a/real/approved/plan.json",
  UV022_REVIEWED_ROLE_PLAN_SHA256:"f".repeat(64)});
 assert.equal(configured.status,0,configured.stderr);
 const result=JSON.parse(configured.stdout);
 assert.deepEqual(result.unsafeEnvironmentConditions,["PRESENT_DATABASE_URL"]);
 assert.equal(result.planPathConfigured,true);
 assert.equal(result.planSha256Configured,true);
 assert.equal(result.productionCommissioned,false);
 assert.ok(!configured.stdout.includes(secret));
 assert.ok(!configured.stdout.includes("/not/a/real"));
 assert.ok(!configured.stdout.includes("postgresql://"));
 const wrong=probe({...base,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"},tmpdir());
 assert.equal(wrong.status,0,wrong.stderr);
 assert.equal(JSON.parse(wrong.stdout).currentBranchAuthorized,false);
});

test("F048/C009: preflight rejects missing plan; live SQL verification refuses inherited credentials and wrong branch",()=>{
 const base={PATH:process.env.PATH??"",HOME:process.env.HOME??"",LANG:"C",
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
 const run=(args,env,cwd)=>spawnSync(process.execPath,[
  operatorAuditExecutable,...args],{encoding:"utf8",env,cwd});
 const missing=run(["--preflight-plan","",""],base);
 assert.equal(missing.status,2);assert.equal(missing.stdout,"");
 assert.match(missing.stderr,/PLAN_ARGUMENTS_MISSING/);
 const blocked=run(["--verify-plan","/not/approved.json","f".repeat(64)],{
  ...base,DATABASE_URL:"postgresql://secret:never@private.invalid/neondb"
 });
 assert.equal(blocked.status,2);assert.equal(blocked.stdout,"");
 assert.match(blocked.stderr,/UNARMED_PROCESS_ENV_REQUIRED/);
 assert.ok(!blocked.stderr.includes("postgresql://"));
 const wrong=run(["--preflight-plan","/not/approved.json","f".repeat(64)],base,tmpdir());
 assert.equal(wrong.status,2);assert.equal(wrong.stdout,"");
 assert.match(wrong.stderr,/AUTHORIZED_BRANCH_REQUIRED/);
 const file=run(["--preflight-plan","/not/approved.json","f".repeat(64)],base);
 assert.equal(file.status,2);assert.equal(file.stdout,"");
 assert.match(file.stderr,authorizedCheckout()?/REVIEWED_PLAN_FILE_UNAVAILABLE/:/AUTHORIZED_BRANCH_REQUIRED/);
});