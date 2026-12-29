// Gives the outcome jobs their inputs from the cycle's own values, so nobody
// stores a new route or scope for each day.
//
//   compose           reads the published windows as the restricted source
//                     login and writes a private file for this run
//   run <script> ...  starts <script> with those values added
//
// Values stored by hand (UV022_POST_REVIEWED_ROUTE_BASE64 and
// UV022_POST_SETTLEMENT_SCOPE_BASE64) win: nothing is composed over them.
import {spawnSync,execFileSync} from "node:child_process";
import {createHash,createPrivateKey,createPublicKey} from "node:crypto";
import {appendFileSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {join,isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {composeOutcomeDraft,selectOutcomeDay,outcomeSettings,OUTCOME_DAYS_SQL,stagedBudgetSha256} from "./uv022-outcome-request-compose.mjs";
import {composeSettlementValues} from "./uv022-detached-settlement-compose.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust} from "./uv022-post-archive-scope.mjs";
import {parseReviewedNativePrePolicy} from "./uv022-branch-pre-runtime.mjs";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_OUTCOME_INPUTS_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const decode=(x,max)=>{
 need(typeof x==="string"&&x.length>0&&x.length<=Math.ceil(max*4/3)+4,"BYTES");
 return Buffer.from(x,"base64");
};
const ATTEST_KEY="P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64";
export const COMPOSED_NAMES=Object.freeze(["UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256",
 "UV022_POST_SETTLEMENT_SCOPE_BASE64","UV022_POST_SETTLEMENT_SCOPE_SHA256",
 "UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256","UV022_POST_ASSOCIATION_POLICY_SHA256"]);

export function inputsPath(env){
 need(typeof env.RUNNER_TEMP==="string"&&isAbsolute(env.RUNNER_TEMP)&&/^[1-9][0-9]{4,24}$/.test(env.GITHUB_RUN_ID??""),"RUN");
 return join(env.RUNNER_TEMP,"uv022-outcome-inputs-"+env.GITHUB_RUN_ID+".json");
}

async function readPublishedDays(pool,manifest,horizon){
 const c=await pool.connect();
 try{
  await c.query("BEGIN READ ONLY");
  const {rows}=await c.query(OUTCOME_DAYS_SQL,[manifest,horizon]);
  await c.query("COMMIT");
  return rows;
 }finally{c.release(true)}
}

/** The values for the day a job is working on, or why there are none. */
export async function composeInputs({env,code,nowMs,root=process.cwd(),readDays,readTrust}){
 if(env.UV022_POST_REVIEWED_ROUTE_BASE64)return {status:"STORED_VALUES_USED",ready:true,values:{}};
 const trust=readTrust?readTrust(env,code):projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(env,code),env,code);
 const planBytes=decode(env.UV022_PROTECTED_ROLE_PLAN_BASE64,262144),pin=env.UV022_PROTECTED_ROLE_PLAN_SHA256;
 need(hash(planBytes)===pin,"ROLE_PLAN_PIN");
 const plan=JSON.parse(planBytes.toString("utf8"));
 need(plan.reviewedCodeSha===code&&plan.sourceLimits?.manifestSha256===trust.manifestSha256,"ROLE_PLAN_SCOPE");
 const publisherLogin=plan.roles?.REVIEW_PUBLISHER?.expectedLogin;
 const settings=outcomeSettings(root);
 const day=selectOutcomeDay(await readDays(trust.manifestSha256,settings.horizon),nowMs,settings);
 if(!day)return {status:"NO_OUTCOME_DAY_DUE",ready:false,values:{}};
 const postReviewerTrust=JSON.parse(decode(env.P6_PRIVATE_POST_REVIEWER_TRUST_BASE64,6000).toString("utf8"));
 const draft=composeOutcomeDraft({env,rows:day.rows,runDayIndex:day.runDayIndex,code,trust,postReviewerTrust,publisherLogin,
  rightsNotAfterUtc:plan.sourceLimits.rightsNotAfterUtc,categoryBudgetSha256:stagedBudgetSha256(root,trust.manifestSha256),observedAtUtc:new Date(nowMs).toISOString(),root});
 // A request dropped for the access end is a lost label, so it is said loudly.
 if(draft.skipped.beyondRights)console.log("::error title=UV022 outcomes::"+draft.skipped.beyondRights+" outcome request(s) fall past the source access end. Raise UV022_SOURCE_ACCESS_NOT_AFTER_UTC and release.");
 if(!draft.count)return {status:"NO_REQUEST_FOR_THE_DAY",ready:false,runDayIndex:day.runDayIndex,skipped:draft.skipped,values:{}};
 const values={UV022_POST_REVIEWED_ROUTE_BASE64:draft.draftBytes.toString("base64"),UV022_POST_REVIEWED_ROUTE_SHA256:draft.draftSha256};
 if(!env.UV022_POST_SETTLEMENT_SCOPE_BASE64){
  const key=env[ATTEST_KEY];
  need(typeof key==="string"&&key.length>0,"ATTESTATION_KEY");
  const preReviewerPublicKeyPem=createPublicKey(createPrivateKey(Buffer.from(key,"base64"))).export({type:"spki",format:"pem"}).toString();
  Object.assign(values,composeSettlementValues({env,code,trust,packetPolicy:parseReviewedNativePrePolicy(env,trust),publisherLogin,preReviewerPublicKeyPem}));
 }
 return {status:"COMPOSED",ready:true,runDayIndex:day.runDayIndex,requests:draft.count,values};
}

export function writeInputs(env,code,result){
 rmSync(inputsPath(env),{force:true});
 writeFileSync(inputsPath(env),JSON.stringify({code,runId:env.GITHUB_RUN_ID,ready:result.ready,values:result.values}),{mode:0o600,flag:"wx"});
}

/** The child's environment: stored settings stay, composed ones fill the gaps. */
export function childEnvironment(env,code){
 const x=JSON.parse(readFileSync(inputsPath(env),"utf8"));
 need(x.code===code&&x.runId===env.GITHUB_RUN_ID,"ANOTHER_RUN");
 const out={...env};
 for(const [name,value] of Object.entries(x.values)){
  need(COMPOSED_NAMES.includes(name)&&typeof value==="string","NAME");
  if(!out[name])out[name]=value;
 }
 return {ready:x.ready===true,env:out};
}

async function main(){
 const env=process.env,[mode,...rest]=process.argv.slice(2);
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",timeout:5000}).trim();
 if(mode==="run"){
  need(/^scripts\/uv022-[a-z0-9-]+\.mjs$/.test(rest[0]??""),"SCRIPT");
  const child=childEnvironment(env,code);
  need(child.ready,"NOT_READY");
  process.exitCode=spawnSync(process.execPath,rest,{stdio:"inherit",env:child.env}).status??2;
  return;
 }
 need(mode==="compose"&&env.GITHUB_SHA===code,"USAGE");
 let ports;
 try{
  const result=await composeInputs({env,code,nowMs:Date.now(),readDays:async(manifest,horizon)=>{
   const plan=loadProtectedRolePlan(decode(env.UV022_PROTECTED_ROLE_PLAN_BASE64,262144),env.UV022_PROTECTED_ROLE_PLAN_SHA256);
   ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env:{V39_P5_SOURCE_DATABASE_URL:env.V39_P5_SOURCE_DATABASE_URL}});
   need(await ports.commission(["SOURCE_WRITE"])===true,"ROLE_COMMISSION");
   return readPublishedDays(ports.get("SOURCE_WRITE"),manifest,horizon);
  }});
  writeInputs(env,code,result);
  const {values,...receipt}=result;
  console.log(JSON.stringify({...receipt,providerCalls:0,databaseWrites:0}));
  if(env.GITHUB_OUTPUT)appendFileSync(env.GITHUB_OUTPUT,"ready="+result.ready+"\n");
 }finally{await ports?.close()}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(error=>{
 // Fixed codes only; no value, login or connection detail.
 const code=/^UV022_[A-Z0-9_]{3,90}$/.test(error?.message??"")?error.message:"UV022_OUTCOME_INPUTS_HELD";
 console.error(code);process.exitCode=2;
});
