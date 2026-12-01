#!/usr/bin/env node
/** Bounded NONPAID conditional POST commissioning on exact reviewed main.
 * The protected workflow verifies existing custody and restricted actors.
 * Owner changes only the public commitment and its approval, in that order.
 * Every mutation has a durable intent; unknown acknowledgements never replay.
 */
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {inflateRawSync} from "node:zlib";
import {closeSync,existsSync,fsyncSync,lstatSync,mkdirSync,openSync,readFileSync,readdirSync,realpathSync,writeFileSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

export const CONDITIONAL_OWNER_REPO="HKcode22/ReplitTranvr";
export const CONDITIONAL_OWNER_WORKFLOW="phase5b-conditional-post-commission.yml";
export const CONDITIONAL_REVIEW_PATH="data-collection/phase5b/reviews/2026-11-28_CONDITIONAL_POST_TECHNICAL_SCOPE.json";
export const CONDITIONAL_MIGRATION_PATH="migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql";
export const CONDITIONAL_COMMITMENT_VARIABLE="P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256";
export const CONDITIONAL_APPROVAL_VARIABLE="P6_CONDITIONAL_POST_RECEIPTS_APPROVED";
export const CONDITIONAL_COMMISSION_CONFIRM="VERIFY_PROSPECTIVE_CONDITIONAL_POST_COMMISSION_NO_PROVIDER";
export const CONDITIONAL_FRESH_COMMISSION_PREDECESSOR=Object.freeze({
 head:"b7ca27f81d85525a0f473b25859748b5b68ab854",runId:46193071338,protectedJobId:141128062406,artifactId:15281989680,
 relayMainSha:"4a061e1521c786d579dec1ccfa32ed0adec83a34"
});
export const CONDITIONAL_COMMISSION_STEPS=Object.freeze([
 "Verify existing PRE lane key custody","Verify existing independent POST outcome key custody","Verify V0115 V0116 and restricted storage readiness"
]);
// Exact metadata observed on run 46193071338 / job 141128062406. GitHub
// masked the two migration labels; this is not a general wildcard rule.
// Both spellings still identify step 7 in this one workflow/job contract.
const COMMISSION_STEP_IDENTITIES=Object.freeze(CONDITIONAL_COMMISSION_STEPS.map((name,i)=>Object.freeze({
 name,number:i+5,names:Object.freeze(i===2?[name,"Verify V0***5 V0***6 and restricted storage readiness"]:[name])
})));
export const conditionalOwnerSha=b=>createHash("sha256").update(b).digest("hex");
export const conditionalOwnerExact=(v,ks)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export const conditionalOwnerHold=s=>{throw Error("HOLD_P5B_CONDITIONAL_POST_OWNER_"+s);};
const hold=conditionalOwnerHold,exact=conditionalOwnerExact,sha=conditionalOwnerSha;
const ROOT="repos/"+CONDITIONAL_OWNER_REPO,OWNER="HKcode22",ACTIVE=["queued","in_progress","waiting","requested","pending"];
const HASH=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.exec(x)?.[0]===x;
const HEAD=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.exec(x)?.[0]===x;
const ID=x=>Number.isSafeInteger(x)&&x>0,COUNT=x=>Number.isSafeInteger(x)&&x>=0;
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
export function conditionalOwnerUtc(x){
 if(typeof x!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x))hold("CLOCK");
 const n=Date.parse(x);if(!Number.isFinite(n)||new Date(n).toISOString()!==(x.includes(".")?x:x.replace("Z",".000Z")))hold("CLOCK");return n;
}
const utc=conditionalOwnerUtc;
export function conditionalOwnerGithubEnv(env){
 const out={};for(const k of ["PATH","HOME","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","LANG","LC_ALL","TMPDIR"])
  if(typeof env[k]==="string")out[k]=env[k];
 return {...out,GH_HOST:"github.com",GH_PROMPT_DISABLED:"1",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
}
export function conditionalOwnerGh(env=process.env){return async(args,input)=>{
 const r=spawnSync("gh",[...args,"--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"],
  {input,env:conditionalOwnerGithubEnv(env),timeout:30000,maxBuffer:2*1024*1024,stdio:["pipe","pipe","pipe"]});
 if(r.status!==0)hold("GH_REQUEST_ACK_UNVERIFIED_NO_RETRY");
 if(args[3]?.endsWith("/zip"))return r.stdout;
 const s=r.stdout.toString("utf8").trim();if(!s)return null;try{return JSON.parse(s);}catch{hold("GH_JSON_REDACTED");}
};}
export function conditionalOwnerPrivateDirectory(path,{create=true}={}){
 if(typeof path!=="string"||resolve(path)!==path||path.includes("\0"))hold("PRIVATE_DIRECTORY");
 if(create)mkdirSync(path,{recursive:true,mode:0o700});let s;try{s=lstatSync(path);}catch{hold("PRIVATE_DIRECTORY");}
 if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0||s.uid!==process.getuid())hold("PRIVATE_DIRECTORY");
 return path;
}
export function conditionalOwnerReadJson(path){
 let s;try{s=lstatSync(path);}catch(e){if(e?.code==="ENOENT")return null;hold("PRIVATE_RECEIPT_READ");}
 if(!s.isFile()||s.isSymbolicLink()||s.size>16384||(s.mode&0o077)!==0||s.uid!==process.getuid())hold("PRIVATE_RECEIPT_FILE");
 try{const x=JSON.parse(readFileSync(path,"utf8"));if(!x||typeof x!=="object"||Array.isArray(x))hold("PRIVATE_RECEIPT_JSON");return x;}catch{hold("PRIVATE_RECEIPT_JSON");}
}
export function conditionalOwnerDurableWrite(path,value){
 try{const f=openSync(path,"wx",0o600);try{writeFileSync(f,JSON.stringify(value)+"\n");fsyncSync(f);}finally{closeSync(f);}
  const d=openSync(resolve(path,".."),"r");try{fsyncSync(d);}finally{closeSync(d);}
  const observed=conditionalOwnerReadJson(path);
  if(JSON.stringify(observed)!==JSON.stringify(value))hold("DURABILITY_UNVERIFIED_INTENT_PRESERVED_NO_REPLAY");
  return observed;
 }catch{hold("DURABILITY_UNVERIFIED_INTENT_PRESERVED_NO_REPLAY");}
}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
/** Parse one bounded JSON entry without filesystem extraction. Reject
 * alternate filenames, extra members, encryption, ZIP64 and decompression bombs. */
export function readConditionalOwnerArtifactZip(bytes,file){
 if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>131072||! /^(?:conditional-post-(?:commission|publication|execution)|day8-hosted-readiness)\.json$/.test(file))hold("ARTIFACT_ZIP_BOUND");
 let end=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-534);p--)if(bytes.readUInt32LE(p)===0x06054b50&&p+22+bytes.readUInt16LE(p+20)===bytes.length){end=p;break;}
 if(end<0||bytes.readUInt16LE(end+4)!==0||bytes.readUInt16LE(end+6)!==0||bytes.readUInt16LE(end+8)!==1||bytes.readUInt16LE(end+10)!==1)hold("ARTIFACT_SINGLE_FILE");
 const size=bytes.readUInt32LE(end+12),central=bytes.readUInt32LE(end+16);
 if(central+size!==end||size<46||central+46>end||bytes.readUInt32LE(central)!==0x02014b50)hold("ARTIFACT_CENTRAL_DIRECTORY");
 const flag=bytes.readUInt16LE(central+8),method=bytes.readUInt16LE(central+10),crc=bytes.readUInt32LE(central+16),packed=bytes.readUInt32LE(central+20),length=bytes.readUInt32LE(central+24),
  nameLen=bytes.readUInt16LE(central+28),extraLen=bytes.readUInt16LE(central+30),commentLen=bytes.readUInt16LE(central+32),local=bytes.readUInt32LE(central+42);
 if((flag&~0x0808)!==0||![0,8].includes(method)||length<100||length>8192||packed>32768||local!==0||bytes.readUInt16LE(central+34)!==0||
  size!==46+nameLen+extraLen+commentLen||bytes.subarray(central+46,central+46+nameLen).toString("utf8")!==file||
  bytes.readUInt32LE(0)!==0x04034b50||bytes.readUInt16LE(6)!==flag||bytes.readUInt16LE(8)!==method)hold("ARTIFACT_ENTRY");
 const ln=bytes.readUInt16LE(26),le=bytes.readUInt16LE(28),start=30+ln+le;
 if(ln!==nameLen||bytes.subarray(30,30+ln).toString("utf8")!==file||start+packed>central)hold("ARTIFACT_LOCAL_ENTRY");
 let after=start+packed;
 if(flag&8){if(after+12>central)hold("ARTIFACT_DESCRIPTOR");if(bytes.readUInt32LE(after)===0x08074b50)after+=4;
  if(after+12!==central||bytes.readUInt32LE(after)!==crc||bytes.readUInt32LE(after+4)!==packed||bytes.readUInt32LE(after+8)!==length)hold("ARTIFACT_DESCRIPTOR");after+=12;
 }else if(bytes.readUInt32LE(14)!==crc||bytes.readUInt32LE(18)!==packed||bytes.readUInt32LE(22)!==length)hold("ARTIFACT_LOCAL_SIZE");
 if(after!==central)hold("ARTIFACT_TRAILING_MEMBER");
 let out;try{out=method===0?bytes.subarray(start,start+packed):inflateRawSync(bytes.subarray(start,start+packed),{maxOutputLength:8192});}catch{hold("ARTIFACT_INFLATE");}
 if(out.length!==length||crc32(out)!==crc)hold("ARTIFACT_INTEGRITY");
 try{return JSON.parse(out.toString("utf8"));}catch{hold("ARTIFACT_JSON");}
}

export function createConditionalOwnerContext(head,directory,{gh,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={},{readOnly=false}={}){
 if(!HEAD(head)||typeof gh!=="function"||typeof now!=="function"||typeof sleep!=="function"||typeof readOnly!=="boolean")hold("ARGUMENTS");
 conditionalOwnerPrivateDirectory(directory,{create:!readOnly});let prior=-Infinity,reads=0;
 const request=async(args,input)=>{
  if(readOnly&&(!Array.isArray(args)||args.length!==4||args[0]!=="api"||args[1]!=="--method"||args[2]!=="GET"||typeof args[3]!=="string"||input!==undefined))hold("READ_ONLY_MUTATION");
  return gh(args,input);
 };
 const clock=()=>{const n=now();if(!Number.isSafeInteger(n)||n<0||n<prior)hold("OWNER_CLOCK");prior=n;return n;};
 const get=async path=>{if(++reads>2500)hold("READ_BOUND");return request(["api","--method","GET",path]);};
 const variables=async environment=>{
  const rows=[];let total;const endpoint=ROOT+(environment?"/environments/phase6-protected-runtime":"/actions")+"/variables";
  for(let page=1;page<=34;page++){
   const r=await get(endpoint+"?per_page=30&page="+page);
   if(!COUNT(r?.total_count)||r.total_count>1000||total!==undefined&&total!==r.total_count||!Array.isArray(r.variables)||
    r.variables.length!==Math.min(30,Math.max(0,r.total_count-rows.length)))hold("VARIABLE_PAGE");
   total=r.total_count;rows.push(...r.variables);if(rows.length===total)break;
  }
  if(rows.length!==total||rows.some(v=>typeof v?.name!=="string"||typeof v.value!=="string")||new Set(rows.map(v=>v.name)).size!==rows.length)hold("VARIABLE_SET");
  return new Map(rows.map(v=>[v.name,v.value]));
 };
 const guard=async()=>{
  const started=clock();if((await get("user"))?.login!==OWNER||(await get(ROOT+"/git/ref/heads/main"))?.object?.sha!==head)hold("OWNER_OR_MAIN");
  const repo=await variables(false),env=await variables(true);
  for(const [key,value] of Object.entries({P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head}))
   if(repo.get(key)!==value||env.has(key)&&env.get(key)!==value)hold("PAUSED_RUNTIME_PINS");
  for(const m of [repo,env])for(const key of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"])if(m.has(key)&&m.get(key)!=="false")hold("LEGACY_PAID_PARENT");
  if(env.has(CONDITIONAL_COMMITMENT_VARIABLE)||env.has(CONDITIONAL_APPROVAL_VARIABLE))hold("PROTECTED_ENVIRONMENT_SHADOW");
  if(clock()-started>60000)hold("STALE_GUARD");return {repo,observedAt:started,completedAt:clock()};
 };
 return {head,directory,gh:request,clock,get,guard,sleep,readOnly};
}
export async function conditionalOwnerRunHistory(c,workflow=CONDITIONAL_OWNER_WORKFLOW){
 const rows=[];let total;
 for(let page=1;page<=10;page++){
  const r=await c.get(ROOT+"/actions/workflows/"+workflow+"/runs?branch=main&head_sha="+c.head+"&per_page=100&page="+page);
  if(!COUNT(r?.total_count)||r.total_count>1000||total!==undefined&&r.total_count!==total||!Array.isArray(r.workflow_runs)||
   r.workflow_runs.length!==Math.min(100,Math.max(0,r.total_count-rows.length)))hold("RUN_HISTORY_PAGE");
  total=r.total_count;rows.push(...r.workflow_runs);if(rows.length===total)break;
 }
 if(rows.length!==total||rows.some(r=>!ID(r?.id)||r.head_sha!==c.head||r.head_branch!=="main"||r.path!==".github/workflows/"+workflow||![...ACTIVE,"completed"].includes(r.status))||new Set(rows.map(r=>r.id)).size!==rows.length)hold("RUN_HISTORY_SET");
 return rows;
}
export function validateConditionalOwnerRun(c,r,id,created,workflow=CONDITIONAL_OWNER_WORKFLOW,{hostedBot=false}={}){
 const actor=hostedBot?"github-actions[bot]":OWNER;
 if(!ID(r?.id)||r.id!==id||r.head_sha!==c.head||r.head_branch!=="main"||r.path!==".github/workflows/"+workflow||r.event!=="workflow_dispatch"||r.run_attempt!==1||
  r.actor?.login!==actor||r.triggering_actor?.login!==actor||![...ACTIVE,"completed"].includes(r.status)||utc(r.created_at)<Math.floor(utc(created)/1000)*1000||utc(r.created_at)>c.clock())hold("EXACT_RUN_IDENTITY");return r;
}
export async function runConditionalOwnerWorkflow(c,{key,inputs,job,steps,artifactName,artifactFile,validateReceipt,stopAt=Infinity,
 workflow=CONDITIONAL_OWNER_WORKFLOW,allowDispatch=true,waitForCompletion=true,allowedActiveRunIds=[],forbiddenPriorTitle,notBefore=-Infinity,freshUntil=Infinity,expectedRunId}){
 if(!/^[a-z0-9-]{3,140}$/.test(key)||typeof validateReceipt!=="function")hold("WORKFLOW_SCOPE");
 if(workflow==="phase6-nonpaid-source-day-prepare-publish.yml"){
  if(!exact(inputs,["confirm"])||inputs.confirm!=="VERIFY_STAGED_HOSTED_DAY8_CUSTODY_NO_PROVIDER"||job!=="protected-main-day8-staged-readiness"||artifactName!=="day8-hosted-readiness"||artifactFile!=="day8-hosted-readiness.json")hold("STAGED_READINESS_WORKFLOW_SCOPE");
 }else if(![CONDITIONAL_OWNER_WORKFLOW,"phase5-one-signed-future-post-v0083-main-manual.yml"].includes(workflow))hold("WORKFLOW_ALLOWLIST");
 if(c.readOnly&&(allowDispatch||waitForCompletion))hold("READ_ONLY_WORKFLOW_SCOPE");
 const intentPath=join(c.directory,key+"-intent.json"),ackPath=join(c.directory,key+"-ack.json"),scopeSha256=sha(JSON.stringify({head:c.head,workflow,inputs}));
 let intent=conditionalOwnerReadJson(intentPath),ack=conditionalOwnerReadJson(ackPath),dispatches=0;
 if(!intent&&ack)hold("ACK_WITHOUT_INTENT");
 if(intent&&(!exact(intent,["schema","headSha","scopeSha256","createdAtUtc","dispatchAttempted","automaticRetry"])||intent.schema!=="v39.phase5b.conditional-owner-intent.v1"||
  intent.headSha!==c.head||intent.scopeSha256!==scopeSha256||intent.dispatchAttempted!==true||intent.automaticRetry!==false||utc(intent.createdAtUtc)>c.clock()))hold("INTENT_SCOPE");
 if(ack&&(!exact(ack,["schema","headSha","scopeSha256","runId"])||ack.schema!=="v39.phase5b.conditional-owner-ack.v1"||ack.headSha!==c.head||ack.scopeSha256!==scopeSha256||!ID(ack.runId)))hold("ACK_SCOPE");
 if(expectedRunId!==undefined&&(!ID(expectedRunId)||!intent||!ack||ack.runId!==expectedRunId))hold("EXPECTED_RUN_ACK_REQUIRED");
 await c.guard();
 if(intent&&!ack)return {status:"WORKFLOW_ACK_UNKNOWN_NO_REPLAY",workflowDispatches:0};
 if(!intent){
  if(!allowDispatch)return {status:"WORKFLOW_UNSUBMITTED_NO_DISPATCH",workflowDispatches:0};
  const started=c.clock(),history=await conditionalOwnerRunHistory(c,workflow);
  if(forbiddenPriorTitle&&history.some(r=>r.display_title===forbiddenPriorTitle))hold("EXISTING_ORIGINAL_CHILD_NO_REPLAY");
  if(history.some(r=>r.status!=="completed"&&!allowedActiveRunIds.includes(r.id)))return {status:"OTHER_PROTECTED_WORKFLOW_ACTIVE_NO_DISPATCH",workflowDispatches:0};
  await c.guard();if(c.clock()-started>60000||c.clock()>=stopAt||c.clock()<notBefore||c.clock()>=freshUntil)return {status:"WORKFLOW_WAIT_NO_DISPATCH",workflowDispatches:0};
  intent={schema:"v39.phase5b.conditional-owner-intent.v1",headSha:c.head,scopeSha256,createdAtUtc:new Date(c.clock()).toISOString(),dispatchAttempted:true,automaticRetry:false};
  conditionalOwnerDurableWrite(intentPath,intent);
  let reply;dispatches=1;
  if(c.clock()-started>60000||c.clock()>=freshUntil||c.clock()>=stopAt)hold("DISPATCH_FRESHNESS_INTENT_PRESERVED");
  try{reply=await c.gh(["api","--method","POST",ROOT+"/actions/workflows/"+workflow+"/dispatches","--input","-"],JSON.stringify({ref:"main",return_run_details:true,inputs}));}catch{return {status:"WORKFLOW_ACK_UNKNOWN_NO_REPLAY",workflowDispatches:dispatches};}
  const id=reply?.workflow_run_id;
  if(!ID(id)||history.some(r=>r.id===id)||reply.run_url!=="https://api.github.com/"+ROOT+"/actions/runs/"+id||reply.html_url!=="https://github.com/"+CONDITIONAL_OWNER_REPO+"/actions/runs/"+id)return {status:"WORKFLOW_ACK_UNKNOWN_NO_REPLAY",workflowDispatches:dispatches};
  ack={schema:"v39.phase5b.conditional-owner-ack.v1",headSha:c.head,scopeSha256,runId:id};
  try{conditionalOwnerDurableWrite(ackPath,ack);}catch{
   // A real workflow may already exist. Do not advance to publication or
   // POST peers on a lost custody acknowledgement or replay the request.
   return {status:"WORKFLOW_ACK_UNKNOWN_NO_REPLAY",workflowDispatches:dispatches};
  }
 }
 const id=ack.runId,polling=c.clock();let r;
 for(let n=0;n<=144;n++){
  if(c.clock()-polling>720000||c.clock()>=stopAt)return {status:"WORKFLOW_PENDING_NO_REPLAY",runId:id,workflowDispatches:dispatches};
  r=validateConditionalOwnerRun(c,await c.get(ROOT+"/actions/runs/"+id),id,intent.createdAtUtc,workflow);
  if(r.status==="completed")break;
  if(!waitForCompletion||n===144||c.clock()+5000>=stopAt)return {status:"WORKFLOW_PENDING_NO_REPLAY",runId:id,workflowDispatches:dispatches};
  await c.sleep(5000);
 }
 if(r.conclusion!=="success")return {status:"WORKFLOW_FAILED_NO_REPLAY",runId:id,workflowDispatches:dispatches,conclusion:r.conclusion};
 const observed=await observeConditionalOwnerWorkflow(c,{id,createdAtUtc:intent.createdAtUtc,workflow,job,steps,artifactName,artifactFile,validateReceipt,run:r});
 return {...observed,workflowDispatches:dispatches};
}

/** GET-only verification of an existing protected execution. This does not
 * reconstruct an intent, grant mutation authority, or claim fresh readiness.
 * Its caller must bind the exact known run and separately assess activation.
 */
export async function observeConditionalOwnerWorkflow(c,{id,createdAtUtc,workflow,job,steps,artifactName,artifactFile,validateReceipt,run,hostedBot=false}){
 const r=validateConditionalOwnerRun(c,run,id,createdAtUtc,workflow,{hostedBot});
 if(r.status!=="completed"||r.conclusion!=="success")hold("OBSERVED_RUN_NOT_SUCCESSFUL");
 const evidenceStarted=c.clock(),jobs=await c.get(ROOT+"/actions/runs/"+id+"/jobs?filter=all&per_page=100");
 if(!ID(jobs?.total_count)||jobs.total_count>5||!Array.isArray(jobs.jobs)||jobs.jobs.length!==jobs.total_count||new Set(jobs.jobs.map(x=>x?.id)).size!==jobs.total_count||
  jobs.jobs.some(x=>!ID(x?.id)||x.run_id!==id||x.head_sha!==c.head||x.run_attempt!==1||x.status!=="completed"))hold("ACTUAL_JOB_SET");
 const live=jobs.jobs.filter(x=>x.name===job);
 if(live.length!==1||live[0].conclusion!=="success"||jobs.jobs.some(x=>x.name!==job&&(x.conclusion!=="skipped"||x.steps!=null&&(!Array.isArray(x.steps)||x.steps.length))))hold("ACTUAL_JOB_RESULT");
 const j=live[0],a=utc(j.started_at),z=utc(j.completed_at);
 if(a<utc(r.created_at)||z<a||z>c.clock()||!Array.isArray(j.steps)||j.steps.length<steps.length||j.steps.length>30||
  j.steps.some(s=>!ID(s?.number)||s.status!=="completed"||!["success","skipped"].includes(s.conclusion))||new Set(j.steps.map(s=>s.number)).size!==j.steps.length)hold("ACTUAL_STEP_SET");
 for(const name of steps){
  const identity=workflow===CONDITIONAL_OWNER_WORKFLOW&&job==="verify-conditional-post-commission"?COMMISSION_STEP_IDENTITIES.find(x=>x.name===name):undefined;
  const s=j.steps.filter(x=>identity?identity.names.includes(x.name):x.name===name);
  if(s.length!==1||identity&&s[0].number!==identity.number||s[0].conclusion!=="success"||utc(s[0].started_at)<a||utc(s[0].completed_at)<utc(s[0].started_at)||utc(s[0].completed_at)>z)hold("ACTUAL_REQUIRED_STEP");
 }
 const ar=await c.get(ROOT+"/actions/runs/"+id+"/artifacts?per_page=100");
 if(ar?.total_count!==1||!Array.isArray(ar.artifacts)||ar.artifacts.length!==1)hold("ACTUAL_ARTIFACT_SET");
 const artifact=ar.artifacts[0];
 if(!ID(artifact?.id)||artifact.name!==artifactName||artifact.expired!==false||!ID(artifact.size_in_bytes)||artifact.size_in_bytes>131072||
  artifact.workflow_run?.id!==id||artifact.workflow_run.head_sha!==c.head||artifact.workflow_run.head_branch!=="main"||utc(artifact.created_at)<a||utc(artifact.created_at)>c.clock()||utc(artifact.expires_at)<=c.clock())hold("ACTUAL_ARTIFACT_IDENTITY");
 const bytes=await c.get(ROOT+"/actions/artifacts/"+artifact.id+"/zip");
 const receipt=readConditionalOwnerArtifactZip(bytes,artifactFile);validateReceipt(receipt,{head:c.head,runId:id,startedAt:a,completedAt:z,now:c.clock()});
 const final=validateConditionalOwnerRun(c,await c.get(ROOT+"/actions/runs/"+id),id,createdAtUtc,workflow,{hostedBot});
 if(final.status!=="completed"||final.conclusion!=="success")hold("FINAL_RUN_CHANGED");
 await c.guard();validateReceipt(receipt,{head:c.head,runId:id,startedAt:a,completedAt:z,now:c.clock()});
 if(c.clock()-evidenceStarted>60000)hold("STALE_COMPLETED_PROOF");
 return {status:"PROTECTED_WORKFLOW_ARTIFACT_VERIFIED",workflowDispatches:0,runId:id,protectedJobId:j.id,artifactId:artifact.id,receipt};
}
const COMMISSION_KEYS=["schema","status","repository","headSha","runId","runAttempt","observedAtUtc","policyCommitmentSha256","policyEffectiveUtc","policyExpiresUtc","reviewSha256","migrationSha256","providerCalls","databaseWrites","signaturesIssued","paidParentEnabled","physicalGateOutCertified"];
export function validateConditionalCommissionReceipt(x,proof,reviewSha,migrationSha,{allowHistoricalReadiness=false}={}){
 if(!exact(x,COMMISSION_KEYS)||x.schema!=="v39.phase5b.conditional-post-commission-readback.v1"||x.status!=="CONDITIONAL_POST_POLICY_AND_RESTRICTED_ACTORS_VERIFIED_NO_GO"||
  x.repository!==CONDITIONAL_OWNER_REPO||x.headSha!==proof.head||x.runId!==String(proof.runId)||x.runAttempt!==1||!HASH(x.policyCommitmentSha256)||
  x.reviewSha256!==reviewSha||x.migrationSha256!==migrationSha||x.providerCalls!==0||x.databaseWrites!==0||x.signaturesIssued!==0||x.paidParentEnabled!==false||x.physicalGateOutCertified!==false)hold("COMMISSION_RECEIPT_SCOPE");
 const at=utc(x.observedAtUtc);if(utc(x.policyEffectiveUtc)>=utc(x.policyExpiresUtc)||at>=utc(x.policyExpiresUtc))hold("COMMISSION_ORIGINAL_POLICY_INTERVAL");
 // Nonpaid commissioning may prove a future policy structurally ready.
 // Its exact original interval is preserved; actual paid actors still
 // enforce the effective clock independently before issuing any receipt.
 if(at<proof.startedAt||at>proof.completedAt+999||at>proof.now||!allowHistoricalReadiness&&proof.now-at>900000)hold("COMMISSION_READINESS_STALE");return x;
}
async function commissionConditionalPostOwner(head,directory,ports={},files={},successor){
 const c=createConditionalOwnerContext(head,directory,ports),review=files.reviewBytes??readFileSync(CONDITIONAL_REVIEW_PATH),sql=files.sqlBytes??readFileSync(CONDITIONAL_MIGRATION_PATH);
 if(!Buffer.isBuffer(review)||review.length<100||review.length>8192||!Buffer.isBuffer(sql)||sql.length<100||sql.length>32768)hold("REVIEWED_FILES");
 const initial=await c.guard(),mayReadHistorical=initial.repo.get(CONDITIONAL_APPROVAL_VARIABLE)==="1"&&HASH(initial.repo.get(CONDITIONAL_COMMITMENT_VARIABLE));
 for(const [path,bytes] of [[CONDITIONAL_REVIEW_PATH,review],[CONDITIONAL_MIGRATION_PATH,sql]])if((await c.get(ROOT+"/contents/"+path+"?ref="+head))?.sha!==blob(bytes))hold("EXACT_REVIEWED_FILE_BLOB");
 const verified=await runConditionalOwnerWorkflow(c,{key:"conditional-post-commission",inputs:{confirm:CONDITIONAL_COMMISSION_CONFIRM,expected_main_sha:head},
  job:"verify-conditional-post-commission",steps:CONDITIONAL_COMMISSION_STEPS,artifactName:"conditional-post-commission",artifactFile:"conditional-post-commission.json",
  validateReceipt:(x,p)=>{
   validateConditionalCommissionReceipt(x,p,sha(review),sha(sql),{allowHistoricalReadiness:mayReadHistorical});
   if(successor&&(x.runId===String(successor.predecessorRunId)||x.policyCommitmentSha256!==successor.policyCommitmentSha256||
    x.policyEffectiveUtc!==successor.policyEffectiveUtc||x.policyExpiresUtc!==successor.policyExpiresUtc||
    utc(x.observedAtUtc)<utc(successor.createdAtUtc)||utc(x.observedAtUtc)<=utc(successor.predecessorReadinessObservedAtUtc)))hold("FRESH_SUCCESSOR_RECEIPT_SCOPE");
  }});
 const base={schema:"v39.phase5b.conditional-post-commission-owner.v1",reviewedMainSha:head,workflowDispatches:verified.workflowDispatches,runId:verified.runId??null,
  providerCalls:0,databaseWrites:0,secretReads:0,secretWrites:0,paidParentEnabled:false,phase6PaidGo:false,scientificFamilyClosureGranted:false};
 if(verified.status!=="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED")return {...base,status:verified.status,variableWrites:0};
 const receipt=verified.receipt;let writes=0;
 if(c.clock()-utc(receipt.observedAtUtc)>900000){
  // An already-completed activation survives process restarts. The old
  // readiness receipt remains historical; it cannot authorize any write.
  const current=await c.guard();
  if(!mayReadHistorical||current.repo.get(CONDITIONAL_COMMITMENT_VARIABLE)!==receipt.policyCommitmentSha256||current.repo.get(CONDITIONAL_APPROVAL_VARIABLE)!=="1")hold("COMMISSION_READINESS_STALE");
  return {...base,status:"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO",variableWrites:0,policyCommitmentSha256:receipt.policyCommitmentSha256,
   actualReadinessObservedAtUtc:receipt.observedAtUtc,policyEffectiveUtc:receipt.policyEffectiveUtc,policyExpiresUtc:receipt.policyExpiresUtc,observedAtUtc:new Date(c.clock()).toISOString(),alreadyActivatedReadOnly:true,readinessReverified:false};
 }
 const values=()=>({[CONDITIONAL_COMMITMENT_VARIABLE]:receipt.policyCommitmentSha256,[CONDITIONAL_APPROVAL_VARIABLE]:"1"});
 const check=repo=>{
  const commitment=repo.get(CONDITIONAL_COMMITMENT_VARIABLE),approval=repo.get(CONDITIONAL_APPROVAL_VARIABLE);
  if(commitment!==undefined&&commitment!==receipt.policyCommitmentSha256||approval!==undefined&&!["0","1"].includes(approval)||approval==="1"&&commitment!==receipt.policyCommitmentSha256)hold("UNEXPECTED_PUBLIC_ACTIVATION");
  if(c.clock()-utc(receipt.observedAtUtc)>900000)hold("COMMISSION_READINESS_STALE");
 };
 for(const [key,value] of Object.entries(values())){
  const state=await c.guard();check(state.repo);
  const path=join(directory,"activate-"+key+"-intent.json"),prior=conditionalOwnerReadJson(path);
  if(prior&&(!exact(prior,["schema","headSha","runId","key","value","mutationAttempted","automaticRetry"])||prior.schema!=="v39.phase5b.conditional-public-variable-intent.v1"||
   prior.headSha!==head||prior.runId!==verified.runId||prior.key!==key||prior.value!==value||prior.mutationAttempted!==true||prior.automaticRetry!==false))hold("VARIABLE_INTENT_SCOPE");
  if(state.repo.get(key)===value)continue;
  if(prior)hold("VARIABLE_ACK_UNKNOWN_NO_REPLAY");
  conditionalOwnerDurableWrite(path,{schema:"v39.phase5b.conditional-public-variable-intent.v1",headSha:head,runId:verified.runId,key,value,mutationAttempted:true,automaticRetry:false});
  if(c.clock()-state.observedAt>60000)hold("VARIABLE_PREFLIGHT_STALE_INTENT_PRESERVED");
  if(c.clock()-utc(receipt.observedAtUtc)>900000)hold("COMMISSION_READINESS_STALE_INTENT_PRESERVED");
  const exists=state.repo.has(key);writes++;
  try{await c.gh(["api","--method",exists?"PATCH":"POST",ROOT+"/actions/variables"+(exists?"/"+key:""),"--input","-"],JSON.stringify({name:key,value}));}
  catch{return {...base,status:"VARIABLE_ACK_UNKNOWN_NO_REPLAY",variableWrites:writes,policyCommitmentSha256:receipt.policyCommitmentSha256};}
  const after=await c.guard();check(after.repo);if(after.repo.get(key)!==value)hold("VARIABLE_READBACK_UNVERIFIED_NO_REPLAY");
 }
 const final=await c.guard();check(final.repo);for(const [key,value] of Object.entries(values()))if(final.repo.get(key)!==value)hold("FINAL_ACTIVATION_READBACK");
 return {...base,status:"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO",variableWrites:writes,policyCommitmentSha256:receipt.policyCommitmentSha256,
  actualReadinessObservedAtUtc:receipt.observedAtUtc,policyEffectiveUtc:receipt.policyEffectiveUtc,policyExpiresUtc:receipt.policyExpiresUtc,observedAtUtc:new Date(c.clock()).toISOString(),alreadyActivatedReadOnly:writes===0,readinessReverified:true};
}
export async function runConditionalPostCommissionOwner(head,directory,ports={},files={}){
 return commissionConditionalPostOwner(head,directory,ports,files);
}
/** Audit an original acknowledged commissioning run while paid routes remain
 * paused. This path never creates a directory, journal, dispatch or variable.
 * A dated successful receipt is historical evidence, never activation or GO. */
export async function reconcileConditionalPostCommissionEvidence(head,directory,expectedRunId,ports={},files={}){
 if(!ID(expectedRunId))hold("RECONCILIATION_EXPECTED_RUN_ID");
 const c=createConditionalOwnerContext(head,directory,ports,{readOnly:true});
 if(!conditionalOwnerReadJson(join(directory,"conditional-post-commission-intent.json"))||!conditionalOwnerReadJson(join(directory,"conditional-post-commission-ack.json")))hold("RECONCILIATION_ORIGINAL_INTENT_AND_ACK_REQUIRED");
 const review=files.reviewBytes??readFileSync(new URL("../"+CONDITIONAL_REVIEW_PATH,import.meta.url)),sql=files.sqlBytes??readFileSync(new URL("../"+CONDITIONAL_MIGRATION_PATH,import.meta.url));
 if(!Buffer.isBuffer(review)||review.length<100||review.length>8192||!Buffer.isBuffer(sql)||sql.length<100||sql.length>32768)hold("REVIEWED_FILES");
 await c.guard();
 for(const [path,bytes] of [[CONDITIONAL_REVIEW_PATH,review],[CONDITIONAL_MIGRATION_PATH,sql]])if((await c.get(ROOT+"/contents/"+path+"?ref="+head))?.sha!==blob(bytes))hold("EXACT_REVIEWED_FILE_BLOB");
 const verified=await runConditionalOwnerWorkflow(c,{key:"conditional-post-commission",inputs:{confirm:CONDITIONAL_COMMISSION_CONFIRM,expected_main_sha:head},
  job:"verify-conditional-post-commission",steps:CONDITIONAL_COMMISSION_STEPS,artifactName:"conditional-post-commission",artifactFile:"conditional-post-commission.json",
  allowDispatch:false,waitForCompletion:false,expectedRunId,
  validateReceipt:(x,p)=>validateConditionalCommissionReceipt(x,p,sha(review),sha(sql),{allowHistoricalReadiness:true})});
 if(verified.status!=="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED")hold("RECONCILIATION_"+verified.status);
 const receipt=verified.receipt,current=await c.guard(),commitment=current.repo.get(CONDITIONAL_COMMITMENT_VARIABLE),approval=current.repo.get(CONDITIONAL_APPROVAL_VARIABLE);
 if(commitment!==undefined&&commitment!==receipt.policyCommitmentSha256||approval!==undefined&&!["0","1"].includes(approval)||approval==="1"&&commitment!==receipt.policyCommitmentSha256)hold("UNEXPECTED_PUBLIC_ACTIVATION");
 const currentActivationState=approval==="1"?"ACTIVE_PUBLIC_PINS":commitment!==undefined?"COMMITMENT_ONLY":approval==="0"?"INACTIVE":"ABSENT",now=c.clock();
 return {schema:"v39.phase5b.conditional-post-commission-reconciliation.v1",status:"CONDITIONAL_POST_COMMISSION_EVIDENCE_RECONCILED_NO_GO",mode:"READ_ONLY_HISTORICAL_RECONCILIATION",
  reviewedMainSha:head,runId:verified.runId,protectedJobId:verified.protectedJobId,artifactId:verified.artifactId,historicalEvidenceVerified:true,
  currentActivationState,currentPublicActivationVerified:currentActivationState==="ACTIVE_PUBLIC_PINS",currentPausedRuntimeVerified:true,
  policyCommitmentSha256:receipt.policyCommitmentSha256,reviewSha256:receipt.reviewSha256,migrationSha256:receipt.migrationSha256,
  actualReadinessObservedAtUtc:receipt.observedAtUtc,policyEffectiveUtc:receipt.policyEffectiveUtc,policyExpiresUtc:receipt.policyExpiresUtc,
  currentPolicyIntervalState:now<utc(receipt.policyEffectiveUtc)?"NOT_YET_EFFECTIVE":now<utc(receipt.policyExpiresUtc)?"EFFECTIVE":"EXPIRED",
  observedAtUtc:new Date(now).toISOString(),readOnly:true,readinessReverified:false,readinessFreshAtObservation:now-utc(receipt.observedAtUtc)<=900000,
  workflowDispatches:0,variableWrites:0,localFileWrites:0,providerCalls:0,databaseWrites:0,secretReads:0,secretWrites:0,signaturesIssued:0,
  paidParentEnabled:false,phase6PaidGo:false,scientificFamilyClosureGranted:false,physicalGateOutCertified:false};
}
/** Observe active public commissioning without recovering or creating owner
 * mutation journals. Does not attest current secret contents or fresh actors. */
export async function verifyActiveConditionalPostPolicy(head,directory,runId,ports={},files={},fencedReleaseHead,fencedRuntimeMain){
 if(!ID(runId))hold("ACTIVE_POLICY_RUN_ID");
 const c=createConditionalOwnerContext(head,directory,ports,{readOnly:true});
 const review=files.reviewBytes??readFileSync(CONDITIONAL_REVIEW_PATH),sql=files.sqlBytes??readFileSync(CONDITIONAL_MIGRATION_PATH);
 const before=await c.guard();
 const historicalHead=fencedReleaseHead===undefined?head:"b7ca27f81d85525a0f473b25859748b5b68ab854";
 const historicalRuntimeMain=fencedRuntimeMain??head;
 if(fencedReleaseHead!==undefined){
  if(!HEAD(fencedReleaseHead)||!HEAD(historicalRuntimeMain)||head===historicalHead||runId!==46200740736)hold("FENCED_ACTIVE_POLICY_SCOPE");
  const p=await c.get(ROOT+"/pulls/987"),m=await c.get(ROOT+"/git/commits/"+historicalRuntimeMain),candidate=await c.get(ROOT+"/git/commits/"+fencedReleaseHead);
  if(p?.number!==987||p.merged!==true||p.state!=="closed"||p.head?.sha!==fencedReleaseHead||p.head?.repo?.full_name!==CONDITIONAL_OWNER_REPO||p.base?.ref!=="main"||p.base?.repo?.full_name!==CONDITIONAL_OWNER_REPO||p.merge_commit_sha!==historicalRuntimeMain||m?.sha!==historicalRuntimeMain||candidate?.sha!==fencedReleaseHead||!HEAD(m.tree?.sha)||m.tree.sha!==candidate.tree?.sha||m.parents?.length!==2||m.parents[0].sha!==historicalHead||m.parents[1].sha!==fencedReleaseHead)hold("FENCED_ACTIVE_POLICY_RELEASE");
  if(historicalRuntimeMain!==head){
   // This specific owner-only successor retains the exact historical worker and policy.
   // Both changed workflow bytes are the reviewed offline-only CI repairs; no
   // other workflow or executable worker/migration/build input is admitted.
   const successorBase="3fa7ace6ceed8711edf2becb3f4506d1dad684e4";
   const successor=await c.get(ROOT+"/pulls/989"),current=await c.get(ROOT+"/git/commits/"+head);
   if(historicalRuntimeMain!=="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027"||successor?.number!==989||successor.state!=="closed"||successor.merged!==true||successor.merge_commit_sha!==head||!HEAD(successor.head?.sha)||successor.head?.repo?.full_name!==CONDITIONAL_OWNER_REPO||successor.base?.ref!=="main"||successor.base?.repo?.full_name!==CONDITIONAL_OWNER_REPO||current?.sha!==head||current.parents?.length!==2||current.parents[0].sha!==successorBase||current.parents[1].sha!==successor.head.sha||!HEAD(current.tree?.sha))hold("FENCED_ACTIVE_POLICY_SUCCESSOR_RELEASE");
   const reviewed=await c.get(ROOT+"/git/commits/"+successor.head.sha);
   if(reviewed?.sha!==successor.head.sha||reviewed.tree?.sha!==current.tree.sha)hold("FENCED_ACTIVE_POLICY_SUCCESSOR_RELEASE");
   const compare=await c.get(ROOT+"/compare/"+historicalRuntimeMain+"..."+head);
   const allowed=new Set([".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml","data-collection/phase5b/SCIENTIFIC_RECOVERY_GOAL.md","data-collection/phase5b/checkpoints/2026-11-30_F007_READONLY_CUSTODY_RECONCILIATION.md","data-collection/phase5b/closure-matrix.json","data-collection/phase5b/owner/2026-11-30_f007_custody_reconcile_readonly.sh","data-collection/phase6/RECOVERY_REGISTER.md","scripts/v39_phase5b_build_identity_candidate_guard.sh","scripts/v39_phase5b_conditional_post_commission_owner.mjs","scripts/v39_phase5b_prewindow_fence_owner.mjs","scripts/v39_phase5b_production_completion_986_owner.mjs","scripts/v39_phase5b_scientific_pause_owner.sh","scripts/v39_phase5b_source_only_successor_owner.sh","tests/phase5b_callback_worker_scope_v39.test.mjs","tests/phase5b_conditional_post_commission_owner_v39.test.mjs","tests/phase5b_cutover_quiet_v39.test.mjs","tests/phase5b_prewindow_fence_owner_v39.test.mjs","tests/phase5b_production_completion_986_owner_v39.test.mjs","tests/phase5b_production_successor_owner_v39.test.mjs","tests/phase5b_scientific_pause_owner_v39.test.mjs"]);
   const offlineCI=Object.freeze({".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml":"73452bd1e7ccb76e63e8ace8e8ec288eadc5fe91",".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml":"b22dda79fa877d1cdb2dd5b2f6239f5cfcfafcae"});
   if(compare?.status!=="ahead"||compare.merge_base_commit?.sha!==historicalRuntimeMain||!Array.isArray(compare.files)||compare.files.length===0||compare.files.length>allowed.size||
     new Set(compare.files.map(f=>f?.filename)).size!==compare.files.length||
     compare.files.some(f=>!allowed.has(f?.filename)||!["added","modified"].includes(f.status)||
      (Object.hasOwn(offlineCI,f.filename)&&(f.status!=="modified"||f.sha!==offlineCI[f.filename])))||
     Object.keys(offlineCI).some(path=>!compare.files.some(f=>f.filename===path)))hold("FENCED_ACTIVE_POLICY_SUCCESSOR_SCOPE");
  }
 }
 for(const [path,bytes] of [[CONDITIONAL_REVIEW_PATH,review],[CONDITIONAL_MIGRATION_PATH,sql]])for(const ref of new Set([head,historicalHead]))
  if(!Buffer.isBuffer(bytes)||(await c.get(ROOT+"/contents/"+path+"?ref="+ref))?.sha!==blob(bytes))hold("EXACT_REVIEWED_FILE_BLOB");
 const run=await c.get(ROOT+"/actions/runs/"+runId);
 // Historical run identity only; c.guard remains bound to the current paused main.
 const verified=await observeConditionalOwnerWorkflow({...c,head:historicalHead},{id:runId,createdAtUtc:run?.created_at,workflow:CONDITIONAL_OWNER_WORKFLOW,
  job:"verify-conditional-post-commission",steps:CONDITIONAL_COMMISSION_STEPS,artifactName:"conditional-post-commission",artifactFile:"conditional-post-commission.json",run,
  validateReceipt:(x,proof)=>validateConditionalCommissionReceipt(x,proof,sha(review),sha(sql),{allowHistoricalReadiness:true})});
 const receipt=verified.receipt,after=await c.guard(),at=c.clock();
 for(const snapshot of [before,after])if(snapshot.repo.get(CONDITIONAL_APPROVAL_VARIABLE)!=="1"||snapshot.repo.get(CONDITIONAL_COMMITMENT_VARIABLE)!==receipt.policyCommitmentSha256)hold("ACTIVE_POLICY_PUBLIC_BINDING");
 if(at<utc(receipt.policyEffectiveUtc)||at>=utc(receipt.policyExpiresUtc))hold("ACTIVE_POLICY_ORIGINAL_INTERVAL");
 return {schema:"v39.phase5b.active-conditional-policy-readback.v1",status:"ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO",
  reviewedMainSha:head,...(fencedReleaseHead===undefined?{}:{historicalMainSha:historicalHead,historicalRuntimeMainSha:historicalRuntimeMain,reviewedReleaseHeadSha:fencedReleaseHead}),runId,protectedJobId:verified.protectedJobId,artifactId:verified.artifactId,
  policyCommitmentSha256:receipt.policyCommitmentSha256,policyEffectiveUtc:receipt.policyEffectiveUtc,policyExpiresUtc:receipt.policyExpiresUtc,
  actualReadinessObservedAtUtc:receipt.observedAtUtc,observedAtUtc:new Date(at).toISOString(),readinessReverified:false,
  workflowDispatches:0,variableWrites:0,localFileWrites:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
}
/** I156/T153: one explicitly authorized fresh NONPAID successor to the
 * successful, stale, never-activated original. Its deterministic sibling
 * directory is the sole dispatch journal; choosing a new directory cannot
 * turn an unknown ACK into permission to send another request. */
export async function runFreshConditionalPostCommissionOwner({head,predecessorDirectory,pausedAuditReceipt,successorDirectory},ports={},files={}){
 const anchor=CONDITIONAL_FRESH_COMMISSION_PREDECESSOR;
 if(head!==anchor.head||typeof predecessorDirectory!=="string"||resolve(predecessorDirectory)!==predecessorDirectory||
  predecessorDirectory.includes("\0")||predecessorDirectory!==join(dirname(predecessorDirectory),"commission"))hold("FRESH_PREDECESSOR_SCOPE");
 const directory=join(dirname(predecessorDirectory),"commission-fresh-"+anchor.runId);
 if(successorDirectory!==undefined&&successorDirectory!==directory)hold("FRESH_SUCCESSOR_DIRECTORY");
 conditionalOwnerPrivateDirectory(dirname(predecessorDirectory),{create:false});conditionalOwnerPrivateDirectory(predecessorDirectory,{create:false});
 if(realpathSync(predecessorDirectory)!==predecessorDirectory)hold("FRESH_PREDECESSOR_DIRECTORY");
 const c=createConditionalOwnerContext(head,predecessorDirectory,ports,{readOnly:true}),audit=pausedAuditReceipt,historical=audit?.historicalCommission;
 const pausedKeys=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"],legacyKeys=["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"];
 if(!audit||JSON.stringify(audit).length>32768||audit.schema!=="v39.phase5b.paused-production-audit-owner.v1"||audit.status!=="PAUSED_PRODUCTION_AUDIT_COMPLETE_NO_GO"||
  audit.mode!=="AUDIT_PAUSED_986_NO_PAID_NO_ACTIVATION"||audit.actualMainSha!==head||audit.relayMainSha!==anchor.relayMainSha||
  audit.paidPauseVerified!==true||audit.protectedRetentionAndRuntimePinsVerified!==true||audit.currentScientificReadinessCertified!==false||
  audit.priorReceiptDirectoryReadOnly!==true||audit.phase6PaidGo!==false||audit.automaticRetry!==false||audit.automaticResume!==false||
  audit.physicalGateOutCertified!==false||!Array.isArray(audit.scientificFamiliesClosed)||audit.scientificFamiliesClosed.length!==0||
  ["alreadyCompletedReleaseOperationsRepeated","migrationsAttempted","githubDispatches","cancelledRuns","providerCalls","databaseReads","databaseWrites","conditionalActivationWrites","priorReceiptsDeleted","paidWindowWaits"].some(k=>audit[k]!==0)||
  audit.actualRouteFlags?.protectedEnvironment!=="phase6-protected-runtime"||
  pausedKeys.some(k=>audit.actualRouteFlags.repository?.[k]!=="false"||![null,"false"].includes(audit.actualRouteFlags.protectedOverrides?.[k]))||
  legacyKeys.some(k=>![null,"false"].includes(audit.actualRouteFlags.repository?.[k])||![null,"false"].includes(audit.actualRouteFlags.protectedOverrides?.[k]))||
  audit.activeSnapshot?.drainState!=="QUIESCENT"||!Array.isArray(audit.activeSnapshot.active)||audit.activeSnapshot.active.length!==0||audit.activeSnapshot.snapshotOnly!==true||
  historical?.schema!=="v39.phase5b.conditional-post-commission-reconciliation.v1"||historical.status!=="CONDITIONAL_POST_COMMISSION_EVIDENCE_RECONCILED_NO_GO"||
  historical.mode!=="READ_ONLY_HISTORICAL_RECONCILIATION"||historical.historicalEvidenceVerified!==true||historical.readOnly!==true||
  historical.currentActivationState!=="ABSENT"||historical.currentPublicActivationVerified!==false||historical.currentPausedRuntimeVerified!==true||
  historical.readinessReverified!==false||historical.phase6PaidGo!==false||historical.scientificFamilyClosureGranted!==false||
  ["workflowDispatches","variableWrites","localFileWrites","providerCalls","databaseWrites","secretReads","secretWrites","signaturesIssued"].some(k=>historical[k]!==0))hold("FRESH_PAUSED_AUDIT_SCOPE");
 if(utc(audit.startedAtUtc)>utc(audit.observedAtUtc)||utc(audit.observedAtUtc)>c.clock()||
  utc(audit.activeSnapshot.observedAtUtc)>utc(audit.observedAtUtc)||utc(historical.observedAtUtc)>utc(audit.observedAtUtc)||
  utc(historical.actualReadinessObservedAtUtc)>utc(historical.observedAtUtc))hold("FRESH_PAUSED_AUDIT_CLOCK");
 for(const key of [CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE])
  if(conditionalOwnerReadJson(join(predecessorDirectory,"activate-"+key+"-intent.json")))hold("FRESH_PREDECESSOR_ACTIVATION_INTENT_NO_REPLAY");
 const exactFiles={reviewBytes:files.reviewBytes??readFileSync(new URL("../"+CONDITIONAL_REVIEW_PATH,import.meta.url)),
  sqlBytes:files.sqlBytes??readFileSync(new URL("../"+CONDITIONAL_MIGRATION_PATH,import.meta.url))};
 const predecessor=await reconcileConditionalPostCommissionEvidence(head,predecessorDirectory,anchor.runId,{...ports,gh:c.gh,now:c.clock},exactFiles);
 const identityKeys=["reviewedMainSha","runId","protectedJobId","artifactId","policyCommitmentSha256","reviewSha256","migrationSha256","actualReadinessObservedAtUtc","policyEffectiveUtc","policyExpiresUtc"];
 if(predecessor.protectedJobId!==anchor.protectedJobId||predecessor.artifactId!==anchor.artifactId||identityKeys.some(k=>historical[k]!==predecessor[k]))hold("FRESH_PREDECESSOR_EVIDENCE_CHANGED");
 const originalDigests=()=>Object.fromEntries(["intent","ack"].map(kind=>[kind,sha(readFileSync(join(predecessorDirectory,"conditional-post-commission-"+kind+".json")))]));
 const originals=originalDigests(),binding={schema:"v39.phase5b.fresh-conditional-post-commission-scope.v1",headSha:head,
  predecessorRunId:anchor.runId,predecessorProtectedJobId:anchor.protectedJobId,predecessorArtifactId:anchor.artifactId,
  predecessorIntentSha256:originals.intent,predecessorAckSha256:originals.ack,predecessorReadinessObservedAtUtc:predecessor.actualReadinessObservedAtUtc,
  policyCommitmentSha256:predecessor.policyCommitmentSha256,policyEffectiveUtc:predecessor.policyEffectiveUtc,policyExpiresUtc:predecessor.policyExpiresUtc,
  reviewSha256:predecessor.reviewSha256,migrationSha256:predecessor.migrationSha256,pausedAuditReceiptSha256:sha(JSON.stringify(audit)),
  maximumWorkflowDispatches:1,maximumPublicVariableWrites:2,automaticRetry:false};
 const scopePath=join(directory,"fresh-commission-successor-scope.json");let scope=null;
 if(existsSync(directory)){
  conditionalOwnerPrivateDirectory(directory,{create:false});if(realpathSync(directory)!==directory)hold("FRESH_SUCCESSOR_DIRECTORY");
  scope=conditionalOwnerReadJson(scopePath);
  if(!scope&&readdirSync(directory).length!==0)hold("FRESH_SUCCESSOR_UNBOUND_NO_REPLAY");
 }
 if(scope){
  if(!exact(scope,[...Object.keys(binding),"createdAtUtc"])||Object.keys(binding).some(k=>scope[k]!==binding[k])||
   utc(scope.createdAtUtc)<utc(audit.observedAtUtc)||utc(scope.createdAtUtc)>c.clock())hold("FRESH_SUCCESSOR_SCOPE_CHANGED");
 }else{
  if(predecessor.currentActivationState!=="ABSENT"||c.clock()>=utc(predecessor.policyExpiresUtc))hold("FRESH_PREDECESSOR_NOT_UNACTIVATED");
  if(!existsSync(directory))mkdirSync(directory,{mode:0o700});conditionalOwnerPrivateDirectory(directory,{create:false});
  scope={...binding,createdAtUtc:new Date(c.clock()).toISOString()};conditionalOwnerDurableWrite(scopePath,scope);
 }
 // A prior successful or partial activation belongs to this exact successor,
 // never to a different caller's public values or to the stale original.
 if(predecessor.currentActivationState!=="ABSENT"){
  const ack=conditionalOwnerReadJson(join(directory,"conditional-post-commission-ack.json"));
  if(!ID(ack?.runId)||ack.runId===anchor.runId||!["COMMITMENT_ONLY","ACTIVE_PUBLIC_PINS"].includes(predecessor.currentActivationState))hold("FRESH_ACTIVATION_CUSTODY");
  const keys=predecessor.currentActivationState==="ACTIVE_PUBLIC_PINS"?[CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE]:[CONDITIONAL_COMMITMENT_VARIABLE];
  for(const key of keys){const x=conditionalOwnerReadJson(join(directory,"activate-"+key+"-intent.json"));
   if(!exact(x,["schema","headSha","runId","key","value","mutationAttempted","automaticRetry"])||x.schema!=="v39.phase5b.conditional-public-variable-intent.v1"||
    x.headSha!==head||x.runId!==ack.runId||x.key!==key||x.value!==(key===CONDITIONAL_COMMITMENT_VARIABLE?predecessor.policyCommitmentSha256:"1")||
    x.mutationAttempted!==true||x.automaticRetry!==false)hold("FRESH_ACTIVATION_CUSTODY");
  }
 }
 const result=await commissionConditionalPostOwner(head,directory,{...ports,now:c.clock},exactFiles,scope);
 const after=originalDigests();if(after.intent!==originals.intent||after.ack!==originals.ack)hold("FRESH_PREDECESSOR_JOURNAL_CHANGED");
 return {...result,commissioningMode:"FRESH_SUCCESSOR_FROM_VERIFIED_PAUSED_PREDECESSOR",predecessorRunId:anchor.runId,
  predecessorReadinessObservedAtUtc:predecessor.actualReadinessObservedAtUtc,predecessorEvidenceVerified:true,
  successorScopeSha256:sha(JSON.stringify(scope)),pausedAuditReceiptSha256:binding.pausedAuditReceiptSha256,
  maximumReadinessDispatches:1,originalPolicyIntervalPreserved:result.status==="CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO",predecessorJournalWrites:0,automaticRetry:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const fencedActiveReadOnly=process.argv[2]==="--verify-fenced-active-read-only",activeReadOnly=fencedActiveReadOnly||process.argv[2]==="--verify-active-read-only",readOnly=process.argv[2]==="--reconcile-read-only",fresh=process.argv[2]==="--fresh-after-paused-audit";let out;
  if(activeReadOnly){if(process.argv.length!==(fencedActiveReadOnly?(process.argv[7]===undefined?7:8):6)||!ID(Number(process.argv[5]))||String(Number(process.argv[5]))!==process.argv[5])hold("ACTIVE_POLICY_ARGUMENTS");
   out=await verifyActiveConditionalPostPolicy(process.argv[3],process.argv[4],Number(process.argv[5]),{gh:conditionalOwnerGh()},{},fencedActiveReadOnly?process.argv[6]:undefined,fencedActiveReadOnly?process.argv[7]:undefined);
  }else if(readOnly){if(process.argv.length!==6||!ID(Number(process.argv[5]))||String(Number(process.argv[5]))!==process.argv[5])hold("RECONCILIATION_ARGUMENTS");
   out=await reconcileConditionalPostCommissionEvidence(process.argv[3],process.argv[4],Number(process.argv[5]),{gh:conditionalOwnerGh()});
  }else if(fresh){if(process.argv.length!==6||resolve(process.argv[5])!==process.argv[5])hold("FRESH_ARGUMENTS");
   out=await runFreshConditionalPostCommissionOwner({head:process.argv[3],predecessorDirectory:process.argv[4],pausedAuditReceipt:conditionalOwnerReadJson(process.argv[5])},{gh:conditionalOwnerGh()});
  }else{if(process.argv.length!==4)hold("ARGUMENTS");out=await runConditionalPostCommissionOwner(process.argv[2],process.argv[3],{gh:conditionalOwnerGh()});}
  console.log(JSON.stringify(out));
  if(out.status!==(activeReadOnly?"ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO":readOnly?"CONDITIONAL_POST_COMMISSION_EVIDENCE_RECONCILED_NO_GO":"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO"))process.exitCode=2;
 }catch(e){console.error(/^HOLD_P5B_CONDITIONAL_POST_OWNER_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_CONDITIONAL_POST_OWNER_REDACTED_NO_REPLAY");process.exitCode=2;}
}
