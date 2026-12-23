// S103: inspect the actual first-cycle schedule copied byte-for-byte from
// the original reviewed main commit. This is NOT a signer, scheduler or GO.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {fileURLToPath,pathToFileURL} from "node:url";
import {dirname,join} from "node:path";

const SHA1=/^[a-f0-9]{40}$/;
const PLAN_SCHEMA="v39.phase6.reviewed-future-day-source-plan.v1";
const INDEX_SCHEMA="travnr.phase6b.cycle01.original-plan-index.v1";
const HORIZONS=new Set(["T-24h","T-6h","T-90m"]);
const fail=tag=>{throw Error("UV022_CYCLE_PLAN_"+tag)};
const utc=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const blobSha=b=>createHash("sha1").update(Buffer.from("blob "+b.length+"\0")).update(b).digest("hex");
export const cycleSplit=day=>Number.isSafeInteger(day)&&day>=1&&day<=31?
  (day<=20?"train":day<=25?"validation":"test"):fail("DAY_INDEX");

// The checked-out frozen original source still supplies signing authority;
// a local mirror or its SHA1 only establishes file identity, NOT signed scope.
export function auditFrozenCycleOne(index,read){
 if(!index||index.schema!==INDEX_SCHEMA||!SHA1.test(index.originalCommitSha??"")||
    index.authority!=="EXACT_ORIGINAL_PLAN_REFERENCE_ONLY_NOT_NEW_SIGNING_OR_PAID_APPROVAL"||
    !Array.isArray(index.days)||index.days.length!==31||typeof read!=="function")
   fail("INDEX_OR_AUTHORITY");
 const seen=new Set(),summaries=[],expectedTimes=[];
 for(let day=1;day<=31;day++){
  const entry=index.days[day-1];
  const name="phase6-source-day-"+String(day).padStart(2,"0")+".json";
  if(entry?.day!==day||entry.plan!==name||entry.split!==cycleSplit(day)||
     !SHA1.test(entry.originalGitBlobSha1??"")||seen.has(entry.originalGitBlobSha1))
   fail("INDEX_DAY_"+day);
  seen.add(entry.originalGitBlobSha1);
  let bytes,plan;
  try { bytes=read(name); } catch { fail("MISSING_DAY_"+day); }
  if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>500000||
     blobSha(bytes)!==entry.originalGitBlobSha1)fail("ORIGINAL_BYTES_"+day);
  try {plan=JSON.parse(bytes.toString("utf8"));}catch{fail("PLAN_JSON_"+day);}
  if(plan?.schema!==PLAN_SCHEMA||plan.runDayIndex!==day||
     !utc(plan.expectedServiceStartUtc)||!Array.isArray(plan.templates)||
     plan.templates.length<1)fail("PLAN_SCOPE_"+day);
  const names=new Set(),horizons=Object.create(null),scheduled=[];
  for(const t of plan.templates){
   if(t?.runDayIndex!==day||typeof t.queryKey!=="string"||
      !t.queryKey.startsWith("p6.d"+day+".")||names.has(t.queryKey)||
      !HORIZONS.has(t.horizon)||!utc(t.scheduledRequestUtc)||
      !utc(t.earliestPlannedCutoffUtc)||!utc(t.serviceWindowStartUtc)||
      !utc(t.serviceWindowEndUtc)||Date.parse(t.serviceWindowEndUtc)<=Date.parse(t.serviceWindowStartUtc)||
      !Number.isSafeInteger(t.maxAttempts)||t.maxAttempts<1||
      !Number.isSafeInteger(t.apiUnitsPerAttempt)||t.apiUnitsPerAttempt<1)
    fail("TEMPLATE_"+day);
   names.add(t.queryKey);
   horizons[t.horizon]=(horizons[t.horizon]||0)+1;
   scheduled.push(t.scheduledRequestUtc);
  }
  summaries.push(Object.freeze({
   day,partition:cycleSplit(day),expectedServiceStartUtc:plan.expectedServiceStartUtc,
   originalGitBlobSha1:entry.originalGitBlobSha1,
   templateCount:plan.templates.length,horizons,
   firstScheduledRequestUtc:scheduled.slice().sort()[0],
   lastScheduledRequestUtc:scheduled.slice().sort().at(-1)
  }));
  expectedTimes.push(Date.parse(plan.expectedServiceStartUtc));
 }
 if(expectedTimes.some((n,i)=>i>0&&n<=expectedTimes[i-1]))fail("CHRONOLOGY");
 return Object.freeze({
  status:"CYCLE1_FROZEN_SCHEDULE_BYTES_MATCH_REFERENCE_ONLY",
  originalCommitSha:index.originalCommitSha,
  parentDays:31,splits:{train:20,validation:5,test:6},
  totalTemplates:summaries.reduce((n,r)=>n+r.templateCount,0),
  days:Object.freeze(summaries),
  cycle2:"NOT_COMMISSIONED_NO_SIGNED_SUCCESSOR_SCHEDULE",
  providerCalls:0,databaseWrites:0,cronWrites:0,paidGo:false
 });
}
export function auditCycleOneFromRepo(){
 const root=dirname(dirname(fileURLToPath(import.meta.url)));
 const base=join(root,"config","phase6b","cycle-01");
 const index=JSON.parse(readFileSync(join(base,"index.json"),"utf8"));
 return auditFrozenCycleOne(index,name=>readFileSync(join(base,name)));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const out=auditCycleOneFromRepo();
  // Aggregate counts and timing only; no private signed query bytes.
  console.log(JSON.stringify({status:out.status,originalCommitSha:out.originalCommitSha,
   parentDays:out.parentDays,splits:out.splits,totalTemplates:out.totalTemplates,
   firstScheduledRequestUtc:out.days[0].firstScheduledRequestUtc,
   lastScheduledRequestUtc:out.days.at(-1).lastScheduledRequestUtc,
   cycle2:out.cycle2,providerCalls:0,databaseWrites:0,paidGo:false}));
 }catch(e){console.error(e.message);process.exitCode=2;}
}
