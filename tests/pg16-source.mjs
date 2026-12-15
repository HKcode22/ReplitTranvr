// Offline only: local ephemeral database and loopback HTTP fixture, no provider.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {createHash} from "node:crypto";
import {collectOriginalOnce} from "../server/collection/source.mjs";
import {runRetentionWorker} from "../server/collection/worker.mjs";
const exec=promisify(execFile);
const password={uv022_source_ci:"uv022_source_fixture_only",uv022_retention_ci:"uv022_retention_fixture_only",uv022_reader_ci:"uv022_reader_fixture_only"};
const src="uv022_source_ci",ret="uv022_retention_ci",reader="uv022_reader_ci";
async function query(role,sql){
 const env={PATH:process.env.PATH,PGPASSWORD:password[role],PGSSLMODE:"disable"};
 const {stdout}=await exec("psql",["-X","-h","127.0.0.1","-p","5432","-U",role,"-d","uv022_offline","-v","ON_ERROR_STOP=1","-At","-c",sql],{env});
 return stdout.trim();
}
const quote=x=>{if(typeof x!=="string"||!/^[a-z0-9-]+$/.test(x))throw Error("FIXTURE_ID");return "'"+x+"'"};
for(const role of [src,ret,reader])assert.equal(await query(role,"select current_user"),role);
await assert.rejects(query(src,"select body from uv022_test.source_binding"));
await assert.rejects(query(src,"select * from uv022_test.retire_due('http-fixture','primary',32)"));
await assert.rejects(query(src,"select * from uv022_test.read_source_evidence('http-fixture','ok')"));
await assert.rejects(query(ret,"select uv022_test.reserve_source('http-fixture','ok')"));
await assert.rejects(query(reader,"update uv022_test.study set paid_stop=false"));
await assert.rejects(query(reader,"select uv022_test.claim_dispatch('http-fixture','ok')"));
await assert.rejects(query(reader,"select body from uv022_test.source_binding"));
const bytes=Buffer.from(JSON.stringify({fixtureMembers:["m1","m2","m3"]}));
let hits=0;
const server=createServer((req,res)=>{
 hits++;
 if(req.url==="/ok"){res.writeHead(200,{"content-type":"application/json"});res.end(bytes)}
 else if(req.url==="/empty"){res.writeHead(204);res.end()}
 else{res.writeHead(404);res.end()}
});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
try{
 const root="http://127.0.0.1:"+server.address().port;
 function port(){
  return {
   reserveOriginalOnce:async(id)=>{const s=await query(src,"select uv022_test.reserve_source('http-fixture',"+quote(id)+")");return {opportunityId:id,attemptId:id,status:s==="RESERVED_TEST_ONLY"?"RESERVED_COMMITTED":s}},
   requestOriginalOnce:async(c)=>{
    assert.equal(await query(src,"select uv022_test.claim_dispatch('http-fixture',"+quote(c.opportunityId)+")"),"DISPATCH_CLAIMED_TEST_ONLY");
    const res=await fetch(root+"/"+c.opportunityId,{method:"GET",redirect:"error",signal:AbortSignal.timeout(5000)});
    return {...c,httpStatus:res.status,body:Buffer.from(await res.arrayBuffer())};
   },
   recordOutcomeOnce:async(c,o)=>{
    assert.equal(await query(src,"select uv022_test.record_source_outcome('http-fixture',"+quote(c.opportunityId)+","+o.httpStatus+")"),"OUTCOME_COMMITTED_TEST_ONLY");
    assert.equal(await query(reader,"select uv022_test.read_source_outcome('http-fixture',"+quote(c.opportunityId)+")"),String(o.httpStatus));
    return {...c,status:"COMMITTED",classification:o.classification};
   },
   bindOriginalAndEnqueueOnce:async(c,body)=>{
    const m=JSON.parse(body.toString()).fixtureMembers;
    const id="raw-"+c.opportunityId;
    assert.equal(await query(src,"select uv022_test.bind_and_enqueue('http-fixture',"+quote(c.opportunityId)+","+quote(id)+",decode('"+body.toString("hex")+"','hex'),"+m.length+",array["+m.map(quote).join(",")+"])"),"BOUND_AND_ENQUEUED_TEST_ONLY");
    return {...c,status:"COMMITTED",originalId:id,memberCount:m.length,eligibleCount:m.length,enqueuedCount:m.length};
   },
   readIndependentOriginalAndEnrollment:async(c)=>{
    const row=await query(reader,"select * from uv022_test.read_source_evidence('http-fixture',"+quote(c.opportunityId)+")");
    const [originalId,originalSha256,memberCount,eligibleCount,enqueuedCount]=row.split("|");
    return {...c,status:"VERIFIED_COMMIT",originalId,originalSha256,memberCount:+memberCount,eligibleCount:+eligibleCount,enqueuedCount:+enqueuedCount};
   }
  };
 }
 assert.deepEqual(await collectOriginalOnce("ok",port()),{status:"ORIGINAL_BOUND_PRE_WORK_REGISTERED",originalVerified:true,memberCount:3,eligibleCount:3,enqueuedCount:3,scientificPreVerified:false});
 const hash=createHash("sha256").update(bytes).digest("hex");
 assert.equal(await query(reader,"select body_sha256 from uv022_test.read_source_evidence('http-fixture','ok')"),hash);
 assert.equal(await query(reader,"select * from uv022_test.read_retention_status('http-fixture','primary')"),"1|0");
 assert.equal((await collectOriginalOnce("empty",port())).status,"PROVIDER_NO_CONTENT");
 assert.equal(hits,2);
 await assert.rejects(query(ret,"select * from uv022_test.retire_due('http-fixture','primary',65)"));
 const retentionPort={
  retireDueOnce:async(lane,limit)=>{
   const [receiptId,count,overdue]=(await query(ret,"select * from uv022_test.retire_due('http-fixture',"+quote(lane)+","+limit+")")).split("|");
   return {lane,status:receiptId?"COMMITTED":"NO_DUE_DELETE",receiptId:receiptId||null,removed:+count,hardOverdueBefore:+overdue};
  },
  readIndependentReceipt:async(lane,receiptId)=>{
   assert.match(receiptId,/^[0-9]+$/);
   const [count,overdue]=(await query(reader,"select * from uv022_test.read_retirement_receipt('http-fixture',"+quote(lane)+","+receiptId+")")).split("|");
   return {lane,receiptId,status:"VERIFIED_COMMIT",removed:+count,hardOverdueBefore:+overdue};
  },
  readFreshStatus:async(lane)=>{
   const [dueCount,hardOverdue]=(await query(reader,"select * from uv022_test.read_retention_status('http-fixture',"+quote(lane)+")")).split("|");
   return {lane,dueCount:+dueCount,hardOverdue:+hardOverdue};
  }
 };
 const stop=new AbortController(),reports=[];
 const finished=await runRetentionWorker({port:retentionPort,lane:"primary",intervalMs:5,limit:32,maxBatches:4,signal:stop.signal,report:r=>{reports.push(r);if(reports.length===2)stop.abort()}});
 assert.equal(finished.status,"LANE_STOPPED");assert.equal(reports.length,2);
 assert.equal(reports[0].status,"NO_DUE_WORK");assert.equal(reports[0].removed,1);assert.equal(reports[0].hardOverdue,0);
 assert.equal(reports[1].status,"NO_DUE_WORK");assert.equal(reports[1].removed,0);
 assert.equal(await query(reader,"select * from uv022_test.read_source_evidence('http-fixture','ok')"),"");
 assert.equal(await query(reader,"select * from uv022_test.read_retention_status('http-fixture','primary')"),"0|0");
 assert.equal(await query(reader,"select uv022_test.read_source_outcome('http-fixture','ok')"),"200");
 assert.equal((await collectOriginalOnce("ok",port())).status,"HOLD_NO_REPLAY");
 assert.equal((await collectOriginalOnce("empty",port())).status,"HOLD_NO_REPLAY");
 assert.equal(hits,2);
 console.log("UV022_PG16_RESTRICTED_HTTP_BYTE_CUSTODY_PASS_NO_PROVIDER");
}finally{await new Promise(resolve=>server.close(resolve))}
