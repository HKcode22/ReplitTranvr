// Offline full-application automation coverage check. This intentionally
// checks the REAL additive main tree (not the stripped UV022 development tree).
// No network, SQL, provider, scheduler, push, secrets or installed-state claim.
import {readFileSync,readdirSync,realpathSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
export const requiredUv022AutomationCoverage=Object.freeze([[".replit",["V39_CALLBACK_ONLY_RUNTIME","[deployment]"]],[".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",["workflow_dispatch:","exact-private-source-existing-one-get-child","UV022_PROTECTED_ROLE_PLAN_BASE64:","UV022_PROTECTED_ROLE_PLAN_SHA256:"]],["scripts/v39_phase6_private_source_one_original_child_github_v39.mjs",["selectUv022StoredSourceRoute(env,gate)","runUv022StoredSourceChild(env,gate)","UV022_PROTECTED_SOURCE_HOLD_NO_REPLAY"]],[".github/workflows/phase6-private-later-enrollment.yml",["schedule:","P6_PRIVATE_LATER_ENROLL_ENABLED"]],["scripts/v39_phase6_private_later_restartable_enrollment_v39.ts",["uv022-prepare-runtime.mjs"]],[".github/workflows/phase5-cd-github-bounded-pre-tick.yml",["schedule:","P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED"]],[".github/workflows/phase5-cd-github-existing-queue-lease-watchdog.yml",["schedule:","REAP_EXISTING_CD_LEASES_ONLY_NO_REPLAY_NO_PROVIDER"]],[".github/workflows/phase5-primary-fids-expiry-no-provider.yml",["schedule:","node scripts/uv022-retention-runtime.mjs --once"]],[".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml",["workflow_dispatch:","ONE_SIGNED_FUTURE_POST_V0083_MAX_2_UNITS_NO_RETRY"]],[".github/workflows/phase6-stored-post-recovery-no-provider.yml",["workflow_run:","RECOVER_EXACT_COMMITTED_POST_NO_PROVIDER"]],
// Existing scheduled controller and nonpaid health observation are essential
// to end-to-end continuity, but are NOT new UV022 schedulers or proof of liveness.
[".github/workflows/phase6-rolling-controller-bounded-session.yml",["on:\n  schedule:\n    - cron: '13 */2 * * *'","node scripts/v39_phase6_bounded_rolling_session_v39.mjs","P6_ROLLING_SESSION_APPROVED","V39_PHASE6_PROCESS_ARMED"]],
[".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",["    - cron: '7,37 * * * *'","node scripts/v39_phase6_github_controller_heartbeat_v39.mjs","P6_CONTROLLER_HEARTBEAT_CONFIRM","ADB_AUTO_COLLECT: '0'","V39_PHASE6_PROCESS_ARMED: '0'"]]]);
const deny=()=>{throw Error("UV022_OPERATIONAL_AUTOMATION_COVERAGE_REFUSED")};
export function verifyUv022OperationalCoverage(read,workflowNames=[]){
 if(typeof read!=="function"||!Array.isArray(workflowNames))deny();
 if(workflowNames.some(n=>typeof n!=="string"||/^uv022-(?!offline\.yml$|focused\.yml$)/.test(n)))deny();
 const verified=[];
 for(const [path,tokens] of requiredUv022AutomationCoverage){
  let s;try{s=read(path)}catch{deny()}
  if(typeof s!=="string"||!tokens.every(t=>s.includes(t)))deny();
  // The signed SOURCE workflow remains dispatch-only, not a second paid cron.
  if(path.endsWith("phase5-one-signed-day-source-child-dispatch.yml")&&s.includes("  schedule:"))deny();
  verified.push(path);
 }
 return Object.freeze({status:"UV022_COMPLETE_MAIN_AUTOMATION_STRUCTURALLY_VERIFIED_NO_DEPLOYMENT",
  verifiedPaths:Object.freeze(verified),verifiedCount:verified.length,
  newSourceSchedulers:0,providerCalls:0,databaseWrites:0,
  installedRolesVerified:false,liveSchedulerVerified:false,
  productionCommissioned:false,paidGo:false,scientificAcceptance:false});
}
export function auditUv022OverlayDirectory(root){
 if(typeof root!=="string"||!root.length)deny();
 let base;try{base=realpathSync(root)}catch{deny()}
 const read=path=>readFileSync(join(base,path),"utf8");
 const names=readdirSync(join(base,".github/workflows"));
 return verifyUv022OperationalCoverage(read,names);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  if(process.argv.length!==4||process.argv[2]!=="--main-overlay")deny();
  console.log(JSON.stringify(auditUv022OverlayDirectory(process.argv[3])));
 }catch{console.error("UV022_OPERATIONAL_AUTOMATION_COVERAGE_REFUSED");process.exitCode=2}
}
