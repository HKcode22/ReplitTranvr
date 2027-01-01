// Branch-native independent legal expiry. Separate exact reviewed executable
// approval; no paid capability, new schedule, owner URL, new role or replay.
// Immutable native SQL verifier and existing bounded due-only runtime.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {protectedUv022WorkflowRefApproved,UV022_LEGACY_WORKFLOW_REF} from "./uv022-branch-workflow-identity.mjs";
import {parseRestrictedDatabaseUrl} from "../server/collection/roles.mjs";
import {runAdmittedRetentionWake} from "../server/collection/protected-runtime.mjs";
import {retentionWakeExitCode} from "./uv022-retention-runtime.mjs";
import {admitP6PrivateExpiryExtension,primaryDeadlineSqlForFunction,verifyP5PrimaryExpiryActor,P5_PRIMARY_APPLY} from "./uv022-retention-native/v39_phase5_primary_fids_expiry_github_v39.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_BRANCH_RETENTION_"+c)};
export const VERIFY_CONFIRM="UV022_VERIFY_BRANCH_RETENTION_NO_WRITES";
export const APPLY_CONFIRM="UV022_APPLY_BRANCH_RETENTION_DUE_ONLY_NO_PROVIDER";
export const retainedNativeBlobs=Object.freeze({"migrations/staged/V0133__phase6_private_derived_proof_metadata_class_v39.sql":"83b35ef0de7ecfcad45fcd477edbf346207b1efe","scripts/uv022-retention-native/v39_phase5_primary_fids_expiry_github_v39.mjs":"2212d364ff84b72968e0846b69a249317f022122","scripts/uv022-retention-native/v39_phase6_private_epoch_expiry_runtime_v39.mjs":"dde880f4d6c1f13024697cc700c23be6d1129710","scripts/uv022-retention-native/v39_phase5_retention_metadata_private_readonly_sentinel_v39.mjs":"0a241f15fb309f1fb2e376efc2dcaeb9bda355bb","migrations/staged/V0103__phase5_bounded_primary_fids_expiry_inert_v39.sql":"cf94e9e3d53a86719477c24d2205c9f8ec685f0c","migrations/staged/V0105__phase6_bounded_private_epoch_expiry_inert_v39.sql":"861229c4c264ed9a47d005f2a96c25cf1c800615","migrations/staged/V0107__phase5_verified_future_post_primary_expiry_margin_v39.sql":"86c1627a3069cbcd91971b6fc6dd5d7463d50bdf","migrations/staged/V0108__phase6_private_operational_metadata_expiry_class_v39.sql":"ee626ee1ad90b6c7e281565ade5a79930eeeb74b"});
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const allowedUrls=new Set(["P5_PRIMARY_FIDS_SWEEP_DATABASE_URL","P5_RETENTION_READER_DATABASE_URL"]);
// Says which check stopped the run: a fixed code or an SQLSTATE, never error text.
export const retentionHoldCode=e=>/^[A-Z][A-Z0-9_]{2,80}$/.test(e?.message??"")?e.message:
 /^[0-9A-Z]{5}$/.test(e?.code??"")?"SQLSTATE_"+e.code:"UNNAMED";
export function verifyBranchRetentionNativeBlobs(root=process.cwd()){
 for(const [p,expected] of Object.entries(retainedNativeBlobs)){
  const b=readFileSync(resolve(root,p)),sha=createHash("sha1").update(Buffer.from("blob "+b.length+"\0")).update(b).digest("hex");
  need(sha===expected,"NATIVE_BLOB_DRIFT");
 }
 return true;
}
export function admitBranchRetention(e,actualSha){
 need(e&&sha40(actualSha)&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&protectedUv022WorkflowRefApproved(e,UV022_LEGACY_WORKFLOW_REF)&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_JOB==="protected-branch-retention-due-only"&&e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&e.GITHUB_SHA===actualSha&&e.UV022_BRANCH_RETENTION_APPROVED_CODE_SHA===actualSha&&[VERIFY_CONFIRM,APPLY_CONFIRM].includes(e.UV022_BRANCH_RETENTION_CONFIRM),"EXACT_HOST_OR_PIN");
 need(e.ADB_AUTO_COLLECT==="0"&&e.V39_PHASE6_PROCESS_ARMED==="0"&&e.V39_PHASE6_OWNER_APPROVED==="0"&&e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&![e.DATABASE_URL,e.V39_DATABASE_RUNTIME_URL,e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY,e.AERODATABOX_WEBHOOK_SECRET,e.GH_TOKEN,e.GITHUB_TOKEN,e.P5_RECURRING_EXPIRY_WRITER_URL].some(Boolean)&&!Object.entries(e).some(([k,v])=>v&&((k.endsWith("DATABASE_URL")&&!allowedUrls.has(k))||k.includes("PRIVATE_KEY")||k.endsWith("_REVIEWER_KEY_BASE64"))),"NONPAID_SCOPE");
 const apply=e.UV022_BRANCH_RETENTION_CONFIRM===APPLY_CONFIRM;
 need(!apply||(e.UV022_BRANCH_RETENTION_APPLY_ENABLED==="1"&&e.P5_PRIMARY_FIDS_EXPIRY_ENABLED==="true"&&e.P5_PRIMARY_FIDS_EXPIRY_APPROVAL===P5_PRIMARY_APPLY),"INDEPENDENT_APPLY_APPROVAL");
 const endpoint=e.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256;
 need(sha64(endpoint),"ENDPOINT_PIN");
 const writerUrl=e.P5_PRIMARY_FIDS_SWEEP_DATABASE_URL,readerUrl=e.P5_RETENTION_READER_DATABASE_URL;
 parseRestrictedDatabaseUrl({actor:"RETENTION_WRITER",raw:writerUrl,endpointSha256:endpoint,maxConnections:1});
 parseRestrictedDatabaseUrl({actor:"RETENTION_READER",raw:readerUrl,endpointSha256:endpoint,maxConnections:1});
 const primaryDeadlineProfile=e.P5_PRIMARY_FIDS_DEADLINE_PROFILE||"V0103";
 primaryDeadlineSqlForFunction("status",primaryDeadlineProfile);
 const privateExpiry=admitP6PrivateExpiryExtension(e,apply);
 // The original verifier's commission-only mode is an observation, not a
 // branch deployment grant. Never apply any lane while in this mode.
 need(!apply||!privateExpiry.commission,"PRIVATE_COMMISSION_MODE");
 return Object.freeze({apply,writerUrl,readerUrl,primaryDeadlineProfile,privateExpiry:Object.freeze(privateExpiry)});
}
async function main(){
 const e=process.env,code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 verifyBranchRetentionNativeBlobs();
 const admission=admitBranchRetention(e,code),ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,180000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const result=await runAdmittedRetentionWake({admission,endpointSha256:e.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256,verifyActor:verifyP5PrimaryExpiryActor,signal:ctrl.signal});
  console.log(JSON.stringify({...result,reviewedCodeSha:code,branchRetention:true,phase6PaidGo:false}));
  process.exitCode=retentionWakeExitCode(result);
 }finally{clearTimeout(timer);process.removeListener("SIGINT",abort);process.removeListener("SIGTERM",abort)}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(e=>{console.error("UV022_BRANCH_RETENTION_HELD_NO_PROVIDER_NO_REPLAY "+retentionHoldCode(e));process.exitCode=2});
