// Offline only: local ephemeral database and loopback HTTP fixture, no provider.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {createHash} from "node:crypto";
import {collectOriginalOnce} from "../server/collection/source.mjs";
import {runRetentionWorker,preservationTick,newPreScan,settlementTick} from "../server/collection/worker.mjs";
import {FEATURE_NAMES,loadFeaturePolicy,buildPrePacket,preserveReviewedPreOnce} from "../server/collection/pre.mjs";
import {settleConditionalPostOnce} from "../server/collection/post.mjs";
import {setTimeout as sleep} from "node:timers/promises";
const exec=promisify(execFile);
const password={uv022_source_ci:"uv022_source_fixture_only",uv022_retention_ci:"uv022_retention_fixture_only",uv022_reader_ci:"uv022_reader_fixture_only",uv022_review_ci:"uv022_review_fixture_only",uv022_preserve_ci:"uv022_preserve_fixture_only",postgres:"uv022_disposable_fixture_only"};
const src="uv022_source_ci",ret="uv022_retention_ci",reader="uv022_reader_ci",reviewer="uv022_review_ci",preserve="uv022_preserve_ci";
async function query(role,sql){
 const env={PATH:process.env.PATH,PGPASSWORD:password[role],PGSSLMODE:"disable"};
 const {stdout}=await exec("psql",["-X","-h","127.0.0.1","-p","5432","-U",role,"-d","uv022_offline","-v","ON_ERROR_STOP=1","-At","-c",sql],{env});
 return stdout.trim();
}
const quote=x=>{if(typeof x!=="string"||!/^[a-z0-9-]+$/.test(x))throw Error("FIXTURE_ID");return "'"+x+"'"};
for(const role of [src,ret,reader,reviewer,preserve])assert.equal(await query(role,"select current_user"),role);
await assert.rejects(query(src,"select body from uv022_test.source_binding"));
await assert.rejects(query(src,"select * from uv022_test.retire_due('http-fixture','primary',32)"));
await assert.rejects(query(src,"select * from uv022_test.read_source_evidence('http-fixture','ok')"));
await assert.rejects(query(ret,"select uv022_test.reserve_source('http-fixture','ok')"));
await assert.rejects(query(reader,"update uv022_test.study set paid_stop=false"));
await assert.rejects(query(reader,"select uv022_test.claim_dispatch('http-fixture','ok')"));
await assert.rejects(query(reader,"select body from uv022_test.source_binding"));
// F015/W067/H067/S040: production-shaped burst, actual restricted PG16
// independent readback, no waiting for another minute after verified progress.
// Fresh future custody must survive; none of the 204 rows may become overdue.
await query("postgres","insert into uv022_test.study values('burst-fixture',true,false,1000,1000,64); insert into uv022_test.temporary_original select 'burst-fixture','primary','due-'||g,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',true,true,false from generate_series(1,204) g; insert into uv022_test.temporary_original values('burst-fixture','primary','future',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours',true,true,false)");
{
 const c=new AbortController(),reports=[];
 const port={retireDueOnce:async(lane,limit)=>{const [id,count,overdue]=(await query(ret,"select * from uv022_test.retire_due('burst-fixture',"+quote(lane)+","+limit+")")).split("|");return {lane,status:id?"COMMITTED":"NO_DUE_DELETE",receiptId:id||null,removed:+count,hardOverdueBefore:+overdue}},
 readIndependentReceipt:async(lane,id)=>{assert.match(id,/^[0-9]+$/);const [count,overdue]=(await query(reader,"select * from uv022_test.read_retirement_receipt('burst-fixture',"+quote(lane)+","+id+")")).split("|");return {lane,status:"VERIFIED_COMMIT",receiptId:id,removed:+count,hardOverdueBefore:+overdue}},
 readFreshStatus:async lane=>{const [due,overdue]=(await query(reader,"select * from uv022_test.read_retention_status('burst-fixture',"+quote(lane)+")")).split("|");return {lane,dueCount:+due,hardOverdue:+overdue}}};
 const timer=setTimeout(()=>c.abort(),30000);
 try{const result=await runRetentionWorker({port,lane:"primary",intervalMs:60000,limit:32,maxBatches:2,signal:c.signal,report:r=>{reports.push(r);if(r.status==="NO_DUE_WORK")c.abort()}});
 assert.equal(result.status,"LANE_STOPPED");assert.deepEqual(reports.map(r=>r.removed),[64,64,64,12]);assert.ok(reports.every(r=>r.initialHardOverdue===0&&r.hardOverdue===0));assert.equal(await query(reader,"select * from uv022_test.read_retention_status('burst-fixture','primary')"),"0|0");assert.equal(await query("postgres","select string_agg(id,',') from uv022_test.temporary_original where study_id='burst-fixture'"),"future");
 }finally{clearTimeout(timer)}
}
console.log("UV022_PG16_204_PREDEADLINE_RETENTION_BURST_TEST_ONLY");

const bytes=Buffer.from(JSON.stringify({fixtureMembers:["m1","m2","m3","m4","m5","m6","m7","m8","m9"]}));
let hits=0,postBytes;
const server=createServer((req,res)=>{
 hits++;
 if(req.url==="/ok"){res.writeHead(200,{"content-type":"application/json"});res.end(bytes)}
 else if(req.url==="/empty"){res.writeHead(204);res.end()}
 else if(req.url==="/post"){res.writeHead(200,{"content-type":"application/json"});res.end(postBytes)}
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
    const observed=Number(await query(reader,"select uv022_test.read_source_outcome('http-fixture',"+quote(c.opportunityId)+")"));
    assert.equal(observed,o.httpStatus);
    return {...c,status:"COMMITTED",httpStatus:observed,classification:o.classification};
   },
   bindOriginalAndEnqueueOnce:async(c,body)=>{
    const m=c.opportunityId==="post"?[]:JSON.parse(body.toString()).fixtureMembers;
    const id="raw-"+c.opportunityId;
    assert.equal(await query(src,"select uv022_test.bind_and_enqueue('http-fixture',"+quote(c.opportunityId)+","+quote(id)+",decode('"+body.toString("hex")+"','hex'),"+m.length+",array["+m.map(quote).join(",")+"]::text[])"),"BOUND_AND_ENQUEUED_TEST_ONLY");
    return {...c,status:"COMMITTED",originalId:id,originalSha256:createHash("sha256").update(body).digest("hex"),memberCount:m.length,eligibleCount:m.length,enqueuedCount:m.length};
   },
   readIndependentOriginalAndEnrollment:async(c)=>{
    const row=await query(reader,"select * from uv022_test.read_source_evidence('http-fixture',"+quote(c.opportunityId)+")");
    const [originalId,originalSha256,memberCount,eligibleCount,enqueuedCount]=row.split("|");
    return {...c,status:"VERIFIED_COMMIT",originalId,originalSha256,memberCount:+memberCount,eligibleCount:+eligibleCount,enqueuedCount:+enqueuedCount};
   }
  };
 }
 assert.deepEqual(await collectOriginalOnce("ok",port()),{status:"ORIGINAL_BOUND_PRE_WORK_REGISTERED",originalVerified:true,memberCount:9,eligibleCount:9,enqueuedCount:9,scientificPreVerified:false,httpStatus:200,providerResponseObserved:true});
 const hash=createHash("sha256").update(bytes).digest("hex");
 assert.equal(await query(reader,"select body_sha256 from uv022_test.read_source_evidence('http-fixture','ok')"),hash);
 assert.equal(await query(reader,"select * from uv022_test.read_retention_status('http-fixture','primary')"),"1|0");
 const missing=await collectOriginalOnce("empty",port());
 assert.equal(missing.status,"PROVIDER_NO_CONTENT");
 assert.equal(missing.httpStatus,204);
 assert.equal(missing.outcomeAcknowledged,true);
 assert.equal(missing.originalVerified,false);
 assert.equal(missing.scientificPreVerified,false);
 assert.equal(await query(reader,"select uv022_test.read_source_outcome('http-fixture','empty')"),"204");
 assert.equal(hits,2);
 await assert.rejects(query(ret,"select * from uv022_test.retire_due('http-fixture','primary',65)"));
 // Real independent reviewer and writer, scoped to the exact original.
 const manifest="a".repeat(64),dictionary="b".repeat(64),terms="c".repeat(64),derived="d".repeat(64);
 const rules=Object.fromEntries(FEATURE_NAMES.map(n=>[n,{mode:"not_released"}]));
 rules.origin_metar_wind_kt={mode:"integer",min:0,max:100};
 const profileBytes=Buffer.from(JSON.stringify({manifestSha256:manifest,dictionarySha256:dictionary,termsSha256:terms,derivedReviewSha256:derived,fieldRules:rules}));
 const profile=loadFeaturePolicy(profileBytes,createHash("sha256").update(profileBytes).digest("hex"));
 const {packet}=buildPrePacket({manifestSha256:manifest,horizon:"T-6h",cohortBucket:1,split:"train",asOfMs:Date.now(),qualityMask:0},{origin_metar_wind_kt:{state:"observed",value:12,availableMs:Date.now()-1000}},profile);
 const jsonLiteral=o=>"convert_from(decode('"+Buffer.from(JSON.stringify(o)).toString("hex")+"','hex'),'UTF8')::jsonb";
 const baselineMs=Date.now()+45000;
 const plan={opportunityId:"post",legKey:"fixture-leg",baselineMs,retireAfterMs:baselineMs+180000,expiresMs:baselineMs+240000,reviewSha256:"e".repeat(64),minMinutes:-180,maxMinutes:720,target:"provider_schedule_revision_abs_ge_15_min"};
 const memberPlans=Object.fromEntries(["m5","m6","m7","m8","m9"].map(m=>[m,{...plan,legKey:"leg-"+m}]));
 const row=(legKey,delta)=>({legKey,reportedScheduledMs:baselineMs+delta,evidenceType:"reported_schedule_revision"});
 postBytes=Buffer.from(JSON.stringify({fixturePostMembers:[row(plan.legKey,-899999),row("leg-m5",900000),row("leg-m6",120000),row("leg-m6",180000),row("leg-m8",0),row("leg-m9",60000)]}));
 await query("postgres","insert into uv022_test.opportunity(study_id,id,starts_at,ends_at,units,fixture_scope_verified,fixture_rights_reviewed,retention_eligible_seconds,retention_max_seconds,route_kind) values('http-fixture','post',to_timestamp("+baselineMs+"/1000.0),to_timestamp("+plan.retireAfterMs+"/1000.0)-interval '30 seconds',2,true,true,0,1800,'POST')");
 await query("postgres","insert into uv022_test.cohort_split values('http-fixture',1,'train'); insert into uv022_test.pre_scope select 'http-fixture','ok',m,clock_timestamp()+delta,0,'T-6h',1,'train','"+dictionary+"','"+terms+"','"+derived+"',"+jsonLiteral(rules)+" from (values ('m1',interval '10 minutes'),('m2',interval '-1 minute'),('m3',interval '10 minutes'),('m4',interval '10 minutes'),('m5',interval '10 minutes'),('m6',interval '10 minutes'),('m7',interval '10 minutes'),('m8',interval '10 minutes'),('m9',interval '10 minutes')) v(m,delta)");
 await query("postgres","update uv022_test.pre_scope set cutoff_at=to_timestamp("+(baselineMs-3000)+"/1000.0),fixture_post_plan="+jsonLiteral(plan)+" where study_id='http-fixture' and member_key='m1'");
 const issue=(role,member,digest,value)=>query(role,"select uv022_test.issue_pre_review('http-fixture','ok',"+quote(member)+",'"+digest+"',"+jsonLiteral(value)+")");
 await assert.rejects(issue(src,"m1",hash,packet));
 await assert.rejects(issue(preserve,"m1",hash,packet));
 await assert.rejects(query(reviewer,"select * from uv022_test.commit_reviewed_pre('http-fixture','ok','m1')"));
 await assert.rejects(query(preserve,"select body from uv022_test.source_binding"));
 assert.equal(await issue(reviewer,"m2",hash,packet),"HOLD_CUTOFF_OR_CUSTODY");
 assert.equal(await issue(reviewer,"m3","0".repeat(64),packet),"HOLD_REVIEW_SCOPE");
 assert.equal(await issue(reviewer,"m3",hash,{...packet,sourceId:"forbidden"}),"HOLD_REVIEW_SCOPE");
 assert.equal(await issue(reviewer,"m3",hash,{...packet,featureValues:{...packet.featureValues,scheduled_arrival_utc:123}}),"HOLD_REVIEW_SCOPE");
 assert.equal(await issue(reviewer,"m1",hash,packet),"REVIEWED_TEST_ONLY");
 assert.equal(await issue(reviewer,"m1",hash,packet),"HOLD_NO_REPLAY");
 const ref={studyId:"http-fixture",opportunityId:"ok",memberKey:"m1"};
 const args=x=>[x.studyId,x.opportunityId,x.memberKey].map(quote).join(",");
 const prePort={
  readReviewedPre:async(x)=>{const v=await query(preserve,"select uv022_test.read_reviewed_pre("+args(x)+")");return v?JSON.parse(v):null},
  commitReviewedPreOnce:async(x)=>{const [status,packetId]=(await query(preserve,"select * from uv022_test.commit_reviewed_pre("+args(x)+")")).split("|");return {status,packetId}},
  readIndependentPre:async(x,id)=>{assert.match(id,/^[a-f0-9-]{36}$/);const v=await query(reader,"select uv022_test.read_independent_pre("+args(x)+",'"+id+"'::uuid)");return {status:v?"VERIFIED_COMMIT":"MISSING",packetId:id,packet:v?JSON.parse(v):null}}
 };
 const preserved=await preserveReviewedPreOnce(ref,prePort);assert.equal(preserved.status,"PRE_FRAGMENT_VERIFIED");assert.equal(preserved.labelQualified,false);
 assert.equal((await preserveReviewedPreOnce(ref,prePort)).status,"HOLD_NO_REPLAY");
 await query("postgres","insert into uv022_test.opportunity(study_id,id,starts_at,ends_at,units,fixture_scope_verified,fixture_rights_reviewed,retention_eligible_seconds,retention_max_seconds,route_kind) values('http-fixture','post-denied',clock_timestamp()-interval '1 minute',clock_timestamp()+interval '2 minutes',2,true,true,0,1800,'POST')");
 assert.equal((await collectOriginalOnce("post-denied",port())).status,"HOLD_POST_SCOPE");assert.equal(hits,2);
 const issueDetached=(role,value)=>query(role,"select uv022_test.issue_detached_post('http-fixture','ok','m1',"+jsonLiteral(value)+")");
 await assert.rejects(issueDetached(src,plan));
 assert.equal(await issueDetached(reviewer,{...plan,legKey:"wrong"}),"HOLD_POST_SCOPE");
 assert.equal(await issueDetached(reviewer,plan),"DETACHED_REVIEWED_TEST_ONLY");
 assert.equal(await issueDetached(reviewer,plan),"HOLD_NO_REPLAY");
 const sharedPackets={};
 for(const [member,memberPlan] of Object.entries(memberPlans)){
  await query("postgres","update uv022_test.pre_scope set cutoff_at=to_timestamp("+(baselineMs-3000)+"/1000.0),fixture_post_plan="+jsonLiteral(memberPlan)+" where study_id='http-fixture' and member_key="+quote(member));
  assert.equal(await issue(reviewer,member,hash,packet),"REVIEWED_TEST_ONLY");
  const x=await preserveReviewedPreOnce({...ref,memberKey:member},prePort);
  assert.equal(x.status,"PRE_FRAGMENT_VERIFIED");sharedPackets[member]=x.packetId;
  assert.equal(await query(reviewer,"select uv022_test.issue_detached_post('http-fixture','ok',"+quote(member)+","+jsonLiteral(memberPlan)+")"),"DETACHED_REVIEWED_TEST_ONLY");
 }
 assert.equal(await query("postgres","select count(*)||':'||count(distinct opportunity_id) from uv022_test.post_scope where study_id='http-fixture'"),"6:1");
 assert.equal(await query(reader,"select uv022_test.read_conditional_bundle('http-fixture','"+preserved.packetId+"'::uuid)"),"");
 // A reviewed but uncommitted peer becomes late before actual writer execution.
 assert.equal(await issue(reviewer,"m3",hash,packet),"REVIEWED_TEST_ONLY");
 await query("postgres","update uv022_test.pre_scope set cutoff_at=clock_timestamp()-interval '1 second' where study_id='http-fixture' and member_key='m3'");
 assert.equal((await preserveReviewedPreOnce({...ref,memberKey:"m3"},prePort)).status,"HOLD_CUTOFF_OR_CUSTODY");
 // A committed fragment with no timely independent observation must remain
 // pending, never qualify, and be removed with its temporary source mapping.
 assert.equal(await issue(reviewer,"m4",hash,packet),"REVIEWED_TEST_ONLY");
 const lateRef={...ref,memberKey:"m4"};
 const pending=await prePort.commitReviewedPreOnce(lateRef);assert.equal(pending.status,"COMMITTED");
 assert.equal(await query(reader,"select uv022_test.read_durable_packet('http-fixture','"+pending.packetId+"'::uuid)"),"");
 await query("postgres","update uv022_test.pre_scope set cutoff_at=clock_timestamp()-interval '1 second' where study_id='http-fixture' and member_key='m4'");
 assert.equal((await prePort.readIndependentPre(lateRef,pending.packetId)).status,"MISSING");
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
 assert.equal(await query("postgres","select count(*) from uv022_test.pre_candidate where study_id='http-fixture'"),"0");
 assert.equal(await query("postgres","select count(*) from uv022_test.pre_review where study_id='http-fixture'"),"0");
 assert.equal(await query("postgres","select count(*) from uv022_test.pre_scope where study_id='http-fixture'"),"0");
 const durable=await query(reader,"select uv022_test.read_durable_packet('http-fixture','"+preserved.packetId+"'::uuid)");
 assert.deepEqual(JSON.parse(durable),packet);
 assert.equal(await query("postgres","select count(*) from uv022_test.packet_b where study_id='http-fixture'"),"6");
 assert.equal(await query(reader,"select uv022_test.read_durable_packet('http-fixture','"+pending.packetId+"'::uuid)"),"");
 assert.equal(await query(reader,"select uv022_test.read_independent_pre('http-fixture','ok','m1','"+preserved.packetId+"'::uuid)"),"");
 assert.equal((await preserveReviewedPreOnce(ref,prePort)).status,"NO_REVIEW");
 console.log("UV022_PG16_PRE_PACKET_B_SURVIVES_RETENTION_TEST_ONLY");
 assert.equal((await collectOriginalOnce("ok",port())).status,"HOLD_NO_REPLAY");
 assert.equal((await collectOriginalOnce("empty",port())).status,"HOLD_NO_REPLAY");
 assert.equal(hits,2);
 // The synthetic geometry uses compressed elapsed time, not a scientific
 // six-hour sampling claim. PRE has already been deleted before the POST GET.
 await sleep(Math.max(0,baselineMs-Date.now()+100));
 await query("postgres","update uv022_test.study set paid_stop=true where id='http-fixture'");
 assert.equal((await collectOriginalOnce("post",port())).status,"HOLD_SCOPE_OR_STOP");assert.equal(hits,2);
 await query("postgres","update uv022_test.study set paid_stop=false where id='http-fixture'");
 const collected=await collectOriginalOnce("post",port());
 assert.equal(collected.status,"ORIGINAL_BOUND_PRE_WORK_REGISTERED");
 assert.equal(collected.enqueuedCount,0);
 assert.equal(hits,3);
 const digest=createHash("sha256").update(postBytes).digest("hex");
 const postRef={studyId:"http-fixture",opportunityId:"post",packetId:preserved.packetId};
 const postArgs=x=>{assert.match(x.packetId,/^[a-f0-9-]{36}$/);return [quote(x.studyId),quote(x.opportunityId),"'"+x.packetId+"'::uuid"].join(",")};
 const reviewPost=(role,x,d)=>query(role,"select uv022_test.issue_post_review("+postArgs(x)+",'"+d+"')");
 const peer=member=>({...postRef,packetId:sharedPackets[member]});
 await assert.rejects(reviewPost(src,postRef,digest));
 assert.equal(await reviewPost(reviewer,postRef,"0".repeat(64)),"HOLD_POST_SCOPE");
 assert.equal(await reviewPost(reviewer,peer("m6"),digest),"HOLD_POST_MEMBER_AMBIGUOUS");
 assert.equal(await reviewPost(reviewer,peer("m7"),digest),"NO_POST_MEMBER");
 assert.equal(await reviewPost(reviewer,peer("m9"),digest),"POST_REVIEWED_TEST_ONLY");
 // Expiry of one member's association must not veto its peers.
 await query("postgres","update uv022_test.temporary_original set earliest_delete_at=clock_timestamp()-interval '2 seconds',hard_deadline_at=clock_timestamp()-interval '1 second' where study_id='http-fixture' and lane='private' and id='post-"+sharedPackets.m9+"'");
 assert.equal(await reviewPost(reviewer,postRef,digest),"POST_REVIEWED_TEST_ONLY");
 assert.equal(await reviewPost(reviewer,peer("m5"),digest),"POST_REVIEWED_TEST_ONLY");
 // m8 remains unreviewed until the automatic settlement scan completes.
 // Verify exact signed millisecond arithmetic before expiry. The durable
 // table stores only the approved binary event, never the reconstructable delta.
 assert.equal(await query("postgres","select reviewed_delta_ms from uv022_test.post_scope where packet_id='"+preserved.packetId+"'::uuid"),"-899999");
 assert.equal(await query("postgres","select reviewed_delta_ms from uv022_test.post_scope where packet_id='"+sharedPackets.m5+"'::uuid"),"900000");
 assert.equal(await query("postgres","select count(*) from information_schema.columns where table_schema='uv022_test' and table_name='packet_outcome' and column_name in ('revision_minutes','reviewed_delta_ms')"),"0");
 const postPort={
  readReviewedPost:async x=>{const s=await query(preserve,"select uv022_test.reviewed_post_value("+postArgs(x)+")");return s?JSON.parse(s):null},
  commitReviewedPostOnce:async x=>({status:await query(preserve,"select uv022_test.commit_reviewed_post("+postArgs(x)+")")}),
  readIndependentPost:async x=>{const s=await query(reader,"select uv022_test.verify_reviewed_post("+postArgs(x)+")");return s?JSON.parse(s):null}
 };
 assert.equal((await settleConditionalPostOnce(peer("m9"),postPort)).status,"HOLD_POST_SCOPE");
 assert.equal((await settleConditionalPostOnce(peer("m6"),postPort)).status,"NO_POST_REVIEW");
 assert.equal((await settleConditionalPostOnce(peer("m7"),postPort)).status,"NO_POST_REVIEW");
 const readBundle=async id=>{const s=await query(reader,"select uv022_test.read_conditional_bundle('http-fixture','"+id+"'::uuid)");return s?JSON.parse(s):null};
 // Real committed outcome with lost acknowledgement. Fresh reentry
 // recovers only this exact pending row; no additional physical GET.
 assert.equal((await postPort.commitReviewedPostOnce(postRef)).status,"COMMITTED");
 assert.equal(await readBundle(preserved.packetId),null);
 assert.equal((await postPort.commitReviewedPostOnce(postRef)).status,"COMMITTED_PENDING_READBACK");
 await assert.rejects(query(src,"select * from uv022_test.read_due_reviewed_post('http-fixture',4)"));
 const scheduledPost={...postPort,readDueReviewedPost:async(limit,skip)=>{
  const value=await query(preserve,"select * from uv022_test.read_due_reviewed_post('http-fixture',"+limit+","+jsonLiteral(skip)+")");
  return value?value.split("\n").map(line=>{const [opportunityId,packetId]=line.split("|");return {studyId:"http-fixture",opportunityId,packetId}}):[];
 }};
 assert.equal((await scheduledPost.readDueReviewedPost(4,[])).length,2);
 const postCfg={limit:1,parallelism:1,signal:new AbortController().signal},postScan=newPreScan();
 assert.equal((await settlementTick(scheduledPost,postCfg,postScan)).verified,1);
 assert.equal((await settlementTick(scheduledPost,postCfg,postScan)).verified,1);
 assert.equal((await settlementTick(scheduledPost,postCfg,postScan)).status,"NO_DUE_WORK");
 assert.equal((await settleConditionalPostOnce(postRef,postPort)).status,"HOLD_NO_REPLAY");
 assert.equal(await reviewPost(reviewer,peer("m8"),digest),"POST_REVIEWED_TEST_ONLY");
 assert.equal((await postPort.commitReviewedPostOnce(peer("m8"))).status,"COMMITTED");
 assert.equal(await readBundle(sharedPackets.m8),null);
 const bundle=await readBundle(preserved.packetId);
 assert.deepEqual(bundle,{pre:packet,outcome:{targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:0}});
 const bundle2=await readBundle(sharedPackets.m5);
 assert.deepEqual(bundle2,{pre:packet,outcome:{targetKind:"provider_schedule_revision_abs_ge_15_min",state:"observed",value:1}});
 assert.equal(await query("postgres","select count(*)||':'||count(*) filter(where independently_verified) from uv022_test.packet_outcome where packet_id in (select packet_id from uv022_test.packet_b where study_id='http-fixture')"),"3:2");
 assert.equal(hits,3);
 // Advance the fixture's deletion eligibility to model the later authorized
 // geometry retirement; production clocks are never changed by the worker.
 await query("postgres","update uv022_test.temporary_original set earliest_delete_at=least(earliest_delete_at,clock_timestamp()) where study_id='http-fixture' and lane='private'");
 const stop2=new AbortController();
 await runRetentionWorker({port:retentionPort,lane:"primary",intervalMs:5,limit:32,maxBatches:4,signal:stop2.signal,report:()=>stop2.abort()});
 const stop3=new AbortController();
 await runRetentionWorker({port:retentionPort,lane:"private",intervalMs:5,limit:32,maxBatches:4,signal:stop3.signal,report:()=>stop3.abort()});
 assert.equal(await query("postgres","select count(*) from uv022_test.post_scope where study_id='http-fixture'"),"0");
 assert.equal(await query("postgres","select remaining_units from uv022_test.study where id='http-fixture'"),"1000");
 assert.equal(await query("postgres","select count(*) from uv022_test.temporary_original where study_id='http-fixture'"),"0");
 assert.deepEqual(await readBundle(preserved.packetId),bundle);
 assert.deepEqual(await readBundle(sharedPackets.m5),bundle2);
 for(const m of ["m6","m7","m8","m9"])assert.equal(await readBundle(sharedPackets[m]),null);
 assert.equal(await query("postgres","select count(*) from uv022_test.packet_outcome where packet_id in (select packet_id from uv022_test.packet_b where study_id='http-fixture')"),"2");
 console.log("UV022_PG16_SHARED_ONE_POST_SIX_ASSOCIATIONS_TWO_DURABLE_BUNDLES_TEST_ONLY");
 assert.equal((await collectOriginalOnce("post",port())).status,"HOLD_NO_REPLAY");assert.equal(hits,3);
 // UV020 D18: observed 8 bound originals, 167 member observations, only
 // 3 PRE tasks. This fixture preserves the aggregate geometry, NOT actual
 // member identity/eligibility: all 167 are synthetic eligible candidates.
 const loadStudy="enrollment-fixture", sizes=[70,70,8,8,8,1,1,1];
 await query("postgres","insert into uv022_test.study values('enrollment-fixture',false,false,1016,1000,64); insert into uv022_test.cohort_split values('enrollment-fixture',1,'train')");
 const digests=[];
 for(let i=0;i<sizes.length;i++){
  const qid="q"+i, members=Array.from({length:sizes[i]},(_,j)=>"m"+(j+1)),body=Buffer.from(JSON.stringify({fixtureMembers:members}));
  await query("postgres","insert into uv022_test.opportunity(study_id,id,starts_at,ends_at,units,fixture_scope_verified,fixture_rights_reviewed,retention_eligible_seconds,retention_max_seconds) values('enrollment-fixture',"+quote(qid)+",clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',2,true,true,0,1800)");
  assert.equal(await query(src,"select uv022_test.reserve_source('enrollment-fixture',"+quote(qid)+")"),"RESERVED_TEST_ONLY");
  assert.equal(await query(src,"select uv022_test.claim_dispatch('enrollment-fixture',"+quote(qid)+")"),"DISPATCH_CLAIMED_TEST_ONLY");
  assert.equal(await query(src,"select uv022_test.bind_and_enqueue('enrollment-fixture',"+quote(qid)+","+quote("raw-"+qid)+",decode('"+body.toString("hex")+"','hex'),"+members.length+",array["+members.map(quote).join(",")+"]::text[])"),"BOUND_AND_ENQUEUED_TEST_ONLY");
  digests.push(createHash("sha256").update(body).digest("hex"));
 }
 assert.equal(await query("postgres","select count(*)||':'||sum(member_count)||':'||sum(eligible_count) from uv022_test.source_binding where study_id='enrollment-fixture'"),"8:167:167");
 assert.equal(await query("postgres","select count(*)||':'||count(distinct opportunity_id) from uv022_test.pre_candidate where study_id='enrollment-fixture'"),"167:8");
 // Eight independently reviewed examples, not all 167 observations.
 await query("postgres","insert into uv022_test.pre_scope(study_id,opportunity_id,member_key,cutoff_at,review_lead_seconds,horizon,cohort_bucket,split,dictionary_sha256,terms_sha256,derived_review_sha256,field_rules) select study_id,opportunity_id,member_key,statement_timestamp()+interval '5 minutes',0,'T-6h',1,'train','"+dictionary+"','"+terms+"','"+derived+"',"+jsonLiteral(rules)+" from uv022_test.pre_candidate where study_id='enrollment-fixture' and member_key='m1'");
 for(let i=0;i<8;i++)assert.equal(await query(reviewer,"select uv022_test.issue_pre_review('enrollment-fixture',"+quote("q"+i)+",'m1','"+digests[i]+"',"+jsonLiteral(packet)+")"),"REVIEWED_TEST_ONLY");
 await assert.rejects(query(src,"select * from uv022_test.read_due_reviewed_pre('enrollment-fixture',4)"));
 const pendingRef={studyId:loadStudy,opportunityId:"q0",memberKey:"m1"};
 const lostAck=await prePort.commitReviewedPreOnce(pendingRef);
 assert.equal(lostAck.status,"COMMITTED");assert.equal(await query(reader,"select uv022_test.read_durable_packet('enrollment-fixture','"+lostAck.packetId+"'::uuid)"),"");
 let writerCalls=0;
 const scheduledPre={...prePort,
  readDueReviewedPre:async(limit,skip)=>{
   const value=await query(preserve,"select * from uv022_test.read_due_reviewed_pre('enrollment-fixture',"+limit+","+jsonLiteral(skip)+")");
   return value?value.split("\n").map(line=>{const [opportunityId,memberKey,packetId]=line.split("|");return {studyId:loadStudy,opportunityId,memberKey,packetId:packetId||null}}):[];
  },
  commitReviewedPreOnce:async(ref)=>{writerCalls++;return prePort.commitReviewedPreOnce(ref)}
 };
 const scan=newPreScan(),cfg={limit:4,parallelism:2,signal:new AbortController().signal};
 assert.equal((await preservationTick(scheduledPre,cfg,scan)).verified,4);
 assert.equal((await preservationTick(scheduledPre,cfg,scan)).verified,4);
 assert.equal((await preservationTick(scheduledPre,cfg,scan)).status,"NO_DUE_WORK");
 assert.equal(writerCalls,7);
 assert.equal(await query("postgres","select count(*) from uv022_test.packet_b where study_id='enrollment-fixture' and independently_verified"),"8");
 assert.deepEqual(JSON.parse(await query(reader,"select uv022_test.read_durable_packet('enrollment-fixture','"+lostAck.packetId+"'::uuid)")),packet);
 console.log("UV022_PG16_8_ORIGINAL_167_MEMBER_ENROLLMENT_AND_PRE_DRAIN_TEST_ONLY");
 console.log("UV022_PG16_DETACHED_CONDITIONAL_BUNDLE_TEST_ONLY");
 console.log("UV022_PG16_RESTRICTED_HTTP_BYTE_CUSTODY_PASS_NO_PROVIDER");
}finally{await new Promise(resolve=>server.close(resolve))}
