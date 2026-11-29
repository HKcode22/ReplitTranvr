#!/usr/bin/env node
/** One bounded, pre-window owner transition. Unknown intent is never retried. */
import {createHash,randomBytes} from "node:crypto";
import {spawn,spawnSync} from "node:child_process";
import {createRequire} from "node:module";
import {closeSync,existsSync,fsyncSync,linkSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,realpathSync,unlinkSync,writeFileSync} from "node:fs";
import {homedir} from "node:os";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createInterface} from "node:readline";
import {ADOPTION_MAIN,ADOPTION_OLD_HEAD,ADOPTION_OLD_BLOB,ADOPTION_SCOPE,ADOPTION_MODE,ADOPTION_DEADLINE,auditDay8OwnerAdoption,captureDay8AdoptionSnapshot,validateDay8AdoptionSnapshot,isDirectDay8CliEntry} from "./v39_phase5b_day8_owner_adoption_audit.mjs";
const SELF="scripts/v39_phase5b_day8_owner_handoff.mjs",AUDIT="scripts/v39_phase5b_day8_owner_adoption_audit.mjs",GUARD="scripts/v39_phase5b_day8_pidfd_guard.py",RUNNER="scripts/v39_phase5b_production_completion_986_owner.mjs";
const need=(x,why)=>{if(!x)throw Error("HOLD_P5B_DAY8_HANDOFF_"+why);};
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const digest=b=>createHash("sha256").update(b).digest("hex");
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const SAFE_ERROR_CODES=new Set(["EACCES","EEXIST","EIO","ELOOP","EMFILE","ENFILE","ENODATA","ENOTDIR","ENOENT","EPERM","ESRCH","ETIMEDOUT"]);
function syncDir(path){const fd=openSync(path,"r");try{fsyncSync(fd);}finally{closeSync(fd);}}
function record(path,value){const fd=openSync(path,"wx",0o600);try{writeFileSync(fd,JSON.stringify(value,null,2)+"\n");fsyncSync(fd);}finally{closeSync(fd);}syncDir(dirname(path));}
function lockState(path){const s=lstatSync(path);need(s.isFile()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0&&s.size>0&&s.size<4096,"PRIVATE_LOCK");const bytes=readFileSync(path);return {dev:s.dev,ino:s.ino,bytes:bytes.toString("utf8"),sha256:digest(bytes)};}
const same=(a,b)=>JSON.stringify({...a,processState:undefined})===JSON.stringify({...b,processState:undefined});
function safeDay8HandoffReason(error){
 const message=typeof error?.message==="string"?error.message:"";
 const audit=/^HOLD_P5B_DAY8_ADOPTION_AUDIT_([A-Z0-9_]+)_READ_ONLY$/.exec(message);
 if(audit)return "AUDIT_"+audit[1];
 const handoff=/^HOLD_P5B_DAY8_HANDOFF_([A-Z0-9_]+)$/.exec(message);
 if(handoff)return handoff[1];
 return SAFE_ERROR_CODES.has(error?.code)?error.code:"REDACTED";
}
export function formatDay8HandoffHold(error,fallbackStage="PREFLIGHT"){
 const failure=error?.day8HandoffFailure,candidate=/^[A-Z0-9_]{1,40}$/.test(failure?.stage??"")?failure.stage:fallbackStage,stage=/^[A-Z0-9_]{1,40}$/.test(candidate)?candidate:"UNKNOWN_STAGE";
 const reason=safeDay8HandoffReason(error),transition= failure?.transitionAttempted===true;
 return "HOLD_P5B_DAY8_HANDOFF_"+stage+"_"+reason+"_"+(transition?"UNCERTAIN_KEEP_ORIGINAL_CUSTODY_NO_RETRY":"NO_PROCESS_TRANSITION");
}
function annotateDay8HandoffError(error,stage,transitionAttempted){
 const annotated=error instanceof Error?error:new Error("HANDOFF_FAILED");
 annotated.day8HandoffFailure={stage,reason:safeDay8HandoffReason(annotated),transitionAttempted};
 return annotated;
}
export function startPidfdGuardian(file,identity,{python="python3"}={}){
 const env={PATH:process.env.PATH,LANG:"C.UTF-8"};
 const child=spawn(python,[file],{env,stdio:["pipe","pipe","ignore"]}),lines=createInterface({input:child.stdout}),queue=[];let waiting=null,ended=false;
 lines.on("line",line=>{let v;try{v=JSON.parse(line);}catch{v={status:"PIDFD_GUARD_HOLD"};}if(waiting){const {resolve,timer}=waiting;waiting=null;clearTimeout(timer);resolve(v);}else queue.push(v);});
 child.on("error",()=>{ended=true;if(waiting){const {reject,timer}=waiting;waiting=null;clearTimeout(timer);reject(Error("HOLD_P5B_DAY8_HANDOFF_GUARD_START"));}});
 child.on("close",()=>{ended=true;if(waiting){const {reject,timer}=waiting;waiting=null;clearTimeout(timer);reject(Error("HOLD_P5B_DAY8_HANDOFF_GUARD_EXIT"));}});
 const next=()=>queue.length?Promise.resolve(queue.shift()):new Promise((resolve,reject)=>{need(!ended&&!waiting,"GUARD_STATE");const timer=setTimeout(()=>{waiting=null;child.stdin.end();reject(Error("HOLD_P5B_DAY8_HANDOFF_GUARD_TIMEOUT"));},35000);waiting={resolve,reject,timer};});
 const send=value=>{need(!ended,"GUARD_CLOSED");child.stdin.write(JSON.stringify(value)+"\n");};
 child.stdin.on("error",()=>{});send(identity);const bound=next();bound.catch(()=>{});
 return {bound,async command(command,expected){send({command});const r=await next();need(r?.status===expected,"GUARD_"+command+"_UNVERIFIED");return r;},close(){if(!child.stdin.writableEnded)child.stdin.end();},process:child};
}
/** Called only after all immutable downloads, capability and current audit checks.
 * Tests inject genuine disposable process snapshots and launchers, never production. */
export async function performDay8Handoff(args,ports){try{return await performDay8HandoffInternal(args,ports);}catch(error){if(!error?.day8HandoffFailure)throw annotateDay8HandoffError(error,"PREFLIGHT",false);throw error;}finally{ports.guardian.close();}}
async function performDay8HandoffInternal({directory,baseline,candidateSha,candidateBlob,stageDirectory},{guardian,capture,launch,verifyStartup,now=Date.now,checkpoint=()=>{}}){
 const originalLock=join(directory,"day8-validation.lock"),journal=join(directory,"owner-handoff-from-9184");
 need(!existsSync(journal),"PRIOR_HANDOFF_INTENT_NO_RETRY");
 const beforeLock=lockState(originalLock);
 need(JSON.parse(beforeLock.bytes).pid===baseline.pid,"BASELINE_LOCK_PID");
 mkdirSync(journal,{mode:0o700});syncDir(directory);
 const state={schema:"v39.phase5b.day8-owner-handoff-intent.v1",predecessorHeadSha:ADOPTION_OLD_HEAD,originalPid:baseline.pid,originalStartToken:baseline.startToken,originalLockSha256:beforeLock.sha256,originalLockDevice:beforeLock.dev,originalLockInode:beforeLock.ino,candidateSha,candidateBlob,stageDirectory,createdAtUtc:new Date(now()).toISOString(),automaticRetry:false};
 const save=(name,extra={})=>{record(join(journal,name+".json"),{...state,stage:name,...extra});checkpoint(name);};
 save("INTENT");
 let stage="PIDFD_BIND",transitionAttempted=false,terminating=false,retired=false;const archivedReceipts=[];
 try{
  need((await guardian.bound)?.status==="PIDFD_BOUND","PIDFD_BOUND_REQUIRED");
  stage="ACTION_TIME_IDENTITY";
  need(now()<Date.parse(ADOPTION_DEADLINE)&&same(capture(),baseline),"ACTION_TIME_IDENTITY_OR_MARGIN");
  stage="STOP_INTENT";save("STOP_ATTEMPTED");stage="STOP_SIGNAL";transitionAttempted=true;await guardian.command("STOP","EXACT_ORIGINAL_STOPPED");
  stage="FROZEN_CUSTODY_RECHECK";
  const frozen=capture();need(frozen.processState==="T"&&frozen.children.length===0&&same(frozen,baseline)&&now()<Date.parse(ADOPTION_DEADLINE),"FROZEN_CUSTODY_OR_MARGIN_CHANGED");
  need(JSON.stringify(lockState(originalLock))===JSON.stringify(beforeLock),"FROZEN_LOCK_CHANGED");
  // Archive immutable originals before the successor may replace current receipts.
  stage="ORIGINAL_RECEIPT_ARCHIVE";
  for(const name of ["PILOT_INSPECT_T24h.json","PRE_ACTORS.json","actors/phase5b-pre-actor-intent-"+ADOPTION_MAIN+"-"+baseline.actor.queryDigest+".json"]){const src=join(directory,name),s=lstatSync(src);need(s.isFile()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0,"PRIVATE_ORIGINAL_RECEIPT");const archive=join(journal,"original-"+name.replaceAll("/","_"));archivedReceipts.push({path:archive,sha256:digest(readFileSync(src)),ino:s.ino,dev:s.dev});linkSync(src,archive);}
  stage="ORIGINAL_RECEIPT_ARCHIVE_SYNC";syncDir(journal);save("FROZEN_CUSTODY_VERIFIED",{archivedReceiptDigests:archivedReceipts.map(r=>({name:r.path.split("/").at(-1),sha256:r.sha256,device:r.dev,inode:r.ino}))});
  stage="TERMINATION_INTENT";save("TERMINATION_ATTEMPTED");stage="TERMINATION_SIGNAL";terminating=true;transitionAttempted=true;
  await guardian.command("TERMINATE","EXACT_ORIGINAL_EXIT_VERIFIED");stage="ORIGINAL_EXIT_RECEIPT";save("ORIGINAL_EXIT_VERIFIED");
  stage="POST_EXIT_MARGIN";
  need(now()<Date.parse(ADOPTION_DEADLINE),"PREPARATION_MARGIN_EXPIRED_AFTER_EXIT");
  stage="EXIT_LOCK_RECHECK";
  need(JSON.stringify(lockState(originalLock))===JSON.stringify(beforeLock),"EXIT_LOCK_CHANGED");
  stage="ORIGINAL_LOCK_ARCHIVE";const archive=join(journal,"original-day8-validation.lock");linkSync(originalLock,archive);syncDir(journal);
  stage="ARCHIVED_LOCK_RECHECK";
  need(JSON.stringify(lockState(originalLock))===JSON.stringify(beforeLock)&&JSON.stringify(lockState(archive))===JSON.stringify(beforeLock),"ARCHIVED_LOCK_CHANGED");
  stage="LOCK_ARCHIVE_RECEIPT";save("LOCK_ARCHIVE_DURABLE");stage="LOCK_RETIREMENT";unlinkSync(originalLock);syncDir(directory);retired=true;save("ORIGINAL_LOCK_RETIRED");
  stage="PRE_LAUNCH_MARGIN";
  need(now()<Date.parse(ADOPTION_DEADLINE),"PREPARATION_MARGIN_EXPIRED_BEFORE_LAUNCH");
  stage="SUCCESSOR_LAUNCH_INTENT";save("SUCCESSOR_LAUNCH_ATTEMPTED");stage="SUCCESSOR_LAUNCH_MARGIN";need(now()<Date.parse(ADOPTION_DEADLINE),"PREPARATION_MARGIN_EXPIRED_AT_LAUNCH");const started=now();stage="SUCCESSOR_LAUNCH";const child=await launch();stage="SUCCESSOR_SPAWN_RECEIPT";save("SUCCESSOR_SPAWN_RETURNED",{successorPid:child.pid,successorStartedAtUtc:new Date(started).toISOString()});
  stage="SUCCESSOR_STARTUP";
  const proof=await verifyStartup(child,started);need(proof?.status==="EXACT_SUCCESSOR_FRESH_PREWINDOW_WAIT_VERIFIED","SUCCESSOR_STARTUP_UNVERIFIED_NO_RELAUNCH");
  stage="ARCHIVE_INTEGRITY_RECHECK";
  for(const archive of archivedReceipts){const st=lstatSync(archive.path);need(st.isFile()&&!st.isSymbolicLink()&&st.ino===archive.ino&&st.dev===archive.dev&&digest(readFileSync(archive.path))===archive.sha256,"ORIGINAL_RECEIPT_ARCHIVE_CHANGED");}
  need(JSON.stringify(lockState(join(journal,"original-day8-validation.lock")))===JSON.stringify(beforeLock),"ORIGINAL_LOCK_ARCHIVE_CHANGED");
  stage="SUCCESSOR_WAIT_RECEIPT";save("SUCCESSOR_WAIT_VERIFIED",{proof});return {schema:"v39.phase5b.day8-owner-handoff-result.v1",status:"EXACT_DAY8_OWNER_SUCCESSOR_ADOPTED_PREWINDOW_NO_SCIENCE_CLOSURE",candidateSha,predecessorHeadSha:ADOPTION_OLD_HEAD,originalPid:baseline.pid,successorPid:proof.pid,successorStartToken:proof.startToken,freshReadinessObservedAtUtc:proof.readinessObservedAtUtc,originalCustodyPreserved:true,originalLockArchived:true,successorLaunches:1,automaticRetry:false,ownerHelperAdopted:true,phase6PaidGo:false,scientificFamiliesClosed:[],handoffProviderRequests:0,handoffDatabaseWrites:0,successorStartupReadOnlyChecksInvoked:true};
 }catch(error){
  const annotated=annotateDay8HandoffError(error,stage,transitionAttempted);
  try{record(join(journal,"HOLD-"+randomBytes(4).toString("hex")+".json"),{...state,stage:"HOLD",failureStage:stage,transitionAttempted,terminationAttempted:terminating,originalLockRetired:retired,automaticRetry:false,failureCode:safeDay8HandoffReason(annotated)});}catch{}
  throw annotated;
 }finally{guardian.close();}
}

export function validateSuccessorIdentity(seen,baseline,{head,runner,runnerBlob,expectedStartToken,actorIntentSha256,currentActorIntentSha256,archivedActorIntentSha256}){
 need(seen.pid!==baseline.pid&&seen.argv.length===4&&seen.argv[1]===runner&&seen.argv[2]===head&&seen.argv[3]===ADOPTION_MODE&&seen.scriptBlob===runnerBlob&&seen.processOwned&&/^\d+$/.test(seen.startToken),"SUCCESSOR_IDENTITY_NO_RELAUNCH");
 need(expectedStartToken===null||seen.startToken===expectedStartToken,"SUCCESSOR_PID_REUSE_NO_RELAUNCH");
 need(seen.actor.runId===baseline.actor.runId&&currentActorIntentSha256===actorIntentSha256&&archivedActorIntentSha256===actorIntentSha256,"SUCCESSOR_ORIGINAL_ACTOR_CUSTODY_CHANGED");
 return seen.startToken;
}

export function successorHasFreshOriginalWait(seen,baseline,{started,at}){
 const p=seen.inspection,r=p?.readiness,observed=Date.parse(r?.observedAtUtc);
 if(!Number.isFinite(observed)||observed<started||r.observedAtUtc===baseline.inspection.readiness.observedAtUtc)return false;
 need(Number.isSafeInteger(started)&&Number.isSafeInteger(at)&&at>=observed&&at-observed<=120000&&at<Date.parse(ADOPTION_DEADLINE),"SUCCESSOR_FRESH_WAIT_CLOCK");
 need(p.schema==="v39.phase5b.prospective-source-pilot-owner.v1"&&p.status==="READONLY_ORIGINAL_PROSPECTIVE_WINDOW"&&p.reviewedMainSha===ADOPTION_MAIN&&p.priorIntentPresent===false&&p.workflowDispatches===0&&p.scope?.runDayIndex===8&&p.scope.horizon==="T-24h"&&p.scope.preparationOpensUtc==="2026-12-01T16:00:00.000Z","SUCCESSOR_ORIGINAL_WAIT_SCOPE");
 need(["WAIT_ORIGINAL_EARLY_DRAW","WAIT_ORIGINAL_DAY_PREPARATION"].includes(r.status)&&r.preparedCount===0&&[0,4].includes(r.drawCount)&&r.eligibleForDispatch===false,"SUCCESSOR_ORIGINAL_WAIT_READINESS");
 need(seen.emptyJournalDirectories===true,"SUCCESSOR_ADMISSION_INTENT_PRESENT");
 return ["R","S"].includes(seen.processState)&&seen.children.length===0;
}

async function cli(){
 let currentStage="ARGUMENTS";
 try{
 need(process.platform==="linux"&&process.argv.length===3&&/^[a-f0-9]{40}$/.test(process.argv[2]),"LINUX_ARGUMENTS");
 currentStage="INITIAL_CUSTODY";
 const head=process.argv[2],directory=join(homedir(),".phase5b-day8-production-evidence",ADOPTION_SCOPE),baseline=captureDay8AdoptionSnapshot(directory);validateDay8AdoptionSnapshot(baseline,Date.now());
 currentStage="OWNER_ENVIRONMENT";
 need(typeof process.env.DATABASE_URL==="string"&&process.env.DATABASE_URL.trim().length>0&&typeof process.env.AERODATABOX_API_KEY==="string"&&process.env.AERODATABOX_API_KEY.trim().length>0&&process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","EXISTING_OWNER_ENVIRONMENT");
 currentStage="ORIGINAL_WORKSPACE";
 const cwd=baseline.cwd;need(realpathSync(cwd)===cwd&&existsSync(join(cwd,"package.json"))&&existsSync(join(cwd,"node_modules")),"ORIGINAL_WORKSPACE_DEPENDENCIES");createRequire(join(cwd,"package.json"))("pg");
 currentStage="GITHUB_READINESS";
 const ghEnv={};for(const k of ["PATH","HOME","LANG","LC_ALL","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","GH_TOKEN","GITHUB_TOKEN"])if(typeof process.env[k]==="string")ghEnv[k]=process.env[k];ghEnv.GH_HOST="github.com";ghEnv.GH_PROMPT_DISABLED="1";
 const get=async path=>{const r=spawnSync("gh",["api","--method","GET",path,"--hostname","github.com"],{env:ghEnv,encoding:"utf8",timeout:30000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]});need(r.status===0,"GITHUB_READ");try{return JSON.parse(r.stdout);}catch{need(false,"GITHUB_JSON");}};
 const contents=async path=>{const r=await get("repos/HKcode22/ReplitTranvr/contents/"+path+"?ref="+head);need(r.type==="file"&&r.path===path&&r.encoding==="base64"&&Number.isSafeInteger(r.size)&&r.size>0&&r.size<=1024*1024,"REVIEWED_CONTENT");const b=Buffer.from(r.content,"base64");need(b.length===r.size&&blob(b)===r.sha,"REVIEWED_BLOB");return b;};
 currentStage="IMMUTABLE_STAGE";
 for(const path of [SELF,AUDIT,GUARD])need(blob(await contents(path))===blob(readFileSync(join(dirname(fileURLToPath(import.meta.url)),path.split("/").at(-1)))),"HANDOFF_SELF_BYTES");
 const guardFile=join(dirname(fileURLToPath(import.meta.url)),GUARD.split("/").at(-1));
 const capability=spawnSync("python3",[guardFile,"--capabilities"],{env:{PATH:process.env.PATH,LANG:"C.UTF-8"},encoding:"utf8",timeout:10000,stdio:["ignore","pipe","ignore"]});let cap;try{cap=JSON.parse(capability.stdout);}catch{}need(capability.status===0&&cap?.status==="PIDFD_CAPABILITY_VERIFIED","PIDFD_CAPABILITY_REQUIRED");
 const launches=join(directory,"owner-launches");if(!existsSync(launches))mkdirSync(launches,{mode:0o700});const ls=lstatSync(launches);need(ls.isDirectory()&&!ls.isSymbolicLink()&&ls.uid===process.getuid()&&(ls.mode&0o077)===0,"PRIVATE_LAUNCH_DIRECTORY");
 need(!existsSync(join(directory,"owner-handoff-from-9184")),"PRIOR_HANDOFF_INTENT_NO_RETRY");
 const stage=mkdtempSync(join(launches,"reviewed-handoff-")),runner=join(stage,"runner.mjs"),runnerBytes=await contents(RUNNER);writeFileSync(runner,runnerBytes,{flag:"wx",mode:0o600});
 const text=runnerBytes.toString("utf8"),list=text.match(/export const COMPLETION_FILES=Object\.freeze\((\[[\s\S]*?\])\);/),pauseMatch=text.match(/export const COMPLETION_VALIDATION_PAUSE_BLOB="([a-f0-9]{40})";/);let files;try{files=JSON.parse(list?.[1]);}catch{}
 need(Array.isArray(files)&&files.length===21&&new Set(files).size===21&&files.every(p=>typeof p==="string"&&/^(?:scripts|server\/lib\/disruption|review-tools|data-collection\/(?:phase5\/planning|phase5b\/reviews)|migrations\/staged)\/[A-Za-z0-9_./-]+$/.test(p)&&!p.split("/").includes(".."))&&pauseMatch&&text.includes('export const COMPLETION_DAY8_MODE="'+ADOPTION_MODE+'";'),"EXISTING_RUNNER_CONTRACT");
 for(const path of files){const dest=join(stage,"preflight",path);mkdirSync(dirname(dest),{recursive:true,mode:0o700});writeFileSync(dest,await contents(path),{flag:"wx",mode:0o600});}
 const pb=await get("repos/HKcode22/ReplitTranvr/git/blobs/"+pauseMatch[1]),pauseBytes=Buffer.from(pb.content??"","base64");need(pb.encoding==="base64"&&blob(pauseBytes)===pauseMatch[1],"PAUSE_BLOB");writeFileSync(join(stage,"preflight-pause.sh"),pauseBytes,{flag:"wx",mode:0o600});
 currentStage="ADOPTION_AUDIT";await auditDay8OwnerAdoption(head,{get,capture:()=>captureDay8AdoptionSnapshot(directory)});
 currentStage="PRESTAGE_CUSTODY_RECHECK";
 const current=captureDay8AdoptionSnapshot(directory);validateDay8AdoptionSnapshot(current,Date.now());need(same(current,baseline),"PRESTAGE_CUSTODY_CHANGED");
 const actorIntentPath=join(directory,"actors","phase5b-pre-actor-intent-"+ADOPTION_MAIN+"-"+current.actor.queryDigest+".json"),actorIntentSha256=digest(readFileSync(actorIntentPath));
 const successorEnv={};for(const key of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","GH_TOKEN","GITHUB_TOKEN","DATABASE_URL","AERODATABOX_API_KEY"])if(typeof process.env[key]==="string")successorEnv[key]=process.env[key];
 currentStage="PIDFD_GUARD_START";const guardian=startPidfdGuardian(guardFile,{pid:current.pid,uid:process.getuid(),startToken:current.startToken,argv:current.argv,scriptBlob:ADOPTION_OLD_BLOB});
 currentStage="PROCESS_HANDOFF";
 const result=await performDay8Handoff({directory,baseline:current,candidateSha:head,candidateBlob:blob(runnerBytes),stageDirectory:stage},{guardian,capture:()=>captureDay8AdoptionSnapshot(directory),
  launch:async()=>{const fd=openSync(join(stage,"successor.log"),"wx",0o600);try{const child=spawn(current.exe,[runner,head,ADOPTION_MODE],{cwd,env:successorEnv,detached:true,stdio:["ignore",fd,fd]});child.on("error",()=>{});child.unref();need(Number.isSafeInteger(child.pid)&&child.pid>1,"SPAWN_ACK_UNAVAILABLE_NO_RELAUNCH");return child;}finally{closeSync(fd);}},
  verifyStartup:async(child,started)=>{const until=started+240000;let successorStartToken=null;while(Date.now()<until){need(Date.now()<Date.parse(ADOPTION_DEADLINE),"STARTUP_PREPARATION_MARGIN");need(child.exitCode===null&&child.signalCode===null,"SUCCESSOR_EXIT_NO_RELAUNCH");let seen;try{seen=captureDay8AdoptionSnapshot(directory);}catch{await pause(1000);continue;}
   need(seen.pid===child.pid,"SUCCESSOR_LOCK_PID_CHANGED");
   const identityContext={head,runner,runnerBlob:blob(runnerBytes),expectedStartToken:successorStartToken,actorIntentSha256,currentActorIntentSha256:digest(readFileSync(actorIntentPath)),archivedActorIntentSha256:digest(readFileSync(join(directory,"owner-handoff-from-9184","original-actors_"+actorIntentPath.split("/").at(-1))))};
   successorStartToken=validateSuccessorIdentity(seen,current,identityContext);
   if(successorHasFreshOriginalWait(seen,current,{started,at:Date.now()})){const again=captureDay8AdoptionSnapshot(directory);need(again.pid===child.pid&&again.children.length===0&&same(again,seen)&&successorHasFreshOriginalWait(again,current,{started,at:Date.now()}),"SUCCESSOR_FRESH_WAIT_CHANGED");validateSuccessorIdentity(again,current,{...identityContext,expectedStartToken:successorStartToken,currentActorIntentSha256:digest(readFileSync(actorIntentPath))});return {status:"EXACT_SUCCESSOR_FRESH_PREWINDOW_WAIT_VERIFIED",pid:seen.pid,startToken:seen.startToken,readinessObservedAtUtc:seen.inspection.readiness.observedAtUtc};}await pause(1000);
  }throw Error("HOLD_P5B_DAY8_HANDOFF_STARTUP_UNCONFIRMED_NO_RELAUNCH");}});
 console.log(JSON.stringify(result,null,2));
 }catch(error){const failure=error?.day8HandoffFailure?error:annotateDay8HandoffError(error,currentStage,false);console.error(formatDay8HandoffHold(failure,currentStage));process.exitCode=2;}
}
if(isDirectDay8CliEntry(process.argv[1],import.meta.url))void cli();
