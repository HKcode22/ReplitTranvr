import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {project,projectNearExpiryRows,readInventory,readNativeShapeInventory,projectStudyPreservationRows,projectPrivateRetentionBoundaries,readPrivateRetentionBoundaryInventory,PRIVATE_RETENTION_BOUNDARY_SQL} from "../scripts/v39_phase5b_retention_p7_inventory_owner.mjs";
const row={"run_day_index":2,"horizon":"T-6h","bindings":44,"timely_bindings":44,"live_payloads":0,"expired_metadata_only":44,"other_custody":0,"historical_members":500,"linked_pre_rows":0,"cutoff_safe_pre_rows":0},b={"rows":0,"unexpired":0,"links":0,"policies":1},at="2026-11-27T08:41:46.236Z";
test("T114 expired original metadata remains an acquisition, not a retained PRE",()=>{
 const x=project([row],[],b,at);
 assert.equal(x.days[1].bindings,44);assert.equal(x.days[1].expired_metadata_only,44);
 assert.equal(x.days[1].live_payloads,0);assert.equal(x.totals.historical_members,500);
 assert.equal(x.totals.linked_pre_rows,0);assert.equal(x.storagePresenceNotTrainingEligibility,true);
 assert.equal(x.days[0].status,"NO_BINDING_METADATA_OBSERVED");
});
test("T114 distinguish live, unknown custody and global research fragments",()=>{
 const x=project([{...row,live_payloads:40,expired_metadata_only:0,other_custody:4}],[{split:"train",horizon:"T-6h",rows:3,unexpired:2}],{...b,rows:1,unexpired:1},at);
 assert.equal(x.totals.other_custody,4);assert.equal(x.phase7Storage.fragmentCounts[0].unexpired,2);
 assert.equal(x.phase7Storage.scope,"GLOBAL_PRIVATE_STORAGE_NOT_EXACT_STUDY_OR_DAY_ATTRIBUTION");
});
test("T114 contradicting counts, duplicate cells and invalid storage counts refuse",()=>{
 for(const args of [[[row,row],[],b,at],[[{...row,expired_metadata_only:43}],[],b,at],[[{...row,timely_bindings:45}],[],b,at],[[{...row,cutoff_safe_pre_rows:1}],[],b,at],[[],[{split:"train",horizon:"T-6h",rows:1,unexpired:2}],b,at],[[],[],{...b,unexpired:1},at]])assert.throws(()=>project(...args),/COUNT_CONTRADICTION/);
});
test("T114 read-only owner transaction emits no successful receipt on rollback failure",async()=>{
 const calls=[];const c={async query(sql){calls.push(sql);if(sql.startsWith("SELECT current_database"))return {rows:[{db:true,owner:true,login:true,primary:true,ro:true,at:new Date(at)}]};if(sql.startsWith("SELECT manifest_sha256"))return {rows:[{manifest_sha256:"a".repeat(64)}]};if(sql.includes("WITH bound"))return {rows:[row]};if(sql.startsWith("SELECT split,horizon"))return {rows:[]};if(sql.includes("derived_release_bundle_v39"))return {rows:[b]};if(sql==="ROLLBACK")throw Error("fixture lost rollback");return {rows:[]};}};
 await assert.rejects(()=>readInventory(c),/lost rollback/);
 assert.equal(calls[0],"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 assert.equal(calls.filter(x=>x==="ROLLBACK").length,1);
 assert.ok(calls.every(x=>!/^(INSERT|UPDATE|DELETE|COMMIT|ALTER|CREATE)\b/i.test(x)));
});

const near={candidate_ordinal:1,global_count:1,study_scope_status:"ACTIVE_STUDY_SCOPE",
 run_day_index:4,slot_id:"HUB",horizon:"T-24h",query_state:"ACTIVE",
 source_available_at_utc:"2026-11-27T20:00:00.000Z",raw_persisted_at_utc:"2026-11-27T19:59:00.000Z",
 access_deadline_utc:"2026-11-28T01:00:00.000Z",expected_members:18,observed_members:18,
 native_shape_pass_members:0,cutoff_lead_prescreen_members:0,task_count:0,
 task_ready:0,task_claimed:0,task_write_started_unknown:0,task_verified_on_time:0,
 task_missed:0,task_quarantined:0,source_linked_pre_rows:0,cutoff_safe_pre_rows:0,
 day_private_packet_rows:0,day_t24_pre_packet_rows:0};
test("T127 reconciles each next-hour original to study scope and existing work without certifying eligibility",()=>{
 const x=projectNearExpiryRows([near],"2026-11-28T00:30:00.000Z",1);
 assert.equal(x.candidates[0].runDayIndex,4);
 assert.equal(x.candidates[0].airportStratum,"HUB");
 assert.equal(x.candidates[0].horizon,"T-24h");
 assert.equal(x.candidates[0].reconciliation,"NO_NATIVE_SHAPE_PASS_MEMBER");
 assert.equal(x.candidates[0].existingV0087Tasks.total,0);
 assert.equal(x.candidates[0].sourceLinkedPreRows,0);
 assert.equal(x.candidates[0].privatePacketsForStudyDay.sourceLinkedToThisOriginal,false);
 assert.equal(x.finalScientificEligibilityCertified,false);
 assert.equal(x.stage14PermitIssued,false);
 assert.equal(x.approachingExpiryWithNativePreScreenOriginals,0);
 assert.equal(x.databaseWrites,0);
 assert.equal("population_query_id" in x.candidates[0],false);
});
test("T127 no scoped open prescreen member cannot become a pending near-expiry original",()=>{
 const first={...near,global_count:2,access_deadline_utc:"2026-11-28T00:40:00.000Z"};
 const second={...near,candidate_ordinal:2,global_count:2,study_scope_status:"OTHER_MANIFEST",
  run_day_index:null,slot_id:null,horizon:null,query_state:null,expected_members:null,
  observed_members:0,native_shape_pass_members:0,cutoff_lead_prescreen_members:0,
  access_deadline_utc:"2026-11-28T01:20:00.000Z"};
 const x=projectNearExpiryRows([first,second],"2026-11-28T00:30:00.000Z",2);
 assert.equal(x.approachingExpiryWithNativePreScreenOriginals,0);
 assert.equal(x.nativeCutoffLeadPreScreenMembers,0);
});
test("T127 separates prospective prescreen, uncertain write, committed PRE, and clock failure",()=>{
 const at="2026-11-28T00:30:00.000Z";
 const projectOne=change=>projectNearExpiryRows([{...near,...change}],at,1);
 const pending=projectOne({native_shape_pass_members:1,cutoff_lead_prescreen_members:1});
 assert.equal(pending.approachingExpiryWithNativePreScreenOriginals,1);
 assert.equal(pending.finalScientificEligibilityCertified,false);
 const unknown=projectOne({native_shape_pass_members:1,cutoff_lead_prescreen_members:1,
  task_count:1,task_write_started_unknown:1});
 assert.equal(unknown.approachingExpiryWithNativePreScreenOriginals,0);
 assert.equal(unknown.uncertainOriginalsRequiringReconciliation,1);
 assert.match(unknown.candidates[0].reconciliation,/NO_REPLAY/);
 const committed=projectOne({native_shape_pass_members:1,cutoff_lead_prescreen_members:1,
  source_linked_pre_rows:1,cutoff_safe_pre_rows:1});
 assert.equal(committed.candidates[0].reconciliation,"CUTOFF_SAFE_PRE_PRESENT_PACKET_B_LINK_UNVERIFIED");
 assert.equal(committed.approachingExpiryWithNativePreScreenOriginals,0);
 const clockFailed=projectOne({native_shape_pass_members:1,cutoff_lead_prescreen_members:0});
 assert.equal(clockFailed.candidates[0].reconciliation,"NATIVE_SHAPE_PRESENT_BUT_CUTOFF_LEAD_PRESCREEN_FAILED");
});
test("T127 rejects a denominator mismatch, expired candidate, malformed scope, and unsafe row identity",()=>{
 assert.throws(()=>projectNearExpiryRows([near],"2026-11-28T00:30:00.000Z",2),/COUNT_OR_CLOCK/);
 assert.throws(()=>projectNearExpiryRows([{...near,access_deadline_utc:"2026-11-28T00:29:59.000Z"}],"2026-11-28T00:30:00.000Z",1),/ROW_SHAPE/);
 assert.throws(()=>projectNearExpiryRows([{...near,slot_id:"UNKNOWN"}],"2026-11-28T00:30:00.000Z",1),/SIGNED_SCOPE/);
 const redacted=projectNearExpiryRows([{...near,population_query_id:"must-not-leak"}],"2026-11-28T00:30:00.000Z",1);
 assert.equal(JSON.stringify(redacted).includes("must-not-leak"),false);
});

test("S011 live exact source/PRE/Packet B metadata separate from training eligibility and historical loss",()=>{
 const x={run_day_index:4,horizon:"T-6h",near_expiry_ordinal:1,exact_source_binding:true,linked_pre_rows:3,cutoff_safe_pre_rows:2,exact_live_pre_rows:2,live_packet_b_link_rows:1};
 const expected={candidates:[{studyScope:"ACTIVE_STUDY_SCOPE",candidateOrdinal:1,runDayIndex:4,horizon:"T-6h",sourceLinkedPreRows:3,cutoffSafeSourceLinkedPreRows:2}]};
 const v=projectStudyPreservationRows([x,{...x,near_expiry_ordinal:null,linked_pre_rows:0,cutoff_safe_pre_rows:0,exact_live_pre_rows:0,live_packet_b_link_rows:0,population_query_id:"private"}],expected);
 assert.equal(v.cells[0].liveOriginals,2);assert.equal(v.cells[0].livePacketBMetadataLinks,1);
 assert.equal(v.nearExpiry[0].exactLivePreWithoutLivePacketBMetadataLink,1);
 assert.equal(v.trainingEligibilityCertified,false);assert.equal(v.missingLiveLinkNotProofOfHistoricalLoss,true);
 assert.equal(JSON.stringify(v).includes("private"),false);
 for(const patch of [{live_packet_b_link_rows:3},{exact_source_binding:false},{near_expiry_ordinal:2},{cutoff_safe_pre_rows:1}])assert.throws(()=>projectStudyPreservationRows([{...x,...patch}],expected),/METADATA_SCOPE/);
 assert.throws(()=>projectStudyPreservationRows([x,x]),/METADATA_SCOPE/);
});

test("S008/S011 T114 both owner metadata audits clean up a lost BEGIN acknowledgement once",async()=>{
 for(const read of [readInventory,c=>readNativeShapeInventory(c,4)]){
  const calls=[];
  const c={async query(sql){calls.push(sql);if(sql.startsWith("BEGIN"))throw Error("fixture lost BEGIN acknowledgement");return {rows:[]};}};
  await assert.rejects(()=>read(c),/lost BEGIN acknowledgement/);
  assert.deepEqual(calls,["BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY","ROLLBACK"]);
 }
});

test("S008/S011 T114 both metadata audits share bounded timeout and exact manifest context",async()=>{
 for(const read of [readInventory,c=>readNativeShapeInventory(c,4)]){
  const calls=[];
  const c={async query(sql){
   calls.push(sql);
   if(sql.startsWith("SELECT current_database"))return {rows:[{db:true,owner:true,login:true,primary:true,ro:true,at:new Date(at)}]};
   if(sql.startsWith("SELECT manifest_sha256"))return {rows:[{manifest_sha256:"invalid"}]};
   return {rows:[]};
  }};
  await assert.rejects(()=>read(c),/MANIFEST/);
  assert.deepEqual(calls.filter(x=>x.startsWith("SET LOCAL")),["SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'"]);
  assert.equal(calls.filter(x=>x==="ROLLBACK").length,1);
  assert.equal(calls.length,5,"stop before scientific or private packet queries");
 }
});

const emptyBoundaryRows=()=>["PACKETS","INDEX_REVISIONS","INDEX_HEADS"].flatMap(lane=>["ACTIVE_STUDY","OTHER_MANIFEST"].map(scope=>({lane,scope,rows:0,due:0,next5:0,next15:0,next30:0,next60:0,later:0,earliest_boundary:null})));
test("F015 private deadline forecast has disjoint bins, counts only and no deletion authority",()=>{
 const rows=emptyBoundaryRows();
 rows[0]={...rows[0],rows:4,due:1,next5:1,next15:1,later:1,earliest_boundary:new Date(at)};
 rows[2]={...rows[2],rows:2,next15:1,next30:1,earliest_boundary:new Date(Date.parse(at)+900000)};
 rows[4]={...rows[4],rows:1,next30:1,earliest_boundary:new Date(Date.parse(at)+900001)};
 const q=projectPrivateRetentionBoundaries(rows,at);
 assert.equal(q.cells[0].due,1);assert.equal(q.cells[0].rows,4);assert.equal(q.cells[4].next30,1);
 assert.equal(q.earlyDeletionAuthorized,false);assert.equal(q.dependencySafetyCertified,false);
 assert.equal(q.hardContentDeadlineClassificationCertified,false);assert.equal(q.databaseWrites,0);
 assert.equal(q.headsSubsetOfRevisions,true);
 for(const change of [r=>r.pop(),r=>r[1]=r[0],r=>r[0].rows++,r=>r[0].due=-1,r=>r[0].earliest_boundary=new Date(Date.parse(at)+1),r=>r[4].next30=2,r=>{r[4].rows=2;r[4].next30=2},r=>r[1].earliest_boundary=at]){
  const copy=structuredClone(rows);change(copy);assert.throws(()=>projectPrivateRetentionBoundaries(copy,at),/PRIVATE_RETENTION_BOUNDARY_COUNTS/);
 }
});
test("F015 deadline forecast reuses owner-only read snapshot and emits no content/identity or writes",async()=>{
 const calls=[];const manifest="a".repeat(64);
 const c={async query(sql,args){calls.push({sql,args});
  if(sql.startsWith("SELECT current_database"))return {rows:[{db:true,owner:true,login:true,primary:true,ro:true,at:new Date(at)}]};
  if(sql.startsWith("SELECT manifest_sha256"))return {rows:[{manifest_sha256:manifest}]};
  if(sql===PRIVATE_RETENTION_BOUNDARY_SQL){assert.deepEqual(args,[manifest]);return {rows:emptyBoundaryRows()};}
  return {rows:[]};
 }};
 const q=await readPrivateRetentionBoundaryInventory(c);assert.equal(q.cells.length,6);
 assert.equal(calls[0].sql,"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 assert.equal(calls.at(-1).sql,"ROLLBACK");
 assert.equal(JSON.stringify(q).includes(manifest),false);
 assert.doesNotMatch(PRIVATE_RETENTION_BOUNDARY_SQL,/payload_bytes|review_wire_bytes|logical_path|\b(DELETE|INSERT|UPDATE|ALTER|GRANT)\b/i);
 const lost={query:async(sql,args)=>{if(sql==="ROLLBACK")throw Error("fixture lost rollback");return c.query(sql,args);}};
 await assert.rejects(()=>readPrivateRetentionBoundaryInventory(lost),/lost rollback/);
});


test("F015/W067/H067/S040: the existing retention workflow has independent primary and research admission and serialization",()=>{
 const raw=readFileSync(new URL("../.github/workflows/phase5-primary-fids-expiry-no-provider.yml",import.meta.url),"utf8");
 const start=raw.indexOf("\n  primary-fids-expiry:\n"),middle=raw.indexOf("\n  phase7-expiry:\n");
 assert.ok(start>0&&middle>start);
 const [top,primary,research]=[raw.slice(0,start),raw.slice(start,middle),raw.slice(middle)];
 const gate=x=>x.slice(x.indexOf("    if: >-"),x.indexOf("    runs-on:"));
 assert.doesNotMatch(top,/^concurrency:/m);
 assert.match(primary,/    concurrency:\n      group: p5-primary-fids-expiry-main\n      cancel-in-progress: false/);
 assert.match(research,/    concurrency:\n      group: p7-durable-research-expiry-main\n      cancel-in-progress: false/);
 assert.doesNotMatch(primary+research,/^    needs:/m);
 assert.doesNotMatch(gate(primary),/vars\.P7_/);
 assert.doesNotMatch(gate(research),/vars\.P5_PRIMARY_|vars\.P6_PRIVATE_EPOCH_/);
 for(const [job,pin,enabled,approval] of [[primary,"P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA","P5_PRIMARY_FIDS_EXPIRY_ENABLED","P5_PRIMARY_FIDS_EXPIRY_APPROVAL"],[research,"P7_EXPIRY_APPROVED_MAIN_SHA","P7_EXPIRY_ENABLED","P7_EXPIRY_APPROVAL"]]){
  const q=gate(job);
  assert.ok(q.includes("vars."+pin+" == github.sha"));
  assert.ok(q.includes("inputs.approved_main_sha == github.sha"));
  assert.ok(q.includes("vars."+enabled+" == 'true'"));
  assert.ok(q.includes("vars."+approval+" == 'APPLY_"));
  assert.ok(q.includes("vars.P6_FULL_RETENTION_BACKSTOP_ENABLED == 'true'"));
  assert.ok(job.includes('test "$GITHUB_RUN_ATTEMPT" = 1'));
  assert.ok(job.includes('test -z "$DATABASE_URL$V39_DATABASE_RUNTIME_URL$AERODATABOX_API_KEY$RAPIDAPI_KEY$AERODATABOX_WEBHOOK_SECRET"'));
  // Guard against accidental parenthesis drift in the fixed workflow gate.
  let depth=0;for(const c of q){if(c==="(")depth++;if(c===")")depth--;assert.ok(depth>=0);}
  assert.equal(depth,0);
 }
 assert.ok(gate(primary).includes("vars.P6_PRIVATE_EPOCH_EXPIRY_APPROVAL == 'APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER'"));
 assert.match(top,/cron: '7,22,37,52 \* \* \* \*'/);
});
