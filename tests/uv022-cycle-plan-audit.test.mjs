import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {auditFrozenCycleOne,cycleSplit} from "../scripts/uv022-cycle-plan-audit.mjs";
const blob=b=>createHash("sha1").update(Buffer.from("blob "+b.length+"\0")).update(b).digest("hex");
function fixture(){
 const files=new Map(),days=[];
 for(let d=1;d<=31;d++){
  const name="phase6-source-day-"+String(d).padStart(2,"0")+".json";
  const dayDate=new Date(Date.UTC(2026,10,1+d));
  const now=dayDate.getTime();
  const iso=n=>new Date(n).toISOString();
  const v={schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:d,
   expectedServiceStartUtc:iso(now),templates:[{queryKey:"p6.d"+d+".HUB.T-6h.s1",
    runDayIndex:d,horizon:"T-6h",scheduledRequestUtc:iso(now-7*3600000),
    earliestPlannedCutoffUtc:iso(now-6*3600000),serviceWindowStartUtc:iso(now),
    serviceWindowEndUtc:iso(now+3600000),maxAttempts:1,apiUnitsPerAttempt:2}]};
  const b=Buffer.from(JSON.stringify(v)+" ".repeat(120));
  files.set(name,b);
  days.push({day:d,plan:name,split:cycleSplit(d),originalGitBlobSha1:blob(b)});
 }
 return {files,index:{schema:"travnr.phase6b.cycle01.original-plan-index.v1",
  authority:"EXACT_ORIGINAL_PLAN_REFERENCE_ONLY_NOT_NEW_SIGNING_OR_PAID_APPROVAL",
  originalCommitSha:"a".repeat(40),days}};
}
test("frozen 31 days and 20/5/6 split validated without granting authority",()=>{
 const {files,index}=fixture();const x=auditFrozenCycleOne(index,n=>files.get(n));
 assert.equal(x.parentDays,31);assert.equal(x.totalTemplates,31);
 assert.deepEqual(x.splits,{train:20,validation:5,test:6});
 assert.equal(x.cycle2,"NOT_COMMISSIONED_NO_SIGNED_SUCCESSOR_SCHEDULE");
 assert.equal(x.paidGo,false);
});
test("a changed source file cannot silently change a date or signed plan",()=>{
 const {files,index}=fixture();files.set("phase6-source-day-01.json",Buffer.from("{}"));
 assert.throws(()=>auditFrozenCycleOne(index,n=>files.get(n)),/ORIGINAL_BYTES_1/);
});
test("successor calendar cannot be substituted into cycle one",()=>{
 const {files,index}=fixture();index.days[30].day=32;
 assert.throws(()=>auditFrozenCycleOne(index,n=>files.get(n)),/INDEX_DAY_31/);
});
test("missing source cannot be passed off as empty calendar",()=>{
 const {files,index}=fixture();files.delete("phase6-source-day-05.json");
 assert.throws(()=>auditFrozenCycleOne(index,n=>{if(!files.has(n))throw Error("absent");return files.get(n)}),/MISSING_DAY_5/);
});
test("invalid 31-day chronological partition is refused",()=>{
 const {files,index}=fixture();index.days[20].split="train";
 assert.throws(()=>auditFrozenCycleOne(index,n=>files.get(n)),/INDEX_DAY_21/);
});
