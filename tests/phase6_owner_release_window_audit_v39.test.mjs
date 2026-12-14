import {test} from "node:test";
import assert from "node:assert/strict";
import audit from "../scripts/v39_phase6_owner_daily_science_audit.cjs";
const {readReleaseWindowExposure,readSourceWindowAttribution,readDurableStorageIntegrity,readProbeSurfaceInventory,readPostDayCustodyInventory}=audit;
const manifest="a".repeat(64),start="2026-12-14T03:55:20.000Z",observed="2026-12-14T05:00:05.452Z";
const row=(exposure,window_state,prepared,reserved,bound,extra={})=>({exposure,window_state,run_day_index:18,horizon:"T-6h",
 prepared,reserved,bound,unreserved:prepared-reserved,reserved_without_original:reserved-bound,binding_without_reservation:0,...extra});
test("historical missing reservations and future queries do not demonstrate a new release failure",async()=>{
 let n=0;
 const db={query:async(sql,args)=>{n++;assert.deepEqual(args,[manifest,start]);assert.match(sql,/hard_latest_dispatch_utc<\$2::timestamptz/);assert.match(sql,/planned_dispatch_utc>=\$2::timestamptz/);assert.match(sql,/transaction_timestamp\(\)/);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|ALTER|DROP)\b/i);
 return {rows:[row("BEFORE_BOUNDARY","ELAPSED",2368,940,593),row("ON_OR_AFTER_BOUNDARY","FUTURE",256,0,0)]}}};
 const a=await readReleaseWindowExposure(db,manifest,observed,start);
 assert.equal(n,1);assert.equal(a.exposureStatus,"NO_POST_BOUNDARY_PREPARED_WINDOW_DUE");
 assert.deepEqual(a.counts,{beforeBoundary:2368,crossingBoundary:0,afterBoundaryElapsed:0,afterBoundaryOpen:0,afterBoundaryFuture:256,afterBoundaryElapsedUnreserved:0,afterBoundaryElapsedBound:0});
 assert.equal(a.ownerBoundaryNotVerifiedExecutableProvenance,true);assert.equal(a.preparedNotSignedAdmission,true);assert.equal(a.providerCalls,0);
});
test("crossing windows excluded from new release denominator; open is not elapsed",async()=>{
 const db={query:async()=>({rows:[row("CROSSES_BOUNDARY","ELAPSED",4,0,0),row("ON_OR_AFTER_BOUNDARY","ELAPSED",16,12,9),row("ON_OR_AFTER_BOUNDARY","OPEN",4,0,0),row("ON_OR_AFTER_BOUNDARY","FUTURE",12,0,0)]})};
 const a=await readReleaseWindowExposure(db,manifest,observed,start);
 assert.equal(a.exposureStatus,"POST_BOUNDARY_PREPARED_WINDOWS_DUE");assert.equal(a.counts.crossingBoundary,4);
 assert.equal(a.counts.afterBoundaryElapsed,16);assert.equal(a.counts.afterBoundaryElapsedUnreserved,4);
 assert.equal(a.counts.afterBoundaryOpen,4);assert.equal(a.counts.afterBoundaryFuture,12);
});
test("invalid, noncanonical, or future boundary refuses without a DB query",async()=>{
 const db={query:async()=>{throw Error("UNEXPECTED_DB_QUERY")}};
 for(const value of ["","2026-12-14","2026-12-14T03:55:20Z","2026-12-14T05:00:05.453Z","2026-02-30T00:00:00.000Z"])
  await assert.rejects(readReleaseWindowExposure(db,manifest,observed,value),/OWNER_RELEASE_OBSERVATION_BOUNDARY/);
});
test("inconsistent funnel counts fail instead of silently producing a rate",async()=>{
 const db={query:async()=>({rows:[row("ON_OR_AFTER_BOUNDARY","ELAPSED",4,3,2,{unreserved:2})]})};
 await assert.rejects(readReleaseWindowExposure(db,manifest,observed,start),/OWNER_RELEASE_EXPOSURE_COUNTS/);
});

test("durable inventory distinguishes expired mappings from missing derived data and labels from fragments",async()=>{
 const f={cohort_bucket:13,split:"train",horizon:"T-24h",unexpired:180,digest_verified:180,row_binding_verified:180,active_policy_metadata_matched:180,live_mapping:0,without_live_mapping:180,storage_verified_policy_metadata_matched:180,privateValue:"NEVER_PRINT"};
 const b={bundle_kind:"STANDALONE_CONDITIONAL_T6",unexpired:1,digest_verified:1,row_binding_verified:1,storage_verified_recognized:1,privateValue:"NEVER_PRINT"};
 const calls=[];
 const c={query:async(sql,args)=>{calls.push(sql);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|ALTER|DROP)\b/i);
  if(calls.length===1){assert.deepEqual(args,[manifest]);assert.match(sql,/sha256\(packet_bytes\)/);assert.match(sql,/l.expires_at_utc>transaction_timestamp/);return {rows:[f]};}
  assert.match(sql,/sha256\(payload_bytes\)/);assert.match(sql,/STANDALONE_CONDITIONAL_T6/);return {rows:[b]};}};
 const a=await readDurableStorageIntegrity(c,manifest,observed);
 assert.equal(calls.length,2);assert.equal(a.fragments[0].without_live_mapping,180);
 assert.equal(a.fragments[0].storage_verified_policy_metadata_matched,180);
 assert.equal(a.bundles[0].bundle_kind,"STANDALONE_CONDITIONAL_T6");
 assert.equal(a.byteIntegrityNotScientificTrainingCertification,true);
 assert.equal(a.providerCalls,0);assert.equal(a.databaseWrites,0);
 assert.doesNotMatch(JSON.stringify(a),/NEVER_PRINT/);
 for(const bad of [{...f,live_mapping:1},{...f,digest_verified:179},{...f,cohort_bucket:-1}]){
  let n=0;await assert.rejects(readDurableStorageIntegrity({query:async()=>({rows:++n===1?[bad]:[]})},manifest,observed),/OWNER_DURABLE_INTEGRITY_COUNTS/);
 }
 const zero=await readDurableStorageIntegrity({query:async()=>({rows:[]})},manifest,observed);
 assert.deepEqual(zero.fragments,[]);assert.deepEqual(zero.bundles,[]);
});
test("probe census distinguishes absent surfaces from actual zero counts",async()=>{
 const db={query:async(sql,args)=>{
  if(sql.startsWith("SELECT to_regclass"))return {rows:[{present:args[0]!=="clean.adb_probe_reconciliation_evidence"}]};
  assert.match(sql,/^SELECT count\(\*\)::int n FROM clean\.adb_(anchor_probe|probe_budget_day)$/);
  return {rows:[{n:sql.endsWith("adb_anchor_probe")?3:0}]};
 }};
 const a=await readProbeSurfaceInventory(db,observed);
 assert.deepEqual(a.rows,[{surface:"adb_anchor_probe",rows:3},{surface:"adb_probe_budget_day",rows:0},{surface:"adb_probe_reconciliation_evidence",rows:null}]);
 assert.equal(a.probeMetadataNotDurablePredictorOrLabelProof,true);
});

test("heartbeat missing claimed index is visible separately from live or never-claimed days",async()=>{
 const base={run_day_index:16,claim_present:true,index_revisions:0,live_index_revisions:0,latest_index_retention_utc:null,retained_packets:0,retained_post_packets:0,live_post_packets:0};
 let n=0;
 const c={query:async(sql,args)=>{assert.deepEqual(args,[manifest]);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|ALTER|DROP|payload_bytes|review_wire_bytes)\b/i);
  return {rows:++n===1?[{...base,privateValue:"NEVER_PRINT"},{...base,run_day_index:17,claim_present:false},
   {...base,run_day_index:18,index_revisions:1,live_index_revisions:1,latest_index_retention_utc:observed,retained_packets:2}]:
   [{reviewed_calls:0,reservations:0}]} }};
 const a=await readPostDayCustodyInventory(c,manifest,observed);
 assert.deepEqual(a.rows.map(r=>r.custody),["CLAIM_WITHOUT_LIVE_REVISION","NO_LIVE_REVISION_OR_CLAIM","LIVE_REVISION_METADATA_PRESENT"]);
 assert.equal(a.retirementAndHistoricalCompletionNotInferredFromClaim,true);
 assert.equal(a.studyOutcomeLedger.reservations,0);
 assert.doesNotMatch(JSON.stringify(a),/NEVER_PRINT/);
 await assert.rejects(readPostDayCustodyInventory({query:async()=>({rows:[{...base,live_index_revisions:1}]})},manifest,observed),/OWNER_POST_CUSTODY_COUNTS/);
});


test("UV020 F003/F010/F015 W063/W067: prearmed but unreserved is distinct from provider-response failure; exact airport and signed slot",async()=>{
 const x={run_day_index:18,horizon:"T-6h",airport_icao:"KSFO",slot_id:"HUB",planned_dispatch_utc:"2026-12-14T04:00:00.000Z",hard_latest_dispatch_utc:"2026-12-14T04:01:00.000Z",window_state:"ELAPSED",prepared:8,never_prearmed:0,prearmed_without_reservation:8,reserved_without_original:0,bound_original:0,inconsistent_chain:0,privateValue:"DO_NOT_EXPORT"};
 const guard={hard_due_live_payloads:10,invalid_expired_live_payloads:0,v0104_blocking_rows:10,unresolved_deletion_stops:0,privateValue:"DO_NOT_EXPORT"};
 let n=0;
 const db=(row=x,g=guard)=>({query:async(sql,args)=>{
  assert.doesNotMatch(sql,/\\b(INSERT|UPDATE|DELETE|ALTER|DROP)\\b/i);
  if(++n%2===1){assert.deepEqual(args,[manifest,start]);assert.match(sql,/phase5_fids_github_prearm_v39/);assert.match(sql,/airport_icao/);assert.match(sql,/planned_dispatch_utc>=\\$2/);return {rows:[row]};}
  assert.match(sql,/raw_persisted_at_utc<=transaction_timestamp\\(\\)-interval '24 hours'/);return {rows:[g]};
 }});
 const q=await readSourceWindowAttribution(db(),manifest,observed,start);
 assert.equal(q.counts.ELAPSED.prearmed_without_reservation,8);
 assert.equal(q.counts.ELAPSED.reserved_without_original,0);
 assert.equal(q.currentGlobalV0104Guard.v0104_blocking_rows,10);
 assert.equal(q.currentGuardNotHistoricalCausation,true);
 assert.equal(q.reservationNotProviderHttpOrBillingProof,true);
 assert.equal(q.rows[0].airport_icao,"KSFO");
 assert.doesNotMatch(JSON.stringify(q),/DO_NOT_EXPORT/);
 n=0;await assert.rejects(readSourceWindowAttribution(db({...x,never_prearmed:1}),manifest,observed,start),/OWNER_SOURCE_ATTRIBUTION_COUNTS/);
 n=0;await assert.rejects(readSourceWindowAttribution(db(x,{...guard,v0104_blocking_rows:9}),manifest,observed,start),/OWNER_SOURCE_RETENTION_GUARD_COUNTS/);
 await assert.rejects(readSourceWindowAttribution({query:()=>{throw Error("UNEXPECTED_DB_QUERY")}},manifest,observed,"2026-12-14"),/OWNER_SOURCE_ATTRIBUTION_BOUNDARY/);
});
