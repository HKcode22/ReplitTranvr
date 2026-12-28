import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// Independent native T-6h/T-90m PRE one-wake executor, on the clean
// branch under the EXISTING registered protected workflow. NO provider,
// SOURCE reservation, new PostgreSQL, signer, schedule, retrospective PRE,
// or T24/weather/ADS-B/POST prerequisites.
// Exact policy, proof, roles and live signed roster are indispensable.
import {reviewedWeatherReader} from "./uv022-weather.mjs";
import {createHash,createPublicKey} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {productionActors} from "../server/collection/roles.mjs";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {createProductionLaterPreLanes} from "../server/collection/signed-day.mjs";
import {loadPacketBPolicy,researchDigest} from "../server/collection/packet.mjs";
import {summarizeRuntimeResult} from "../server/collection/runtime.mjs";
import {workerReceiptConcern,unresolvedWorkerStatus} from "../server/collection/worker.mjs";
import {loadUv022EnrollmentCalendar,originalReviewedLaterScope,safeLaterWorkerRefusal,selectBranchT24Enrollment,selectBranchConditionalPreScope} from "./uv022-prepare-runtime.mjs";
import {loadOriginalSignedDayPlans} from "./uv022-branch-prepare-runtime.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {nativeStandaloneLaterProtocol} from "./uv022-standalone-approval.mjs";

const REF="refs/heads/phase6b/uv022-clean-restart";
const WORKFLOW="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+REF;
export const CURRENT_LATER_PRE_CONFIRM="UV022_RUN_SIGNED_T6_T90_PRE_NO_PROVIDER";
const sha40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const hash=b=>createHash("sha256").update(b).digest("hex");
const need=(x,why)=>{if(!x)throw Error("UV022_BRANCH_PRE_"+why)};
const t24ExecutionFlags=["P6_PRIVATE_T24_EXECUTION_ENABLED","P6_T24_CUSTODY_ENABLED","P6_T24_CUSTODY_APPROVED","P5_CD_GH_T24_PREPARE_APPROVED","P5_CD_GH_T24_WITNESS_APPROVED"];
const t24ExecutionEnabled=e=>t24ExecutionFlags.every(k=>e?.[k]==="1");
export function selectOptionalNativeT24Witness(e,calendar,trust,plan){
 if(e?.P6_PRIVATE_T24_EXECUTION_ENABLED!=="1")return Object.freeze({status:"T24_EXECUTION_DISABLED"});
 if(!t24ExecutionEnabled(e))return Object.freeze({status:"T24_EXECUTION_CONFIGURATION_HELD"});
 const review=selectBranchT24Enrollment(e,calendar,trust,"EXECUTION");
 const role=plan?.roles?.WITNESS;
 const tables=role?.tables??[],witness=tables.find(x=>x.relation==="clean.phase5_t24_postcommit_witness_v39"),snapshot=tables.find(x=>x.relation==="clean.flight_snapshots");
 const safe=x=>x?.update===false&&x.delete===false&&x.truncate===false;
 if(review.status!=="T24_ENROLLMENT_REVIEW_CONFIGURED"||role?.actor!=="WITNESS"||role.expectedLogin!==productionActors.WITNESS.login||role.databaseUrlEnv!=="P5_V39_T24_WITNESS_DATABASE_URL"||typeof e.P5_V39_T24_WITNESS_DATABASE_URL!=="string"||e.P5_V39_T24_WITNESS_DATABASE_URL.length===0||!safe(witness)||witness.select!==true||witness.insert!==true||!safe(snapshot)||snapshot.select!==true||snapshot.insert!==false||!tables.every(x=>safe(x)&&(x.relation===witness.relation||x.insert===false)))
  return Object.freeze({status:"T24_EXECUTION_CONFIGURATION_HELD"});
 return Object.freeze({status:"T24_EXECUTION_REVIEW_CONFIGURED",t24ReviewerPublicKeyPem:review.t24ReviewerPublicKeyPem});
}

const noBroadCredential=e=>!["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY",
 "AERODATABOX_WEBHOOK_SECRET","GH_TOKEN","GITHUB_TOKEN","P5_V39_PREPARE_DATABASE_URL",
 "P6_PRIVATE_PUBLISHER_DATABASE_URL",
 "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL"].some(k=>e[k])&&(!e.P5_V39_T24_WITNESS_DATABASE_URL||t24ExecutionEnabled(e));

// Preserve two ALREADY reviewed operating modes. A signed owner can
// execute PRE in the original Phase6 armed collection scope, or after
// paid collection stops under a separately approved nonpaid PRE policy.
// Neither path borrows the other's approval or treats the current
// repository's code SHA as an independently signed study right.
export function nativePreModeApproved(e,code){
 if(!e||!sha40(code)||e.P5_CD_GH_PRE_MODE!=="PHASE6_APPROVED")return false;
 if(e.V39_PHASE6_PROCESS_ARMED==="1")return true;
 if(e.V39_PHASE6_PROCESS_ARMED!=="0")return false;
 const daily=e.P6_NONPAID_DAILY_POLICY_SHA256;
 if(!sha64(daily))return false;
 const approval=e.P6_INDEPENDENT_NONPAID_PRE_APPROVAL;
 const commitment=hash(JSON.stringify({schema:"v39.phase5b.conditional-derived-policy-commitment.v1",
  kind:"daily",side:"successor",digest:daily}));
 return approval==="v39.nonpaid-pre-preservation.v1:"+code+":"+daily||
  approval==="v39.nonpaid-pre-preservation.commitment.v1:"+code+":"+commitment||
  approval==="v39.nonpaid-pre-preservation.commitment.v2:"+commitment;
}
export function protectedBranchNativePreHostApproved(e,code){
 return !!e&&sha40(code)&&e.GITHUB_ACTIONS==="true"&&
  e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
  e.GITHUB_REF===REF&&protectedUv022WorkflowRefApproved(e,WORKFLOW)&&
  e.GITHUB_JOB==="protected-branch-current-later-pre"&&
  e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1"&&
  /^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&e.GITHUB_SHA===code&&
  e.P5_CD_GH_PRE_APPROVED_CODE_SHA===code&&
  e.UV022_BRANCH_PRE_CONFIRM===CURRENT_LATER_PRE_CONFIRM&&
  e.P5_CD_GH_PRE_ARMED==="1"&&e.P5_CD_GH_PRE_STOP==="0"&&
  e.V39_PHASE5_FREEZE_SIGNED==="1"&&
  e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1"&&
  e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED==="1"&&
  nativePreModeApproved(e,code)&&e.ADB_AUTO_COLLECT==="0"&&
  e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&noBroadCredential(e);
}
const parseRaw=(b,max)=>{
 need(typeof b==="string"&&b.length>10&&b.length<=max*2&&/^[A-Za-z0-9+/]+={0,2}$/.test(b),"POLICY_BYTES");
 const x=Buffer.from(b,"base64");
 need(x.length>10&&x.length<=max&&x.toString("base64")===b,"POLICY_BYTES");
 return x;
};
export function parseReviewedNativePrePolicy(e,trust){
 let obj=JSON.parse(parseRaw(e.P6_PHASE7_PRE_POLICY_BASE64,75000).toString("utf8"));
 // A later cycle re-issues only the review, which is digests and dates: the
 // stored field rules stay byte for byte, and loadPacketBPolicy below still
 // refuses a review that does not bind exactly those rules.
 if(e.P6_PHASE7_PRE_CYCLE_REVIEW_BASE64){
  const review=JSON.parse(parseRaw(e.P6_PHASE7_PRE_CYCLE_REVIEW_BASE64,4096).toString("utf8"));
  obj={...obj,review,reviewSha256:researchDigest(review)};
 }
 need(obj&&Object.keys(obj).sort().join("|")==="contract|dispositions|profile|review|reviewSha256"&&
  sha64(obj.reviewSha256)&&obj.reviewSha256===e.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256&&
  obj.review?.manifestSha256===trust.manifestSha256&&
  obj.review?.rightsSha256===trust.rightsSha256,
  "UNCOMMISSIONED_PACKET_B_POLICY");
 // The canonical packet contract explicitly recognizes
 // LONG_TERM_RIGHTS_REQUIRED as a non-retainable field. Forcing *zero*
 // such dispositions would wrongly prevent every otherwise lawful derived
 // PRE fragment. The canonical Packet B writer records these fields as
 // missing/rights-unresolved, never as present or approved for storage.
 // Keep actual transform/preservation and signed rights restrictions in
 // loadPacketBPolicy; never invent a wider preservation license.
 loadPacketBPolicy(obj,obj.reviewSha256);
 const pem=parseRaw(e.P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64,4096).toString("utf8");
 need(pem.startsWith("-----BEGIN PUBLIC KEY-----")&&sha64(e.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256),
  "PROOF_KEY_REQUIRED");
 let k;try{k=createPublicKey(pem)}catch{need(false,"PROOF_KEY_REQUIRED")}
 need(k.asymmetricKeyType==="ed25519"&&
  hash(k.export({type:"spki",format:"der"}))===e.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256,
  "PROOF_KEY_PIN");
 return Object.freeze({policy:obj,policySha256:obj.reviewSha256,
  reviewerPublicKeyPem:pem,reviewerFingerprintSha256:e.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256});
}
// Reuse the existing separately reviewed optional standalone-later waiver.
export {nativeStandaloneLaterProtocol};
// The signer and the publisher remain independent, and only their
// already-reviewed PUBLIC key and current signed calendar identities enter
// this native PRE process. The field proof may be inline or stored later in
// the existing V0106 immutable PRE_PROOF archive; absence is member-local
// missingness, not permission to forge a proof or wait for optional T24.
export function reviewedNativePreProofArchive(e,trust,calendar,fieldProofTrust){
 const raw=e?.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64,
  expected=e?.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256;
 const nonempty=Boolean(raw||expected);
 if(!nonempty)return undefined;
 need(sha64(expected)&&typeof raw==="string"&&Buffer.isBuffer(calendar?.policyBytes),
  "FIELD_ARCHIVE_PARTIAL_CONFIG");
 let pem;
 try{pem=parseRaw(raw,4096).toString("utf8")}
 catch{need(false,"FIELD_ARCHIVE_KEY")}
 need(pem.startsWith("-----BEGIN PUBLIC KEY-----"),"FIELD_ARCHIVE_KEY");
 let key;try{key=createPublicKey(pem)}catch{need(false,"FIELD_ARCHIVE_KEY")}
 need(key.asymmetricKeyType==="ed25519"&&
  hash(key.export({type:"spki",format:"der"}))===expected,"FIELD_ARCHIVE_KEY");
 let p;try{p=JSON.parse(calendar.policyBytes.toString("utf8"))}catch{need(false,"FIELD_ARCHIVE_CALENDAR")}
 const later=p?.nativeLaterReview?.laterReviewerFingerprintSha256,
  post=e?.P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256;
 // An otherwise valid inline signed PRE does NOT depend on the optional
 // archive's peer signer pins. If missing, leave the archive unconfigured
 // and allow the native queue to independently validate inline field proof.
 if(!sha64(later)||!sha64(post))return undefined;
 const forbidden=[trust?.dayReviewerFingerprintSha256,
  trust?.queryReviewerFingerprintSha256,later,post];
 need(forbidden.every(sha64)&&fieldProofTrust?.reviewerFingerprintSha256&&
  new Set([...forbidden,expected,fieldProofTrust.reviewerFingerprintSha256]).size===6,
  "FIELD_ARCHIVE_SIGNER_SEPARATION");
 return Object.freeze({authorityPublicKeyPem:pem,
  authorityFingerprintSha256:expected,
  forbiddenSignerFingerprints:Object.freeze(forbidden)});
}
// Optional archive discovery is a distinct source lane. Malformed or
// unavailable archive-public-key configuration must never suppress a
// separately signed *inline* T-6h/T-90m proof; those are verified by
// the existing canonical independent field-proof verifier. Preserve an
// explicit operational HELD flag, not fabricated archived proof or a
// second signer. Invalid archive scope still refuses inside the helper.
export function selectOptionalNativePreProofArchive(e,trust,calendar,fieldProofTrust){
 try{
  return Object.freeze({archive:reviewedNativePreProofArchive(e,trust,calendar,fieldProofTrust),
   archiveConfigurationHeld:false});
 }catch{
  return Object.freeze({archive:undefined,archiveConfigurationHeld:true});
 }
}
export function nativePreExitCode(r){
 return ["PRE_TICK_COMPLETE","NO_DUE_WORK"].includes(r?.status)&&
  r?.providerCalls!==undefined&&r.providerCalls===0&&
  !workerReceiptConcern(r)&&!unresolvedWorkerStatus(r.status)?0:2;
}
// One pass reads three groups of due records and claims at most two from each,
// and a new process would start again at a time-chosen group. Keep passing in
// this process, where the rotation continues, while there is work and time.
const prePassContinues=new Set(["NO_DUE_WORK","PRE_TICK_COMPLETE","PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED",
 "PRE_PROOF_SELECTION_HELD","PRE_SELECTION_PARTIAL_RECONCILIATION_REQUIRED","PRE_ROSTER_PARTIAL_RECONCILIATION_REQUIRED"]);
export async function runPrePasses(tick,signal,report,{maxPasses=8,budgetMs=150000,now=Date.now}={}){
 const started=now();let result,held,passes=0,wanted=1;
 while(passes<maxPasses&&!signal.aborted&&now()-started<budgetMs){
  result=await tick();passes++;
  report(result,passes);
  if(!["PRE_TICK_COMPLETE","NO_DUE_WORK"].includes(result?.status))held??=result;
  // A lost claim or write acknowledgement is never followed by another pass.
  if(!prePassContinues.has(result?.status)||Object.keys(result.outcomes??{}).some(k=>k.includes("NO_REPLAY")))break;
  if(passes===1&&result.rosterDeferredShards>0)
   wanted=Math.min(maxPasses,1+Math.ceil(result.rosterDeferredShards/3));
  if(!(result.claimed>0)&&passes>=wanted)break;
 }
 return held??result??{status:"PRE_STOPPED",providerCalls:0};
}
export async function runProtectedBranchNativePre(env=process.env,{readOriginal}={}){
 need(env===process.env,"PROTECTED_PROCESS");
 const code=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(protectedBranchNativePreHostApproved(env,code),"OWNER");
 const names=["GITHUB_REF","GITHUB_WORKFLOW_REF","GITHUB_JOB","GITHUB_RUN_ID","GITHUB_SHA",
  "GITHUB_RUN_ATTEMPT","UV022_BRANCH_PRE_CONFIRM","P5_CD_GH_PRE_ARMED","P5_CD_GH_PRE_STOP",
  "P5_CD_GH_PRE_MODE","P5_CD_GH_PRE_APPROVED_CODE_SHA","V39_PHASE6_PROCESS_ARMED",
  "V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
  "P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","P6_NONPAID_DAILY_POLICY_BASE64",
  "P6_NONPAID_DAILY_POLICY_SHA256","P6_INDEPENDENT_NONPAID_PRE_APPROVAL",
  "P6_PHASE7_PRE_POLICY_BASE64","P6_PHASE7_PRE_CYCLE_REVIEW_BASE64","P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256",
  "P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64",
  "P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256",
  "P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64",
  "P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256",
  "P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256",
  "V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256",
  "V39_P5_RIGHTS_SHA256","V39_P5_PROVIDER_CONTRACT_SHA256",
  "P5_CD_GH_STANDALONE_LATER_APPROVED","P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256",
  "P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256","UV022_PROTECTED_ROLE_PLAN_BASE64",
  "UV022_PROTECTED_ROLE_PLAN_SHA256","P6_PRIVATE_READER_DATABASE_URL",
  "P5_V39_PRE_DATABASE_URL","V39_P5_SOURCE_DATABASE_URL",
  "P6_PHASE7_PRE_READBACK_DATABASE_URL",...t24ExecutionFlags,"P5_V39_T24_WITNESS_DATABASE_URL","NODE_TLS_REJECT_UNAUTHORIZED",
  "DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY"];
 const pins=names.map(k=>env[k]);
 const stable=()=>protectedBranchNativePreHostApproved(env,code)&&names.every((k,i)=>env[k]===pins[i]);
 const trust=readBranchPinnedSignedSourceTrust(env,code);
 const fieldProofTrust=parseReviewedNativePrePolicy(env,trust);
 const calendar=loadUv022EnrollmentCalendar(env,loadOriginalSignedDayPlans(env,readOriginal));
 const optionalProofArchive=selectOptionalNativePreProofArchive(env,trust,calendar,fieldProofTrust);
 const fieldProofArchive=optionalProofArchive.archive;
 const raw=parseRaw(env.UV022_PROTECTED_ROLE_PLAN_BASE64,262144);
 need(sha64(env.UV022_PROTECTED_ROLE_PLAN_SHA256)&&hash(raw)===env.UV022_PROTECTED_ROLE_PLAN_SHA256,"ROLE_PLAN_PIN");
 const plan=loadProtectedRolePlan(raw,env.UV022_PROTECTED_ROLE_PLAN_SHA256);
 const roles=["DAY_READER","PRE_WRITER","SOURCE_READ","FRAGMENT_READER"];
 need(plan.reviewedCodeSha===code&&roles.every(k=>plan.roles[k])&&
  plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&
  plan.roles.DAY_READER.databaseUrlEnv==="P6_PRIVATE_READER_DATABASE_URL"&&
  plan.roles.PRE_WRITER.databaseUrlEnv==="P5_V39_PRE_DATABASE_URL"&&
  plan.roles.SOURCE_READ.databaseUrlEnv==="V39_P5_SOURCE_DATABASE_URL"&&
  plan.roles.FRAGMENT_READER.databaseUrlEnv==="P6_PHASE7_PRE_READBACK_DATABASE_URL"&&
  plan.sourceLimits?.manifestSha256===trust.manifestSha256&&
  plan.sourceLimits?.rightsSha256===trust.rightsSha256&&
  Date.parse(plan.sourceLimits.rightsNotAfterUtc)>Date.now()&&
  sha64(env.V39_P5_PROVIDER_CONTRACT_SHA256)&&
  (env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256===undefined||
   env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256===""||
   sha64(env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256))&&stable(),
  "SCOPED_ROLES");
 const sourceReadTrust={manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
  releaseSha256:trust.releaseSha256,
  providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
  ...(sha64(env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256)?
   {conditionalProtocolSha256:env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256}:{}),
  limits:{...plan.sourceLimits}};
 const standalone=nativeStandaloneLaterProtocol(env);
 // Current executable approval and exact role-plan pin were verified above.
 // The signed queue/roster scope must retain the ORIGINAL study SHA.
 const conditionalPreScope=selectBranchConditionalPreScope(env,calendar,trust);
 const scope=originalReviewedLaterScope(trust,{independentlyApprovedStandaloneProtocolSha256:standalone,conditionalPreScope});
 const optionalT24=selectOptionalNativeT24Witness(env,calendar,trust,plan);
 const credentials=Object.fromEntries(roles.map(k=>{
  const name=plan.roles[k].databaseUrlEnv;
  return [name,env[name]];
 }));
 need(roles.every(k=>typeof env[plan.roles[k].databaseUrlEnv]==="string"&&
  env[plan.roles[k].databaseUrlEnv].length>0),"RESTRICTED_URLS");
 if(optionalT24.status==="T24_EXECUTION_REVIEW_CONFIGURED")credentials.P5_V39_T24_WITNESS_DATABASE_URL=env.P5_V39_T24_WITNESS_DATABASE_URL;
 const ports=createProtectedRuntimePorts({plan,env:credentials,actualCodeSha:code});
 const ctrl=new AbortController(),abort=()=>ctrl.abort();
 const timer=setTimeout(abort,240000);
 process.once("SIGTERM",abort);process.once("SIGINT",abort);
 try{
  const admitted=async()=>!ctrl.signal.aborted&&stable()&&
   await ports.commission(roles)===true&&!ctrl.signal.aborted&&stable();
  need(await admitted(),"RESTRICTED_COMMISSION");
  let t24ExecutionConfiguration=optionalT24.status,witnessOptions={};
  if(optionalT24.status==="T24_EXECUTION_REVIEW_CONFIGURED"){
   if(await ports.commission(["WITNESS"])===true&&!ctrl.signal.aborted&&stable()){
    witnessOptions={t24ReviewerPublicKeyPem:optionalT24.t24ReviewerPublicKeyPem,witnessPool:ports.get("WITNESS"),assertWitnessCommissioned:async()=>await admitted()&&await ports.commission(["WITNESS"])===true&&!ctrl.signal.aborted&&stable()};
   }else t24ExecutionConfiguration="T24_EXECUTION_CONFIGURATION_HELD";
  }
  const lane=createProductionLaterPreLanes({
   readerPool:ports.get("DAY_READER"),prePool:ports.get("PRE_WRITER"),
   sourcePool:ports.get("SOURCE_READ"),fragmentReader:ports.get("FRAGMENT_READER"),
   fragmentReaderLogin:ports.expectedLogin("FRAGMENT_READER"),
   trust,scope,calendar,fieldProofTrust,fieldProofArchive,sourceReadTrust,signal:ctrl.signal,
   assertPreCommissioned:admitted,
   livePreAdmission:async()=>await admitted(),
   preIntervalMs:1000,owner:"uv022-gh-"+env.GITHUB_RUN_ID,
   // Saved NOAA reports only; a record is issued without them if none were.
   readReviewedSupplemental:reviewedWeatherReader(),
   claimLimit:2,leaseSeconds:120,...witnessOptions
  },["PRE"]).PRE;
  const rawResult=await runPrePasses(()=>lane.tick(),ctrl.signal,(r,pass)=>{
   console.log(JSON.stringify({pass,...summarizeRuntimeResult("PRE",r)}));
  });
  if(t24ExecutionConfiguration==="T24_EXECUTION_REVIEW_CONFIGURED"&&rawResult.t24Configuration!=="T24_CONFIGURED")t24ExecutionConfiguration="T24_EXECUTION_CONFIGURATION_HELD";
  const result=summarizeRuntimeResult("PRE",rawResult);
  need(stable(),"POST_TICK_SCOPE_DRIFT_NO_REPLAY");
  return Object.freeze({...result,
   t24ExecutionConfiguration,optionalPreProofArchiveConfigurationHeld:optionalProofArchive.archiveConfigurationHeld});
 }finally{
  clearTimeout(timer);process.removeListener("SIGTERM",abort);
  process.removeListener("SIGINT",abort);await ports.close();
 }
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 const r=await runProtectedBranchNativePre();
 console.log(JSON.stringify(r));
 process.exitCode=nativePreExitCode(r);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(error=>{console.error("UV022_BRANCH_PRE_REFUSED_NO_REPLAY",safeLaterWorkerRefusal(error));process.exitCode=2});
}
