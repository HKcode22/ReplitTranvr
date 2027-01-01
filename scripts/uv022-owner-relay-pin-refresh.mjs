// Exact already-operating relay pin maintenance; never repeat full cutover.
// No new configuration, secrets, scheduling, provider calls or SQL writes.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const T='HKcode22/ReplitTranvr',R='HKcode22/TravnrClockRelay',B=RELEASE_BRANCH;
const MAIN='7c17d960b1188ae5ef48dc0cb3021007d9402016';
const PIN='TRAVNR_UV022_APPROVED_BRANCH_SHA';
const ciJobs=['regression','pg16-disposable','pg16-authentic-sql-contracts','complete-main-offline','pg16-day-publication'];
const scopes=['lane:SOURCE','lane:PREPARE','lane:PRE','pre:T-24h','lane:POST_ACQUIRE','science:POST_REVIEW_ISSUE','science:POST_REVIEW_PUBLISH','science:POST_SETTLE'];
const relayModes={TRAVNR_RELAY_MODE:'MULTI_LANE',TRAVNR_RELAY_ROLLING_ROUTE:'INDEPENDENT_WAKE',TRAVNR_RELAY_ROLLING_ENABLED:'1',TRAVNR_UV022_CUTOVER_ENABLED:'1',TRAVNR_UV022_LEGACY_ROUTES_PAUSED:'1',TRAVNR_TARGET_FORWARD_ENV_READY:'1',TRAVNR_APPROVED_TARGET_MAIN_SHA:MAIN,TRAVNR_RELAY_FULL_RETENTION_APPROVED:'1'};
const workflowState={418997269:'active',420741885:'active',417935834:'disabled_manually',413126485:'disabled_manually',413002093:'disabled_manually'};
const need=(x,c)=>{if(!x)throw Error('UV022_RELAY_PIN_REFRESH_'+c)};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const id=x=>typeof x==='string'&&/^[1-9][0-9]{4,24}$/.test(x);
const successful=x=>x?.status==='completed'&&x.conclusion==='success';
// Match actual completed catalog receipts, not the shell echo template, and
// do not print or retain logs. GH can redact numeric fragments of prefixes.
export function requireInstalledCatalogReadback(log){
 need(typeof log==='string'&&log.length<=8*1024*1024,'CATALOG_LOG_SCOPE');
 const observed=new Map();
 for(const line of log.split(/\r?\n/)){
  const m=line.match(/(?:^|\s)\S*CATALOG_SCOPE (\S+) READONLY_MATCH_NOT_PAID_GO\s*$/);
  if(m)observed.set(m[1],(observed.get(m[1])??0)+1);
 }
 need(observed.size===scopes.length&&scopes.every(s=>observed.get(s)===1),'INSTALLED_CATALOG_READBACK');
 for(const name of ['SOURCE','PRE'])need(log.split(/\r?\n/).some(line=>new RegExp('(?:^|\\s)\\S*ADMISSION_OBSERVATION '+name+'_CODE_PIN_CURRENT MATCH\\s*$').test(line)),'EXACT_ACTOR_PIN_READBACK');
 return true;
}
export async function refreshRelayPin({code,oldPin,offlineRun,auditRun,apply=false},api,now=Date.now()){
 need(sha(code)&&sha(oldPin)&&id(offlineRun)&&id(auditRun)&&typeof apply==='boolean','ARGUMENTS');
 const ref=async(repo,branch)=>(await api.get(`repos/${repo}/git/ref/heads/${branch}`))?.object?.sha;
 const getVar=async(name)=>(await api.get(`repos/${R}/actions/variables/${name}`))?.value;
 const run=async(n)=>await api.get(`repos/${T}/actions/runs/${n}`);
 const jobs=async(n)=>(await api.get(`repos/${T}/actions/runs/${n}/jobs?per_page=100`))?.jobs;
 const relay=await ref(R,'main');
 need(sha(relay)&&await ref(T,'main')===MAIN&&await ref(T,B)===code,'REPOSITORY_IDENTITY');
 need(await getVar('P6_RELAY_APPROVED_EXECUTABLE_SHA')===relay,'RELAY_EXECUTABLE_PIN');
 for(const [k,v] of Object.entries(relayModes))need(await getVar(k)===v,'RELAY_MODE');
 for(const [n,state] of Object.entries(workflowState))need((await api.get(`repos/${T}/actions/workflows/${n}`))?.state===state,'WORKFLOW_STATE');
 const from=Date.parse(await getVar('TRAVNR_ROLLING_POLICY_FROM_UTC')),until=Date.parse(await getVar('TRAVNR_ROLLING_POLICY_UNTIL_UTC'));
 need(Number.isFinite(from)&&Number.isFinite(until)&&from<=now&&now<until&&until-from<=60*86400000,'CLOCK_POLICY');
 const current=await getVar(PIN);
 need(current===oldPin||current===code,'EXISTING_PIN_DRIFT');
 const history=(await api.get(`repos/${T}/actions/workflows/454313106/runs?branch=${B}&per_page=100`))?.workflow_runs;
 need(Array.isArray(history),'CI_HISTORY');
 const newest=history.filter(r=>r.head_sha===code&&r.status==='completed').sort((a,b)=>b.id-a.id)[0];
 need(String(newest?.id)===offlineRun&&successful(newest),'LATEST_EXACT_OFFLINE_CI');
 const offline=await run(offlineRun),ci=await jobs(offlineRun);
 need(successful(offline)&&offline.workflow_id===454313106&&offline.head_sha===code&&offline.head_branch===B&&Array.isArray(ci)&&ci.length===ciJobs.length&&ciJobs.every(name=>ci.filter(j=>j.name===name&&successful(j)).length===1),'EXACT_OFFLINE_CI');
 const audit=await run(auditRun),auditJobs=await jobs(auditRun);
 need(successful(audit)&&audit.workflow_id===418997269&&audit.event==='workflow_dispatch'&&audit.run_attempt===1&&audit.head_branch===B&&audit.head_sha===code&&Array.isArray(auditJobs),'EXACT_PROTECTED_AUDIT');
 const a=auditJobs.filter(j=>j.name==='protected-branch-existing-actors-readonly'&&successful(j));
 need(a.length===1&&auditJobs.every(j=>j===a[0]||j.conclusion==='skipped')&&id(String(a[0].id)),'AUDIT_JOB_SCOPE');
 requireInstalledCatalogReadback(await api.log(`repos/${T}/actions/jobs/${a[0].id}/logs`));
 const checkSecretMetadata=async()=>{
  const updated=(await api.get(`repos/${T}/environments/phase6-protected-runtime/secrets?per_page=100`))?.secrets;
  const at=Date.parse(audit.created_at);
  const names=['UV022_APPROVED_SOURCE_CODE_SHA','UV022_APPROVED_PRE_CODE_SHA','UV022_PROTECTED_ROLE_PLAN_BASE64','UV022_PROTECTED_ROLE_PLAN_SHA256'];
  need(Array.isArray(updated)&&Number.isFinite(at)&&names.every(name=>{const matches=updated.filter(s=>s.name===name);const stamp=Date.parse(matches[0]?.updated_at);return matches.length===1&&Number.isFinite(stamp)&&stamp<=at}),'PROTECTED_PIN_METADATA_DRIFT');
 };
 await checkSecretMetadata();
 // Exact-code green + protected installed readback, not candidate-only green.
 // Re-read both repository identities and the existing pin directly before a
 // single scoped update. Never create a new variable or write another scope.
 need(await ref(T,B)===code&&await ref(T,'main')===MAIN&&await ref(R,'main')===relay&&await getVar('P6_RELAY_APPROVED_EXECUTABLE_SHA')===relay&&await getVar(PIN)===current,'PREWRITE_DRIFT');
 await checkSecretMetadata();
 if(apply&&current!==code)await api.patch(`repos/${R}/actions/variables/${PIN}`,{name:PIN,value:code});
 need(await getVar(PIN)===(apply?code:current)&&await ref(T,B)===code&&await ref(T,'main')===MAIN&&await ref(R,'main')===relay,'READBACK_DRIFT');
 return Object.freeze({status:apply?'EXACT_RELAY_PIN_MATCH_NOT_COLLECTION_PROOF':'EXACT_RELAY_PIN_AUDIT_NOT_COLLECTION_PROOF',code,relay,previousPin:current,pinChanged:apply&&current!==code,installedCatalogScopes:8,offlineRun,auditRun,providerCalls:0,databaseWrites:0,paidGo:false});
}
const gh=(args,maxBuffer=8*1024*1024)=>execFileSync('gh',args,{encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:30000,maxBuffer,env:{...process.env,GH_PROMPT_DISABLED:'1'}});
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const [mode,code,oldPin,offlineRun,auditRun]=process.argv.slice(2);
  need(process.argv.length===7&&['--audit','--apply'].includes(mode),'USAGE');
  const api={get:p=>JSON.parse(gh(['api',p])),log:p=>gh(['api','--allow-escape-sequences',p],8*1024*1024),patch:(p,b)=>gh(['api','--method','PATCH',p,'-f','name='+b.name,'-f','value='+b.value])};
  console.log(JSON.stringify(await refreshRelayPin({code,oldPin,offlineRun,auditRun,apply:mode==='--apply'},api)));
 }catch(e){console.error(/^UV022_RELAY_PIN_REFRESH_[A-Z_]+$/.test(e?.message??'')?e.message:'UV022_RELAY_PIN_REFRESH_HELD_OR_UNKNOWN');process.exitCode=2}
}
