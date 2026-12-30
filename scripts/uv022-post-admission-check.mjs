// Would the outcome job be allowed to send a request right now? Runs the same
// host gate, pins and five database logins as uv022-branch-post-acquire-runtime.mjs
// and stops there: no route, reservation, provider request or write. It is not
// given the provider key, only whether one is stored.
//   node scripts/uv022-post-admission-check.mjs --once
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust} from "./uv022-post-archive-scope.mjs";
import {protectedPostAcquireHost,POST_ACQUIRE_ROLE_ENVS} from "./uv022-branch-post-acquire-runtime.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_POST_ADMISSION_"+c)};
const SWITCHES=["V39_P5_SOURCE_OWNER_APPROVED","V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
 "V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_P5_REST_UNIT_PRICE_APPROVED","V39_P5_SOURCE_DB_ROLE_REVIEWED",
 "V39_PHASE6_PROCESS_ARMED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
 "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED"];

/** The environment the paid step would see. The key is replaced by a marker. */
export const asPaidStep=e=>({...e,UV022_POST_READINESS_PREFLIGHT_ONLY:"0",
 AERODATABOX_API_KEY:e.UV022_PROVIDER_KEY_STORED==="true"?"stored":""});

/** Names of what would refuse the outcome job; never values. */
export const postGatesNotMet=e=>[...SWITCHES.filter(k=>e[k]!=="1"),
 ...(e.V39_P5_POST_APPROVED_CODE_SHA===e.GITHUB_SHA?[]:["V39_P5_POST_APPROVED_CODE_SHA"]),
 ...(e.UV022_PROVIDER_KEY_STORED==="true"?[]:["AERODATABOX_API_KEY"]),
 ...[...new Set(Object.values(POST_ACQUIRE_ROLE_ENVS))].filter(k=>!e[k])];

export async function checkPostAdmission(e,code,{makePorts=createProtectedRuntimePorts,readTrust}={}){
 need(e.UV022_POST_READINESS_PREFLIGHT_ONLY==="1"&&!e.AERODATABOX_API_KEY,"PREFLIGHT_ONLY");
 need(protectedPostAcquireHost(asPaidStep(e),code),"HOST");
 const trust=readTrust?readTrust(e,code):projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code);
 const bytes=Buffer.from(e.UV022_PROTECTED_ROLE_PLAN_BASE64??"","base64");
 need(createHash("sha256").update(bytes).digest("hex")===e.UV022_PROTECTED_ROLE_PLAN_SHA256,"PLAN_PIN");
 const plan=loadProtectedRolePlan(bytes,e.UV022_PROTECTED_ROLE_PLAN_SHA256),names=Object.keys(POST_ACQUIRE_ROLE_ENVS);
 need(plan.reviewedCodeSha===code&&names.every(n=>plan.roles[n]?.databaseUrlEnv===POST_ACQUIRE_ROLE_ENVS[n])&&
  plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin,"ROLES");
 const env=Object.fromEntries([...new Set(Object.values(POST_ACQUIRE_ROLE_ENVS))].map(k=>[k,e[k]]));
 const ports=makePorts({plan,env,actualCodeSha:code});
 try{need(await ports.commission(names)===true,"ROLE_COMMISSION")}finally{await ports.close()}
 return Object.freeze({status:"POST_ADMISSION_GATES_OPEN_NO_PROVIDER",loginsChecked:names.length,providerCalls:0,databaseWrites:0,paidGo:false});
}

async function main(){
 need(process.argv[2]==="--once","USAGE");
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",timeout:5000}).trim();
 console.log(JSON.stringify({status:"POST_ADMISSION_SWITCHES",notMet:postGatesNotMet(process.env)}));
 console.log(JSON.stringify(await checkPostAdmission(process.env,code)));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UV022_POST_ADMISSION_REFUSED");process.exitCode=2});
