#!/usr/bin/env node
/** Read-only adoption census. This intentionally cannot signal a process,
 * retire a lock, reconstruct custody, dispatch work or launch a successor. */
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {lstatSync,readFileSync,readdirSync,readlinkSync,realpathSync} from "node:fs";
import {homedir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
export const ADOPTION_MAIN="b7ca27f81d85525a0f473b25859748b5b68ab854";
export const ADOPTION_RELAY="4a061e1521c786d579dec1ccfa32ed0adec83a34";
export const ADOPTION_OLD_HEAD="9184d39ecd327162014e19b3db50899fb51c91a4";
export const ADOPTION_OLD_BLOB="14008a0f5363b73dee943986d97601d4bcb081ed";
export const ADOPTION_SCOPE="0f6d691ade52793c88b37b5217795c5bc7516da8";
export const ADOPTION_MODE="VALIDATE_DEPLOYED_DAY8_WHILE_PHASE6_PAUSED";
export const ADOPTION_DEADLINE="2026-12-01T15:50:00.000Z";
export const ADOPTION_CI_PATHS=Object.freeze([
 ".github/workflows/phase2g-yssy-p25-published-identity-readonly.yml",
 ".github/workflows/phase2g-yssy-p25-release-no-provider-ci.yml",
 ".github/workflows/phase2g-yssy-p25-release-postgres-ci.yml",
 ".github/workflows/phase3-gate4-owned-handoff-ci.yml",
 ".github/workflows/phase5-actual-source-native-flight-candidates-readonly-manual.yml",
 ".github/workflows/phase5-amendment-c-segmented-day-stage6-stage8-offline.yml",
 ".github/workflows/phase5-amendment-e-endpoint-evidence-review-offline.yml",
 ".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",
 ".github/workflows/phase5-github-fids-source-release-guard-offline.yml",
 ".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml",
 ".github/workflows/phase5-public-frozen-private-flight-packet-leak-guard.yml",
 ".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",
 ".github/workflows/phase5-source-login-and-manual-owner-disposable-pg16.yml",
 ".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
 ".github/workflows/phase5-stage8-v0079-daily-prepare-proposals-offline.yml",
 ".github/workflows/phase5-stage9-v0079-db-prepare-offline.yml",
 ".github/workflows/phase5-v0080-github-runtime-prearm-real-pg16.yml",
 ".github/workflows/phase5-v0082-atomic-segmented-day-pg16-no-provider.yml",
 ".github/workflows/phase5-v0083-five-rest-category-atomic-pg16-no-provider.yml",
 ".github/workflows/phase5-v0088-real-queue-stage14-disposable-pg16.yml",
 ".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml",
 ".github/workflows/phase5-v0091-source-bound-registration-disposable-pg16.yml",
 ".github/workflows/phase5b-conditional-post-commission.yml",
 ".github/workflows/phase5b-conditional-t24-witness-pg16.yml",
 ".github/workflows/phase5b-phase7-role-successor.yml",
 ".github/workflows/phase5b-runtime-successor-compatibility.yml",
 ".github/workflows/phase5b-source-diagnostics-offline.yml",
 ".github/workflows/phase6-admission-diagnostics-offline.yml",
 ".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml",
 ".github/workflows/phase6-private-later-enrollment.yml",
 ".github/workflows/phase6-source-existing-p5-child-admission-offline-no-provider.yml",
 ".github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml",
 ".github/workflows/phase7-inert-storage-disposable-pg16.yml",
 ".github/workflows/v39-phase0-offline.yml"
]);
const REPO="HKcode22/ReplitTranvr",ROOT="repos/"+REPO;
const need=(value,reason)=>{if(!value)throw Error("HOLD_P5B_DAY8_ADOPTION_AUDIT_"+reason);};
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const blob=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
const iso=value=>typeof value==="string"&&Number.isFinite(Date.parse(value))&&new Date(Date.parse(value)).toISOString()===value;
const actorDigest=()=>hash("phase5b-day8-actor-only-"+ADOPTION_MAIN);

export function validateDay8AdoptionSnapshot(s,at){
 need(Number.isSafeInteger(at)&&at<Date.parse(ADOPTION_DEADLINE),"PREPARATION_MARGIN_EXPIRED");
 need(s?.schema==="v39.phase5b.day8-adoption-snapshot.v1"&&Number.isSafeInteger(s.pid)&&s.pid>1&&typeof s.startToken==="string"&&/^\d+$/.test(s.startToken),"PROCESS_IDENTITY");
 need(s.lock?.schema==="v39.phase5b.day8-owner-lock.v1"&&s.lock.pid===s.pid&&Object.keys(s.lock).length===2,"LOCK_IDENTITY");
 need(s.scriptBlob===ADOPTION_OLD_BLOB&&s.argv?.length===4&&s.argv[2]===ADOPTION_OLD_HEAD&&s.argv[3]===ADOPTION_MODE,"ORIGINAL_HELPER_IDENTITY");
 need(s.processOwned===true&&s.children.length===0&&["R","S"].includes(s.processState),"PROCESS_NOT_IDLE_OR_OWNED");
 need(s.emptyJournalDirectories===true,"ORIGINAL_ADMISSION_CUSTODY_ALREADY_PRESENT");
 const p=s.inspection;
 need(p?.schema==="v39.phase5b.prospective-source-pilot-owner.v1"&&p.status==="READONLY_ORIGINAL_PROSPECTIVE_WINDOW"&&p.reviewedMainSha===ADOPTION_MAIN&&p.priorIntentPresent===false&&p.workflowDispatches===0,"INSPECTION_SCOPE");
 need(p.scope?.runDayIndex===8&&p.scope.horizon==="T-24h"&&p.scope.preparationOpensUtc==="2026-12-01T16:00:00.000Z","ORIGINAL_PREPARATION_CLOCK");
 const r=p.readiness;
 need(["WAIT_ORIGINAL_EARLY_DRAW","WAIT_ORIGINAL_DAY_PREPARATION"].includes(r?.status)&&r.preparedCount===0&&[0,4].includes(r.drawCount)&&r.eligibleForDispatch===false&&iso(r.observedAtUtc)&&Date.parse(r.observedAtUtc)<=at,"ORIGINAL_WAIT_RECEIPT");
 const a=s.actor,i=s.actorIntent,digest=actorDigest();
 need(a?.schema==="v39.phase5b.pre-actor-diagnostic-readback.v1"&&a.reviewedMainSha===ADOPTION_MAIN&&a.queryDigest===digest&&a.runDayIndex===8&&Number.isSafeInteger(a.runId)&&a.runId>0&&["PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES","PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY"].includes(a.status)&&a.phase6PaidGo===false&&a.actualSourcePrePostEvidence===false&&["providerCalls","databaseWrites","variableWrites","secretChanges"].every(k=>a[k]===0),"ORIGINAL_ACTOR_RECEIPT");
 need(i?.schema==="v39.phase5b.pre-actor-dispatch-intent.v1"&&i.reviewedMainSha===ADOPTION_MAIN&&i.queryDigest===digest&&i.runDayIndex===8&&i.confirm==="ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER"&&i.dispatchAttempted===true&&i.automaticRetry===false&&iso(i.createdAtUtc)&&Date.parse(i.createdAtUtc)<=at,"ORIGINAL_ACTOR_INTENT");
 return true;
}

export function captureDay8AdoptionSnapshot(directory,{procRoot="/proc",uid=process.getuid()}={}){
 const privatePath=(path,directory=false)=>{const s=lstatSync(path);need(s.uid===uid&&!s.isSymbolicLink()&&(s.mode&0o077)===0&&(directory?s.isDirectory():s.isFile()),"PRIVATE_CUSTODY_PATH");return s;};
 privatePath(directory,true);need(realpathSync(directory)===directory,"CUSTODY_ANCESTOR_SYMLINK");
 const fingerprints=[];
 const read=(path)=>{const st=privatePath(path);need(st.size>0&&st.size<=128*1024,"CUSTODY_SIZE");const bytes=readFileSync(path);fingerprints.push([path,st.dev,st.ino,bytes.length,hash(bytes)]);return JSON.parse(bytes.toString("utf8"));};
 const lock=read(join(directory,"day8-validation.lock"));need(Number.isSafeInteger(lock?.pid)&&lock.pid>1,"LOCK_PID");
 const proc=join(procRoot,String(lock.pid)),procStat=lstatSync(proc),argv=readFileSync(join(proc,"cmdline")).toString("utf8").split("\0").filter(Boolean);
 need(argv.length===4&&resolve(argv[1])===argv[1],"PROCESS_ARGV");
 const script=lstatSync(argv[1]);need(script.isFile()&&!script.isSymbolicLink()&&script.uid===uid&&script.size>0&&script.size<=128*1024,"ORIGINAL_SCRIPT_FILE");
 const scriptBytes=readFileSync(argv[1]);
 const stat=readFileSync(join(proc,"stat"),"utf8"),end=stat.lastIndexOf(") ");need(end>0,"PROCESS_STAT");
 const fields=stat.slice(end+2).trim().split(/\s+/);need(fields.length>=20,"PROCESS_STAT");
 let children;
 try{children=readFileSync(join(proc,"task",String(lock.pid),"children"),"utf8").trim().split(/\s+/).filter(Boolean);}
 catch(error){
  // Some Linux hosts omit task/children. Enumerate only PPid metadata; a
  // disappearing process is harmless, while inaccessible metadata holds.
  need(error?.code==="ENOENT","PROCESS_CHILD_CENSUS");
  const ids=readdirSync(procRoot).filter(id=>/^[1-9][0-9]*$/.test(id));need(ids.length<=10000,"PROCESS_CENSUS_BOUND");children=[];
  for(const id of ids){let raw;try{raw=readFileSync(join(procRoot,id,"stat"),"utf8");}catch(e){if(e?.code==="ENOENT")continue;need(false,"PROCESS_CENSUS_UNAVAILABLE");}
   const split=raw.lastIndexOf(") ");need(split>0,"PROCESS_CENSUS_SHAPE");const fields=raw.slice(split+2).trim().split(/\s+/);need(fields.length>=2&&/^\d+$/.test(fields[1]),"PROCESS_CENSUS_SHAPE");if(fields[1]===String(lock.pid))children.push(id);
  }
 }
 children.sort();
 let empty=true;for(const name of ["source","conditional-post","day8-prepare"]){const p=join(directory,name);privatePath(p,true);if(readdirSync(p).length!==0)empty=false;}
 privatePath(join(directory,"actors"),true);
 const inspection=read(join(directory,"PILOT_INSPECT_T24h.json")),actor=read(join(directory,"PRE_ACTORS.json")),actorIntent=read(join(directory,"actors","phase5b-pre-actor-intent-"+ADOPTION_MAIN+"-"+actorDigest()+".json"));
 const cwd=readlinkSync(join(proc,"cwd")),exe=readlinkSync(join(proc,"exe"));
 need(/(?:^|\/)node(?:js)?$/.test(argv[0])&&/(?:^|\/)node(?:js)?$/.test(exe)&&resolve(cwd)===cwd,"NODE_PROCESS_IDENTITY");
 const snapshot={schema:"v39.phase5b.day8-adoption-snapshot.v1",pid:lock.pid,startToken:fields[19],processState:fields[0],processOwned:procStat.uid===uid,argv,scriptBlob:blob(scriptBytes),lock,children,emptyJournalDirectories:empty,inspection,actor,actorIntent,cwd,exe,custodyFingerprint:hash(JSON.stringify(fingerprints))};
 return snapshot;
}

export async function auditDay8OwnerAdoption(head,{get,capture,now=Date.now}={}){
 need(/^[a-f0-9]{40}$/.test(head??"")&&typeof get==="function"&&typeof capture==="function","ARGUMENTS");
 const began=now(),before=capture();validateDay8AdoptionSnapshot(before,began);
 need((await get("user"))?.login==="HKcode22","OWNER_LOGIN");
 const actorRun=await get(ROOT+"/actions/runs/"+before.actor.runId),actorCreated=Date.parse(actorRun?.created_at);
 need(actorRun?.id===before.actor.runId&&actorRun.head_sha===ADOPTION_MAIN&&actorRun.head_branch==="main"&&actorRun.path===".github/workflows/phase5-one-signed-day-source-child-dispatch.yml"&&actorRun.event==="workflow_dispatch"&&actorRun.run_attempt===1&&actorRun.actor?.login==="HKcode22"&&actorRun.triggering_actor?.login==="HKcode22"&&actorRun.status==="completed"&&actorRun.conclusion==="success"&&actorRun.display_title==="P5 SOURCE "+actorDigest()&&typeof actorRun.created_at==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(actorRun.created_at)&&Number.isFinite(actorCreated)&&actorCreated>=Math.floor(Date.parse(before.actorIntent.createdAtUtc)/1000)*1000&&actorCreated<=began,"ACTUAL_ORIGINAL_ACTOR_RUN");
 need((await get(ROOT+"/git/ref/heads/main"))?.object?.sha===ADOPTION_MAIN&&(await get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main"))?.object?.sha===ADOPTION_RELAY,"DEPLOYED_MAIN_OR_RELAY_DRIFT");
 const pr=await get(ROOT+"/pulls/987");need(pr.state==="open"&&pr.merged===false&&pr.draft===true&&pr.head?.sha===head&&pr.head?.ref==="phase5b/20261128-pause-commission-reconcile"&&pr.head?.repo?.full_name===REPO&&pr.base?.sha===ADOPTION_MAIN&&/^[a-f0-9]{40}$/.test(pr.merge_commit_sha??""),"EXACT_CANDIDATE");
 const runs=await get(ROOT+"/actions/runs?event=pull_request&head_sha="+head+"&per_page=100");
 need(runs.total_count===ADOPTION_CI_PATHS.length&&runs.workflow_runs?.length===ADOPTION_CI_PATHS.length&&new Set(runs.workflow_runs.map(r=>r.path)).size===ADOPTION_CI_PATHS.length&&runs.workflow_runs.every(r=>ADOPTION_CI_PATHS.includes(r.path)&&r.head_sha===head&&r.event==="pull_request"&&r.run_attempt===1&&r.status==="completed"&&r.conclusion==="success"),"EXACT_SUCCESSOR_CI");
 const commit=await get(ROOT+"/git/commits/"+head),merge=await get(ROOT+"/git/commits/"+pr.merge_commit_sha);
 need(/^[a-f0-9]{40}$/.test(commit.tree?.sha??"")&&merge.tree?.sha===commit.tree.sha&&merge.parents?.length===2&&merge.parents[0].sha===ADOPTION_MAIN&&merge.parents[1].sha===head,"CI_MERGE_TREE_IDENTITY");
 for(const environment of [false,true]){
  const rows=[];let total;
  for(let page=1;page<=10;page++){
   const v=await get(ROOT+(environment?"/environments/phase6-protected-runtime":"/actions")+"/variables?per_page=100&page="+page);
   need(Number.isSafeInteger(v?.total_count)&&v.total_count>=0&&v.total_count<=1000&&(total===undefined||total===v.total_count)&&Array.isArray(v.variables)&&v.variables.length===Math.min(100,v.total_count-rows.length),"VARIABLE_PAGE");
   total=v.total_count;rows.push(...v.variables);if(rows.length===total)break;
  }
  need(rows.length===total&&rows.every(v=>typeof v.name==="string"&&typeof v.value==="string")&&new Set(rows.map(v=>v.name)).size===rows.length,"VARIABLE_SET");
  const vars=new Map(rows.map(v=>[v.name,v.value])),expected={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:ADOPTION_MAIN,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:ADOPTION_MAIN,P7_EXPIRY_APPROVED_MAIN_SHA:ADOPTION_MAIN};
  for(const [key,value]of Object.entries(expected))need(environment?!vars.has(key)||vars.get(key)===value:vars.get(key)===value,"PAUSE_OR_RUNTIME_PIN");
  for(const key of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"])need(!vars.has(key)||vars.get(key)==="false","LEGACY_ROUTE_ENABLED");
 }
 const ended=now(),after=capture();validateDay8AdoptionSnapshot(after,ended);
 need(ended>=began&&ended-began<=120000,"AUDIT_CLOCK");
 // process state may switch R/S while logging; every identity and custody byte must match.
 const identity=s=>JSON.stringify({...s,processState:undefined});need(identity(before)===identity(after),"PROCESS_OR_CUSTODY_CHANGED");
 return {schema:"v39.phase5b.day8-owner-adoption-audit.v1",status:"ORIGINAL_DAY8_WAIT_CONFIRMED_HANDOFF_STILL_REQUIRED",observedAtUtc:new Date(ended).toISOString(),reviewedCandidateSha:head,reviewedCandidateTreeSha:commit.tree.sha,exactSuccessfulWorkflowCount:runs.total_count,predecessorHeadSha:ADOPTION_OLD_HEAD,predecessorBlobSha:ADOPTION_OLD_BLOB,processId:after.pid,processState:after.processState,processStartToken:after.startToken,custodyFingerprint:after.custodyFingerprint,originalPreparationOpensUtc:"2026-12-01T16:00:00.000Z",actorRunId:after.actor.runId,localReadinessObservedAtUtc:after.inspection.readiness.observedAtUtc,databaseReadinessReverified:false,actorReadinessReverified:false,readOnly:true,processSignals:0,lockMutations:0,journalWrites:0,workflowDispatches:0,providerCalls:0,databaseWrites:0,successorStarted:false,ownerHelperAdopted:false,handoffAuthorization:false,snapshotMayBecomeStale:true,phase6PaidGo:false};
}

async function cli(){
 need(process.argv.length===3&&process.platform==="linux","LINUX_OWNER_ARGUMENTS");
 const head=process.argv[2],directory=join(homedir(),".phase5b-day8-production-evidence",ADOPTION_SCOPE);
 // No database or provider credential is passed to this read-only GitHub child.
 const env={};for(const k of ["PATH","HOME","LANG","LC_ALL","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","GH_TOKEN","GITHUB_TOKEN"])if(typeof process.env[k]==="string")env[k]=process.env[k];
 env.GH_HOST="github.com";env.GH_PROMPT_DISABLED="1";
 const get=async path=>{const r=spawnSync("gh",["api","--method","GET",path,"--hostname","github.com"],{env,encoding:"utf8",timeout:30000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]});need(r.status===0,"GITHUB_READ");try{return JSON.parse(r.stdout);}catch{need(false,"GITHUB_JSON");}};
 console.log(JSON.stringify(await auditDay8OwnerAdoption(head,{get,capture:()=>captureDay8AdoptionSnapshot(directory)}),null,2));
}
if(process.argv[1]&&realpathSync(resolve(process.argv[1]))===realpathSync(fileURLToPath(import.meta.url)))cli().catch(error=>{console.error(/^HOLD_P5B_DAY8_ADOPTION_AUDIT_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"HOLD_P5B_DAY8_ADOPTION_AUDIT_UNAVAILABLE_NO_CHANGES");process.exitCode=2;});
