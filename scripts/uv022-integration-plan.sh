#!/usr/bin/env bash
# Default: read-only review. Optional --stage: exact additive offline tree
# in a new local detached worktree, with no push, DDL, startup or deployment.
set -Eeuo pipefail
set +x
# Verify the staged governance inventory independently of the source checkout.
# The application overlay must carry the nested original sources and live
# tier registers as well as the root manifest. This performs no writes.
if [ "$#" -eq 2 ] && [ "$1" = "--verify-staged-governance" ]; then
  node --input-type=module - "$2" <<'UV022_STAGED_GOVERNANCE'
import {readFileSync,lstatSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
const root=join(process.argv[2],"CURRENT_GOVERNANCE");
const manifest=JSON.parse(readFileSync(join(root,"MANIFEST.json"),"utf8"));
if(manifest.schema!=="uv022.current-governance.frozen-blob-inventory.v1"||
   !Array.isArray(manifest.files)||manifest.files.length<55)
 throw Error("STAGED_GOVERNANCE_MANIFEST");
const seen=new Set();
for(const {path,blobSha1} of manifest.files){
 if(typeof path!=="string"||!/^[A-Za-z0-9_./-]+\.(md|json)$/.test(path)||
    path.includes("..")||path.startsWith("/")||seen.has(path)||
    typeof blobSha1!=="string"||!/^[a-f0-9]{40}$/.test(blobSha1))
  throw Error("STAGED_GOVERNANCE_PIN");
 seen.add(path);
 const file=join(root,path);
 if(!lstatSync(file).isFile())throw Error("STAGED_GOVERNANCE_FILE_"+path);
 const bytes=readFileSync(file);
 const actual=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 if(actual!==blobSha1)throw Error("STAGED_GOVERNANCE_BLOB_"+path);
}
console.log("STAGED_GOVERNANCE_PINNED_PASS "+seen.size);
UV022_STAGED_GOVERNANCE
  exit 0
fi
# Exact existing-main files changed by the reviewed connection steps.
# Both local staging and hosted complete-main CI compare against this list.
if [ "$#" -eq 1 ] && [ "$1" = "--expected-modified-paths" ]; then
  cat <<'UV022_EXPECTED_MODIFIED_PATHS'
.github/workflows/phase5-one-signed-day-source-child-dispatch.yml
scripts/v39_phase6_private_source_one_original_child_github_v39.mjs
.github/workflows/phase5-primary-fids-expiry-no-provider.yml
scripts/v39_phase5_cd_github_lease_watchdog_once_v39.ts
scripts/v39_phase6_private_current_later_pre_schedule_v39.ts
scripts/v39_phase6_private_current_t24_worker_v39.mjs
scripts/v39_phase6_private_later_restartable_enrollment_v39.ts
scripts/v39_phase7_expiry_github_v39.ts
server/lib/disruption/historicalFeatureStore_v3.ts
server/lib/disruption/phase5AmendmentEAsOfFeatureSelectionOffline_v39.ts
server/lib/disruption/phase5AmendmentESignedSupplementalFeatures_v39.ts
server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts
server/lib/disruption/phase5CdGithubBoundedStage14Microburst_v39.ts
server/lib/disruption/phase6NativePostSignedPublication_v39.mjs
server/lib/disruption/phase7ConditionalScheduleSettlement_v39.ts
server/lib/disruption/phase7ContinuousGateOutTarget_v39.ts
server/lib/disruption/phase7PrivateSignedReviewTransport_v39.ts
server/lib/disruption/phase7SignedPostConsumer_v39.ts
server/lib/disruption/phase7SignedPostReview_v39.ts
tests/phase5_cd_github_bounded_stage14_microburst_v39.test.ts
tests/phase5_cd_github_lease_watchdog_offline_v39.test.ts
tests/phase5_cd_v0088_existing_stage14_real_v0087_queue_pg16_v39.test.ts
tests/phase5_source_child_private_legacy_exclusive_routing_v39.test.ts
tests/phase6_conditional_schedule_producer_integration_v39.test.ts
tests/phase6_native_post_real_publication_fixture_v39.ts
tests/phase6_private_current_pre_scope_v39.test.ts
tests/phase6_private_current_t24_worker_v39.test.mjs
tests/phase6_standalone_t6_post_producer_v39.test.ts
tests/phase7_conditional_schedule_settlement_pg16_v39.test.ts
tests/phase7_local_private_pre_handoff_v39.test.ts
tests/phase7_post_scoped_group_v39.test.ts
tests/phase7_private_signed_review_transport_v39.test.ts
UV022_EXPECTED_MODIFIED_PATHS
  exit 0
fi
# Wire only the two exact existing files on a disposable/staged full-main
# tree. A changed predecessor requires review, not fuzzy patch application.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-source" ]; then
  DEST=$(cd "$2" && pwd -P)
  S=scripts/v39_phase6_private_source_one_original_child_github_v39.mjs
  W=.github/workflows/phase5-one-signed-day-source-child-dispatch.yml
  test -f "$DEST/scripts/uv022-source-runtime.mjs"
  test "$(git -C "$DEST" hash-object "$S")" = 2a88d510d3affa1badcc9b9b17327894e5e1881e
  test "$(git -C "$DEST" hash-object "$W")" = 53fbde8f5bcf5b0139d83417ff5d9634235f50b7
  node --input-type=module - "$DEST" "$S" "$W" <<'UV022_CONNECT_SOURCE'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,s,w]=process.argv.slice(2);
const replace=(src,a,b)=>{if(src.split(a).length!==2)throw Error("EXACT_SOURCE_INTEGRATION_DRIFT");return src.replace(a,b)};
let source=readFileSync(join(root,s),"utf8"),workflow=readFileSync(join(root,w),"utf8");
// Propagate the existing protected hold, not a new approval or retry.
source=replace(source,'  console.log(JSON.stringify(out));','  console.log(JSON.stringify(out));\n  if(out.uv022ExecutionHold===true)process.exitCode=2;');
source=replace(source,'import pg from "pg";','import pg from "pg";\nimport {selectUv022StoredSourceRoute,runUv022StoredSourceChild} from "./uv022-source-runtime.mjs";');
source=replace(source,' let admittedEnv=env;',
 ' if(selectUv022StoredSourceRoute(env,gate)==="UV022_PROTECTED_SOURCE"){\n  stage="UV022_PROTECTED_SOURCE";\n  try{return await runUv022StoredSourceChild(env,gate)}\n  catch(error){report(error);fail("UV022_PROTECTED_SOURCE_HOLD_NO_REPLAY")}\n }\n let admittedEnv=env;');
source=replace(source,'if(process.env.GITHUB_OUTPUT)\n   appendFileSync(process.env.GITHUB_OUTPUT,"source_no_content="+String(out.providerNoContent)+"\\n");',
 'if(process.env.GITHUB_OUTPUT&&out.githubOutputWritten!==true)\n   appendFileSync(process.env.GITHUB_OUTPUT,"source_no_content="+String(out.providerNoContent)+"\\n");');
// One GitHub SOURCE child, one original request path. Select the already
// reviewed UV022 restricted adapter only with a complete protected plan;
// otherwise keep the existing signed P5 child. Never fall back after
// refusal or a possibly irreversible attempt. PRE is separately admitted.
workflow=replace(workflow,`            # Production stored SOURCE must preserve PRE, never fall back to audit-only.\n            test "$P6_NATIVE_LATER_RUNTIME_ENABLED" = 1\n            test "$P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED" = 1\n`,'');
const preStart='      # Separate step-scoped secrets, exact pinned code and one ephemeral';
const sourceStart='      - name: Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child';
const afterSource='      - name: Independently read actual committed native candidates (NONPAID, no signing)';
const i=workflow.indexOf(preStart),j=workflow.indexOf(sourceStart),k=workflow.indexOf(afterSource);
if(!(i>=0&&i<j&&j<k))throw Error("SOURCE_STEP_ORDER_DRIFT");
let pre=workflow.slice(i,j);
pre=replace(pre,`      # Separate step-scoped secrets, exact pinned code and one ephemeral\n      # OS/runner trust boundary. Before any paid GET in the autonomous\n      # native mode, real restricted actors and V0106 custody must be ready.`,`      # Independent PRE roles remain scoped and are checked before their\n      # own work, never as a precondition of paid SOURCE custody.`);
pre=replace(pre,'      - name: Preflight independent PRE lane role (no provider, no DB writes)','      - name: Preflight independent PRE lane role (no provider, no DB writes)\n        id: pre_lane_started');
pre=pre.replaceAll("inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET' && vars.P6_NATIVE_LATER_RUNTIME_ENABLED == '1'","inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET' && vars.P6_NATIVE_LATER_RUNTIME_ENABLED == '1' && vars.P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED == '1' && steps.original_source.outputs.source_no_content != 'true'");
pre=replace(pre,'Validate native PRE publication readiness BEFORE SOURCE (NONPAID)','Validate native PRE publication readiness before PRE work (NONPAID)');
pre=replace(pre,"|| inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET') }}","|| (inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET' && vars.P6_NATIVE_LATER_RUNTIME_ENABLED == '1' && vars.P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED == '1' && steps.original_source.outputs.source_no_content != 'true')) }}");
let sourceStep=workflow.slice(j,k);
sourceStep=replace(sourceStep,'          P6_PRIVATE_READER_DATABASE_URL: ${{ secrets.P6_PRIVATE_READER_DATABASE_URL }}',
 '          P6_PRIVATE_READER_DATABASE_URL: ${{ secrets.P6_PRIVATE_READER_DATABASE_URL }}\n          UV022_PROTECTED_ROLE_PLAN_BASE64: ${{ secrets.UV022_PROTECTED_ROLE_PLAN_BASE64 }}\n          UV022_PROTECTED_ROLE_PLAN_SHA256: ${{ secrets.UV022_PROTECTED_ROLE_PLAN_SHA256 }}');
workflow=workflow.slice(0,i)+sourceStep+pre+workflow.slice(k);
workflow=replace(workflow,`steps.pre_actor_dependencies.outcome == 'success' && inputs.private_transport == 'stored'`,`steps.pre_actor_dependencies.outcome == 'success' && (steps.pre_lane_started.outcome == 'success' || steps.pre_lane_started.outcome == 'failure') && inputs.private_transport == 'stored'`);
writeFileSync(join(root,s),source);writeFileSync(join(root,w),workflow);
UV022_CONNECT_SOURCE
  node --check "$DEST/$S"
  node --check "$DEST/scripts/uv022-source-runtime.mjs"
  F=tests/phase7_local_private_pre_handoff_v39.test.ts
  R=tests/phase5_source_child_private_legacy_exclusive_routing_v39.test.ts
  test "$(git -C "$DEST" hash-object "$F")" = d8d3576daeda5804ef506cf859f495a0b7bfdc16
  test "$(git -C "$DEST" hash-object "$R")" = dbe8f1a960f5b2f28c2dd8e7fb88158006f57dc3
  node --input-type=module - "$DEST" "$F" "$R" <<'UV022_SOURCE_TESTS'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,f,r]=process.argv.slice(2);
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error("SOURCE_TEST_FIXTURE_DRIFT");return s.replace(a,b)};
let fixture=readFileSync(join(root,f),"utf8");
fixture=replace(fixture,'name: Validate native PRE publication readiness BEFORE SOURCE','name: Validate native PRE publication readiness before PRE work (NONPAID)');
fixture=replace(fixture,'expect(dependencies).toBeGreaterThan(0);expect(lane).toBeGreaterThan(dependencies);expect(readiness).toBeGreaterThan(lane);expect(paid).toBeGreaterThan(readiness);expect(cleanup).toBeGreaterThan(paid);','expect(dependencies).toBeGreaterThan(0);expect(paid).toBeGreaterThan(dependencies);expect(lane).toBeGreaterThan(paid);expect(readiness).toBeGreaterThan(lane);expect(cleanup).toBeGreaterThan(readiness);');
let routing=readFileSync(join(root,r),"utf8");
routing=replace(routing,`  expect(gate).toContain('test "$P6_NATIVE_LATER_RUNTIME_ENABLED" = 1');
  expect(gate).toContain('test "$P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED" = 1');`,
 `  expect(gate).toContain("ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET");
  expect(gate).not.toContain('test "$P6_NATIVE_LATER_RUNTIME_ENABLED" = 1');`);
routing=replace(routing,'Validate native PRE publication readiness BEFORE SOURCE','Validate native PRE publication readiness before PRE work (NONPAID)');
const old='  expect(ready).toBeLessThan(b.indexOf("Authenticate real private PG16 signed index"));';
routing=replace(routing,old,'  expect(ready).toBeGreaterThan(b.indexOf("Authenticate real private PG16 signed index"));');
routing=replace(routing,'  const step=b.slice(ready,b.indexOf("Authenticate real private PG16 signed index"));','  const step=b.slice(ready,b.indexOf("\\n      - name:",ready));');
writeFileSync(join(root,f),fixture);writeFileSync(join(root,r),routing);
UV022_SOURCE_TESTS
  git -C "$DEST" add -- "$S" "$W" "$F" "$R"
  printf '%s\n' "EXISTING_STORED_SOURCE_CLI_CONNECTED_NO_GO"
  exit 0
fi
# Connect the existing primary/private expiry owner only on the exact
# reviewed disposable full-main tree. Legacy primary verification/commissioning
# stays unchanged; the separate research job reuses its original admission.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-retention" ]; then
  DEST=$(cd "$2" && pwd -P)
  W=.github/workflows/phase5-primary-fids-expiry-no-provider.yml
  test -f "$DEST/scripts/uv022-retention-runtime.mjs"
  test "$(git -C "$DEST" hash-object "$W")" = 617f602bfbcca499457ece204b613344cece9b20
  test "$(git -C "$DEST" hash-object scripts/v39_phase5_primary_fids_expiry_github_v39.mjs)" = a1acedda24eda603052fe41fbacdc82ae896d4c0
  R=scripts/v39_phase7_expiry_github_v39.ts
  test "$(git -C "$DEST" hash-object "$R")" = b6e7349eb3f26a72f842342c087392022324689c
  test -f "$DEST/server/collection/research-expiry.mjs"
  node --input-type=module - "$DEST" "$W" "$R" <<'UV022_CONNECT_RETENTION'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
const [root,path,research]=process.argv.slice(2);
const file=join(root,path),old=readFileSync(file,"utf8");
const before='          node scripts/v39_phase5_primary_fids_expiry_github_v39.mjs';
const after=`          # One owner, one invocation. Do not fall back after a failed APPLY.
          # Preserve the legacy read-only/commission transition protocol.
          if [[ "$P5_PRIMARY_FIDS_EXPIRY_MODE" == APPLY_DUE_ONLY && "$P6_PRIVATE_EPOCH_EXPIRY_MODE" != COMMISSION_VERIFY_ONLY ]]; then
            node scripts/uv022-retention-runtime.mjs --once
          else
            node scripts/v39_phase5_primary_fids_expiry_github_v39.mjs
          fi`;
if(old.split(before).length!==2)throw Error("EXACT_RETENTION_INTEGRATION_DRIFT");
execFileSync("bash",["-n"],{input:after,stdio:["pipe","ignore","pipe"]});
const researchFile=join(root,research);let r=readFileSync(researchFile,"utf8");
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error("EXACT_RESEARCH_EXPIRY_INTEGRATION_DRIFT");return s.replace(a,b)};
r=replace(r,'from "../server/lib/disruption/phase7ExpiryRunner_v39"','from "../server/collection/research-expiry.mjs"');
r=replace(r,'try{const r=await runP7ExpiryOnce(reader,writer,mode as "VERIFY_ONLY"|"APPLY_DUE_ONLY");','const controller=new AbortController(),stop=()=>controller.abort();process.once("SIGINT",stop);process.once("SIGTERM",stop);\n try{const r=await runP7ExpiryOnce(reader,writer,mode as "VERIFY_ONLY"|"APPLY_DUE_ONLY",{signal:controller.signal});');
r=replace(r,'finally{await Promise.allSettled([reader.end(),...(writer?[writer.end()]:[])]);}','finally{process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);await Promise.allSettled([reader.end(),...(writer?[writer.end()]:[])]);}');
writeFileSync(researchFile,r);
writeFileSync(file,old.replace(before,after));
UV022_CONNECT_RETENTION
  node --check "$DEST/scripts/uv022-retention-runtime.mjs"
  node --check "$DEST/server/collection/research-expiry.mjs"
  git -C "$DEST" add -- "$W" "$R"
  printf '%s\n' "EXISTING_PRIMARY_PRIVATE_AND_RESEARCH_RETENTION_CONNECTED_NO_GO"
  exit 0
fi
# Reuse the existing scheduled later-enrollment owner, only after its
# original code-lineage and independent nonpaid admission succeed.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-prepare" ]; then
  DEST=$(cd "$2" && pwd -P)
  S=scripts/v39_phase6_private_later_restartable_enrollment_v39.ts
  W=.github/workflows/phase6-private-later-enrollment.yml
  test -f "$DEST/scripts/uv022-prepare-runtime.mjs"
  test "$(git -C "$DEST" hash-object "$S")" = 5fece90095d368ddc576809052f923fd59942546
  test "$(git -C "$DEST" hash-object "$W")" = 1bc1e0c22a5b11f993fb8d84a3dd770775269bd2
  node --input-type=module - "$DEST" "$S" "$W" <<'UV022_CONNECT_PREPARE'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,s,w]=process.argv.slice(2);
const replace=(src,a,b)=>{if(src.split(a).length!==2)throw Error("EXACT_PREPARE_INTEGRATION_DRIFT");return src.replace(a,b)};
let script=readFileSync(join(root,s),"utf8"),workflow=readFileSync(join(root,w),"utf8");
script=replace(script,' runP6PrivateLaterEnrollment(process.env).then(x=>console.log(JSON.stringify(x))).catch(()=>{',` const execute=async()=>{
  const env=process.env;
  if(env.GITHUB_EVENT_NAME==="schedule"||isP6CurrentEnrollmentDispatch(env,"LATER")){
   verifyP5CdGithubFrozenCodeLineage(env);
   const ctx=admitP6PrivateLaterEnrollment(env);
   const {runUv022CurrentLaterEnrollment,uv022PrepareExitCode}=await import("./uv022-prepare-runtime.mjs");
   const r=await runUv022CurrentLaterEnrollment(env,ctx);
   if(uv022PrepareExitCode(r)!==0)process.exitCode=2;
   return r;
  }
  return runP6PrivateLaterEnrollment(env);
 };
 execute().then(x=>console.log(JSON.stringify(x))).catch(()=>{`);
writeFileSync(join(root,s),script);writeFileSync(join(root,w),workflow);
UV022_CONNECT_PREPARE
  node --check "$DEST/scripts/uv022-prepare-runtime.mjs"
  git -C "$DEST" add -- "$S" "$W"
  printf '%s\n' "EXISTING_LATER_PREPARE_OWNER_CONNECTED_NO_GO"
  exit 0
fi
# Preserve the existing independent lease-only workflow and all its gates.
# Replace only the exact old executor call in the disposable full-main tree.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-watchdog" ]; then
  DEST=$(cd "$2" && pwd -P)
  S=scripts/v39_phase5_cd_github_lease_watchdog_once_v39.ts
  W=.github/workflows/phase5-cd-github-existing-queue-lease-watchdog.yml
  test -f "$DEST/server/collection/pre-queue.mjs"
  test "$(git -C "$DEST" hash-object "$S")" = b130824329c4433e05de3e997204bbd7aa5246b4
  test "$(git -C "$DEST" hash-object "$W")" = cca8ba1ae0071067a62e64558ff5c4d2671e474e
  node --input-type=module - "$DEST" "$S" <<'UV022_CONNECT_WATCHDOG'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,s]=process.argv.slice(2),path=join(root,s);
let script=readFileSync(path,"utf8");
const before="  // Both the live privilege readback and bounded reaper use the same";
const after=`  // UV022 uses the original owner admission, existing PRE role and
  // existing independent watchdog schedule. Legacy canary stays unchanged.
  if(env.P5_CD_GH_PRE_MODE==="PHASE6_APPROVED"){
   const {reapProductionPreLeasesOnce}=await import("../server/collection/pre-queue.mjs");
   const controller=new AbortController(),stop=()=>controller.abort();
   process.once("SIGINT",stop);process.once("SIGTERM",stop);
   try{return await reapProductionPreLeasesOnce({pool:pre,assertAdmitted:async()=>{
    verifyP5CdGithubFrozenCodeLineage(env);requireP5CdLeaseWatchdogRelease(env);return true;
   },signal:controller.signal,limit:64});}
   finally{process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);}
  }
`+before;
if(script.split(before).length!==2)throw Error("EXACT_WATCHDOG_INTEGRATION_DRIFT");
script=script.replace(before,after);
writeFileSync(path,script);
UV022_CONNECT_WATCHDOG
  node --check "$DEST/server/collection/pre-queue.mjs"
  T=tests/phase5_cd_github_lease_watchdog_offline_v39.test.ts
  test "$(git -C "$DEST" hash-object "$T")" = f82059ccc323884f1d2ed899c959f0f96800a733
  node --input-type=module - "$DEST" "$T" <<'UV022_WATCHDOG_LEGACY_TEST'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path]=process.argv.slice(2),file=join(root,path),s=readFileSync(file,"utf8");
const before='const env={...current(),V39_PHASE6_PROCESS_ARMED:"0"};';
if(s.split(before).length!==2)throw Error("WATCHDOG_LEGACY_TEST_DRIFT");
// Exercise the original canary entrypoint with its matching SQL fixture.
// The Phase 6 queue path has its own restricted PG16 regressions.
writeFileSync(file,s.replace(before,'const env={...released(),V39_PHASE6_PROCESS_ARMED:"0"};'));
UV022_WATCHDOG_LEGACY_TEST
  git -C "$DEST" add -- "$S" "$T"
  printf '%s\n' "EXISTING_INDEPENDENT_LEASE_WATCHDOG_CONNECTED_NO_GO"
  exit 0
fi
# Connect member-local pre-claim proof isolation to the existing scheduled
# PRE tick and owner. Do not replace the old Stage14 writer or its credentials.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-scheduled-pre" ]; then
  DEST=$(cd "$2" && pwd -P)
  T=server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts
  S=scripts/v39_phase6_private_current_later_pre_schedule_v39.ts
  B=server/lib/disruption/phase5CdGithubBoundedStage14Microburst_v39.ts
  R=tests/phase5_cd_github_bounded_stage14_microburst_v39.test.ts
  test -f "$DEST/server/collection/pre-queue.mjs"
  test "$(git -C "$DEST" hash-object "$T")" = 73ad8ffa77aadc75be949dd4f8a566f52265831c
  test "$(git -C "$DEST" hash-object "$S")" = 6ffafac995c5a25bfbb25ad3929123df583c4850
  test "$(git -C "$DEST" hash-object "$B")" = 914404eb69b5078736683cde1dae13483b901ca3
  test "$(git -C "$DEST" hash-object "$R")" = a6642a869c81c4623a6070d260d59206b501c4f2
  node --input-type=module - "$DEST" <<'UV022_CONNECT_SCHEDULED_PRE'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const root=process.argv[2],patches=[["server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts","import {createHash} from \"node:crypto\";","import {createHash} from \"node:crypto\";\nimport {isMemberLocalPreProofRefusal} from \"../../collection/pre-queue.mjs\";"],["server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts"," claimed:number;verified:number;\n reaped:Array<{taskId:string;state:string}>;"," claimed:number;verified:number;\n preflightHeld?:number;\n reaped:Array<{taskId:string;state:string}>;"],["server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts"," const claimPackets=projection?.selected??deps.packets;\n const preservation=new Map<string,Phase7PreIntegration>();\n for(const record of claimPackets.values()){\n  const policy=await resolveP5CdPhase7Pre(env,release,record,deps.phase7PreResolver);\n  if(policy)preservation.set(record.packetSha256,policy);\n }"," const claimPackets=new Map(projection?.selected??deps.packets);\n const preservation=new Map<string,Phase7PreIntegration>();\n const isolate=release.releaseMode===\"PHASE6_APPROVED\"&&env.P5_CD_GH_PRIVATE_LATER_MODE===\"PRIVATE_CURRENT_SCHEDULE\";\n let preflightHeld=0;\n for(const record of claimPackets.values()){\n  try{\n   const policy=await resolveP5CdPhase7Pre(env,release,record,deps.phase7PreResolver);\n   if(policy)preservation.set(record.packetSha256,policy);\n  }catch(e){\n   if(!isolate||!isMemberLocalPreProofRefusal(e))throw e;\n   // Remove only this exact authenticated member from the claim allowlist.\n   // Never edit its signed bytes, synthesize proof or consume a lease.\n   claimPackets.delete(record.packetSha256);preflightHeld++;\n  }\n }"],["server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts"," status:results.some(x=>x.result!==\"VERIFIED_ON_TIME\")||"," status:preflightHeld>0||results.some(x=>x.result!==\"VERIFIED_ON_TIME\")||"],["server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts","  claimed:tasks.length,\n  verified:results.filter","  claimed:tasks.length,\n  ...(isolate?{preflightHeld}:{}),\n  verified:results.filter"],["scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","import {Client,Pool} from \"pg\";","import {Client,Pool} from \"pg\";\nimport {isIndependentPreflightOnlyHold} from \"../server/collection/pre-queue.mjs\";"],["scripts/v39_phase6_private_current_later_pre_schedule_v39.ts"," let stopped=false,isolatedAbortLanes=0,lookaheadDeferredLanes=0;"," let stopped=false,isolatedAbortLanes=0,lookaheadDeferredLanes=0,preflightOnlyHeldLanes=0,preflightHeldPacketObservations=0;"],["scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","      if(z.status===\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\"){\n       if(canContinueIndependentLaterPreLanes(z))isolatedAbortLanes++;","      preflightHeldPacketObservations+=z.preflightHeld??0;\n      if(z.status===\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\"){\n       if(isIndependentPreflightOnlyHold(z))preflightOnlyHeldLanes++;\n       else if(canContinueIndependentLaterPreLanes(z))isolatedAbortLanes++;"],["scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","   failureCategoryCounts:failureCounts,isolatedAbortLanes,lookaheadDeferredLanes,proofRoutingPacketObservations,","   failureCategoryCounts:failureCounts,isolatedAbortLanes,lookaheadDeferredLanes,proofRoutingPacketObservations,\n   preflightOnlyHeldLanes,preflightHeldPacketObservations,"],["scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","   aggregateCountsMayExcludeUnknownCommits:held>0,","   aggregateCountsMayExcludeUnknownCommits:held>preflightOnlyHeldLanes,"]];
const files=new Map();
for(const [path,a,b] of patches){
 const s=files.get(path)??readFileSync(join(root,path),"utf8");
 if(s.split(a).length!==2)throw Error("EXACT_SCHEDULED_PRE_INTEGRATION_DRIFT");
 files.set(path,s.replace(a,b));
}
const burstPath="server/lib/disruption/phase5CdGithubBoundedStage14Microburst_v39.ts";
const burstTest="tests/phase5_cd_github_bounded_stage14_microburst_v39.test.ts";
const edit=(path,a,b)=>{
 const src=files.get(path)??readFileSync(join(root,path),"utf8");
 if(src.split(a).length!==2)throw Error("EXACT_NATIVE_PRE_BURST_DRIFT");
 files.set(path,src.replace(a,b));
};
edit(burstPath,'import type {\n P5CdTickReport,P5CdTickRecord','import {isIndependentPreflightOnlyHold} from "../../collection/pre-queue.mjs";\nimport type {\n P5CdTickReport,P5CdTickRecord');
edit(burstPath,' * Phase6 burst approval; stop on HOLD/unknown-commit without a retry.',' * Phase6 burst approval; stop on unknown commit without retry. A local\n * preclaim proof hold does not veto another fully verified two-task tick.');
edit(burstPath,'    x.verified>x.claimed||','    x.verified>x.claimed||\n    (x.preflightHeld!==undefined&&(!Number.isSafeInteger(x.preflightHeld)||x.preflightHeld<0||x.preflightHeld>96||\n     (x.preflightHeld>0&&x.status!=="HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY")))||');
edit(burstPath,' * original writer + fresh post-commit readback. Returning HOLD or throwing\n * immediately prevents any new invocation. Do not retry UNKNOWN commits.',' * original writer + fresh post-commit readback. Unknown writes or shared\n * HOLD stop immediately. Only a positively known preclaim member hold\n * with two independently verified peers permits another original tick.');
edit(burstPath,'   stoppedFor="UNSIGNED_OR_UNKNOWN_COMMIT_NO_RETRY";\n   break;','   // The native current roster tick excluded the exact unsigned members\n   // before any claim. Full verified capacity means other due members\n   // may remain. Reuse the next already-approved tick; do not replay\n   // either the held member or a verified task. Keep the aggregate HOLD.\n   if(!isIndependentPreflightOnlyHold(report)){\n    stoppedFor="UNSIGNED_OR_UNKNOWN_COMMIT_NO_RETRY";\n    break;\n   }');
// C+D/S008/S019: source-aware serialization across the existing four
// independently authenticated signed PRE shards. It holds NO reader
// transaction while waiting and never changes the SQL, lease or cutoff.
const nativeSchedule="scripts/v39_phase6_private_current_later_pre_schedule_v39.ts";
edit(nativeSchedule,'import {isIndependentPreflightOnlyHold} from "../server/collection/pre-queue.mjs";','import {isIndependentPreflightOnlyHold} from "../server/collection/pre-queue.mjs";\\nimport {createOriginalWaveCoordinator} from "../server/collection/original-lanes.mjs";'.replace('\\n','\n'));
edit(nativeSchedule,' const confirmed=planned.rosters.map(()=>({claimed:0,verified:0,ticks:0}));',' const confirmed=planned.rosters.map(()=>({claimed:0,verified:0,ticks:0}));\\n const originalWaves=createOriginalWaveCoordinator();'.replace('\\n','\n'));
edit(nativeSchedule,'      const z=await runP5CdGithubPreTick(env,{db:pre,pool:pre,packets,phase7PreResolver,','       const z=await originalWaves.withSourceOriginals([...packets.values()].map(x=>x.permit),async()=>{\\n        if(stopped)hold("PEER_LANE_STOPPED");\\n        return runP5CdGithubPreTick(env,{db:pre,pool:pre,packets,phase7PreResolver,'.replaceAll('\\n','\n'));
edit(nativeSchedule,'       owner:"cd-gh-"+env.GITHUB_RUN_ID+"-lane"+(i+1),limit:2,leaseSeconds:120});','        owner:"cd-gh-"+env.GITHUB_RUN_ID+"-lane"+(i+1),limit:2,leaseSeconds:120});\\n       });'.replace('\\n','\n'));
// UV022 C+D: exact current private T6/T90 after-lease source collision
// guard, BEFORE original WRITE_STARTED. No old/paid/legacy route change.
edit("server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts","import {isMemberLocalPreProofRefusal} from \"../../collection/pre-queue.mjs\";","import {isMemberLocalPreProofRefusal} from \"../../collection/pre-queue.mjs\";\nimport {withPgOriginalSourceFence} from \"../../collection/original-lanes.mjs\";");
edit("server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts","  const started=await markP5CdStage14WriteStartedV39(deps.db,task);","  const runClaimedStage14=async()=>{\n  const started=await markP5CdStage14WriteStartedV39(deps.db,task);");
edit("server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts","   results.push({taskId:task.taskId,result:\"CLAIMED_NOT_STARTED\",\n    failureCategory:\"QUEUE_MARK:NOT_ACKNOWLEDGED\"});\n   continue;","   results.push({taskId:task.taskId,result:\"CLAIMED_NOT_STARTED\",\n    failureCategory:\"QUEUE_MARK:NOT_ACKNOWLEDGED\"});\n   return;");
edit("server/lib/disruption/phase5CdGithubBoundedPreTick_v39.ts","  }\n }\n return{\n  schema:\"v39.phase5.cd-gh-bounded-pre-tick.v1\",","  }\n  };\n  if(isolate){\n   // V0092 has already leased ONE exact signed flight. The source fence\n   // must precede WRITE_STARTED and Stage14; BUSY is a known nonwrite,\n   // not an unknown PRE COMMIT. The existing watchdog alone may reap the\n   // unstarted lease at its original expiry. No immediate re-claim.\n   const fence=await withPgOriginalSourceFence({\n    connect:()=>deps.pool.connect(),permits:[permit],\n    stop:()=>env.P5_CD_GH_PRE_STOP===\"1\"\n   },runClaimedStage14);\n   if(fence.status!==\"SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED\")\n    results.push({taskId:task.taskId,result:\"CLAIMED_NOT_STARTED\",\n     failureCategory:fence.status===\"BUSY_BEFORE_CALLBACK_NO_WRITE\"?\n      \"SOURCE_FENCE:BUSY_AFTER_CLAIM_BEFORE_WRITE\":\n      \"SOURCE_FENCE:STOP_AFTER_CLAIM_BEFORE_WRITE\"});\n  }else await runClaimedStage14();\n }\n return{\n  schema:\"v39.phase5.cd-gh-bounded-pre-tick.v1\",");
edit("scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","import {isIndependentPreflightOnlyHold} from \"../server/collection/pre-queue.mjs\";","import {isIndependentPreflightOnlyHold,isIndependentSourceFenceBusyHold} from \"../server/collection/pre-queue.mjs\";");
edit("scripts/v39_phase6_private_current_later_pre_schedule_v39.ts"," let stopped=false,isolatedAbortLanes=0,lookaheadDeferredLanes=0,preflightOnlyHeldLanes=0,preflightHeldPacketObservations=0;"," let stopped=false,isolatedAbortLanes=0,lookaheadDeferredLanes=0,preflightOnlyHeldLanes=0,preflightHeldPacketObservations=0,sourceFenceBusyLanes=0;");
edit("scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","if(isIndependentPreflightOnlyHold(z))preflightOnlyHeldLanes++;\n       else if(canContinueIndependentLaterPreLanes(z))","if(isIndependentPreflightOnlyHold(z))preflightOnlyHeldLanes++;\n       else if(isIndependentSourceFenceBusyHold(z))sourceFenceBusyLanes++;\n       else if(canContinueIndependentLaterPreLanes(z))");
edit("scripts/v39_phase6_private_current_later_pre_schedule_v39.ts","   preflightOnlyHeldLanes,preflightHeldPacketObservations,","   preflightOnlyHeldLanes,preflightHeldPacketObservations,sourceFenceBusyLanes,");
// Source-busy means a confirmed pre-WRITE_STARTED lease, NOT unknown COMMIT.
// Allow remaining independently signed work only if this bounded tick also
// independently verified a peer. An all-busy tick MUST stop (no busy spin).
edit(burstPath,'import {isIndependentPreflightOnlyHold} from "../../collection/pre-queue.mjs";',
 'import {isIndependentPreflightOnlyHold,isIndependentSourceFenceBusyHold} from "../../collection/pre-queue.mjs";');
edit(burstPath,'   if(!isIndependentPreflightOnlyHold(report)){',
 '   if(!isIndependentPreflightOnlyHold(report)&&!(report.claimed===2&&report.verified>0&&isIndependentSourceFenceBusyHold(report))){');
// A known busy prewrite peer is safe. A later unknown in the SAME shard
// must still set aggregateCountsMayExcludeUnknownCommits.
edit(nativeSchedule,'sourceFenceBusyLanes=0;','sourceFenceBusyLanes=0,unresolvedTaskHold=false;');
edit(nativeSchedule,'else if(canContinueIndependentLaterPreLanes(z))isolatedAbortLanes++;',
 'else if(canContinueIndependentLaterPreLanes(z)){unresolvedTaskHold=true;isolatedAbortLanes++;}');
edit(nativeSchedule,'       else stopped=true;',
 '       else {unresolvedTaskHold=true;stopped=true;}');
edit(nativeSchedule,'const key="LANE_EXECUTION:"+diagnostic.category;',
 'unresolvedTaskHold=true;const key="LANE_EXECUTION:"+diagnostic.category;');
edit(nativeSchedule,'   aggregateCountsMayExcludeUnknownCommits:held>preflightOnlyHeldLanes,',
 '   aggregateCountsMayExcludeUnknownCommits:held>0&&unresolvedTaskHold,');
const ts=readFileSync(join(root,burstTest),"utf8");
files.set(burstTest,ts+`
describe("UV022 S019/S024 native independent preflight holds",()=>{
 it("uses remaining approved capacity without erasing a known held member",async()=>{
  const e={...env(),P5_CD_GH_BURST_TICKS:"4",P5_CD_GH_BURST_APPROVED:"1"};
  let n=0;
  const x=await runP5CdGithubStage14Microburst(e,async()=>{
   n++;
   return n===1?tick(["1","2"],"VERIFIED_ON_TIME",{status:"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY",preflightHeld:1}):
    n===2?tick(["3","4"]):tick(["5"]);
  });
  expect(n).toBe(3);expect(x.verified).toBe(5);
  expect(x.status).toBe("HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY");
  expect(x.stoppedFor).toBe("SIGNED_ROSTER_DRAINED");
 });
 it("does not spin on a zero/partial claim or continue an unknown write",async()=>{
  const e={...env(),P5_CD_GH_BURST_TICKS:"4",P5_CD_GH_BURST_APPROVED:"1"};
  for(const bad of [
   tick([],"VERIFIED_ON_TIME",{status:"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY",preflightHeld:1}),
   tick(["1"],"VERIFIED_ON_TIME",{status:"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY",preflightHeld:1}),
   tick(["1","2"],"WRITE_STARTED_UNKNOWN_NO_AUTORETRY",{preflightHeld:1})
  ]){
   let n=0;const x=await runP5CdGithubStage14Microburst(e,async()=>{n++;return bad;});
   expect(n).toBe(1);expect(x.status).toBe("HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY");
  }
 });
 it("cannot advertise a clean tick with held proof",async()=>{
  const e=env();
  await expect(runP5CdGithubStage14Microburst(e,async()=>tick(["1"],"VERIFIED_ON_TIME",{preflightHeld:1}))).rejects.toThrow("UNCERTIFIED_OR_EXCESS_SINGLE_TICK_RESULT");
 });
});
`);
files.set(burstTest,files.get(burstTest)+"\ndescribe(\"UV022 C+D T6/T90 source busy is not an unknown commit\",()=>{\n it(\"uses still-approved microburst slots for verified independent PRE peers after one source busy\",async()=>{\n  const e={...env(),P5_CD_GH_BURST_TICKS:\"4\",P5_CD_GH_BURST_APPROVED:\"1\"};\n  let n=0;const held={taskId:\"11\",result:\"CLAIMED_NOT_STARTED\" as const,failureCategory:\"SOURCE_FENCE:BUSY_AFTER_CLAIM_BEFORE_WRITE\"};\n  const report=await runP5CdGithubStage14Microburst(e,async()=>{\n   n++;\n   if(n===1)return tick([\"11\",\"12\"],\"VERIFIED_ON_TIME\",{\n    status:\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\",claimed:2,verified:1,\n    preflightHeld:0,results:[held,{taskId:\"12\",result:\"VERIFIED_ON_TIME\"}]\n   });\n   return n===2?tick([\"13\",\"14\"]):tick([\"15\"]);\n  });\n  expect(n).toBe(3);\n  expect(report.claimed).toBe(5);\n  expect(report.verified).toBe(4);\n  expect(report.status).toBe(\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\");\n  expect(report.stoppedFor).toBe(\"SIGNED_ROSTER_DRAINED\");\n  expect(report.results.filter(x=>x.result===\"CLAIMED_NOT_STARTED\")).toHaveLength(1);\n });\n it(\"never spins with zero verified peers, or continues unknown, STOP or quarantine\",async()=>{\n  const e={...env(),P5_CD_GH_BURST_TICKS:\"4\",P5_CD_GH_BURST_APPROVED:\"1\"};\n  const busy={taskId:\"11\",result:\"CLAIMED_NOT_STARTED\" as const,failureCategory:\"SOURCE_FENCE:BUSY_AFTER_CLAIM_BEFORE_WRITE\"};\n  for(const report of [\n   tick([\"11\",\"12\"],\"CLAIMED_NOT_STARTED\",{status:\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\",\n    verified:0,preflightHeld:0,results:[busy,{...busy,taskId:\"12\"}]}),\n   tick([\"11\",\"12\"],\"VERIFIED_ON_TIME\",{status:\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\",verified:1,\n    preflightHeld:0,results:[{...busy,result:\"WRITE_STARTED_UNKNOWN_NO_AUTORETRY\"},{taskId:\"12\",result:\"VERIFIED_ON_TIME\"}]}),\n   tick([\"11\",\"12\"],\"VERIFIED_ON_TIME\",{status:\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\",verified:1,\n    preflightHeld:0,reaped:[{taskId:\"300\",state:\"QUARANTINED\"}],results:[busy,{taskId:\"12\",result:\"VERIFIED_ON_TIME\"}]})\n  ]){\n   let n=0;\n   const x=await runP5CdGithubStage14Microburst(e,async()=>{n++;return report});\n   expect(n).toBe(1);\n   expect(x.status).toBe(\"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY\");\n   expect(x.stoppedFor).toBe(\"UNSIGNED_OR_UNKNOWN_COMMIT_NO_RETRY\");\n  }\n });\n});\n");
for(const [path,s] of files)writeFileSync(join(root,path),s);
UV022_CONNECT_SCHEDULED_PRE
  F=tests/phase6_private_current_pre_scope_v39.test.ts
  test "$(git -C "$DEST" hash-object "$F")" = 7e907ae96549421263edc8e6cd696b1eeb1b73a4
  node --input-type=module - "$DEST" "$F" <<'UV022_PRE_FENCE_FIXTURE'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path]=process.argv.slice(2),file=join(root,path),s=readFileSync(file,"utf8");
const before='pool:{connect:async()=>{throw Error("NO_REAL_DATABASE")}}';
if(s.split(before).length!==2)throw Error("PRE_FENCE_TEST_DRIFT");
// The existing synthetic tick now acquires a separate advisory fence.
// Supply only that session. Unexpected SQL still fails the fixture.
const after=`pool:{connect:async()=>({release:()=>{},query:async(sql:string)=>{
   if(sql.includes("pg_try_advisory_lock"))return {rowCount:1,rows:[{acquired:true}]};
   if(sql.includes("pg_advisory_unlock"))return {rowCount:1,rows:[{pg_advisory_unlock:true}]};
   throw Error("UNEXPECTED_FENCE_SQL");
  }})}`;
let fixed=s.replace(before,after);
const packet='{permit:{manifestSha256:"a".repeat(64),expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-426614174013",expectedSourceResponseSha256:"d".repeat(64)}}';
const swap=(a,b)=>{if(fixed.split(a).length!==2)throw Error("PRE_FENCE_ROSTER_FIXTURE_DRIFT");fixed=fixed.replace(a,b)};
swap('vi.spyOn(tickModule,"verifyP5CdFrozenRoster").mockReturnValue(new Map());',
 'vi.spyOn(tickModule,"verifyP5CdFrozenRoster").mockReturnValue(new Map([["fixture",'+packet+' as any]]));');
swap('vi.spyOn(tickModule,"verifyP5CdFrozenRoster").mockImplementation(raw=>new Map([[raw.toString(),{} as any]]));',
 'vi.spyOn(tickModule,"verifyP5CdFrozenRoster").mockImplementation(raw=>new Map([[raw.toString(),'+packet+' as any]]));');
writeFileSync(file,fixed);
UV022_PRE_FENCE_FIXTURE
  git -C "$DEST" add -- "$T" "$S" "$B" "$R" "$F"
  printf '%s\n' "EXISTING_SCHEDULED_PRE_MEMBER_PROOF_ISOLATION_CONNECTED_NO_GO"
  exit 0
fi
# Reuse the exact existing protected witnessed and standalone POST owners.
# Only the storage transaction is replaced; all signed receipt validation,
# retained group checks and original expiry/digest computations stay intact.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-post-settlement" ]; then
  DEST=$(cd "$2" && pwd -P)
  S=server/lib/disruption/phase7ConditionalScheduleSettlement_v39.ts
  test -f "$DEST/server/collection/packet.d.mts"
  test "$(git -C "$DEST" hash-object "$S")" = d331e8ff0110dced7ed1bf97480d34bd4049312c
  node --input-type=module - "$DEST" "$S" <<'UV022_CONNECT_POST_SETTLEMENT'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path]=process.argv.slice(2);
let s=readFileSync(join(root,path),"utf8");
const edits=[["import {createHash} from \"node:crypto\";","import {createHash} from \"node:crypto\";\nimport {persistProtectedConditionalSettlement} from \"../../collection/packet.mjs\";"],["hashPhase7DurableCandidate as hash,serializePhase7DurableCandidate,assertPhase7DerivedStorageActor","hashPhase7DurableCandidate as hash,serializePhase7DurableCandidate"],["async function readExact(reader:Pick<Pool,\"connect\">,v:Stored,absent:boolean,notBeforeMs:number){\n const c=await reader.connect();let rollback=false,discard=false;\n try{\n  await c.query(\"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY\");await c.query(\"SET LOCAL statement_timeout='12000ms'\");\n  const started=await assertPhase7DerivedStorageActor(c,\"phase7_bundle_reader_prod20261120\",true,v.researchExpiryUtc);\n  if(started.getTime()<notBeforeMs)hold(\"COMPLETED_CLOCK_REGRESSION\");\n  const q=await c.query(\"SELECT bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes FROM \"+TABLE+\" WHERE packet_id=$1\",[v.packetId]);\n  let result:\"EXACT\"|\"ABSENT\";\n  if(q.rowCount===0&&absent)result=\"ABSENT\";\n  else if(q.rowCount===1&&q.rows.length===1&&q.rows[0].bundle_sha256===v.bundleSha256&&q.rows[0].approval_sha256===v.approvalSha256&&q.rows[0].row_count===v.rowCount&&\n   new Date(q.rows[0].research_expiry_utc).toISOString()===v.researchExpiryUtc&&Buffer.isBuffer(q.rows[0].payload_bytes)&&q.rows[0].payload_bytes.equals(Buffer.from(v.bytes)))result=\"EXACT\";\n  else return hold(\"INDEPENDENT_READBACK_CONFLICT\");\n  const completed=await assertPhase7DerivedStorageActor(c,\"phase7_bundle_reader_prod20261120\",true,v.researchExpiryUtc);\n  if(completed.getTime()<started.getTime())hold(\"COMPLETED_CLOCK_REGRESSION\");\n  rollback=true;try{await c.query(\"ROLLBACK\")}catch{discard=true;hold(\"ROLLBACK_UNACKNOWLEDGED\")}\n  return {state:result,observedAtUtc:completed.toISOString()};\n }finally{try{if(!rollback){try{await c.query(\"ROLLBACK\")}catch{discard=true;hold(\"ROLLBACK_UNACKNOWLEDGED\")}}}finally{c.release(discard)}}\n}\n/** Both conditional lanes have the same durable transaction contract.\n * Distinct signed observations and approval digests stay with their callers.\n * One independently checked INSERT, no replay after uncertain acknowledgement. */\nasync function persistConditionalSettlement(writer:Pick<Pool,\"connect\">,reader:Pick<Pool,\"connect\">,v:Stored,expiry:string,groupClockUtc:string,rollbackFailure:string){\n let insertAttempts=0,insertSucceeded=false,commit=false,ack=false;\n const result=(reused:boolean,observedAtUtc:string)=>({reused,observedAtUtc,\n  databaseWrites:insertSucceeded&&commit?1:0,insertAttempts,commitAcknowledged:ack,independentlyReadBack:true});\n const prior=await readExact(reader,v,true,at(groupClockUtc));if(prior.state===\"EXACT\")return result(true,prior.observedAtUtc);\n let latestClockMs=at(prior.observedAtUtc);\n const c=await writer.connect();let discard=false,error:unknown,failed=false;\n try{\n  await c.query(\"BEGIN\");await c.query(\"SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'\");\n  const clock=await assertPhase7DerivedStorageActor(c,\"phase7_bundle_writer_prod20261120\",false,expiry);\n  if(clock.getTime()<latestClockMs)hold(\"COMPLETED_CLOCK_REGRESSION\");\n  latestClockMs=clock.getTime();\n  insertAttempts++;\n  const q=await c.query(\"INSERT INTO \"+TABLE+\"(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)\",[v.packetId,v.bundleSha256,v.approvalSha256,v.rowCount,v.researchExpiryUtc,Buffer.from(v.bytes)]);\n  if(q.rowCount!==1)hold(\"INSERT_COUNT\");\n  insertSucceeded=true;\n  const beforeCommit=await assertPhase7DerivedStorageActor(c,\"phase7_bundle_writer_prod20261120\",false,expiry);\n  if(beforeCommit.getTime()<latestClockMs)hold(\"COMPLETED_CLOCK_REGRESSION\");\n  latestClockMs=beforeCommit.getTime();\n  commit=true;await c.query(\"COMMIT\");ack=true;\n }catch(e){failed=true;error=e}\n finally{\n  try{if(!commit){try{await c.query(\"ROLLBACK\")}catch{discard=true;failed=true;error=Error(rollbackFailure)}}}\n  finally{c.release(discard||commit&&!ack);}\n }\n if(failed){try{const read=await readExact(reader,v,false,latestClockMs);if(read.state===\"EXACT\")return result(true,read.observedAtUtc)}catch{/* one independent read only; never replay */}throw error}\n if(!ack)hold(\"UNKNOWN_COMMIT_NO_REPLAY\");\n const final=await readExact(reader,v,false,latestClockMs);return result(false,final.observedAtUtc);\n}\n","// Existing signed receipt verification and approval digests remain above\n// this boundary. Both protected consumers now use the UV022 storage engine.\nasync function persistConditionalSettlement(writer:Pick<Pool,\"connect\">,reader:Pick<Pool,\"connect\">,contract:Phase7DerivedReleaseContract,v:Stored,expiry:string,groupClockUtc:string,rollbackFailure:string){\n const controller=new AbortController(),stop=()=>controller.abort();\n process.once(\"SIGINT\",stop);process.once(\"SIGTERM\",stop);\n try{return await persistProtectedConditionalSettlement({writer,reader,contract,candidate:v,authorityExpiresAtUtc:expiry,observedAtUtc:groupClockUtc,signal:controller.signal});}\n catch(e){\n  if((e as Error)?.message===\"UV022_PACKET_B_BUNDLE_ROLLBACK_UNKNOWN_NO_REPLAY\")throw Error(rollbackFailure);\n  throw e;\n }finally{process.removeListener(\"SIGINT\",stop);process.removeListener(\"SIGTERM\",stop);}\n}\n"],["persistConditionalSettlement(input.bundleWriter,input.bundleReader,v,expiry,","persistConditionalSettlement(input.bundleWriter,input.bundleReader,input.contract,v,expiry,"]];
for(const [i,[a,b]] of edits.entries()){
 if(s.split(a).length-1!==(i===3?2:1))throw Error("EXACT_POST_SETTLEMENT_INTEGRATION_DRIFT");
 s=s.split(a).join(b);
}
writeFileSync(join(root,path),s);
UV022_CONNECT_POST_SETTLEMENT
  git -C "$DEST" add -- "$S"
  printf '%s\n' "EXISTING_PROTECTED_POST_SETTLEMENT_CONNECTED_NO_GO"
  exit 0
fi

# Connect native signed physical-outcome settlement to the SAME independently
# verified Packet B storage boundary already used by conditional settlement.
# Only an exact reviewed main predecessor is eligible; no live activation.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-native-post-settlement" ]; then
  DEST=$(cd "$2" && pwd -P)
  R=server/lib/disruption/phase7SignedPostReview_v39.ts
  C=server/lib/disruption/phase7SignedPostConsumer_v39.ts
  T=tests/phase7_post_scoped_group_v39.test.ts
  test -f "$DEST/server/collection/packet.d.mts"
  test "$(git -C "$DEST" hash-object "$R")" = 476bd0122c2de372033c630f1ab38154fb71d159
  test "$(git -C "$DEST" hash-object "$C")" = 2d3961938ce60e7c0c74a8edb6e83229a16242da
  test "$(git -C "$DEST" hash-object "$T")" = 67ca19c28bd5a892282befd347328d22834fb5a1
  node --input-type=module - "$DEST" "$R" "$C" "$T" <<'UV022_NATIVE_POST'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,r,c,t]=process.argv.slice(2);
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error("EXACT_NATIVE_POST_INTEGRATION_DRIFT");return s.replace(a,b)};
let review=readFileSync(join(root,r),"utf8"),consumer=readFileSync(join(root,c),"utf8");
review=replace(review,"assemblyIds:x.assemblyIds,releasedAtUtc:x.releasedAtUtc,","assemblyIds:x.assemblyIds,releasedAtUtc:x.releasedAtUtc,validUntilUtc:x.validUntilUtc,");
consumer=replace(consumer,"hashPhase7DurableCandidate,persistOrReconcileReviewedPhase7Bundle,preflightPhase7DurableBundleActors","hashPhase7DurableCandidate,validateDurableDerivedBundle,preflightPhase7DurableBundleActors");
consumer=replace(consumer,'import {hashPhase7DurableCandidate,validateDurableDerivedBundle,preflightPhase7DurableBundleActors}', 'import {persistProtectedReviewedSettlement} from "../../collection/packet.mjs";\nimport {hashPhase7DurableCandidate,validateDurableDerivedBundle,preflightPhase7DurableBundleActors}');
consumer=replace(consumer,'if(new Set(roles).size!==3||roles.some(r=>!/^phase7_[a-z0-9_]{8,55}$/.test(r))||','if(new Set(roles).size!==3||roles.some(r=>!/^phase7_[a-z0-9_]{8,55}$/.test(r))||\n  d.bundleWriterRole!=="phase7_bundle_writer_prod20261120"||d.bundleReaderRole!=="phase7_bundle_reader_prod20261120"||');
consumer=replace(consumer,'    const r=await persistOrReconcileReviewedPhase7Bundle(d.bundleWriter,d.bundleReader,d.contract,v.bundle,v.approval,{writerRole:d.bundleWriterRole,readerRole:d.bundleReaderRole},new Date(fresh.observedAtUtc));\n    if(!["DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK","DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY"].includes(r.status))hold("UNKNOWN_GROUP_COMMIT_NO_REPLAY");',`    const candidate=validateDurableDerivedBundle(d.contract,v.bundle,v.approval,new Date(fresh.observedAtUtc));
    const controller=new AbortController(),stop=()=>controller.abort();
    process.once("SIGINT",stop);process.once("SIGTERM",stop);
    try{
     const r=await persistProtectedReviewedSettlement({writer:d.bundleWriter,reader:d.bundleReader,contract:d.contract,candidate,
      authorityExpiresAtUtc:v.validUntilUtc,observedAtUtc:fresh.observedAtUtc,signal:controller.signal});
     if(!r.independentlyReadBack)hold("UNKNOWN_GROUP_COMMIT_NO_REPLAY");
    }finally{process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);}`);
// The inherited native test mocked the retired writer and used fixture
// role names that cannot pass the actual restricted role boundary. Keep
// all five original scenarios, now exercising the connected adapter seam.
let tests=readFileSync(join(root,t),"utf8");
tests=replace(tests,'import * as durableModule from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";','import * as durableModule from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";\nimport * as uv022Packet from "../server/collection/packet.mjs";');
tests=replace(tests,'bundleWriterRole:"phase7_bundle_writer_fixture",bundleReaderRole:"phase7_bundle_reader_fixture"','bundleWriterRole:"phase7_bundle_writer_prod20261120",bundleReaderRole:"phase7_bundle_reader_prod20261120"');
tests=replace(tests,'bundle:{fixtureGroup:i.anchor.snapshotId},approval:{fixture:true}','bundle:{fixtureGroup:i.anchor.snapshotId},approval:{fixture:true},validUntilUtc:"2027-02-02T19:00:00.000Z"');
tests=replace(tests,'  const persist=vi.spyOn(durableModule,"persistOrReconcileReviewedPhase7Bundle").mockResolvedValue({status:"DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK"} as any);','  const validate=vi.spyOn(durableModule,"validateDurableDerivedBundle").mockImplementation((_contract,bundle)=>bundle as any);\n  const persist=vi.spyOn(uv022Packet,"persistProtectedReviewedSettlement").mockResolvedValue({independentlyReadBack:true} as any);');
tests=replace(tests,'expect(persist.mock.calls[0][3]).toEqual({fixtureGroup:"2"});','expect(persist.mock.calls[0][0]).toMatchObject({candidate:{fixtureGroup:"2"},authorityExpiresAtUtc:"2027-02-02T19:00:00.000Z"});expect(validate).toHaveBeenCalledTimes(1);');
writeFileSync(join(root,r),review);writeFileSync(join(root,c),consumer);writeFileSync(join(root,t),tests);
UV022_NATIVE_POST
  # The native synthetic transport must recognize the connected writer's
  # actual catalog query and return its clock alias. Keep role checks intact.
  F=tests/phase6_conditional_schedule_producer_integration_v39.test.ts
  test "$(git -C "$DEST" hash-object "$F")" = a1e91130993cc6027b2aab0bf14f023fd2280669
  node --input-type=module - "$DEST" "$F" <<'UV022_NATIVE_POST_FIXTURE'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path]=process.argv.slice(2),file=join(root,path),s=readFileSync(file,"utf8");
const before='if(sql.includes("FROM pg_roles"))return result([{db_clock:clock,actor:state.fault.storageActor??role';
const after='if(sql.includes("FROM pg_catalog.pg_roles"))return result([{at:clock,actor:state.fault.storageActor??role';
if(s.split(before).length!==2)throw Error("NATIVE_POST_FIXTURE_DRIFT");
const insert='pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes};';
if(s.split(insert).length!==2)throw Error("NATIVE_POST_INSERT_FIXTURE_DRIFT");
let fixed=s.replace(before,after).replace(insert,'pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc:new Date(research_expiry_utc as string),payload_bytes};');
for(const [a,b] of [
 ['toThrow("restricted-actor")','toThrow("BUNDLE_RESTRICTED_ACTOR_OR_EXPIRY")'],
 ['toThrow("database-research-expired")','toThrow("BUNDLE_RESTRICTED_ACTOR_OR_EXPIRY")'],
 ['toThrow("SYNTHETIC_COMMIT_ACK_LOST")','toThrow("COMMIT_UNKNOWN_NO_REPLAY")'],
 ['toThrow("INDEPENDENT_READBACK_CONFLICT")','toThrow("BUNDLE_READBACK_CONFLICT")'],
 ['status:"CONDITIONAL_DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:1,insertAttempts:1','status:"CONDITIONAL_DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:0,insertAttempts:1']]){
 if(fixed.split(a).length!==2)throw Error("NATIVE_POST_EXPECTATION_DRIFT");fixed=fixed.replace(a,b);
}
writeFileSync(file,fixed);
UV022_NATIVE_POST_FIXTURE
  G=tests/phase7_conditional_schedule_settlement_pg16_v39.test.ts
  node --input-type=module - "$DEST" "$G" <<'UV022_NATIVE_POST_CLOCK_TEST'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path]=process.argv.slice(2),file=join(root,path),s=readFileSync(file,"utf8");
const replace=(v,a,b)=>{if(v.split(a).length!==2)throw Error("NATIVE_POST_CLOCK_FIXTURE_DRIFT");return v.replace(a,b)};
let t=replace(s,'sql.startsWith("SELECT clock_timestamp() AS db_clock,")','sql.startsWith("SELECT clock_timestamp() AS at,")');
t=replace(t,'({...r,db_clock:new Date(Date.parse(verified.privateGroupObservedAtUtc)-1000)})','({...r,at:new Date(Date.parse(verified.privateGroupObservedAtUtc)-1000)})');
writeFileSync(file,t);
UV022_NATIVE_POST_CLOCK_TEST
  H=tests/phase6_standalone_t6_post_producer_v39.test.ts
  node --input-type=module - "$DEST" "$H" <<'UV022_STANDALONE_POST_FIXTURE'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path]=process.argv.slice(2),file=join(root,path),s=readFileSync(file,"utf8");
const replace=(v,a,b)=>{if(v.split(a).length!==2)throw Error("STANDALONE_POST_FIXTURE_DRIFT");return v.replace(a,b)};
const actor=`if(sql.startsWith("SELECT clock_timestamp() AS at,"))return {rowCount:1,rows:[{at:new Date("2035-11-25T14:00:02.000Z"),actor:ROLE,login:ROLE,db:"neondb",ro:RO?"on":"off",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:RO,can_read_any:RO,can_write:!RO,can_write_any:!RO,can_update:false,can_reference:false,can_mutate:false}]};`;
let t=replace(s,'writerCalls.push(sql);','writerCalls.push(sql);\n   '+actor.replaceAll("ROLE",'"phase7_bundle_writer_prod20261120"').replaceAll("RO?","false?").replaceAll("!RO","!false").replaceAll(":RO",":false"));
t=replace(t,'if(sql.startsWith("SELECT bundle_sha256"))','if(sql.startsWith("SELECT clock_timestamp() AS at,"))return {rowCount:1,rows:[{at:new Date("2035-11-25T14:00:02.000Z"),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false,can_update:false,can_reference:false,can_mutate:false}]};\n   if(sql.startsWith("SELECT bundle_sha256"))');
const pending='pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes};';
if(t.split(pending).length!==3)throw Error("STANDALONE_POST_TIMESTAMP_FIXTURE_DRIFT");
t=t.replaceAll(pending,'pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc:new Date(research_expiry_utc as string),payload_bytes};');
// The other standalone integration case uses the same restricted actor
// checks without the mocked legacy storage adapter.
const writerStart='const writer={connect:async()=>({query:async(sql:string,args:unknown[]=[]):Promise<any>=>{';
if(t.split(writerStart).length!==3)throw Error("STANDALONE_POST_WRITER_FIXTURE_DRIFT");
const writerActor=actor.replaceAll("ROLE",'"phase7_bundle_writer_prod20261120"').replaceAll("RO?","false?").replaceAll("!RO","!false").replaceAll(":RO",":false");
t=t.replace(writerStart,writerStart+'\n   '+writerActor);
const readStart='reader={connect:async()=>({query:async(sql:string):Promise<any>=>sql.startsWith("SELECT bundle_sha256")&&stored?';
const readActor=actor.replaceAll("ROLE",'"phase7_bundle_reader_prod20261120"').replaceAll("RO?","true?").replaceAll("!RO","!true").replaceAll(":RO",":true");
t=replace(t,readStart,'reader={connect:async()=>({query:async(sql:string):Promise<any>=>{\n   '+readActor+'\n   return sql.startsWith("SELECT bundle_sha256")&&stored?');
t=replace(t,'{rowCount:null,rows:[]},release:vi.fn()})};','{rowCount:null,rows:[]};},release:vi.fn()})};');
t=replace(t,'status:"STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:1,insertAttempts:1','status:"STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:0,insertAttempts:1');
writeFileSync(file,t);
UV022_STANDALONE_POST_FIXTURE
  git -C "$DEST" add -- "$R" "$C" "$T" "$F" "$G" "$H"
  printf '%s\n' "EXISTING_NATIVE_POST_SETTLEMENT_CONNECTED_NO_GO"
  exit 0
fi


# Existing native POST publisher: recover a lost final day-index COMMIT
# acknowledgement only by the original exact restricted reader. No rewrite.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-native-post-index-readback" ]; then
  DEST=$(cd "$2" && pwd -P)
  S=server/lib/disruption/phase6NativePostSignedPublication_v39.mjs
  T=tests/phase6_native_post_real_publication_fixture_v39.ts
  test "$(git -C "$DEST" hash-object "$S")" = 8cb59e0b82e663710a70d3ad62f20b44bc0f0c13
  test "$(git -C "$DEST" hash-object "$T")" = 50252ea1af3b444100a9b2a2308a6accb25d5f4a
  node --input-type=module - "$DEST" "$S" "$T" <<'UV022_NATIVE_POST_INDEX'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path,test]=process.argv.slice(2);
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error("EXACT_POST_INDEX_READBACK_DRIFT");return s.replace(a,b)};
let s=readFileSync(join(root,path),"utf8");
s=replace(s,' await publishP6DayEpochIndexRevisionOnce({client:publisherClient,pins:next.privatePins,',' let indexCommitError=null;\n try{await publishP6DayEpochIndexRevisionOnce({client:publisherClient,pins:next.privatePins,');
s=replace(s,'   persistVerifiedReviewWire:true}});\n const after=await current(readerClient,trust,r.runDayIndex),hit=indexedPost(after,d.requestSha256).hit;\n if(!hit||hit.fileSha256!==r.contentSha256||hit.filePath!==r.logicalPath||after.index.redactedSummary.indexSha256!==next.indexSha256)\n  hold("SIGNED_POST_DAY_READBACK_UNKNOWN_NO_REPLAY");','   persistVerifiedReviewWire:true}});\n }catch(e){\n  if(e?.message!=="HOLD_P6_DAY_EPOCH_INDEX_UNKNOWN_COMMIT_INDEPENDENT_READBACK_NEVER_REPLAY")throw e;\n  indexCommitError=e;\n }\n // A lost COMMIT acknowledgement quarantines the existing writer. The\n // exact independent current revision and POST binding may establish\n // custody, but never permit another write from this invocation.\n try{\n  const after=await current(readerClient,trust,r.runDayIndex),hit=indexedPost(after,d.requestSha256).hit;\n  if(!hit||hit.fileSha256!==r.contentSha256||hit.filePath!==r.logicalPath||after.index.redactedSummary.indexSha256!==next.indexSha256)\n   hold("SIGNED_POST_DAY_READBACK_UNKNOWN_NO_REPLAY");\n }catch(e){throw indexCommitError??e}');
s=replace(s,'existingPacketRecoveredWithoutReinsert:recovered,independentPaidChildAdmissionStillRequired:true','existingPacketRecoveredWithoutReinsert:recovered,indexCommitAcknowledged:indexCommitError===null,independentPaidChildAdmissionStillRequired:true');
let t=readFileSync(join(root,test),"utf8");
t=replace(t,'  expect(await runP6NativePostPublication(args)).toMatchObject({status:"NATIVE_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",revision:3,existingPacketRecoveredWithoutReinsert:true,providerCalls:0,phase6PaidGo:false});',`  // Existing orphan recovery reaches the actual V0094 day-index COMMIT.
  // Drop only the acknowledgement after the real SQL command completes.
  let commits=0,indexInserts=0,packetInserts=0;
  const lostAck={query:async(sql:string,...params:any[])=>{
   if(sql.startsWith("INSERT INTO phase6_private.signed_run_day_index_revision_v39"))indexInserts++;
   if(sql.startsWith("INSERT INTO phase6_private.frozen_native_packet_v39"))packetInserts++;
   const out=await (pub.query as any).call(pub,sql,...params);
   if(sql==="COMMIT"){commits++;throw Error("CI_NATIVE_POST_INDEX_COMMIT_ACK_LOST");}
   return out;
  }};
  expect(await runP6NativePostPublication({...args,publisherClient:lostAck})).toMatchObject({status:"NATIVE_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",revision:3,existingPacketRecoveredWithoutReinsert:true,indexCommitAcknowledged:false,providerCalls:0,phase6PaidGo:false});
  expect({commits,indexInserts,packetInserts}).toEqual({commits:1,indexInserts:1,packetInserts:0});`);
writeFileSync(join(root,path),s);writeFileSync(join(root,test),t);
UV022_NATIVE_POST_INDEX
  git -C "$DEST" add -- "$S" "$T"
  printf '%s\n' "EXISTING_NATIVE_POST_INDEX_READBACK_CONNECTED_NO_GO"
  exit 0
fi


# C+D/Amendment E: reuse signed original-aware PRE coordination for the
# independent native T24 Stage14 + V0081 witness child, not a new scheduler.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-native-t24-source-waves" ]; then
  DEST=$(cd "$2" && pwd -P)
  S=scripts/v39_phase6_private_current_t24_worker_v39.mjs
  T=tests/phase6_private_current_t24_worker_v39.test.mjs
  test "$(git -C "$DEST" hash-object "$S")" = 6ff55a6fb89a5c10acee85032333fa3b9bd5a696
  test "$(git -C "$DEST" hash-object "$T")" = 0d35e11088c319f89b40c9239a4c55e3135f5563
  test -s "$DEST/server/collection/original-lanes.mjs"
  node --input-type=module - "$DEST" "$S" "$T" <<'UV022_NATIVE_T24_WAVES'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path,test]=process.argv.slice(2);
let s=readFileSync(join(root,path),"utf8");
const replace=(a,b)=>{if(s.split(a).length!==2)throw Error("EXACT_NATIVE_T24_WAVE_SOURCE_DRIFT");s=s.replace(a,b)};
replace('import pg from "pg";','import pg from "pg";\nimport {createOriginalWaveCoordinator,spreadSignedOriginalPackets,withPgOriginalSourceFence} from "../server/collection/original-lanes.mjs";');
replace('  const result=await runP6BoundedT24Packets(selected.privatePackets,ctx.lanes,async(p,stopped)=>{',
 '  const originalWaves=createOriginalWaveCoordinator();\n  const sourceSpread=spreadSignedOriginalPackets(selected.privatePackets,p=>p.entry.permit,p=>p.cutoff);\n  const result=await runP6BoundedT24Packets(sourceSpread,ctx.lanes,async(p,stopped)=>{');
replace('   const exact=[...b.packets.values()][0];\n   const custody=await openP6CommittedT24Custody',
 '   const exact=[...b.packets.values()][0];\n   // Read-only lookahead and authenticated fresh signed roster are already\n   // complete. Do not hold a source wave across the clock wait, and recheck\n   // the existing STOP gate before the native V0092 claim/Stage14 mutation.\n   return originalWaves.withSourceOriginals([exact.permit],async()=>{\n    if(stopped())return "SKIPPED";\n   const custody=await openP6CommittedT24Custody');
replace('   }finally{await custody.close();}\n  });\n  return {...result,lanes:ctx.lanes',
 '   }finally{await custody.close();}\n   });\n  });\n  return {...result,lanes:ctx.lanes');

// Existing Stage28 restricted PRE session, no new queue or role. The signed
// source lock is acquired after the actual T24 DB-clock wait and refreshed
// roster, but BEFORE the V0092 claim or Stage14 WRITE_STARTED.
replace('   return originalWaves.withSourceOriginals([exact.permit],async()=>{\n    if(stopped())return "SKIPPED";\n   const custody=await openP6CommittedT24Custody',
 '   return originalWaves.withSourceOriginals([exact.permit],async()=>{\n    if(stopped())return "SKIPPED";\n    const guarded=await withPgOriginalSourceFence({connect:()=>pre.connect(),permits:[exact.permit],stop:stopped},async()=>{\n     if(stopped())return "SKIPPED";\n   const custody=await openP6CommittedT24Custody');
replace('   }finally{await custody.close();}\n   });\n  });\n  return {...result,lanes:ctx.lanes',
 '   }finally{await custody.close();}\n    });\n    // A busy original has NOT claimed or attempted PRE. Preserve the\n    // independently eligible queue for the next lawful scoped wake.\n    return guarded.status==="SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED"?guarded.value:"SKIPPED";\n   });\n  });\n  return {...result,lanes:ctx.lanes');

// No false scientific "complete" from busy cross-job original: record
// exact original-fence admission deferrals separately from no-due and unknown
// PRE COMMIT, without changing the existing T24 result/role/STOP protocol.
replace('const start=clock();let next=0,held=0,verified=0,custodied=0,notDue=0,skipped=0,stopped=false;',
 'const start=clock();let next=0,held=0,verified=0,custodied=0,notDue=0,skipped=0,sourceBusy=0,stopped=false;');
replace('    else if(r==="SKIPPED"){skipped++;}\n    else{held++;stopped=true;}',
 '    else if(r==="SKIPPED"){skipped++;}\n    else if(r==="SOURCE_ORIGINAL_BUSY"){skipped++;sourceBusy++;}\n    else{held++;stopped=true;}');
replace('  candidateCount:packets.length,attemptedCount:next,verified,custodied,notDue,skipped,held,deferredCount:packets.length-next,',
 '  candidateCount:packets.length,attemptedCount:next,verified,custodied,notDue,skipped,sourceOriginalBusyBeforeClaim:sourceBusy,held,deferredCount:packets.length-next,');
replace('return guarded.status==="SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED"?guarded.value:"SKIPPED";',
 'return guarded.status==="SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED"?guarded.value:guarded.status==="BUSY_BEFORE_CALLBACK_NO_WRITE"?"SOURCE_ORIGINAL_BUSY":"SKIPPED";');
replace('return {status:held?"HOLD_CURRENT_PRIVATE_T24_UNKNOWN_NO_REPLAY":"BOUNDED_CURRENT_PRIVATE_T24_COMPLETE",',
 'return {status:held?"HOLD_CURRENT_PRIVATE_T24_UNKNOWN_NO_REPLAY":sourceBusy?"HOLD_CURRENT_PRIVATE_T24_SOURCE_BUSY_NO_WRITE":"BOUNDED_CURRENT_PRIVATE_T24_COMPLETE",');
replace('console.log(JSON.stringify(r));if(r.held)process.exitCode=2;',
 'console.log(JSON.stringify(r));if(r.held||r.sourceOriginalBusyBeforeClaim>0)process.exitCode=2;');

let t=readFileSync(join(root,test),"utf8");
t=t.replace('import test from "node:test";',
 'import test from "node:test";\nimport {createOriginalWaveCoordinator,spreadSignedOriginalPackets,withPgOriginalSourceFence} from "../server/collection/original-lanes.mjs";');
t+=`
test("UV022 C+D/E native T24 four-shard overlap preserves unrelated original peers",async()=>{
 const sourceA="c23e4567-e89b-42d3-a456-426614174013",sourceB="c23e4567-e89b-42d3-a456-426614174014";
 const signed=packets(6).map((x,i)=>({...x,cutoff:Date.parse("2030-01-01T00:00:00.000Z"),entry:{...x.entry,permit:{
  horizon:"T-24h",manifestSha256:h,expectedSourcePopulationQueryId:i<4?sourceA:sourceB,
  expectedSourceResponseSha256:(i<4?"c":"d").repeat(64)}}}));
 const waves=createOriginalWaveCoordinator(),active=new Map(),started=[],finished=[];let concurrent=0,peak=0;
 const spread=spreadSignedOriginalPackets(signed,x=>x.entry.permit,x=>x.cutoff);
 assert.equal(spread[0].entry.permit.expectedSourcePopulationQueryId,sourceA);
 assert.equal(spread[1].entry.permit.expectedSourcePopulationQueryId,sourceB);
 const result=await runP6BoundedT24Packets(spread,4,async x=>
  waves.withSourceOriginals([x.entry.permit],async()=>{
   const key=x.entry.permit.expectedSourcePopulationQueryId;
   active.set(key,(active.get(key)??0)+1);
   assert.equal(active.get(key),1,"same original must not overlap T24/V0081");
   concurrent++;peak=Math.max(peak,concurrent);started.push(x.entry.packetSha256);
   await new Promise(resolve=>setTimeout(resolve,5));
   concurrent--;active.set(key,active.get(key)-1);finished.push(x.entry.packetSha256);
   return "VERIFIED_WITH_CUSTODY";
  }));
 assert.equal(result.verified,6);assert.equal(result.custodied,6);assert.equal(result.held,0);
 assert.equal(finished.length,6);assert.ok(peak>=2,"independent source originals remain parallel");
 // The staged native T24 runner imports the same coordinator, after
 // read-only due waiting and after the fresh authenticated packet read.
 const source=readFileSync(new URL("../scripts/v39_phase6_private_current_t24_worker_v39.mjs",import.meta.url),"utf8");
 assert.ok(source.includes("originalWaves.withSourceOriginals([exact.permit]"));
 assert.ok(source.includes("spreadSignedOriginalPackets(selected.privatePackets"));
 assert.ok(source.includes("withPgOriginalSourceFence({connect:()=>pre.connect(),permits:[exact.permit],stop:stopped}"));
});
test("UV022 C+D/E T24 conflicting source hash never enters another native Stage14 attempt",async()=>{
 const sourceId="c23e4567-e89b-42d3-a456-426614174013";
 const signed=packets(3).map((x,i)=>({...x,entry:{...x.entry,permit:{
  horizon:"T-24h",manifestSha256:h,expectedSourcePopulationQueryId:sourceId,
  expectedSourceResponseSha256:(i===1?"d":"c").repeat(64)}}}));
 let writes=0;
 assert.throws(()=>spreadSignedOriginalPackets(signed,x=>x.entry.permit,x=>x.cutoff),
  /UNAUTHENTICATED_SOURCE/);
 assert.equal(writes,0);
 const source=readFileSync(new URL("../scripts/v39_phase6_private_current_t24_worker_v39.mjs",import.meta.url),"utf8");
 assert.ok(source.includes("spreadSignedOriginalPackets(selected.privatePackets"));
 assert.ok(source.includes("withPgOriginalSourceFence({connect:()=>pre.connect(),permits:[exact.permit],stop:stopped}"));
});
`;
t+=`
test("UV022 T24 BUSY source fence is counted separately from no-due and unknown write",async()=>{
 const p=packets(3);
 const x=await runP6BoundedT24Packets(p,1,async()=> "SOURCE_ORIGINAL_BUSY");
 assert.equal(x.sourceOriginalBusyBeforeClaim,3);
 assert.equal(x.skipped,3);
 assert.equal(x.attemptedCount,3);
 assert.equal(x.verified,0);
 assert.equal(x.held,0);
 assert.equal(x.aggregateCountsMayExcludeUnknownCommits,false);
 const src=readFileSync(new URL("../scripts/v39_phase6_private_current_t24_worker_v39.mjs",import.meta.url),"utf8");
 assert.ok(src.includes('sourceOriginalBusyBeforeClaim:sourceBusy'));
 assert.ok(src.includes('guarded.status==="BUSY_BEFORE_CALLBACK_NO_WRITE"?"SOURCE_ORIGINAL_BUSY"'));
});
`;
t+="\ntest(\"C+D E: T24 selected busy source is a scoped hold, never successful complete\",async()=>{\n const p=packets(3);\n const partial=await runP6BoundedT24Packets(p,2,async(x)=>\n  x===p[0]?\"SOURCE_ORIGINAL_BUSY\":\"VERIFIED_WITH_CUSTODY\");\n assert.equal(partial.status,\"HOLD_CURRENT_PRIVATE_T24_SOURCE_BUSY_NO_WRITE\");\n assert.equal(partial.verified,2);\n assert.equal(partial.custodied,2);\n assert.equal(partial.sourceOriginalBusyBeforeClaim,1);\n assert.equal(partial.skipped,1);\n assert.equal(partial.held,0);\n assert.equal(partial.aggregateCountsMayExcludeUnknownCommits,false);\n const unknown=await runP6BoundedT24Packets(packets(1),1,async()=> \"UNKNOWN\");\n assert.equal(unknown.status,\"HOLD_CURRENT_PRIVATE_T24_UNKNOWN_NO_REPLAY\");\n assert.equal(unknown.held,1);\n const file=readFileSync(new URL(\"../scripts/v39_phase6_private_current_t24_worker_v39.mjs\",import.meta.url),\"utf8\");\n assert.ok(file.includes(\"if(r.held||r.sourceOriginalBusyBeforeClaim>0)process.exitCode=2;\"));\n});\n";
writeFileSync(join(root,path),s);writeFileSync(join(root,test),t);
UV022_NATIVE_T24_WAVES
  git -C "$DEST" add -- "$S" "$T"
  printf '%s\n' "EXISTING_NATIVE_T24_SOURCE_WAVES_CONNECTED_NO_GO"
  exit 0
fi
# Reuse the existing source-bound Stage14 fixture and the actual V0087/V0088
# queue. This is a disposable concurrency probe, never a live lane approval.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-stage14-lane-probe" ]; then
  DEST=$(cd "$2" && pwd -P)
  T=tests/phase5_cd_v0088_existing_stage14_real_v0087_queue_pg16_v39.test.ts
  test "$(git -C "$DEST" hash-object "$T")" = 00ab2506c16e0dd18f519532dbeed8508f476261
  node --input-type=module - "$DEST" "$T" <<'UV022_STAGE14_LANES'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path]=process.argv.slice(2);
let source=readFileSync(join(root,path),"utf8");
const replace=(a,b)=>{if(source.split(a).length!==2)throw Error("EXACT_STAGE14_FIXTURE_DRIFT");source=source.replace(a,b)};
replace('import {beforeAll,afterAll,describe,it,expect} from "vitest";',
 'import {beforeAll,afterAll,describe,it,expect} from "vitest";\nimport {formatNativeStage14Lanes} from "./stage14-queue-density-report.mjs";\nimport {createOriginalWaveCoordinator,withPgOriginalSourceFence} from "../server/collection/original-lanes.mjs";\nimport {appendFileSync as uv022AppendSummary} from "node:fs";');
replace(' persistP5V0079SingleBoundFlightPre,\n type P5Stage14SingleFlightPrePermit',' persistP5V0079SingleBoundFlightPre,\n P5Stage14ConfirmedPrecommitSerializationAbort,P5Stage14ConfirmedCommitSerializationAbort,P5Stage14ConfirmedIdentityLockAbort,\n type P5Stage14SingleFlightPrePermit');
replace('writer=new Pool({connectionString:LOGIN_URL,max:10});','writer=new Pool({connectionString:LOGIN_URL,max:16});');
replace('const FLIGHTS=32;','const FLIGHTS=311;');
replace(' // Preserve the four original cases. T161 adds an actual restricted Day8',` // Use the other 31 original source-bound fixture flights, not duplicate
 // horizon rows or fabricated writer results. Each wave has distinct IDs.
 // The fixture's owner-side V0087 claim/ACK is intentional: the actual
 // Stage14 transaction and Packet B readback still use the restricted actors.
 (P7&&!CONDITIONAL_QUEUE&&!SCOPED&&!RECEIPT?it:it.skip)("C+D/S008/S024 real Stage14 overlapping-cutoff lane probe 1/2/4/8/16",async()=>{
  if(!p7)throw Error("STAGE14_LANE_PROBE_PACKET_B_REQUIRED");
  const preservation=p7;
  const ids=Array.from({length:31},(_,i)=>"leg:ci:cd:"+String(i+2).padStart(3,"0"));
  for(const id of ids)await admin.query(
   "INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp()+interval '30 minutes')",
   [manifest,id,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),sha("uv022-lane-"+id),qid,response,rights]);
  const results=[];
  let verifiedTotal=0,abortedTotal=0;
  for(const lanes of [1,2,4,8,16]){
   const start=performance.now(),owner="ci-uv022-lanes-"+lanes;
   const claims=(await admin.query("SELECT * FROM clean.phase5_cd_claim_due_v39($1,$2,120)",[owner,lanes])).rows;
   expect(claims).toHaveLength(lanes);
   for(const t of claims)expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[t.task_id,t.lease_owner,t.lease_generation])).rows[0].ok).toBe(true);
   // All writes start together. Keep ACK updates outside concurrent
   // SERIALIZABLE writers to avoid adding a fixture-only source of SSI.
   const settled=await Promise.allSettled(claims.map(async t=>{
    const began=performance.now();
    const saved=await persistP5V0079SingleBoundFlightPre(writer,{...permit,flightInstanceId:t.flight_instance_id},{
     realV0088QueueFenceCi:{taskId:String(t.task_id),owner:t.lease_owner,generation:String(t.lease_generation),packetSha256:t.packet_sha256},
     amendmentENativeRouteBoundCi:true,phase7PrePreservation:preservation
    });
    expect(saved).toMatchObject({flightPreCommittedBeforeOwnCutoff:true,postCommitDatabaseReadbackVerified:true,phase7DerivedPreFragmentIndependentlyVerified:true,providerCalls:0});
    return {saved,ms:performance.now()-began};
   }));
   const samples:number[]=[],margins:number[]=[];let verified=0,serializationAborts=0,identityLockAborts=0;
   for(const [i,out] of settled.entries()){
    const t=claims[i];
    if(out.status==="rejected"){
     if(out.reason instanceof P5Stage14ConfirmedPrecommitSerializationAbort||out.reason instanceof P5Stage14ConfirmedCommitSerializationAbort)serializationAborts++;
     else if(out.reason instanceof P5Stage14ConfirmedIdentityLockAbort)identityLockAborts++;
     else throw out.reason;
     // Known rollback is not a successful PRE or permission to replay.
     const absent=(await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=$1",[t.flight_instance_id])).rows[0];
     expect(absent.n).toBe(0);
     continue;
    }
    const {saved,ms}=out.value;
    const ack=(await admin.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[t.task_id,t.lease_owner,t.lease_generation,saved.committedSnapshotId,sha(JSON.stringify(saved))])).rows[0];
    expect(ack.ok).toBe(true);
    samples.push(ms);margins.push(cutoffMs-Date.parse(saved.postCommitDbClockAtUtc));verified++;
   }
   samples.sort((a,b)=>a-b);
   const percentile=(p:number)=>samples.length?Math.round(samples[Math.ceil(samples.length*p)-1]*100)/100:null;
   const elapsedMs=Math.round((performance.now()-start)*100)/100;
   const aborted=serializationAborts+identityLockAborts;
   expect(verified+aborted).toBe(lanes);expect(margins.every(x=>x>0)).toBe(true);
   verifiedTotal+=verified;abortedTotal+=aborted;
   results.push({lanes,attempted:lanes,verified,serializationAborts,identityLockAborts,elapsedMs,commitReadbackP95Ms:percentile(.95),commitReadbackP99Ms:percentile(.99),minimumCutoffMarginMs:margins.length?Math.min(...margins):null});
  }
  const counts=(await admin.query("SELECT count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int AS verified,count(*) FILTER (WHERE state='WRITE_STARTED_UNKNOWN')::int AS held FROM clean.phase5_cd_pre_task_v39 WHERE flight_instance_id=ANY($1::text[])",[ids])).rows[0];
  expect(counts).toEqual({verified:verifiedTotal,held:abortedTotal});
  expect(verifiedTotal).toBeGreaterThan(0);
  expect((await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=ANY($1::text[])",[ids])).rows[0].n).toBe(verifiedTotal);
  expect((await admin.query("SELECT count(*)::int AS n FROM phase7_private.pre_source_link_v39 l JOIN clean.flight_snapshots s ON s.id=l.snapshot_id WHERE s.flight_instance_id=ANY($1::text[])",[ids])).rows[0].n).toBe(verifiedTotal);
  // The report helper is copied alongside this existing native test in the
  // disposable complete-main overlay. Keep raw source fields out of CI.
  const summary=formatNativeStage14Lanes(results);
  if(process.env.GITHUB_STEP_SUMMARY)uv022AppendSummary(process.env.GITHUB_STEP_SUMMARY,summary);
  console.log("UV022_REAL_STAGE14_LANE_PROBE "+JSON.stringify({syntheticOriginal:true,productionCapacityApproved:false,attempted:31,verified:verifiedTotal,held:abortedTotal,results}));
  // One original FIDS query, 31 NEW operating-flight identities. The
  // alternate reviewed scheduler uses one admitted flight from this
  // original at a time, without an automatic retry of the prior 40001.
  const siblings=Array.from({length:31},(_,i)=>"leg:ci:cd:"+String(i+33).padStart(3,"0"));
  for(const id of siblings)await admin.query(
   "INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp()+interval '30 minutes')",
   [manifest,id,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),sha("uv022-ordered-"+id),qid,response,rights]);
  const elapsed=[];
  for(let i=0;i<siblings.length;i++){
   const next=(await admin.query("SELECT * FROM clean.phase5_cd_claim_due_v39($1,1,120)",["ci-uv022-ordered"])).rows;
   expect(next).toHaveLength(1);
   const t=next[0];
   expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[t.task_id,t.lease_owner,t.lease_generation])).rows[0].ok).toBe(true);
   const started=performance.now();
   const saved=await persistP5V0079SingleBoundFlightPre(writer,{...permit,flightInstanceId:t.flight_instance_id},{
    realV0088QueueFenceCi:{taskId:String(t.task_id),owner:t.lease_owner,generation:String(t.lease_generation),packetSha256:t.packet_sha256},
    amendmentENativeRouteBoundCi:true,phase7PrePreservation:preservation
   });
   expect(saved).toMatchObject({flightPreCommittedBeforeOwnCutoff:true,postCommitDatabaseReadbackVerified:true,phase7DerivedPreFragmentIndependentlyVerified:true,providerCalls:0});
   const ack=(await admin.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[t.task_id,t.lease_owner,t.lease_generation,saved.committedSnapshotId,sha(JSON.stringify(saved))])).rows[0];
   expect(ack.ok).toBe(true);
   elapsed.push(performance.now()-started);
  }
  const counts2=(await admin.query("SELECT count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int AS verified,count(*) FILTER (WHERE state='WRITE_STARTED_UNKNOWN')::int AS held FROM clean.phase5_cd_pre_task_v39 WHERE flight_instance_id=ANY($1::text[])",[siblings])).rows[0];
  expect(counts2).toEqual({verified:31,held:0});
  expect((await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=ANY($1::text[])",[siblings])).rows[0].n).toBe(31);
  expect((await admin.query("SELECT count(*)::int AS n FROM phase7_private.pre_source_link_v39 l JOIN clean.flight_snapshots s ON s.id=l.snapshot_id WHERE s.flight_instance_id=ANY($1::text[])",[siblings])).rows[0].n).toBe(31);
  elapsed.sort((a,b)=>a-b);
  const percentile=p=>Math.round(elapsed[Math.ceil(elapsed.length*p)-1]*100)/100;
  console.log("UV022_REAL_STAGE14_SOURCE_AWARE_NO_RETRY "+JSON.stringify({oneSyntheticOriginal:true,attempted:31,verified:counts2.verified,held:counts2.held,writerCommitReadbackP95Ms:percentile(.95),writerCommitReadbackP99Ms:percentile(.99),productionCapacityApproved:false}));
 },90000);
 // Preserve the four original cases. T161 adds an actual restricted Day8`);

// Run the density matrix after the inherited cases. The exact signed-roster
// selector isolates each candidate wave from unrelated READY fixture rows.
const close=source.lastIndexOf("\n});");
if(close<0||source.slice(close).trim()!=="});")throw Error("EXACT_STAGE14_SUITE_END_DRIFT");
source=source.slice(0,close)+`
 (P7&&!CONDITIONAL_QUEUE&&!SCOPED&&!RECEIPT?it:it.skip)("C+D/S008/S024 native Stage14 writer density matrix",async()=>{
  if(!p7)throw Error("STAGE14_DENSITY_PACKET_B_REQUIRED");
  const migration=readFileSync("migrations/staged/V0092__phase5_cd_signed_roster_horizon_scoped_queue_claim_v39.sql");
  expect(sha(migration.toString("utf8"))).toBe("b79380856934e29b78aeae2b2b8dc5e5bce2dc3e70d146224cbef25baf4e0b1f");
  const sql=migration.toString("utf8"),begin=sql.indexOf("CREATE FUNCTION clean.phase5_cd_claim_signed_roster_v39(");
  const end=sql.indexOf("$signed_claim$;",begin);
  expect(begin).toBeGreaterThanOrEqual(0);expect(end).toBeGreaterThan(begin);
  expect((await admin.query("SELECT to_regprocedure('clean.phase5_cd_claim_signed_roster_v39(text[],text[],text,integer,integer)') AS fn")).rows[0].fn).toBeNull();
  await admin.query(sql.slice(begin,end+"$signed_claim$;".length));
  await admin.query("REVOKE ALL ON FUNCTION clean.phase5_cd_claim_signed_roster_v39(text[],text[],text,integer,integer) FROM PUBLIC");
  const densityReports:unknown[]=[];
  let padding=0,offset=64;
  for(const density of [50,100,250,500]){
   const ids=Array.from({length:31},(_,i)=>"leg:ci:cd:"+String(offset+i).padStart(3,"0"));
   offset+=31;
   const pins=ids.map(id=>sha("uv022-native-density-"+id));
   const extra=density-31-padding;
   const padIds=Array.from({length:extra},(_,i)=>"leg:ci:padding:"+String(padding+i).padStart(3,"0"));
   const padPins=padIds.map(id=>sha("uv022-native-density-"+id));
   const insert="INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc) SELECT $3,id,$4,$5,$6,pin,$7,$8,$9,clock_timestamp()+interval '30 minutes' FROM unnest($1::text[],$2::text[]) AS v(id,pin)";
   await admin.query(insert,[ids,pins,manifest,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),qid,response,rights]);
   await admin.query(insert,[padIds,padPins,manifest,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),qid,response,rights]);
   padding+=extra;
   const counted=(await admin.query("SELECT count(*)::int AS n FROM clean.phase5_cd_pre_task_v39 WHERE state='READY' AND (packet_sha256=ANY($1::text[]) OR flight_instance_id LIKE 'leg:ci:padding:%')",[pins])).rows[0].n;
   expect(counted).toBe(density);
   const globalReady=(await admin.query("SELECT count(*)::int AS n FROM clean.phase5_cd_pre_task_v39 WHERE state='READY'")).rows[0].n;
   await admin.query("ANALYZE clean.phase5_cd_pre_task_v39");
   const results=[];
   let used=0,verifiedTotal=0,heldTotal=0;
   for(const lanes of [1,2,4,8,16]){
    const start=performance.now(),owner="ci-density-"+density+"-"+lanes;
    const roster=pins.slice(used,used+lanes);used+=lanes;
    const claims=(await admin.query("SELECT * FROM clean.phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,$4,120)",[roster,[permit.horizon],owner,lanes])).rows;
    expect(claims).toHaveLength(lanes);
    expect(new Set(claims.map(t=>t.packet_sha256))).toEqual(new Set(roster));
    for(const t of claims)expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[t.task_id,t.lease_owner,t.lease_generation])).rows[0].ok).toBe(true);
    const settled=await Promise.allSettled(claims.map(async t=>{
     const began=performance.now();
     const saved=await persistP5V0079SingleBoundFlightPre(writer,{...permit,flightInstanceId:t.flight_instance_id},{
      realV0088QueueFenceCi:{taskId:String(t.task_id),owner:t.lease_owner,generation:String(t.lease_generation),packetSha256:t.packet_sha256},
      amendmentENativeRouteBoundCi:true,phase7PrePreservation:p7
     });
     expect(saved).toMatchObject({flightPreCommittedBeforeOwnCutoff:true,postCommitDatabaseReadbackVerified:true,phase7DerivedPreFragmentIndependentlyVerified:true,providerCalls:0});
     return {saved,ms:performance.now()-began};
    }));
    const samples:number[]=[],margins:number[]=[];
    let verified=0,serializationAborts=0,identityLockAborts=0;
    for(const [i,out] of settled.entries()){
     const t=claims[i];
     if(out.status==="rejected"){
      if(out.reason instanceof P5Stage14ConfirmedPrecommitSerializationAbort||out.reason instanceof P5Stage14ConfirmedCommitSerializationAbort)serializationAborts++;
      else if(out.reason instanceof P5Stage14ConfirmedIdentityLockAbort)identityLockAborts++;
      else throw out.reason;
      expect((await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=$1",[t.flight_instance_id])).rows[0].n).toBe(0);
      continue;
     }
     const {saved,ms}=out.value;
     expect((await admin.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[t.task_id,t.lease_owner,t.lease_generation,saved.committedSnapshotId,sha(JSON.stringify(saved))])).rows[0].ok).toBe(true);
     samples.push(ms);margins.push(cutoffMs-Date.parse(saved.postCommitDbClockAtUtc));verified++;
    }
    samples.sort((a,b)=>a-b);
    const percentile=(p:number)=>samples.length?Math.round(samples[Math.ceil(samples.length*p)-1]*100)/100:null;
    results.push({lanes,attempted:lanes,verified,serializationAborts,identityLockAborts,
     elapsedMs:Math.round((performance.now()-start)*100)/100,commitReadbackP95Ms:percentile(.95),
     commitReadbackP99Ms:percentile(.99),minimumCutoffMarginMs:margins.length?Math.min(...margins):null});
    verifiedTotal+=verified;heldTotal+=serializationAborts+identityLockAborts;
   }
   expect(used).toBe(31);
   expect(verifiedTotal).toBeGreaterThan(0);
   const counts=(await admin.query("SELECT count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int AS verified,count(*) FILTER (WHERE state='WRITE_STARTED_UNKNOWN')::int AS held FROM clean.phase5_cd_pre_task_v39 WHERE packet_sha256=ANY($1::text[])",[pins])).rows[0];
   expect(counts).toEqual({verified:verifiedTotal,held:heldTotal});
   expect((await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=ANY($1::text[])",[ids])).rows[0].n).toBe(verifiedTotal);
   expect((await admin.query("SELECT count(*)::int AS n FROM phase7_private.pre_source_link_v39 l JOIN clean.flight_snapshots s ON s.id=l.snapshot_id WHERE s.flight_instance_id=ANY($1::text[])",[ids])).rows[0].n).toBe(verifiedTotal);
   if(process.env.GITHUB_STEP_SUMMARY)uv022AppendSummary(process.env.GITHUB_STEP_SUMMARY,"Ready fixture density "+density+", total ready "+globalReady+"\\n\\n"+formatNativeStage14Lanes(results));
   // Compare with the actual in-process original coordinator. These are
   // distinct, previously unattempted synthetic members, never retries of
   // the held concurrent writes above.
   const orderedIds=Array.from({length:31},(_,i)=>"leg:ci:cd:"+String(188+(densityReports.length*31)+i).padStart(3,"0"));
   const orderedPins=orderedIds.map(id=>sha("uv022-source-aware-density-"+id));
   await admin.query(insert,[orderedIds,orderedPins,manifest,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),qid,response,rights]);
   const orderedReady=(await admin.query("SELECT count(*)::int AS n FROM clean.phase5_cd_pre_task_v39 WHERE state='READY' AND (packet_sha256=ANY($1::text[]) OR flight_instance_id LIKE 'leg:ci:padding:%')",[orderedPins])).rows[0].n;
   expect(orderedReady).toBe(density);
   await admin.query("ANALYZE clean.phase5_cd_pre_task_v39");
   const coordinator=createOriginalWaveCoordinator(),orderedStart=performance.now();
   const outcomes=await Promise.allSettled(orderedIds.map((id,i)=>coordinator.withSourceOriginals([permit],async()=>{
    const began=performance.now(),owner="ci-ordered-"+density;
    const claims=(await admin.query("SELECT * FROM clean.phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,1,120)",[[orderedPins[i]],[permit.horizon],owner])).rows;
    expect(claims).toHaveLength(1);
    const t=claims[0];
    expect(t.flight_instance_id).toBe(id);
    // Match the native path: claim the exact signed member, then acquire the
    // cross-process fence before WRITE_STARTED or any native writer call.
    const guarded=await withPgOriginalSourceFence({connect:()=>writer.connect(),permits:[permit],stop:()=>false},async()=>{
    expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[t.task_id,t.lease_owner,t.lease_generation])).rows[0].ok).toBe(true);
    const saved=await persistP5V0079SingleBoundFlightPre(writer,{...permit,flightInstanceId:id},{
     realV0088QueueFenceCi:{taskId:String(t.task_id),owner:t.lease_owner,generation:String(t.lease_generation),packetSha256:t.packet_sha256},
     amendmentENativeRouteBoundCi:true,phase7PrePreservation:p7
    });
    expect(saved).toMatchObject({flightPreCommittedBeforeOwnCutoff:true,postCommitDatabaseReadbackVerified:true,phase7DerivedPreFragmentIndependentlyVerified:true,providerCalls:0});
    expect((await admin.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[t.task_id,t.lease_owner,t.lease_generation,saved.committedSnapshotId,sha(JSON.stringify(saved))])).rows[0].ok).toBe(true);
    return {ms:performance.now()-began,margin:cutoffMs-Date.parse(saved.postCommitDbClockAtUtc)};
    });
    if(guarded.status!=="SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED")throw Error("STAGE14_DENSITY_SOURCE_FENCE_BUSY");
    return guarded.value;
   })));
   expect(outcomes).toHaveLength(31);
   const ordered=outcomes.map(out=>{if(out.status==="rejected")throw out.reason;return out.value});
   expect((await admin.query("SELECT count(*)::int AS n FROM clean.phase5_cd_pre_task_v39 WHERE packet_sha256=ANY($1::text[]) AND state='VERIFIED_ON_TIME'",[orderedPins])).rows[0].n).toBe(31);
   expect((await admin.query("SELECT count(*)::int AS n FROM phase7_private.pre_source_link_v39 l JOIN clean.flight_snapshots s ON s.id=l.snapshot_id WHERE s.flight_instance_id=ANY($1::text[])",[orderedIds])).rows[0].n).toBe(31);
   // A separate backend holds the original while a fresh signed member
   // is claimed. The native order must leave the busy claim unstarted.
   // No writer is called and this task is never re-claimed in the fixture.
   const busyId="leg:ci:busy:"+density,busyPin=sha("uv022-source-busy-"+density);
   await admin.query(insert,[[busyId],[busyPin],manifest,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),qid,response,rights]);
   const holder=await withPgOriginalSourceFence({connect:()=>writer.connect(),permits:[permit],stop:()=>false},async()=>{
    const claimed=(await admin.query("SELECT * FROM clean.phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,1,120)",[[busyPin],[permit.horizon],"ci-busy-"+density])).rows;
    expect(claimed).toHaveLength(1);
    let attempted=false;
    const peer=await withPgOriginalSourceFence({connect:()=>writer.connect(),permits:[permit],stop:()=>false},async()=>{attempted=true});
    expect(peer).toEqual({status:"BUSY_BEFORE_CALLBACK_NO_WRITE",writeAttempted:false});
    expect(attempted).toBe(false);
    const state=(await admin.query("SELECT state,first_write_started_at_utc,verified_snapshot_id FROM clean.phase5_cd_pre_task_v39 WHERE task_id=$1::bigint",[claimed[0].task_id])).rows[0];
    expect(state).toEqual({state:"CLAIMED",first_write_started_at_utc:null,verified_snapshot_id:null});
   });
   expect(holder.status).toBe("SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED");
   const orderedMs=ordered.map(x=>x.ms).sort((a,b)=>a-b);
   const orderedSummary={attempted:31,verified:31,sourceFenceVerified:ordered.length,busyClaimHeldWithoutWrite:true,elapsedMs:Math.round((performance.now()-orderedStart)*100)/100,
    writerReadbackP95Ms:Math.round(orderedMs[Math.ceil(31*.95)-1]*100)/100,
    writerReadbackP99Ms:Math.round(orderedMs[Math.ceil(31*.99)-1]*100)/100,
    minimumCutoffMarginMs:Math.min(...ordered.map(x=>x.margin))};
   expect(orderedSummary.minimumCutoffMarginMs).toBeGreaterThan(0);
   if(process.env.GITHUB_STEP_SUMMARY)uv022AppendSummary(process.env.GITHUB_STEP_SUMMARY,
    "Source-aware coordinator at density "+density+" "+JSON.stringify(orderedSummary)+"\\n\\n");
   densityReports.push({density,globalReady,lanes:results,sourceAware:orderedSummary});
  }
  console.log("UV022_NATIVE_STAGE14_DENSITY_MATRIX "+JSON.stringify({syntheticOriginal:true,productionCapacityApproved:false,densityReports}));
 },180000);
`+source.slice(close);
writeFileSync(join(root,path),source);
UV022_STAGE14_LANES
  git -C "$DEST" add -- "$T"
  printf '%s\n' "EXISTING_STAGE14_REAL_LANE_PROBE_CONNECTED_NO_GO"
  exit 0
fi

# Retain the legacy authenticated wire format and restricted archive roles,
# but use one exact readback after an acknowledged or unknown COMMIT.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-signed-archive-publication" ]; then
  DEST=$(cd "$2" && pwd -P)
  S=server/lib/disruption/phase7PrivateSignedReviewTransport_v39.ts
  T=tests/phase7_private_signed_review_transport_v39.test.ts
  test -f "$DEST/server/collection/review-wake.d.mts"
  test "$(git -C "$DEST" hash-object "$S")" = 8d674a52688dc52edacf936ac137bd85db76c665
  test "$(git -C "$DEST" hash-object "$T")" = 259ba0cfeb519cf78246580045c558bf9a2357ef
  node --input-type=module - "$DEST" "$S" "$T" <<'UV022_SIGNED_ARCHIVE'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,path,testPath]=process.argv.slice(2);
const replace=(s,a,b,n=1)=>{if(s.split(a).length!==n+1)throw Error("EXACT_SIGNED_ARCHIVE_INTEGRATION_DRIFT");return s.split(a).join(b)};
let s=readFileSync(join(root,path),"utf8");
s=replace(s,'import {createHash,createPublicKey,verify} from "node:crypto";','import {createHash,createPublicKey,verify} from "node:crypto";\nimport {completeProtectedSignedArchivePublication} from "../../collection/review-wake.mjs";');
s=replace(s,' await withP7ReviewWriteTransaction(c,async()=>{\n  await c.query("SET LOCAL statement_timeout=\'10000ms\'");',' const publication=await completeProtectedSignedArchivePublication({\n  unknownCommitMessage:"HOLD_P7_PRIVATE_REVIEW_TRANSPORT_UNKNOWN_COMMIT_READ_ONLY_RECONCILE",\n  expected:wire,readbackDriftMessage:"HOLD_P7_PRIVATE_REVIEW_TRANSPORT_INDEPENDENT_READBACK_DRIFT",\n  write:()=>withP7ReviewWriteTransaction(c,async()=>{\n  await c.query("SET LOCAL statement_timeout=\'10000ms\'");');
s=replace(s,' });\n const recovered=(await readStoredReviews(reader,t,[s])).get(s.scopeSha256);\n if(!recovered||JSON.stringify(recovered)!==JSON.stringify(wire))hold("INDEPENDENT_READBACK_DRIFT");\n return {status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO" as const,providerCalls:0 as const,phase6PaidGo:false as const};',' }),readback:async()=>(await readStoredReviews(reader,t,[s])).get(s.scopeSha256)});\n return {status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO" as const,commitAcknowledged:publication.commitAcknowledged,providerCalls:0 as const,phase6PaidGo:false as const};');
s=replace(s,' await withP7ReviewWriteTransaction(c,async()=>{\n  await c.query("SET LOCAL statement_timeout=\'15000ms\'");',' const publication=await completeProtectedSignedArchivePublication({\n  unknownCommitMessage:"HOLD_P7_PRIVATE_REVIEW_TRANSPORT_UNKNOWN_COMMIT_READ_ONLY_RECONCILE",\n  expected:items.map(x=>x.wire),readbackDriftMessage:"HOLD_P7_PRIVATE_REVIEW_TRANSPORT_PRE_BATCH_INDEPENDENT_READBACK_DRIFT",\n  write:()=>withP7ReviewWriteTransaction(c,async()=>{\n  await c.query("SET LOCAL statement_timeout=\'15000ms\'");');
s=replace(s,' });\n const recovered=await readStoredReviews(reader,t,selectors);\n if(recovered.size!==items.length||items.some(x=>JSON.stringify(recovered.get(x.selector.scopeSha256))!==JSON.stringify(x.wire)))hold("PRE_BATCH_INDEPENDENT_READBACK_DRIFT");\n return {status:"P7_PRE_BATCH_COMMITTED_INDEPENDENT_READBACK_NO_GO" as const,committedCount:items.length,providerCalls:0 as const,phase6PaidGo:false as const};',' }),readback:async()=>{\n  const recovered=await readStoredReviews(reader,t,selectors);\n  if(recovered.size!==items.length)hold("PRE_BATCH_INDEPENDENT_READBACK_DRIFT");\n  return selectors.map(x=>recovered.get(x.scopeSha256));\n }});\n return {status:"P7_PRE_BATCH_COMMITTED_INDEPENDENT_READBACK_NO_GO" as const,commitAcknowledged:publication.commitAcknowledged,committedCount:items.length,providerCalls:0 as const,phase6PaidGo:false as const};');
// Keep one stable exact signed selector and wire throughout publication,
// including the independent readback after a lost COMMIT acknowledgement.
// These are copied data, not new signatures, roles or permission.
s=replace(s,' const {client:c,reader,trust:t,selector:s,wire}=input,e=validateTrust(t);',' const {client:c,reader,trust:t}=input,e=validateTrust(t);\n const s=structuredClone(input.selector),wire=structuredClone(input.wire);');
s=replace(s,' const {client:c,reader,trust:t,items}=input,e=validateTrust(t);',' const {client:c,reader,trust:t}=input,e=validateTrust(t);\n const items=Array.isArray(input.items)&&input.items.length>=1&&input.items.length<=96?structuredClone(input.items):hold("PRE_BATCH_PUBLISHER_SCOPE");');
let tests=readFileSync(join(root,testPath),"utf8");
// The old fixture required an exception even if the independent reader
// proved the exact original commit. Preserve the session quarantine and
// no-replay assertions; require the new explicit unknown-ACK receipt.
tests=replace(tests,'     await expect(attempt(guarded)).rejects.toThrow(expected);','     if(fault==="COMMIT")await expect(attempt(guarded)).resolves.toMatchObject({commitAcknowledged:false,providerCalls:0});\n     else await expect(attempt(guarded)).rejects.toThrow(expected);');
tests=replace(tests,'   console.log("F007_F048_REAL_PG16_CUSTODY_WRITE_ACK_NO_REPLAY_PASS");',`   // A lost writer acknowledgement alone is never accepted. If the real
   // independent reader cannot establish exact custody, retain UNKNOWN.
   const selector={...f.a,scopeSha256:h("unknown with unavailable independent readback")};
   const original=wire({...f.prePayload,permitSha256:selector.scopeSha256},pre);
   let inserts=0,reads=0;
   const lostAck=new Proxy(publisher,{get(target,k){
    if(k==="query")return async(sql:string,...args:unknown[])=>{
     if(sql.startsWith("INSERT INTO"))inserts++;
     const result=await Reflect.apply(target.query,target,[sql,...args]);
     if(sql==="COMMIT")throw Error("CI_COMMIT_ACK_LOST");
     return result;
    };
    const value=Reflect.get(target,k);return typeof value==="function"?value.bind(target):value;
   }});
   const unavailable={query:async()=>{reads++;throw Error("CI_INDEPENDENT_READER_UNAVAILABLE");}};
   await expect(publishP7PrivateSignedReviewOnce({client:lostAck,reader:unavailable,trust,selector,wire:original})).rejects.toThrow("UNKNOWN_COMMIT_READ_ONLY_RECONCILE");
   expect(inserts).toBe(1);expect(reads).toBeGreaterThan(0);
   expect((await readP7PrivateSignedReviews(reader,trust,[selector])).get(selector.scopeSha256)).toEqual(original);
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector,wire:original})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
   // A caller mutating its wire while BEGIN is in flight cannot change
   // which exact independently signed bytes the publisher preserves.
   const mutableSelector={...f.a,scopeSha256:h("immutable caller publication")};
   const mutable=wire({...f.prePayload,permitSha256:mutableSelector.scopeSha256},pre);
   const exact=structuredClone(mutable),replacement=wire({...f.prePayload,permitSha256:mutableSelector.scopeSha256},post);
   const mutating=new Proxy(publisher,{get(target,k){
    if(k==="query")return async(sql:string,...args:unknown[])=>{
     const result=await Reflect.apply(target.query,target,[sql,...args]);
     if(sql.startsWith("BEGIN "))Object.assign(mutable,replacement);
     return result;
    };
    const value=Reflect.get(target,k);return typeof value==="function"?value.bind(target):value;
   }});
   await expect(publishP7PrivateSignedReviewOnce({client:mutating,reader,trust,selector:mutableSelector,wire:mutable})).resolves.toMatchObject({commitAcknowledged:true});
   expect((await readP7PrivateSignedReviews(reader,trust,[mutableSelector])).get(mutableSelector.scopeSha256)).toEqual(exact);
   console.log("F007_F048_REAL_PG16_CUSTODY_WRITE_ACK_NO_REPLAY_PASS");`);
writeFileSync(join(root,path),s);writeFileSync(join(root,testPath),tests);
UV022_SIGNED_ARCHIVE
  git -C "$DEST" add -- "$S" "$T"
  printf '%s\n' "EXISTING_SIGNED_ARCHIVE_PUBLICATION_CONNECTED_NO_GO"
  exit 0
fi


# Stage14 and the independent main source-proof producer already call
# these exact selectors. Share the deterministic selection/value boundary,
# not their independent signed-context or authority verification.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-pre-feature-selection" ]; then
  DEST=$(cd "$2" && pwd -P)
  A=server/lib/disruption/phase5AmendmentEAsOfFeatureSelectionOffline_v39.ts
  B=server/lib/disruption/phase5AmendmentESignedSupplementalFeatures_v39.ts
  test -f "$DEST/server/collection/pre.d.mts"
  test "$(git -C "$DEST" hash-object "$A")" = b3312938ef4bf6454286d5d9735f7812ac7eb162
  test "$(git -C "$DEST" hash-object "$B")" = 2d4d3a1481d6f06b720327fa34078b72d12349b1
  node --input-type=module - "$DEST" "$A" "$B" <<'UV022_PRE_FEATURE_SELECTION'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,a,b]=process.argv.slice(2);
const replace=(s,x,y)=>{if(s.split(x).length!==2)throw Error("EXACT_PRE_FEATURE_SELECTION_DRIFT");return s.replace(x,y)};
let native=readFileSync(join(root,a),"utf8"),supplement=readFileSync(join(root,b),"utf8");
native=replace(native,"import type {PreFeatureInput}\n from \"./preSnapshotBuilder_v3\";","import {selectLatestPreObservation} from \"../../collection/pre.mjs\";\nimport type {PreFeatureInput}\n from \"./preSnapshotBuilder_v3\";");
native=replace(native,"  const newestAt=eligible[0].availableAtUtc;\n  const newest=eligible.filter(x=>x.availableAtUtc===newestAt);\n  // Never resolve two equal-time contradictory originals by array order.\n  const keys=new Set(newest.map(x=>\n   JSON.stringify([x.value,x.source,x.sourceRecordId])));\n  if(keys.size!==1){\n   decisions.push(no(field,\"AMBIGUOUS_LATEST_SOURCE\"));\n   continue;\n  }\n  const selected=newest[0];\n  if(selected.value===null){\n   decisions.push(no(field,\"SOURCE_VALUE_MISSING\"));\n   continue;\n  }\n","  const picked=selectLatestPreObservation(eligible.map(row=>({\n   ...row,sourceVersion:row.sourceRecordId,at:stamp(row.availableAtUtc!)\n  })));\n  if(!picked.selected){decisions.push(no(field,picked.reason!));continue;}\n  const selected=picked.selected;\n");
supplement=replace(supplement,"const SHA=/^[0-9a-f]{64}$/;","import {validOptionalPreValue} from \"../../collection/pre.mjs\";\nconst SHA=/^[0-9a-f]{64}$/;");
supplement=replace(supplement," if(METAR.has(o.field)){\n  if(typeof v!==\"number\"||!Number.isFinite(v))return false;\n  return o.field===\"origin_metar_visibility_m\"?\n   v>=0&&v<=100000:v>=0&&v<=250;\n }\n if(TAF.has(o.field))\n  return typeof v===\"string\"&&\n   [\"VFR\",\"MVFR\",\"IFR\",\"LIFR\"].includes(v);\n if(ADSB.has(o.field))\n  return o.field===\"prior_aircraft_adsb_not_ground_reported\"?\n   typeof v===\"boolean\":\n   typeof v===\"number\"&&Number.isFinite(v)&&v>=0&&v<=900;\n return typeof v===\"number\"&&Number.isFinite(v)&&\n  (o.field===\"airport_congestion_1h\"?v>=0&&v<=100000:\n   o.field===\"prior_aircraft_turnaround_minutes\"?v>=0&&v<=2880:\n   v>=-1440&&v<=2880);"," // Preserve the native signed packet's reviewed 48h turnaround ceiling;\n // the clean branch may use a separately approved prospective 72h rule.\n return validOptionalPreValue(o.field,v)&&\n  (o.field!==\"prior_aircraft_turnaround_minutes\"||typeof v===\"number\"&&v<=2880);");
writeFileSync(join(root,a),native);writeFileSync(join(root,b),supplement);
UV022_PRE_FEATURE_SELECTION
  git -C "$DEST" add -- "$A" "$B"
  printf '%s\n' "EXISTING_STAGE14_FEATURE_SELECTION_CONNECTED_NO_GO"
  exit 0
fi


# Existing bitemporal source read, explicitly injected restricted executor.
if [ "$#" -eq 2 ] && [ "$1" = "--connect-history-readback" ]; then
  DEST=$(cd "$2" && pwd -P)
  A=server/lib/disruption/historicalFeatureStore_v3.ts
  test "$(git -C "$DEST" hash-object "$A")" = 0cc1aa2a7b52c7d47fadc413bcace46215bbb1ad
  node --input-type=module - "$DEST" "$A" <<'UV022_HISTORY_READBACK'
import {appendFileSync} from "node:fs";
import {join} from "node:path";
const [root,a]=process.argv.slice(2);
appendFileSync(join(root,a),"\n/** Exact existing bitemporal store connection for the independently reviewed\n * UV022 historical PRE receipt. Explicit scoped executor only, never default\n * application credentials. Caller still authenticates the reviewed entity and\n * independent source/support evidence. No history write or source acquisition. */\nexport function createP7ReviewedHistoryAsOfReadback(executor: HistoryQueryExecutor){\n if(!executor||typeof executor.query!==\"function\")throw Error(\"P7_HISTORY_EXPLICIT_READER_REQUIRED\");\n return async (q:{entityType:\"airport\"|\"route\";entityId:string;fieldNames:readonly string[];issuedAtUtc:string;signal:AbortSignal})=>{\n  const allowed=q?.entityType===\"airport\"?[\"prior_airport_departure_delay_median_minutes\",\"airport_congestion_1h\"]:\n   q?.entityType===\"route\"?[\"prior_route_departure_delay_median_minutes\"]:[];\n  if(!q||typeof q.signal?.aborted!==\"boolean\"||typeof q.entityId!==\"string\"||q.entityId.length<1||q.entityId.length>200||\n   !Array.isArray(q.fieldNames)||!q.fieldNames.length||q.fieldNames.length>allowed.length||\n   new Set(q.fieldNames).size!==q.fieldNames.length||q.fieldNames.some(f=>!allowed.includes(f))||\n   typeof q.issuedAtUtc!==\"string\"||!Number.isFinite(Date.parse(q.issuedAtUtc))||\n   new Date(q.issuedAtUtc).toISOString()!==q.issuedAtUtc)throw Error(\"P7_HISTORY_READBACK_SCOPE\");\n  if(q.signal.aborted)return [];\n  const rows=await getHistoricalFeaturesAsOf(q.entityType,q.entityId,[...q.fieldNames],q.issuedAtUtc,executor);\n  return q.signal.aborted?[]:[...rows.values()];\n };\n}\n");
UV022_HISTORY_READBACK
  git -C "$DEST" add -- "$A"
  printf '%s\n' "EXISTING_HISTORY_READBACK_CONNECTED_NO_GO"
  exit 0
fi


if [ "$#" -eq 2 ] && [ "$1" = "--connect-physical-target" ]; then
  DEST=$(cd "$2" && pwd -P)
  A=server/lib/disruption/phase7ContinuousGateOutTarget_v39.ts
  test "$(git -C "$DEST" hash-object "$A")" = 7c899c732ed8432f4a3bcbf751f4498989c40061
  node --input-type=module - "$DEST" "$A" <<'UV022_PHYSICAL_TARGET'
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [root,a]=process.argv.slice(2),path=join(root,a);
// Preserve the original strict builder as the default public API. Only the
// independently authenticated candidate path uses physical-specific censoring;
// the original derived Packet B bytes and hash are never rewritten.
const once=(s,from,to)=>{if(s.split(from).length!==2)throw Error("UV022_PHYSICAL_TARGET_NATIVE_DRIFT");return s.replace(from,to)};
let native=readFileSync(path,"utf8");
native=once(native,"export function buildPhase7ContinuousGateOutTargetV39(","function buildPhysicalTargetInternal(");
native=once(native,"  packetId=randomUUID(),\n):Phase7ContinuousGateOutBuildResultV39{","  packetId=randomUUID(),\n  independentlyReviewedPhysical=false,\n):Phase7ContinuousGateOutBuildResultV39{");
native=once(native,"const v=validateInput(raw,profile,row?.censoring);","const v=validateInput(raw,profile,independentlyReviewedPhysical&&row?raw.censoring:row?.censoring);");
native+="\nexport function buildPhase7ContinuousGateOutTargetV39(profile:Phase7ContinuousGateOutTargetProfileV39,derivedPacket:Phase7DerivedReleasePacket,inputs:readonly Phase7ContinuousGateOutObservationInputV39[],packetId=randomUUID()):Phase7ContinuousGateOutBuildResultV39{return buildPhysicalTargetInternal(profile,derivedPacket,inputs,packetId);}\n";
writeFileSync(path,'import {prepareReviewedPhysicalTargetObservation,snapshotReviewedPhysicalEvidence} from "../../collection/post.mjs";\n'+native+"\n/** Bounded candidate handoff from the existing protected owner readback.\n * The owner authenticates exact reviewed physical evidence and the private\n * source mapping; this is NOT a signer, independent scientific acceptance,\n * a settlement writer, or a way to change a previously committed packet. */\nexport async function buildP7ReviewedPhysicalTargetCandidate(input:{\n profile:Phase7ContinuousGateOutTargetProfileV39;\n derivedPacket:Phase7DerivedReleasePacket;\n observedAtUtc:string;\n readReviewedEvidence:(rowId:string)=>Promise<unknown>;\n authenticateReviewedEvidence:(evidence:Readonly<Record<string,unknown>>)=>Promise<boolean>;\n signal:AbortSignal;\n}){\n const {profile,derivedPacket,observedAtUtc,readReviewedEvidence,authenticateReviewedEvidence,signal}=input;\n if(!validatePhase7ContinuousGateOutTargetProfileV39(profile).pass||!utc(observedAtUtc)||\n  typeof readReviewedEvidence!==\"function\"||typeof authenticateReviewedEvidence!==\"function\"||\n  typeof signal?.aborted!==\"boolean\")throw Error(\"P7_PHYSICAL_TARGET_REVIEW_SCOPE\");\n // Snapshot exact packet/profile before any independent asynchronous I/O.\n const p=structuredClone(profile),packet=structuredClone(derivedPacket);\n const rows=packet.rows.filter(r=>r.horizon===\"T-6h\"),pin=hashPhase7DerivedReleasePacket(packet);\n if(!rows.length||rows.length>96||new Set(packet.rows.map(r=>r.releaseRowId)).size!==packet.rows.length)\n  throw Error(\"P7_PHYSICAL_TARGET_DENOMINATOR\");\n const inputs:Phase7ContinuousGateOutObservationInputV39[]=[];\n const operatingLegs=new Set<unknown>();\n for(const row of rows){\n  if(signal.aborted)throw Error(\"P7_PHYSICAL_TARGET_STOPPED\");\n  const raw=await readReviewedEvidence(row.releaseRowId);\n  // Exact own-data evidence is projected and frozen before authentication.\n  const evidence=snapshotReviewedPhysicalEvidence(raw);\n  if(signal.aborted||await authenticateReviewedEvidence(evidence)!==true||signal.aborted)\n   throw Error(\"P7_PHYSICAL_TARGET_AUTHORITY_REQUIRED\");\n  const prepared=prepareReviewedPhysicalTargetObservation({candidate:evidence.candidate,mapping:evidence.mapping,\n   derivedPacketSha256:pin,observedAtUtc});\n  if(prepared.releaseRowId!==row.releaseRowId)throw Error(\"P7_PHYSICAL_TARGET_ROW_BINDING\");\n  const leg=evidence.mapping.flightInstanceId;\n  if(operatingLegs.has(leg))throw Error(\"P7_PHYSICAL_TARGET_DUPLICATE_OPERATING_LEG\");\n  operatingLegs.add(leg);\n  inputs.push(prepared);\n }\n if(signal.aborted)throw Error(\"P7_PHYSICAL_TARGET_STOPPED\");\n return buildPhysicalTargetInternal(p,packet,inputs,undefined,true);\n}\n");
UV022_PHYSICAL_TARGET
  git -C "$DEST" add -- "$A"
  printf '%s\n' "EXISTING_PHYSICAL_TARGET_CANDIDATE_CONNECTED_NO_GO"
  exit 0
fi

if [ "$#" -ne 2 ] && [ "$#" -ne 4 ] && [ "$#" -ne 6 ]; then
  echo "usage: $0 <reviewed-complete-main-sha> <reviewed-uv022-sha> [--stage <new-worktree-path> [--expected-tree <hosted-overlay-tree-sha>]]" >&2
  exit 2
fi
BASE=$1
CANDIDATE=$2
[[ "$BASE" =~ ^[0-9a-f]{40}$ && "$CANDIDATE" =~ ^[0-9a-f]{40}$ ]] || exit 2
git cat-file -e "$BASE^{commit}"
git cat-file -e "$CANDIDATE^{commit}"
git cat-file -e "$BASE:package.json"
git cat-file -e "$CANDIDATE:server/collection/runtime.mjs"
echo "=== Review collector path differences only ==="
git diff --stat "$BASE" "$CANDIDATE" -- server/collection/
git diff --name-status "$BASE" "$CANDIDATE" -- server/collection/
if [ "$#" -eq 2 ]; then
  echo "=== Existing application manifests/workflows deliberately not replaced ==="
  git ls-tree --name-only "$BASE"
  echo "=== UV022 supporting test/operator paths for explicit review ==="
  git ls-tree -r --name-only "$CANDIDATE" -- tests/ scripts/ .github/workflows/ migrations/
  echo "NO MERGE, NO CHECKOUT, NO DDL, NO DEPLOYMENT"
  exit 0
fi
test "$3" = "--stage"
test -n "$4"
EXPECTED_TREE=""
if [ "$#" -eq 6 ]; then
  if [ "$5" != "--expected-tree" ] || [[ ! "$6" =~ ^[a-f0-9]{40}$ ]]; then
    echo "UV022_STAGE_EXPECTED_TREE_INVALID" >&2
    exit 2
  fi
  EXPECTED_TREE="$6"
fi
DEST=$(python3 -c 'import os,sys; print(os.path.abspath(sys.argv[1]))' "$4")
test ! -e "$DEST" && test ! -L "$DEST"
ROOT=$(git rev-parse --show-toplevel)
# The executable integration recipe is part of the reviewed candidate.
# Refuse a stale or locally edited recipe before creating a worktree.
SCRIPT_PATH=$(python3 -c 'import os,sys; print(os.path.realpath(sys.argv[1]))' "$0")
if [ "$(git -C "$ROOT" hash-object --no-filters "$SCRIPT_PATH")" != "$(git -C "$ROOT" rev-parse "$CANDIDATE:scripts/uv022-integration-plan.sh")" ]; then
  echo "UV022_STAGE_RECIPE_SHA_MISMATCH" >&2
  exit 2
fi
# The protected main baseline was independently pinned in the hosted
# complete-main job. A different main commit needs its own review and CI
# artifact, not a best-effort overlay against a shifting production tree.
if [ "$BASE" != "7c17d960b1188ae5ef48dc0cb3021007d9402016" ]; then
  echo "UV022_STAGE_UNREVIEWED_MAIN_BASE_NO_GO" >&2
  exit 2
fi
# Use the same reviewed additive allowlist as complete-main offline CI.
# Read Git paths without mapfile, which is unavailable in macOS system Bash.
# The reviewed allowlist below admits only repository paths without newlines.
paths=()
while IFS= read -r p; do
  paths+=("$p")
done < <(git -C "$ROOT" ls-tree -r --name-only "$CANDIDATE" -- server/collection tests scripts migrations config/phase6b/cycle-01 config/phase6b/cycle-02 config/phase6b/dispatch-timing.json config/phase6b/release-branch.json config/phase6b/pre-capture.json config/phase6b/yield-alarm.json config/phase6b/outcome-requests.json config/phase6b/paused-horizons.json config/phase6b/feature-dictionary.json config/phase6b/extended-features.json config/phase6b/extended-features-2.json config/phase6b/extended-features-history.json config/phase6b/extended-features-reference.json config/phase6b/extended-features-faa.json config/phase6b/retention-policy.json config/phase6b/extended-features-3.json config/phase6b/extended-features-destination.json config/phase6b/reference checkpoints-progress/UV022_FEATURE_DICTIONARY.md config/phase6b/reviews config/phase6b/pairs checkpoints-progress/2026-12-25/S223_CYCLE2_OWNER_FRAME_READBACK.json checkpoints-progress/2026-12-26/2026-12-26_S261_G11_FIRST_OWNER_SIGNED_SEED_WITNESS.json GOVERNANCE.md CURRENT_GOVERNANCE)
added=()
for p in "${paths[@]}"; do
  case "$p" in
    scripts/uv022-retention-native/v39_phase5_primary_fids_expiry_github_v39.mjs|scripts/uv022-retention-native/v39_phase6_private_epoch_expiry_runtime_v39.mjs|scripts/uv022-retention-native/v39_phase5_retention_metadata_private_readonly_sentinel_v39.mjs|scripts/uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts|scripts/uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs|scripts/uv022-cycle-planning/phase5F8SegmentedSourceCoverage_v39.mjs|scripts/uv022-cycle-planning/phase5F8CrossoverCalendarFreezeGuard_v39.mjs|config/phase6b/cycle-02/unsigned-date-geometry.json|config/phase6b/cycle-02/stage-settings.json|config/phase6b/cycle-02/date-geometry-*.json|config/phase6b/cycle-02/frame-readback-*.json|config/phase6b/cycle-02/prospective-seed-*.json|config/phase6b/cycle-02/seed-witness-*.json|config/phase6b/cycle-02/budget-audit.json|config/phase6b/dispatch-timing.json|config/phase6b/release-branch.json|config/phase6b/pre-capture.json|config/phase6b/yield-alarm.json|config/phase6b/outcome-requests.json|config/phase6b/paused-horizons.json|config/phase6b/feature-dictionary.json|config/phase6b/extended-features.json|config/phase6b/extended-features-2.json|config/phase6b/extended-features-history.json|config/phase6b/extended-features-reference.json|config/phase6b/extended-features-faa.json|config/phase6b/retention-policy.json|config/phase6b/extended-features-3.json|config/phase6b/extended-features-destination.json|config/phase6b/reference/*.json|checkpoints-progress/UV022_FEATURE_DICTIONARY.md|config/phase6b/reviews/*.md|config/phase6b/cycle-02/phase6-source-day-[0-9][0-9].json|config/phase6b/pairs/*.json|config/phase6b/cycle-02/historical-budget-sensitivity-REVIEW_ONLY.json|config/phase6b/cycle-02/prospective-seed-REVIEW_ONLY.json|checkpoints-progress/2026-12-25/S223_CYCLE2_OWNER_FRAME_READBACK.json|checkpoints-progress/2026-12-26/2026-12-26_S261_G11_FIRST_OWNER_SIGNED_SEED_WITNESS.json|server/collection/*.mjs|server/collection/original-lanes.d.mts|server/collection/pre-queue.d.mts|server/collection/packet.d.mts|server/collection/review-wake.d.mts|server/collection/pre.d.mts|server/collection/post.d.mts|scripts/uv022-*.mjs|scripts/uv022-*.sh|tests/*.mjs|tests/*.sh|migrations/disposable/uv022_schema.sql|migrations/disposable/uv022_supplemental.sql|migrations/staged/V0130__phase5_http_non200_receipt_v39.sql|migrations/staged/V0131__phase7_detached_t6_pre_attestation_read_v39.sql|migrations/staged/V0132__phase7_detached_t6_read_beside_t24_v39.sql|migrations/staged/V0133__phase6_private_derived_proof_metadata_class_v39.sql|config/phase6b/cycle-01/index.json|config/phase6b/cycle-01/phase6-source-day-[0-9][0-9].json|GOVERNANCE.md|CURRENT_GOVERNANCE/*.md|CURRENT_GOVERNANCE/*.json) ;;
    *) continue ;;
  esac
  if git -C "$ROOT" cat-file -e "$BASE:$p" 2>/dev/null; then
    echo "COMPLETE_MAIN_OVERLAY_PATH_COLLISION: $p" >&2
    exit 2
  fi
  test "$(git -C "$ROOT" ls-tree "$CANDIDATE" -- "$p" | cut -d' ' -f1)" = "100644" ||
    test "$(git -C "$ROOT" ls-tree "$CANDIDATE" -- "$p" | cut -d' ' -f1)" = "100755"
  added+=("$p")
done
test "${#added[@]}" -gt 0
# This is a local staging action only. No new branch or commit is pushed.
git -C "$ROOT" worktree add --detach "$DEST" "$BASE"
DEST=$(cd "$DEST" && pwd -P)
for p in "${added[@]}"; do
  git -C "$DEST" restore --source="$CANDIDATE" --staged --worktree -- "$p"
  test "$(git -C "$DEST" rev-parse ":$p")" = "$(git -C "$ROOT" rev-parse "$CANDIDATE:$p")"
done
test -z "$(git -C "$DEST" diff --cached --name-only --diff-filter=CDMRTUXB)"
bash "$SCRIPT_PATH" --verify-staged-governance "$DEST"
# Same packaged original-plan audit as hosted complete-main CI; no signing or GO.
node "$DEST/scripts/uv022-cycle-plan-audit.mjs"
(cd "$DEST" && node --test tests/uv022-cycle2-native-plan-compiler.test.mjs)
bash "$SCRIPT_PATH" --connect-source "$DEST"
bash "$SCRIPT_PATH" --connect-retention "$DEST"
bash "$SCRIPT_PATH" --connect-prepare "$DEST"
bash "$SCRIPT_PATH" --connect-watchdog "$DEST"
bash "$SCRIPT_PATH" --connect-scheduled-pre "$DEST"
bash "$SCRIPT_PATH" --connect-native-t24-source-waves "$DEST"
bash "$SCRIPT_PATH" --connect-stage14-lane-probe "$DEST"
bash "$SCRIPT_PATH" --connect-post-settlement "$DEST"
bash "$SCRIPT_PATH" --connect-native-post-settlement "$DEST"
bash "$SCRIPT_PATH" --connect-native-post-index-readback "$DEST"
bash "$SCRIPT_PATH" --connect-signed-archive-publication "$DEST"
bash "$SCRIPT_PATH" --connect-pre-feature-selection "$DEST"
bash "$SCRIPT_PATH" --connect-history-readback "$DEST"
bash "$SCRIPT_PATH" --connect-physical-target "$DEST"
# Detect missing or unexpected edits to existing application files. Added
# collector paths are checked separately against their reviewed Git blobs.
expected=$(bash "$SCRIPT_PATH" --expected-modified-paths | LC_ALL=C sort)
actual=$(git -C "$DEST" diff --cached --name-only --diff-filter=M | LC_ALL=C sort)
if [ -z "$expected" ] || [ "$actual" != "$expected" ]; then
  echo "COMPLETE_MAIN_MODIFIED_PATHS_MISMATCH" >&2
  exit 2
fi
test -z "$(git -C "$DEST" diff --name-only)"
test "$(git -C "$DEST" rev-parse HEAD)" = "$BASE"
echo "=== Exact staged additions and existing SOURCE/retention/PREPARE/watchdog connections (uncommitted, no deployment) ==="
git -C "$DEST" diff --cached --stat
STAGED_TREE=$(git -C "$DEST" write-tree)
printf 'STAGED_COMPLETE_MAIN_TREE %s\n' "$STAGED_TREE"
# Only the actual hosted complete-main CI for THIS exact candidate can
# supply this SHA. A mismatch is not permission to use either tree.
if [ -n "$EXPECTED_TREE" ]; then
  if [ "$STAGED_TREE" != "$EXPECTED_TREE" ]; then
    echo "UV022_STAGE_HOSTED_TREE_MISMATCH_NO_GO" >&2
    exit 2
  fi
  echo "STAGED_COMPLETE_MAIN_HOSTED_TREE_MATCH_NOT_COMMISSIONED"
fi
printf 'STAGED_COMPLETE_MAIN_NO_GO %s %s\n' "$BASE" "$CANDIDATE"
echo "Review the staged tree and actual protected caller integration before adoption."
