#!/usr/bin/env node
/** I155/T152: one bounded owner continuation after completed #986/#32.
 * The only possible remote writes are the existing reviewed pause helper's
 * three true -> false switches and their existing protected overrides.
 * Historical commissioning is GET-only. No release, install, dispatch,
 * provider request, database connection, activation, paid wait or resume.
 */
import {createHash} from "node:crypto";
import {spawn} from "node:child_process";
import {closeSync,existsSync,fsyncSync,lstatSync,mkdirSync,openSync,readFileSync,realpathSync,writeFileSync} from "node:fs";
import {homedir} from "node:os";
import {dirname,isAbsolute,join,relative,resolve,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {conditionalOwnerGh,conditionalOwnerGithubEnv,conditionalOwnerDurableWrite,
 CONDITIONAL_REVIEW_PATH,CONDITIONAL_MIGRATION_PATH,reconcileConditionalPostCommissionEvidence}
 from "./v39_phase5b_conditional_post_commission_owner.mjs";

export const PAUSED_AUDIT_MODE="AUDIT_PAUSED_986_NO_PAID_NO_ACTIVATION";
export const PAUSED_AUDIT_MAIN="b7ca27f81d85525a0f473b25859748b5b68ab854";
export const PAUSED_AUDIT_REVIEWED_HEAD="0f6d691ade52793c88b37b5217795c5bc7516da8";
export const PAUSED_AUDIT_RELAY="4a061e1521c786d579dec1ccfa32ed0adec83a34";
export const PAUSED_AUDIT_RELAY_HEAD="c1fe9bd517bf7227b1408acb641368a497128c76";
export const PAUSED_AUDIT_COMMISSION_RUN=46193071338;
export const PAUSED_AUDIT_PAUSE_BLOB="c47c4d688d746f3e7c8f3119d3eb9068c3840c30";
const TARGET="HKcode22/ReplitTranvr",RELAY="HKcode22/TravnrClockRelay",ENV="phase6-protected-runtime";
const PAUSE="PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION",VERIFY="VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION";
const KEYS=Object.freeze(["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"]);
const LEGACY=Object.freeze(["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"]);
const SHA=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const need=(v,reason)=>{if(!v)throw Error("HOLD_P5B_PAUSED_AUDIT_"+reason);};
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const within=(parent,child)=>{const r=relative(parent,child);return r===""||r!==".."&&!r.startsWith(".."+sep)&&!isAbsolute(r);};
const safeReason=e=>/^(?:HOLD_P5B_CONDITIONAL_POST_OWNER|HOLD_P5B_PAUSED_AUDIT)_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_PAUSED_AUDIT_REDACTED_NO_REPLAY";

/** These reads use the variables API's 30-row limit and reject incomplete,
 * moving or duplicate pages. Unknown metadata is never an absent override. */
export async function readPausedAuditVariables(get,repo,environment){
 const rows=[];let total;
 const endpoint="repos/"+repo+(environment?"/environments/"+environment:"/actions")+"/variables";
 for(let page=1;page<=34;page++){
  const r=await get(endpoint+"?per_page=30&page="+page);
  need(Number.isSafeInteger(r?.total_count)&&r.total_count>=0&&r.total_count<=1000&&
   (total===undefined||total===r.total_count)&&Array.isArray(r.variables)&&
   r.variables.length===Math.min(30,Math.max(0,r.total_count-rows.length)),"VARIABLE_PAGE");
  total=r.total_count;rows.push(...r.variables);if(rows.length===total)break;
 }
 need(rows.length===total&&rows.every(v=>typeof v?.name==="string"&&typeof v.value==="string")&&
  new Set(rows.map(v=>v.name)).size===rows.length,"VARIABLE_SET");
 return new Map(rows.map(v=>[v.name,v.value]));
}

async function releaseProof(get,repo,number,head,main,previous){
 const p=await get("repos/"+repo+"/pulls/"+number);
 need(p?.number===number&&p.state==="closed"&&p.merged===true&&p.merge_commit_sha===main&&
  p.head?.sha===head&&p.head?.repo?.full_name===repo&&p.base?.ref==="main"&&p.base?.repo?.full_name===repo,"MERGED_RELEASE_IDENTITY");
 const merged=await get("repos/"+repo+"/git/commits/"+main),reviewed=await get("repos/"+repo+"/git/commits/"+head);
 need(merged?.sha===main&&reviewed?.sha===head&&SHA(reviewed.tree?.sha)&&merged.tree?.sha===reviewed.tree.sha&&
  Array.isArray(merged.parents)&&merged.parents.length===2&&merged.parents[0]?.sha===previous&&merged.parents[1]?.sha===head,"MERGED_RELEASE_TREE_AND_PARENTS");
 return {repository:repo,pullRequest:number,reviewedHeadSha:head,actualMainSha:main,treeSha:reviewed.tree.sha,alreadyMerged:true,releaseRepeated:false};
}

export function validatePausedAuditReceipt(r,mode){
 need(r?.schema==="v39.phase5b.scientific-pause-receipt.v1"&&r.mode===mode&&
  r.status===(mode===PAUSE?"NEW_PAID_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_PAUSED":"PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY")&&
  r.targetMainSha===PAUSED_AUDIT_MAIN&&r.relayMainSha===PAUSED_AUDIT_RELAY&&r.allowedPreviousTargetMainSha===null&&
  r.runtimePinConvergenceCertified===true&&r.existingProtectedOverridesVerified===true&&r.retentionAndRuntimePinsPreserved===true&&
  JSON.stringify(r.pausedVariables)===JSON.stringify(KEYS)&&r.publicationPauseScope==="FUTURE_SOURCE_DAY_PREPARATION_ONLY"&&
  r.nativePostPublisher==="UNCHANGED_BY_THIS_HELPER"&&r.snapshotOnly===true&&r.drainCompletionGuaranteed===false&&
  r.alreadyAdmittedWorkMayStillExecute===true&&r.cutoverReadinessCertified===false&&
  r.automaticResume===false&&r.githubDispatches===0&&r.cancelledRuns===0&&r.providerCalls===0&&r.databaseWrites===0&&
  r.policyBytesChanged===false&&r.phase6PaidGo===false,"PAUSE_READBACK_SCOPE");
 need(Number.isSafeInteger(r.githubVariableWritesAttempted)&&r.githubVariableWritesAttempted>=0&&r.githubVariableWritesAttempted<=6&&
  r.githubVariableWritesConfirmed===r.githubVariableWritesAttempted&&
  (mode===PAUSE||r.githubVariableWritesAttempted===0),"PAUSE_WRITE_ACCOUNTING");
 need(Array.isArray(r.activeAfter)&&Array.isArray(r.activeBefore)&&
  r.drainState===(r.activeAfter.length?"DRAINING":"QUIESCENT")&&typeof r.observedAtUtc==="string"&&Number.isFinite(Date.parse(r.observedAtUtc)),"PAUSE_SNAPSHOT");
 return r;
}

async function currentFlags(get){
 const repo=await readPausedAuditVariables(get,TARGET),env=await readPausedAuditVariables(get,TARGET,ENV);
 for(const key of KEYS)need(repo.get(key)==="false"&&(!env.has(key)||env.get(key)==="false"),"PAID_OR_PREPARATION_ROUTE_DRIFT");
 for(const m of [repo,env])for(const key of LEGACY)need(!m.has(key)||m.get(key)==="false","LEGACY_PAID_PARENT_DRIFT");
 // The immutable pause helper separately verifies every retention and relay
 // scope. This count-only public readback makes actual route flags explicit.
 return {repository:Object.fromEntries([...KEYS,...LEGACY].map(k=>[k,repo.get(k)??null])),
  protectedEnvironment:ENV,protectedOverrides:Object.fromEntries([...KEYS,...LEGACY].map(k=>[k,env.get(k)??null])),
  legacyAbsentMeansDisabled:true};
}

/** Pure ports keep the complete ordering testable without a token or database.
 * Unknown commissioning never reruns the old completion/activation workflow. */
export async function runPausedProductionAudit({mode,priorReceiptDirectory,auditDirectory,pauseFile},
 {gh,pause,reconcile=reconcileConditionalPostCommissionEvidence,files={},save,now=Date.now,progress=()=>{}}){
 need(mode===PAUSED_AUDIT_MODE&&[priorReceiptDirectory,auditDirectory,pauseFile].every(p=>typeof p==="string"&&resolve(p)===p&&!p.includes("\0"))&&
  !within(priorReceiptDirectory,auditDirectory)&&!within(auditDirectory,priorReceiptDirectory)&&
  typeof gh==="function"&&typeof pause==="function"&&typeof reconcile==="function"&&typeof save==="function","ARGUMENTS");
 let prior=-1,reads=0;
 const clock=()=>{const n=now();need(Number.isSafeInteger(n)&&n>=prior,"CLOCK");prior=n;return n;};
 const getOnly=async(args,input)=>{
  need(Array.isArray(args)&&args.length===4&&args[0]==="api"&&args[1]==="--method"&&args[2]==="GET"&&
   typeof args[3]==="string"&&input===undefined&&++reads<=1000,"GET_ONLY_BOUNDARY");
  return gh(args);
 };
 const get=path=>getOnly(["api","--method","GET",path]);
 const exactMains=async()=>{
  need((await get("repos/"+TARGET+"/git/ref/heads/main"))?.object?.sha===PAUSED_AUDIT_MAIN&&
   (await get("repos/"+RELAY+"/git/ref/heads/main"))?.object?.sha===PAUSED_AUDIT_RELAY,"CURRENT_MAIN_DRIFT");
 };
 const startedAtUtc=new Date(clock()).toISOString();
 need((await get("user"))?.login==="HKcode22","OWNER_LOGIN");await exactMains();
 const deployment={target:await releaseProof(get,TARGET,986,PAUSED_AUDIT_REVIEWED_HEAD,PAUSED_AUDIT_MAIN,"86fac97f769c8fb3f4cc59ba0c0cca0c617b4269"),
  relay:await releaseProof(get,RELAY,32,PAUSED_AUDIT_RELAY_HEAD,PAUSED_AUDIT_RELAY,"2d96b22345908aa4334335aa899aec71b2fec2cb")};
 await save("ALREADY_MERGED_RELEASES_READONLY",deployment);
 progress("VERIFY_OR_ENFORCE_EXISTING_PAUSE");
 const initial=validatePausedAuditReceipt(await pause({mode:PAUSE,file:pauseFile,main:PAUSED_AUDIT_MAIN,relay:PAUSED_AUDIT_RELAY}),PAUSE);
 await save("PAUSE_INITIAL",initial);await exactMains();
 const initialFlags=await currentFlags(get);await save("ROUTE_FLAGS_INITIAL",initialFlags);
 progress("RECONCILE_ORIGINAL_COMMISSION_READONLY");
 let commission;
 try{
  commission=await reconcile(PAUSED_AUDIT_MAIN,join(priorReceiptDirectory,"commission"),PAUSED_AUDIT_COMMISSION_RUN,{gh:getOnly,now:clock},files);
  need(commission?.status==="CONDITIONAL_POST_COMMISSION_EVIDENCE_RECONCILED_NO_GO"&&
   commission.mode==="READ_ONLY_HISTORICAL_RECONCILIATION"&&commission.historicalEvidenceVerified===true&&
   commission.reviewedMainSha===PAUSED_AUDIT_MAIN&&commission.runId===PAUSED_AUDIT_COMMISSION_RUN&&
   commission.readOnly===true&&commission.readinessReverified===false&&commission.phase6PaidGo===false&&
   commission.scientificFamilyClosureGranted===false&&
   ["ABSENT","INACTIVE","COMMITMENT_ONLY","ACTIVE_PUBLIC_PINS"].includes(commission.currentActivationState)&&
   commission.currentPublicActivationVerified===(commission.currentActivationState==="ACTIVE_PUBLIC_PINS")&&
   ["variableWrites","workflowDispatches","providerCalls","databaseWrites","secretReads","secretWrites"].every(k=>commission[k]===0),"HISTORICAL_COMMISSION_SCOPE");
 }catch(e){
  commission={status:"CONDITIONAL_POST_COMMISSION_HISTORICAL_EVIDENCE_UNVERIFIED_NO_GO",reason:safeReason(e),
   expectedRunId:PAUSED_AUDIT_COMMISSION_RUN,historicalEvidenceVerified:false,readOnly:true,readinessReverified:false,
   currentActivationState:"UNVERIFIED",currentPublicActivationVerified:false,phase6PaidGo:false,scientificFamilyClosureGranted:false,
   variableWrites:0,workflowDispatches:0,providerCalls:0,databaseWrites:0,secretReads:0,secretWrites:0};
 }
 await save("HISTORICAL_COMMISSION_READONLY",commission);
 progress("FINAL_PAUSE_AND_RUNTIME_PIN_READBACK");
 const finalPause=validatePausedAuditReceipt(await pause({mode:VERIFY,file:pauseFile,main:PAUSED_AUDIT_MAIN,relay:PAUSED_AUDIT_RELAY}),VERIFY);
 await save("PAUSE_FINAL",finalPause);
 const flags=await currentFlags(get);await exactMains();
 const result={schema:"v39.phase5b.paused-production-audit-owner.v1",
  status:commission.historicalEvidenceVerified?"PAUSED_PRODUCTION_AUDIT_COMPLETE_NO_GO":"PAID_PAUSE_VERIFIED_COMMISSION_RECONCILIATION_HOLD_NO_GO",
  mode,startedAtUtc,observedAtUtc:new Date(clock()).toISOString(),actualMainSha:PAUSED_AUDIT_MAIN,relayMainSha:PAUSED_AUDIT_RELAY,
  deployment,actualRouteFlags:flags,paidPauseVerified:true,protectedRetentionAndRuntimePinsVerified:true,
  historicalCommission:commission,commissioningEvidenceIsHistorical:true,currentScientificReadinessCertified:false,
  alreadyCompletedReleaseOperationsRepeated:0,migrationsAttempted:0,githubVariableWritesAttempted:initial.githubVariableWritesAttempted,
  githubVariableWritesConfirmed:initial.githubVariableWritesConfirmed,githubDispatches:0,cancelledRuns:0,providerCalls:0,databaseReads:0,databaseWrites:0,
  policyBytesChanged:false,conditionalActivationWrites:0,priorReceiptDirectoryReadOnly:true,priorReceiptsDeleted:0,
  activeSnapshot:{observedAtUtc:finalPause.observedAtUtc,drainState:finalPause.drainState,active:finalPause.activeAfter,
   snapshotOnly:true,drainCompletionGuaranteed:false,alreadyAdmittedWorkMayStillExecute:true},
  automaticRetry:false,automaticResume:false,paidWindowWaits:0,missedWindowsReplayed:false,futureSignedWindowsMayBeMissed:true,
  phase6PaidGo:false,physicalGateOutCertified:false,scientificFamiliesClosed:[]};
 await save("PAUSED_PRODUCTION_AUDIT",result);return result;
}

function privateExistingDirectory(path){
 const s=lstatSync(path);need(s.isDirectory()&&!s.isSymbolicLink()&&(s.mode&0o077)===0&&s.uid===process.getuid()&&realpathSync(path)===path,"PRIVATE_EXISTING_DIRECTORY");
}

/** The child sees only the existing GitHub credential scope; no provider,
 * database, signer, Node preload or Bash startup environment is inherited. */
export function executePausedAuditHelper({mode,file,main,relay},env,logFile,progress=()=>{}){
 return new Promise((fulfil,reject)=>{
  const fd=openSync(logFile,"wx",0o600);let stdout="",stderr="",failure=null,closed=false;
  const child=spawn("bash",[file,mode,main,relay],{env:conditionalOwnerGithubEnv(env),stdio:["ignore","pipe","pipe"]});
  const stop=reason=>{failure=reason;child.kill("SIGTERM");};
  const timer=setTimeout(()=>stop("HELPER_TIME_BOUND_NO_REPLAY"),300000);
  const pulse=setInterval(()=>progress("PAUSE_HELPER_RUNNING_NO_AUTOMATIC_RETRY"),30000);
  child.stdout.on("data",b=>{writeFileSync(fd,b);stdout+=b.toString();if(stdout.length>2*1024*1024)stop("HELPER_OUTPUT_BOUND_NO_REPLAY");});
  child.stderr.on("data",b=>{writeFileSync(fd,b);stderr+=b.toString();if(stderr.length>256*1024)stop("HELPER_OUTPUT_BOUND_NO_REPLAY");});
  const finish=()=>{if(!closed){closed=true;clearTimeout(timer);clearInterval(pulse);try{fsyncSync(fd);}finally{closeSync(fd);}}};
  child.on("error",()=>{finish();reject(Error("HOLD_P5B_PAUSED_AUDIT_HELPER_UNACKNOWLEDGED_NO_REPLAY"));});
  child.on("close",code=>{
   finish();if(failure)return reject(Error("HOLD_P5B_PAUSED_AUDIT_"+failure));
   if(code!==0)return reject(Error("HOLD_P5B_PAUSED_AUDIT_HELPER_HELD_INSPECT_PRIVATE_LOG_NO_REPLAY"));
   try{fulfil(JSON.parse(stdout.trim()));}catch{reject(Error("HOLD_P5B_PAUSED_AUDIT_HELPER_JSON"));}
  });
 });
}

async function cli(){
 const [mode,priorReceiptDirectory,auditDirectory,pauseFile,...extra]=process.argv.slice(2);
 need(extra.length===0&&mode===PAUSED_AUDIT_MODE&&[priorReceiptDirectory,auditDirectory,pauseFile].every(p=>typeof p==="string"&&resolve(p)===p&&!p.includes("\0")),"CLI_ARGUMENTS");
 need(process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","OWNER_SHELL_REQUIRED");
 need(priorReceiptDirectory===join(homedir(),".phase5b-production-evidence-986",PAUSED_AUDIT_REVIEWED_HEAD)&&
  !within(priorReceiptDirectory,auditDirectory)&&!within(auditDirectory,priorReceiptDirectory),"RECEIPT_DIRECTORIES");
 privateExistingDirectory(priorReceiptDirectory);privateExistingDirectory(join(priorReceiptDirectory,"commission"));
 need(!existsSync(auditDirectory)&&realpathSync(dirname(auditDirectory))===dirname(auditDirectory),"NEW_AUDIT_DIRECTORY_REQUIRED");
 const ps=lstatSync(pauseFile);need(ps.isFile()&&!ps.isSymbolicLink()&&ps.size<32768&&blob(readFileSync(pauseFile))===PAUSED_AUDIT_PAUSE_BLOB,"IMMUTABLE_PAUSE_HELPER");
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const files={reviewBytes:readFileSync(join(root,CONDITIONAL_REVIEW_PATH)),sqlBytes:readFileSync(join(root,CONDITIONAL_MIGRATION_PATH))};
 process.umask(0o077);mkdirSync(auditDirectory,{mode:0o700});privateExistingDirectory(auditDirectory);
 const save=async(name,value)=>{need(/^[A-Z0-9_]+$/.test(name),"AUDIT_RECORD_NAME");conditionalOwnerDurableWrite(join(auditDirectory,name+".json"),value);};
 try{
  let count=0;const progress=message=>console.error("PHASE5B_PAUSED_AUDIT "+message);
  const result=await runPausedProductionAudit({mode,priorReceiptDirectory,auditDirectory,pauseFile},{gh:conditionalOwnerGh(),files,save,progress,
   pause:scope=>executePausedAuditHelper(scope,process.env,join(auditDirectory,"pause-"+(++count)+".log"),progress)});
  console.log(JSON.stringify(result,null,2));console.error("PRIVATE_AUDIT_RECEIPTS="+auditDirectory);
  if(!result.historicalCommission.historicalEvidenceVerified)process.exitCode=2;
 }catch(e){
  await save("AUDIT_HOLD",{schema:"v39.phase5b.paused-production-audit-hold.v1",reason:safeReason(e),
   phase6PaidGo:false,automaticResume:false,automaticRetry:false,priorReceiptDirectoryReadOnly:true,
   actualPauseState:"NOT_CERTIFIED_BY_COMPLETED_AUDIT_INSPECT_PRESERVED_STAGE_RECEIPTS"});throw e;
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{
 console.error(safeReason(e));console.error("Preserve all original and new audit receipts. No release, activation, dispatch or paid-window continuation was requested.");process.exitCode=2;
});
