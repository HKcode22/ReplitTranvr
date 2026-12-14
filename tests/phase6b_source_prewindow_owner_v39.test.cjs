"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {summarize,read}=require("../scripts/v39_phase6b_source_prewindow_owner.cjs");
const at="2026-12-12T02:36:00.000Z",first="2026-12-12T05:45:00.000Z",last="2026-12-12T09:30:00.000Z",latest="2026-12-12T05:46:00.000Z";
const row={horizon:"T-6h",prepared:64,prearmed:0,reserved:0,bound:0,reserved_without_binding:0,stopped_unreserved:0,elapsed_unreserved:0,open_unreserved:0,future_unreserved:64,parent_lead_screen:0,unreserved_units:128,prearm_mismatch:0,elapsed_prearmed_unreserved:0,elapsed_never_prearmed_unreserved:0,future_prearmed_unreserved:0,first_planned_utc:first,last_planned_utc:last,next_planned_utc:first,next_hard_latest_utc:latest};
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


test("W074/F010/C009 D17 original T24 prearm lookahead and elapsed maintenance regression",()=>{
 const first="2026-12-12T15:45:00.000Z",last="2026-12-12T19:30:00.000Z";
 const original={...row,horizon:"T-24h",first_planned_utc:first,last_planned_utc:last,next_planned_utc:first,next_hard_latest_utc:"2026-12-12T15:46:00.000Z"};
 for(const [at,risk] of [["2026-12-12T14:14:59.999Z",false],["2026-12-12T14:15:00.000Z",true],["2026-12-12T15:44:59.999Z",true]]){
  const r=summarize(17,at,[original],custody,[budget],0);
  assert.equal(r.maintenanceRisk.withinLookahead,risk);
  assert.equal(r.maintenanceRisk.status,risk?"ORIGINAL_SOURCE_WINDOW_AT_RISK_AVOID_ORDINARY_PAUSE":"INCOMPLETE_DAY_SCOPE_NO_SAFE_PAUSE_INFERENCE");
  assert.equal(r.maintenanceRisk.automaticPauseOrResumeAuthorized,false);
 }
 const opened={...original,future_unreserved:60,open_unreserved:4,parent_lead_screen:60};
 const live=summarize(17,first,[opened],custody,[{...budget,future_units:120,open_units:8}],0);
 assert.equal(live.maintenanceRisk.openUnreserved,4);
 assert.equal(live.maintenanceRisk.status,"ORIGINAL_SOURCE_WINDOW_AT_RISK_AVOID_ORDINARY_PAUSE");
 const elapsed={...original,future_unreserved:0,elapsed_unreserved:64,elapsed_never_prearmed_unreserved:64,unreserved_units:0,next_planned_utc:null,next_hard_latest_utc:null};
 const after=summarize(17,"2026-12-12T20:00:00.000Z",[elapsed],custody,[],0);
 assert.equal(after.maintenanceRisk.elapsedUnreserved,64);
 assert.equal(after.maintenanceRisk.status,"INCOMPLETE_DAY_SCOPE_NO_SAFE_PAUSE_INFERENCE");
 assert.equal(after.maintenanceRisk.otherDayOrLaneClearanceVerified,false);
 assert.equal(after.providerCalls,0);assert.equal(after.databaseWrites,0);
});

test("F003/F010 W063/H063 W074/H074: D17 47 prearms / 4 reservations / 32 elapsed; exact cross-count not inferred from marginal totals",()=>{
 // Actual owner aggregate geometry; the 19/13 split is synthetic, not an
 // inferred historical cause. Production must get these fields from SQL.
 const t6={...row,prearmed:47,reserved:4,bound:2,reserved_without_binding:2,elapsed_unreserved:32,
  elapsed_prearmed_unreserved:19,elapsed_never_prearmed_unreserved:13,future_prearmed_unreserved:24,
  future_unreserved:28,parent_lead_screen:4,unreserved_units:56};
 const ledger=[{...budget,future_units:56}],p=[{horizon:"T-6h",bound_queries:2,queries_with_pre:0,queries_with_cutoff_safe_created_pre:0,
  source_linked_pre_rows:0,cutoff_safe_created_pre_rows:0,verified_task_linked_cutoff_safe_pre_rows:0}];
 const out=summarize(17,at,[t6],custody,ledger,0,p);
 assert.equal(out.horizons[1].elapsed_prearmed_unreserved,19);
 assert.equal(out.horizons[1].elapsed_never_prearmed_unreserved,13);
 assert.equal(out.horizons[1].future_prearmed_unreserved,24);
 assert.equal(out.elapsedPrearmedNotProofOfHttpOrSpecificFailure,true);
 assert.equal(out.missingPrearmNotProofOfSchedulerCause,true);
 for(const delta of [{elapsed_never_prearmed_unreserved:12},{future_prearmed_unreserved:29},
  {elapsed_prearmed_unreserved:14,elapsed_never_prearmed_unreserved:18},
  {future_prearmed_unreserved:25},{parent_lead_screen:5},{prearmed:40}])
  assert.throws(()=>summarize(17,at,[{...t6,...delta}],custody,ledger,0,p));
});
