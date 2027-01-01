// S105: primary *intent-only* cycle scheduler for an existing long-lived
// runtime. Existing isolated external Cron is the independent backup.
// DISARMED by default. No provider, DB, role grants, signer, rights or paid GO.
// Only protected GitHub children can admit original signed physical work.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {readFileSync,openSync,writeSync,fsyncSync,closeSync,lstatSync,realpathSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,join,isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {auditCycleOneFromRepo} from "./uv022-cycle-plan-audit.mjs";
const BRANCH=RELEASE_BRANCH;
import {registeredUv022ManualDispatchPath,UV022_INERT_MAIN_APPROVAL_INPUT} from "./uv022-branch-workflow-identity.mjs";
const WORKFLOW=registeredUv022ManualDispatchPath();
const REFROOT="https://api.github.com/repos/HKcode22/ReplitTranvr";
const CONFIRM="UV022_BRANCH_ONE_WAKE_NO_PROVIDER";
const SHA=/^[a-f0-9]{40}$/;
const fail=s=>{throw Error("UV022_AUTOMATIC_INTENT_"+s)};
const frozen=(x)=>Object.freeze(x);
const header=token=>({
 Authorization:"Bearer "+token,Accept:"application/vnd.github+json",
 "X-GitHub-Api-Version":"2022-11-28"
});
const slotId=x=>createHash("sha256").update(x).digest("hex").slice(0,16);
export function deriveCycleOneWakeSlots(audit,read,leadMs=600000){
 if(audit?.status!=="CYCLE1_FROZEN_SCHEDULE_BYTES_MATCH_REFERENCE_ONLY"||
    audit.parentDays!==31||!Array.isArray(audit.days)||audit.days.length!==31||
    typeof read!=="function"||!Number.isSafeInteger(leadMs)||leadMs<0||leadMs>900000)
  fail("PLAN_NOT_VERIFIED");
 const map=new Map();
 for(let day=1;day<=31;day++){
  const plan=JSON.parse(read("phase6-source-day-"+String(day).padStart(2,"0")+".json"));
  if(plan.runDayIndex!==day||!Array.isArray(plan.templates)||
     plan.templates.length!==audit.days[day-1].templateCount)fail("PLAN_DRIFT");
  for(const t of plan.templates){
   const at=Date.parse(t.scheduledRequestUtc);
   if(!Number.isFinite(at))fail("CLOCK");
   // PREPARE and PRE are nonpaid. SOURCE has its own signed due/STOP.
   // One intent opportunity per actual distinct originally planned instant,
   // plus an early wake for PREPARE. No invented Cycle 2 dates.
   for(const [type,ms] of [["EARLY",at-leadMs],["DUE",at]]){
    if(!Number.isSafeInteger(ms)||ms<=0)fail("CLOCK_BOUNDS");
    const id=type+":"+String(ms);
    if(!map.has(id))map.set(id,frozen({id:slotId(id),type,atMs:ms,utc:new Date(ms).toISOString()}));
   }
  }
 }
 return frozen([...map.values()].sort((a,b)=>a.atMs-b.atMs||a.type.localeCompare(b.type)));
}
export function decideWake(slots,nowMs,lastAttemptIds=new Set(),maxLatenessMs=120000){
 if(!Array.isArray(slots)||!Number.isSafeInteger(nowMs)||
    !Number.isSafeInteger(maxLatenessMs)||maxLatenessMs<0||maxLatenessMs>240000||
    !(lastAttemptIds instanceof Set))fail("SELECTOR");
 // Missed original windows are not replayed. No catch-up from elapsed slot.
 const candidates=slots.filter(s=>s.atMs<=nowMs&&nowMs-s.atMs<=maxLatenessMs&&
  !lastAttemptIds.has(s.id));
 return candidates.length?candidates.at(-1):null;
}
// Fail immediately on unconfigured/insecure persistent runtime, even when
// there is no eligible physical wake yet. Never give a false "running" state.
export function verifyDurableIntentDirectory(directory){
 if(typeof directory!=="string"||!isAbsolute(directory)||resolve(directory)!==directory)
  fail("DURABLE_LEDGER_INVALID_PATH");
 let d;
 try{d=lstatSync(directory)}
 catch{fail("DURABLE_LEDGER_UNAVAILABLE")}
 if(!d.isDirectory()||d.isSymbolicLink()||
    (typeof process.getuid==="function"&&d.uid!==process.getuid())||
    (d.mode&0o077)!==0||realpathSync(directory)!==directory)
  fail("DURABLE_LEDGER_INSECURE");
 return true;
}
// S114: persistent owner-private atomic intent claim, NOT paid custody.
// A process restart or second local instance MUST NOT redispatch a slot.
// Existing restricted SQL one-use reservation is still the only paid barrier.
// The directory MUST already exist on persistent storage, mode 0700,
// owned by the running user and not a symlink. Fail STOP-closed otherwise.
export function claimDurableWakeSlot({directory,code,slot,nowMs=Date.now()}) {
 if(typeof directory!=="string"||!isAbsolute(directory)||resolve(directory)!==directory||
    !SHA.test(code??"")||!slot||!/^[0-9a-f]{16}$/.test(slot.id??"")||
    !["EARLY","DUE"].includes(slot.type)||!Number.isSafeInteger(slot.atMs)||
    new Date(slot.atMs).toISOString()!==slot.utc||
    !Number.isSafeInteger(nowMs)||nowMs<slot.atMs||nowMs-slot.atMs>120000)
  fail("DURABLE_CLAIM_INVALID");
 let d;
 try{d=lstatSync(directory)}
 catch{fail("DURABLE_LEDGER_UNAVAILABLE")}
 if(!d.isDirectory()||d.isSymbolicLink()||
    (typeof process.getuid==="function"&&d.uid!==process.getuid())||
    (d.mode&0o077)!==0||realpathSync(directory)!==directory)
  fail("DURABLE_LEDGER_INSECURE");
 const filename=createHash("sha256").update("UV022_C1_INTENT:"+slot.id).digest("hex")+".json";
 const file=join(directory,filename);
 const marker={status:"INTENT_ATTEMPT_RECORDED_BEFORE_GITHUB_NETWORK",
  branch:BRANCH,code,slotId:slot.id,slotUtc:slot.utc,slotType:slot.type,
  paidGo:false,providerCalls:0,databaseWrites:0};
 let fd=null;
 try{
  // Slot ID, not release SHA, is the marker key. Updated executable code
  // must not redispatch a previously attempted ORIGINAL signed physical slot.
  // O_EXCL is atomic on the existing host filesystem, before network I/O.
  // Ambiguous GitHub dispatch results never delete or retry this marker.
  fd=openSync(file,"wx",0o600);
  writeSync(fd,JSON.stringify(marker)+"\n");
  fsyncSync(fd);
  return true;
 }catch(e){
  if(e?.code!=="EEXIST")fail("DURABLE_CLAIM_IO_REFUSED");
  let prior,meta;
  try{meta=lstatSync(file);prior=JSON.parse(readFileSync(file,"utf8"))}
  catch{fail("DURABLE_PRIOR_UNVERIFIED")}
  if(!meta.isFile()||meta.isSymbolicLink()||
     (typeof process.getuid==="function"&&meta.uid!==process.getuid())||
     (meta.mode&0o077)!==0||
     Object.keys(marker).length!==Object.keys(prior).length||
     Object.entries(marker).some(([k,v])=>k==="code"?!SHA.test(prior[k]??""):prior[k]!==v))
   fail("DURABLE_PRIOR_UNVERIFIED");
  return false;
 }finally{if(fd!==null)closeSync(fd)}
}

export async function verifyApprovedIntentHead({code,token,fetcher=fetch}){
 if(!SHA.test(code??"")||typeof token!=="string"||token.length<30||
    typeof fetcher!=="function")fail("AUTH_CONFIGURATION");
 let head;
 try{
  const r=await fetcher(REFROOT+"/git/ref/heads/"+BRANCH,{
   method:"GET",headers:header(token),redirect:"error",signal:AbortSignal.timeout(12000)});
  head=r.ok?(await r.json())?.object?.sha:null;
 }catch{fail("BRANCH_HEAD_UNAVAILABLE")}
 if(head!==code)fail("BRANCH_SHA_DRIFT");
 return head;
}

export async function sendApprovedIntentOnce({code,token,fetcher=fetch}){
 await verifyApprovedIntentHead({code,token,fetcher});
 let response;
 try{
  response=await fetcher(REFROOT+"/actions/workflows/"+WORKFLOW+"/dispatches",{
   method:"POST",headers:{...header(token),"Content-Type":"application/json"},
   redirect:"error",signal:AbortSignal.timeout(12000),
   body:JSON.stringify({ref:BRANCH,return_run_details:true,inputs:{confirm:CONFIRM,approved_main_sha:UV022_INERT_MAIN_APPROVAL_INPUT}})});
 }catch{fail("DISPATCH_ACK_UNKNOWN_NO_RETRY")}
 if(!response.ok)fail("DISPATCH_HTTP_"+response.status);
 // Even 2xx is merely a dispatch ACK, never custody or paid evidence.
 let data=null;try{data=await response.json()}catch{}
 const id=data?.workflow_run_id;
 return frozen({status:"ROOT_INTENT_ACK_NOT_CHILD_EXECUTION_NOT_PAID",
  runId:Number.isSafeInteger(id)&&id>0?id:null,
  branch:BRANCH,code,paidGo:false,providerCalls:0,databaseWrites:0});
}
export async function runCycleOnePrimary({env=process.env,fetcher=fetch,now=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),emit=line=>console.log(line)}={}){
 if(env.UV022_AUTO_INTENTS_ARMED!=="1"||env.UV022_AUTO_APPROVED_BRANCH_SHA===undefined)
  fail("STOP_DEFAULT");
 const code=env.UV022_AUTO_APPROVED_BRANCH_SHA,token=env.UV022_AUTO_ACTIONS_TOKEN;
 const ledgerDir=env.UV022_AUTO_INTENT_LEDGER_DIR;
 if(!SHA.test(code??"")||typeof token!=="string"||token.length<30||
    typeof ledgerDir!=="string"||!isAbsolute(ledgerDir))fail("MISSING_PINNED_AUTH");
 verifyDurableIntentDirectory(ledgerDir);
 const audit=auditCycleOneFromRepo();
 const root=new URL("../config/phase6b/cycle-01/",import.meta.url);
 const slots=deriveCycleOneWakeSlots(audit,name=>readFileSync(new URL(name,root),"utf8"));
 // Verify the real remote ref even when there is no imminent physical slot.
 // A stale process cannot advertise liveness or claim any slot at startup.
 await verifyApprovedIntentHead({code,token,fetcher});
 const started=now();
 if(!Number.isSafeInteger(started))fail("CLOCK");
 const report=(status,t)=>emit(JSON.stringify({status,branch:BRANCH,code,
  observedUtc:new Date(t).toISOString(),
  nextScheduledWakeUtc:slots.find(s=>s.atMs>t)?.utc??null,
  paidGo:false,providerCalls:0,databaseWrites:0}));
 report("PRIMARY_CYCLE1_STARTUP_PIN_VERIFIED_NOT_PAID",started);
 let nextHeartbeat=started+300000;
 const done=new Set();
 let stop=false;
 const handle=()=>{stop=true};
 process.once("SIGINT",handle);process.once("SIGTERM",handle);
 try{
  while(!stop){
   const t=now();
   if(!Number.isSafeInteger(t))fail("CLOCK");
   // The existing primary process must expose bounded, truthful heartbeat
   // evidence during long idle gaps; stop on remote pin drift, never replay.
   if(t>slots.at(-1).atMs+240000)break;
   if(t>=nextHeartbeat){
    await verifyApprovedIntentHead({code,token,fetcher});
    report("PRIMARY_CYCLE1_HEARTBEAT_PIN_VERIFIED_NOT_PAID",t);
    nextHeartbeat=t+300000;
   }
   const task=decideWake(slots,t,done);
   if(task){
    // The attempt is recorded before network I/O. An ambiguous GH result
    // cannot trigger a second request for this moment in this process.
    done.add(task.id);
    const first=claimDurableWakeSlot({directory:ledgerDir,code,slot:task,nowMs:t});
    if(first){
     const response=await sendApprovedIntentOnce({code,token,fetcher});
     emit(JSON.stringify({slotUtc:task.utc,slotKind:task.type,
      durableIntentClaimed:true,...response}));
    }else{
     emit(JSON.stringify({status:"PRIMARY_INTENT_ALREADY_CLAIMED_NO_REPLAY",
      slotUtc:task.utc,slotKind:task.type,paidGo:false,providerCalls:0,databaseWrites:0}));
    }
   }
   const remaining=slots.find(s=>s.atMs>t);
   if(!remaining&&t>slots.at(-1).atMs+240000)break;
   await sleep(Math.min(30000,Math.max(1000,(remaining?.atMs??t+30000)-t)));
  }
  emit(JSON.stringify({status:"PRIMARY_CYCLE1_ENDED_OR_DISARMED_CYCLE2_NOT_CONFIGURED",
   cronServiceMutations:0,providerCalls:0,databaseWrites:0,paidGo:false}));
 }finally{
  process.removeListener("SIGINT",handle);process.removeListener("SIGTERM",handle);
 }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 runCycleOnePrimary().catch(e=>{
  console.error(/^UV022_AUTOMATIC_INTENT_[A-Z0-9_]+$/.test(e?.message??"")?e.message:
   "UV022_AUTOMATIC_INTENT_REDACTED_FAILURE");
  process.exitCode=2;
 });
}
