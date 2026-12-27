// The original protected PREPARE enrollment tick on the clean release branch.
// NO new scheduler, provider, signed calendar, independent sign-off, raw
// SOURCE custody or PRE writer. Runs only as a branch-owned protected GitHub
// dispatch under the existing registered workflow and actor identities.
import {execFileSync} from "node:child_process";
import {readFileSync,readdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {protectedBranchLaterEnrollmentHostApproved,
 runUv022CurrentLaterEnrollment,uv022PrepareExitCode,safeLaterWorkerRefusal} from "./uv022-prepare-runtime.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {nativeStandaloneLaterProtocol} from "./uv022-standalone-approval.mjs";

const refuse=code=>{throw Error("UV022_BRANCH_PREPARE_"+code)};
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const configRoot="config/phase6b";
const dayFile=i=>"phase6-source-day-"+String(i).padStart(2,"0")+".json";

// Which cycle's plans are in force is decided by the pinned daily policy,
// never by a folder name or a date written into this file. Exactly one
// committed cycle-NN folder must hold the day-1 bytes that policy names;
// loadUv022EnrollmentCalendar then verifies all 31 against the same policy.
export function signedCycleDirectory(env,{read=readFileSync,list=readdirSync}={}){
 let first;
 try{
  first=JSON.parse(Buffer.from(env.P6_NONPAID_DAILY_POLICY_BASE64,"base64").toString("utf8")).dayPlanSha256s[0];
 }catch{refuse("CALENDAR_POLICY")}
 if(first?.runDayIndex!==1||typeof first.sha256!=="string"||!/^[a-f0-9]{64}$/.test(first.sha256))refuse("CALENDAR_POLICY");
 const holds=name=>{
  try{return createHash("sha256").update(read(configRoot+"/"+name+"/"+dayFile(1))).digest("hex")===first.sha256}
  catch{return false}
 };
 const found=list(configRoot).filter(name=>/^cycle-\d{2}$/.test(name)&&holds(name));
 if(found.length!==1)refuse("SIGNED_CYCLE_DIRECTORY");
 return configRoot+"/"+found[0];
}

// Read the exact 31 original plan bytes carried in the branch. The
// signed daily policy independently checks each SHA256 before any role
// connection. The mirror audit is identity evidence, not a new signer.
// No second checkout or current-main fallback.
export function loadOriginalSignedDayPlans(env,read=readFileSync,list=readdirSync){
 if(typeof read!=="function"||typeof list!=="function")refuse("READ_SCOPE");
 const root=signedCycleDirectory(env,{read,list});
 const out=[];
 for(let i=1;i<=31;i++){
  const path=root+"/"+dayFile(i);
  let b;try{b=read(path)}catch{refuse("EXACT_ORIGINAL_CALENDAR_MISSING")}
  if(!Buffer.isBuffer(b)||b.length<100||b.length>500000)refuse("EXACT_ORIGINAL_CALENDAR_BYTES");
  out.push(Buffer.from(b));
 }
 return out;
}

export function branchEnrollmentStartupScope(env,code){
 if(!sha40(code)||!protectedBranchLaterEnrollmentHostApproved(env)||
  env.GITHUB_SHA!==code||!env.P6_PRIVATE_READER_DATABASE_URL||
  !env.P5_V39_PREPARE_DATABASE_URL||
  !env.P6_NONPAID_DAILY_POLICY_BASE64||
  !env.P6_NONPAID_DAILY_POLICY_SHA256||
  !env.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64)
  refuse("OWNER_ADMISSION");
 const trust=readBranchPinnedSignedSourceTrust(env,code);
 return Object.freeze({trust,readerUrl:env.P6_PRIVATE_READER_DATABASE_URL,
  prepareUrl:env.P5_V39_PREPARE_DATABASE_URL,
  manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256});
}

export async function runProtectedBranchCurrentEnrollment(env=process.env,{readOriginal=readFileSync}={}){
 if(env!==process.env)refuse("PROTECTED_PROCESS_REQUIRED");
 const code=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 const scope=branchEnrollmentStartupScope(env,code);
 // Pin current approved code and scope before reading original data or
 // opening a DB. The original SQL admission verifies STOP and cutoff again.
 const keys=["GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF","GITHUB_JOB",
  "GITHUB_WORKFLOW_REF","GITHUB_EVENT_NAME","GITHUB_RUN_ATTEMPT",
  "GITHUB_RUN_ID","GITHUB_SHA","UV022_BRANCH_PREPARE_CONFIRM",
  "P6_PRIVATE_LATER_ENROLL_ENABLED","P5_CD_GH_PRE_STOP",
  "P5_CD_GH_PRE_ARMED","P5_CD_GH_PREPARE_ARMED",
  "P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED","P5_CD_GH_PRE_APPROVED_CODE_SHA",
  "V39_PHASE6_PROCESS_ARMED","P5_CD_GH_PRE_MODE",
  "P6_INDEPENDENT_NONPAID_PRE_APPROVAL","V39_PHASE5_FREEZE_SIGNED",
  "V39_PHASE5_SOURCE_RIGHTS_APPROVED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
  "P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","P6_PRIVATE_READER_DATABASE_URL",
  "P5_V39_PREPARE_DATABASE_URL","P6_NONPAID_DAILY_POLICY_BASE64",
  "P6_NONPAID_DAILY_POLICY_SHA256","P6_PRIVATE_T24_ENROLL_ENABLED",
  "P5_CD_GH_T24_PREPARE_APPROVED","P5_CD_GH_T24_WITNESS_APPROVED","P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256",
  "P5_CD_GH_STANDALONE_LATER_APPROVED","P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256","NODE_TLS_REJECT_UNAUTHORIZED"];
 const pinned=keys.map(k=>env[k]);
 const original=loadOriginalSignedDayPlans(env,readOriginal);
 if(!protectedBranchLaterEnrollmentHostApproved(env)||
  keys.some((k,i)=>env[k]!==pinned[i]))refuse("SCOPE_DRIFT");
 // The separately reviewed approval for later records made without a T-24h
 // observation. The PRE job already honours it; without it here every such
 // packet is refused at enrollment.
 const standalone=nativeStandaloneLaterProtocol(env);
 const ctx={trust:scope.trust,readerUrl:scope.readerUrl,runDayIndices:[],
  scoped:{gate:{stop:false,approvedCodeSha:code,
   ...(standalone?{independentlyApprovedStandaloneProtocolSha256:standalone}:{}),
   manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256},
   databaseUrl:scope.prepareUrl},
  calendar:{dayPlans:original}};
 // Same native PREPARE tick as existing protected owner, with precisely
 // the original signed calendar bytes and reused restricted role sessions.
 return runUv022CurrentLaterEnrollment(env,ctx);
}
async function main(){
 if(process.argv.length!==3||process.argv[2]!=="--once-current")
  refuse("USAGE");
 const r=await runProtectedBranchCurrentEnrollment();
 console.log(JSON.stringify(r));
 process.exitCode=uv022PrepareExitCode(r);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(error=>{console.error("UV022_BRANCH_PREPARE_REFUSED_NO_REPLAY",safeLaterWorkerRefusal(error));process.exitCode=2});
}
