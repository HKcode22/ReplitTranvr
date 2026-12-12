"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {summarize,read}=require("../scripts/v39_phase6b_source_prewindow_owner.cjs");
const at="2026-12-12T02:36:00.000Z",first="2026-12-12T05:45:00.000Z",last="2026-12-12T09:30:00.000Z",latest="2026-12-12T05:46:00.000Z";
const row={horizon:"T-6h",prepared:64,prearmed:0,reserved:0,bound:0,reserved_without_binding:0,stopped_unreserved:0,elapsed_unreserved:0,open_unreserved:0,future_unreserved:64,parent_lead_screen:0,unreserved_units:128,prearm_mismatch:0,first_planned_utc:first,last_planned_utc:last,next_planned_utc:first,next_hard_latest_utc:latest};
const custody={claims:1,revisions:1,live_revisions:1,foreign_revisions:0,head_deadline_utc:"2026-12-13T00:00:00.000Z",source_registries:4,live_source_registries:4,foreign_source_registries:0,earliest_live_registry_deadline_utc:"2026-12-13T00:00:00.000Z"};
const budget={charge_day_utc:"2026-12-12",future_units:128,open_units:0,remaining_units:384};
test("future prepared rows are not missing or prematurely required to be prearmed; absent horizons are unknown",()=>{
 const r=summarize(16,at,[row],custody,[budget],0);
 assert.equal(r.horizons[0].prepared,null);assert.equal(r.horizons[1].prepared,64);assert.equal(r.horizons[1].prearmed,0);
 assert.equal(r.physicalUtcBudgets[0].observed_envelope_fits,true);assert.equal(r.childAdmissionOrPaidExecutionCertified,false);
 const missing=summarize(16,at,[row],{...custody,revisions:0,live_revisions:0,head_deadline_utc:null},[{...budget,remaining_units:null}],0);
 assert.equal(missing.signedCustody.claimedMissingHead,true);assert.equal(missing.physicalUtcBudgets[0].observed_envelope_fits,null);
 for(const rs of [[row,row],[{...row,future_unreserved:63}],[{...row,parent_lead_screen:65}],[{...row,reserved_without_binding:1}]])assert.throws(()=>summarize(16,at,rs,custody,[budget],0));
 assert.throws(()=>summarize(16,at,[row],custody,[{...budget,future_units:126}],0));
});
test("owner census reads fixed aggregate scopes in one read-only transaction and rolls back",async()=>{
 const sql=[];const c={query:async(q,args)=>{
  sql.push(q);if(q.startsWith("BEGIN")||q.startsWith("SET LOCAL")||q==="ROLLBACK")return {rows:[]};
  if(q.includes("current_database()"))return {rows:[{db:true,owner:true,login:true,primary:true,ro:true,version:160000,at}]};
  if(q.startsWith("SELECT manifest_sha256"))return {rows:[{manifest_sha256:"a".repeat(64)}]};
  if(q.startsWith("WITH bound AS")){assert.deepEqual(args,["a".repeat(64),16]);assert.match(q,/EXISTS\(/);return {rows:[]};}
  if(q.includes("q.horizon")){assert.deepEqual(args,["a".repeat(64),16]);return {rows:[row]};}
  if(q.includes("signed_run_day_epoch_claim"))return {rows:[custody]};
  if(q.startsWith("WITH due"))return {rows:[budget]};
  if(q.includes("adb_incident_stop"))return {rows:[{n:0}]};
  throw Error("unexpected");
 }};
 const r=await read(c,16);assert.equal(r.databaseWrites,0);assert.match(sql[0],/READ ONLY$/);assert.equal(sql.at(-1),"ROLLBACK");
 assert.ok(sql.every(q=>!/(INSERT INTO|UPDATE |DELETE FROM|payload_bytes)/.test(q)));
});

test("bound-query PRE metadata cannot be confused with paid bindings or independent witness proof",()=>{
 const bound={...row,prearmed:32,reserved:32,bound:16,reserved_without_binding:16,future_unreserved:32,unreserved_units:64};
 const p={horizon:"T-6h",bound_queries:16,queries_with_pre:3,queries_with_cutoff_safe_created_pre:2,source_linked_pre_rows:9,cutoff_safe_created_pre_rows:6,verified_task_linked_cutoff_safe_pre_rows:5};
 const ledger=[{...budget,future_units:64}];
 const r=summarize(16,at,[bound],custody,ledger,0,[p]);
 assert.deepEqual(r.preservation[1],p);assert.equal(r.preservationLimits.createdAtIsNotCommitProof,true);
 assert.equal(r.preservationLimits.verifiedTaskLinkIsNotIndependentWitnessProof,true);
 assert.equal(r.preservationLimits.trainingEligibilityCertified,false);
 for(const bad of [[],[p,p],[{...p,bound_queries:15}],[{...p,verified_task_linked_cutoff_safe_pre_rows:7}],[{...p,queries_with_pre:0}],[{...p,queries_with_cutoff_safe_created_pre:4}]])assert.throws(()=>summarize(16,at,[bound],custody,ledger,0,bad));
});
