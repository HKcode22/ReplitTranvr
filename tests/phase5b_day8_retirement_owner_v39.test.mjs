import test from "node:test";
import assert from "node:assert/strict";
import {ORIGINAL_MAIN,ORIGINAL_CLOSE,EARLY_RETIREMENT_DEADLINE,retireOriginalDay8,variableMap} from "../review-tools/phase5b_day8_retire_owner.mjs";
const ROOT="repos/HKcode22/ReplitTranvr",relay="f66fc6294c16f86fb14aa2f202535992c3701373";
const enable="P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED",shared="P6_PRIVATE_SOURCE_PARENT_RO_ENABLED";
const parent=".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",source=".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",pub=".github/workflows/phase5b-conditional-post-commission.yml",post=".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml";
function fixture(){
 const now=ORIGINAL_CLOSE+1000,repo=new Map(Object.entries({
  [enable]:"1",[shared]:"true",P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:ORIGINAL_MAIN,P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:ORIGINAL_MAIN,
  P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:"0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087",
  P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:ORIGINAL_MAIN+":"+ORIGINAL_MAIN,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:ORIGINAL_MAIN,
  P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
  P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
  P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true"
 })),env=new Map([[shared,"true"]]),writes=[],runs=new Map(),state={identityOk:true,exactPolicy:true,dbNow:new Date(now).toISOString(),custody:[],settlements:[],unresolvedStops:0},calls=[];
 let next=1000;
 const run=(id,path)=>runs.set(id,{id,path,head_sha:ORIGINAL_MAIN,head_branch:"main",event:"workflow_dispatch",run_attempt:1,status:"completed",conclusion:"success"});
 const add=(operation,path,count)=>{
  const p=++next;run(p,parent);state.custody.push({operation,ordinal:0,parent:p,child:null,reviewed_main_sha:ORIGINAL_MAIN});
  for(let i=1;i<=count;i++){const child=++next;run(child,path);state.custody.push({operation,ordinal:i,parent:p,child,reviewed_main_sha:ORIGINAL_MAIN});
   if(path===post)state.settlements.push({slot:operation.slice(5),reviewed_main_sha:ORIGINAL_MAIN,postRun:child,beforeExpiry:true});}
 };
 for(const h of ["T-24h","T-6h","T-90m"])add("SOURCE:"+h,source,4);
 for(const slot of ["HUB","MID_A","MID_B","REGIONAL"]){add("PUBLISH:"+slot,pub,1);add("POST:"+slot,post,1);}
 const deps={mode:"RETIRE_ORIGINAL_DAY8_TERMINAL",now:()=>now,readDb:async()=>{calls.push("db");return state;},
  readVars:s=>new Map(s?env:repo),patch:(s,k,v)=>{writes.push([s,k,v]);(s?env:repo).set(k,v);},
  get:p=>{calls.push(p);if(p===ROOT+"/git/ref/heads/main")return {object:{sha:ORIGINAL_MAIN}};if(p==="repos/HKcode22/TravnrClockRelay/git/ref/heads/main")return {object:{sha:relay}};
   if(p.includes("actions/runs?"))return {total_count:0,workflow_runs:[]};if(p.includes("actions/runs/"))return runs.get(Number(p.split("/").at(-1)));throw Error("unexpected API");}};
 return {deps,repo,env,state,runs,writes,calls};
}
test("retirement never reads DB or writes config before the last original window",async()=>{
 const f=fixture();await assert.rejects(retireOriginalDay8({...f.deps,now:()=>ORIGINAL_CLOSE-1}),/ORIGINAL_WINDOW_OPEN/);
 assert.deepEqual(f.calls,[]);assert.deepEqual(f.writes,[]);
});
test("terminal retirement disables only the original hosted and duplicate observer flags in order",async()=>{
 const f=fixture();const x=await retireOriginalDay8(f.deps);
 assert.equal(x.allOriginalOperationsAndSettlements,true);assert.equal(x.scientificAcceptance,false);assert.equal(x.variableWrites,3);
 assert.deepEqual(f.writes,[[false,enable,"0"],[false,shared,"false"],[true,shared,"false"]]);
 assert.equal((await retireOriginalDay8(f.deps)).variableWrites,0);
});
test("inspect is read only; incomplete settlement needs explicit owner no-replay disposition",async()=>{
 const f=fixture();f.state.settlements.pop();
 const a=await retireOriginalDay8({...f.deps,mode:"INSPECT_ORIGINAL_DAY8_RETIREMENT"});assert.equal(a.settlementRows,3);assert.deepEqual(f.writes,[]);
 await assert.rejects(retireOriginalDay8(f.deps),/UNRESOLVED_REQUIRES/);assert.deepEqual(f.writes,[]);
 const b=await retireOriginalDay8({...f.deps,mode:"RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY"});assert.equal(b.scientificAcceptance,false);assert.equal(b.allOriginalOperationsAndSettlements,false);
});
test("active, drifted, ambiguous or mismatched original evidence cannot retire",async()=>{
 for(const change of [
  f=>{f.state.exactPolicy=false;},f=>{f.state.dbNow=new Date(ORIGINAL_CLOSE-1).toISOString();},
  f=>{f.repo.set("P6_PRIVATE_POST_PARENT_ENABLED","true");},f=>{f.env.set(enable,"1");},
  f=>{f.state.settlements[0].postRun=42;},f=>{f.runs.values().next().value.status="in_progress";},
  f=>{const old=f.deps.get;f.deps.get=p=>p.includes("actions/runs?")?{total_count:1,workflow_runs:[]} :old(p);},
  f=>{const old=f.deps.get;f.deps.get=p=>p.includes("actions/runs?")?{total_count:1,workflow_runs:[{id:1,path:parent,head_branch:"main",status:"in_progress"}]}:old(p);}
 ]){const f=fixture();change(f);await assert.rejects(retireOriginalDay8({...f.deps,mode:"RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY"}),/HOLD_DAY8_RETIRE_/);assert.deepEqual(f.writes,[]);}
});
test("failed flag acknowledgement never re-arms; later execution converges only the remaining disables",async()=>{
 const f=fixture(),original=f.deps.patch;
 f.deps.patch=(s,k,v)=>{original(s,k,v);if(k===enable)throw Error("transport");};
 await assert.rejects(retireOriginalDay8(f.deps),/transport/);assert.equal(f.repo.get(enable),"0");assert.equal(f.repo.get(shared),"true");
 f.deps.patch=original;assert.equal((await retireOriginalDay8(f.deps)).variableWrites,2);assert.equal(f.repo.get(enable),"0");
});
test("incomplete variable inventory fails closed",()=>{
 assert.throws(()=>variableMap([{total_count:2,variables:[{name:"x",value:"1"}]}]),/VARIABLE_COMPLETE/);
 assert.throws(()=>variableMap([{total_count:2,variables:[{name:"x",value:"1"},{name:"x",value:"2"}]}]),/VARIABLE_COMPLETE/);
});

test("a custody or settlement commit between the DB snapshot and terminal census holds without changing flags",async()=>{
 for(const change of [
  s=>s.settlements.pop(),
  s=>s.custody.pop(),
  s=>{s.unresolvedStops++;},
  s=>{s.exactPolicy=false;}
 ]){
  const f=fixture();let n=0;
  f.deps.readDb=async()=>{if(++n===2)change(f.state);return structuredClone(f.state);};
  await assert.rejects(retireOriginalDay8({...f.deps,mode:"RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY"}),/CUSTODY_CHANGED_DURING_RETIREMENT|DB_SCOPE_OR_CLOCK/);
  assert.equal(n,2);assert.deepEqual(f.writes,[]);
 }
});
test("stale final snapshot cannot be used for the first flag mutation",async()=>{
 const f=fixture();let now=ORIGINAL_CLOSE+1000;
 f.deps.now=()=>now;
 const read=f.deps.readVars;
 f.deps.readVars=s=>{const v=read(s);now+=31000;return v;};
 await assert.rejects(retireOriginalDay8(f.deps),/RETIREMENT_EVIDENCE_STALE/);assert.deepEqual(f.writes,[]);
});


function unusedEarlyFixture(){
 const f=fixture(),now=EARLY_RETIREMENT_DEADLINE-60000;
 f.state.dbNow=new Date(now).toISOString();f.state.custody=[];f.state.settlements=[];
 f.state.unused={source_attempts_day8_or_unbound:0,prearms_day8_or_unbound:0,originals_day8_or_unbound:0,other_rest_reservations_entire_manifest:0};
 f.deps={...f.deps,mode:"RETIRE_ORIGINAL_DAY8_UNUSED_EARLY_NO_REPLAY",now:()=>now};
 return f;
}
test("explicit early-unused retirement disables only original admission and keeps original policy, no science or paid GO",async()=>{
 const f=unusedEarlyFixture(),x=await retireOriginalDay8(f.deps);
 assert.equal(EARLY_RETIREMENT_DEADLINE,Date.parse("2026-12-02T02:15:00.000Z")-600000);
 assert.equal(x.earlyUnusedVerified,true);assert.equal(x.allOriginalOperationsAndSettlements,false);
 assert.equal(x.phase6PaidGo,false);assert.equal(x.scientificAcceptance,false);
 assert.deepEqual(f.writes,[[false,enable,"0"],[false,shared,"false"],[true,shared,"false"]]);
 assert.equal(f.calls.filter(x=>x==="db").length,4);
 assert.equal((await retireOriginalDay8(f.deps)).variableWrites,0);
});
test("early mode refuses used or uncertain original, missing counters, active run, STOP, stale clock or elapsed margin",async()=>{
 for(const change of [
  f=>{f.state.unused=undefined;},
  ...["source_attempts_day8_or_unbound","prearms_day8_or_unbound","originals_day8_or_unbound","other_rest_reservations_entire_manifest"].map(k=>f=>{f.state.unused[k]=1;}),
  f=>{delete f.state.unused.prearms_day8_or_unbound;},f=>{f.state.unused.source_attempts_day8_or_unbound="0";},
  f=>{f.state.custody.push({});},f=>{f.state.settlements.push({});},f=>{f.state.unresolvedStops=1;},
  f=>{f.state.dbNow=new Date(EARLY_RETIREMENT_DEADLINE).toISOString();},
  f=>{f.deps.now=()=>EARLY_RETIREMENT_DEADLINE;},
  f=>{const get=f.deps.get;f.deps.get=p=>p.includes("actions/runs?")?{total_count:1,workflow_runs:[{id:1,path:parent,head_branch:"main",status:"in_progress"}]}:get(p);}
 ]){const f=unusedEarlyFixture();change(f);await assert.rejects(retireOriginalDay8(f.deps),/HOLD_DAY8_RETIRE_/);assert.deepEqual(f.writes,[]);}
});
test("early retirement reconciles unused counters before and after flag changes; uncertainty never re-arms",async()=>{
 for(const changedAt of [2,3]){
  const f=unusedEarlyFixture();let n=0;
  f.deps.readDb=async()=>{if(++n===changedAt)f.state.unused.prearms_day8_or_unbound=1;return structuredClone(f.state);};
  await assert.rejects(retireOriginalDay8(f.deps),/EARLY_ORIGINAL_NOT_PROVEN_UNUSED/);
  if(changedAt===2)assert.deepEqual(f.writes,[]);
  else {assert.equal(f.repo.get(enable),"0");assert(f.writes.every(x=>x[2]!=="1"&&x[2]!=="true"));}
 }
});


test("prospective successor archives exact original authority and claim without expanding science",async()=>{
 const {day8OwnerAdmissionAuthority}=await import("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs");
 const {day8SameCalendarSuccessorAuthority,day8SuccessorPolicyStatements,DAY8_SAME_CALENDAR_CONFIRM,DAY8_SAME_CALENDAR_DEADLINE,requireDay8SuccessorUnused}=await import("../review-tools/v39_phase5b_day8_successor_authority.mjs");
 const old=day8OwnerAdmissionAuthority({actor:"HKcode22",main:ORIGINAL_MAIN,head:"5cb08049526732c3ba93f2ab9a2db347858cbfa9",amendment:"23db3944093abf8f5bcb69a74cfb47a3b5cdad20"});
 assert.equal(old.digest,"0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087");
 const args={actor:"HKcode22",confirmation:DAY8_SAME_CALENDAR_CONFIRM,originalReceipt:old.receipt,main:"a".repeat(40),head:"b".repeat(40),approvedAtUtc:"2026-12-02T01:00:00.000Z"};
 const next=day8SameCalendarSuccessorAuthority(args),x=JSON.parse(next.receipt);
 assert.equal(x.previousAuthorityReceipt,old.receipt);assert.equal(x.previousAuthoritySha256,old.digest);
 assert.equal(x.previousSuccessorClaim,ORIGINAL_MAIN+":"+ORIGINAL_MAIN);assert.equal(x.successorClaim,args.main+":"+args.main);
 assert.deepEqual([x.maximumSourceGets,x.maximumPostGets,x.maximumApiUnits],[12,4,32]);
 assert.equal(x.firstAdmissionOpensUtc,"2026-12-02T02:15:00.000Z");assert.equal(x.firstDispatchUtc,"2026-12-02T03:45:00.000Z");
 assert.equal(x.ordinaryPhase6Paused,true);assert.equal(x.automaticReplay,false);assert.equal(x.independentHumanReview,false);
 assert.equal(day8SuccessorPolicyStatements(next).length,3);
 for(const patch of [{actor:"foreign"},{confirmation:""},{originalReceipt:old.receipt+" "},{main:ORIGINAL_MAIN},{main:args.head},{head:ORIGINAL_MAIN},{approvedAtUtc:DAY8_SAME_CALENDAR_DEADLINE},{approvedAtUtc:"2026-12-01T15:59:59.999Z"},{approvedAtUtc:"invalid"}])
  assert.throws(()=>day8SameCalendarSuccessorAuthority({...args,...patch}),/HOLD_P5B_DAY8_MIGRATION_STACK_SUCCESSOR_/);
 for(const patch of [{maximumApiUnits:33},{previousSuccessorClaim:"different"},{previousAuthorityReceipt:"{}"},{automaticReplay:true}])
  assert.throws(()=>day8SuccessorPolicyStatements({...next,receipt:JSON.stringify({...x,...patch})}),/SUCCESSOR_AUTHORITY_SHAPE/);
 const counts={prepared:192,calendar:1,attempts:0,prearms:0,originals:0,reservations:0,indexes:0,stops:0};
 requireDay8SuccessorUnused(counts);
 for(const k of Object.keys(counts))for(const v of [counts[k]+1,undefined,String(counts[k])])
  assert.throws(()=>requireDay8SuccessorUnused({...counts,[k]:v}),/SUCCESSOR_UNUSED_LEDGER/);
});
