// Disposable local PG16 only; exact owner audit executes real SQL, not a mock.
import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {PILOT_MANIFEST,PILOT_CALENDAR,PILOT_PRESERVATION_SQL,readProspectivePilotScope,projectProspectivePilotPreservation} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";
import {DAY8_T24_PROJECTION_PATH,DAY8_T24_PROJECTION_READ_SQL,readHostedDay8T24Preservation} from "../scripts/v39_phase5b_hosted_t24_preservation_readonly.mjs";
import pg from "pg";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {DAY8_SETTLEMENT_MIGRATION,DAY8_SETTLEMENT_READ_SQL,DAY8_SETTLEMENT_RECORD_SQL,settleHostedDay8OriginalPost,verifyHostedDay8SettlementReadiness} from "../scripts/v39_phase5b_hosted_day8_post_settlement_v39.mjs";
import {DAY8_OPERATION_CUSTODY_PATH,DAY8_CUSTODY_APPEND_SQL,DAY8_CUSTODY_READ_SQL,appendHostedDay8OperationCustody,readHostedDay8OperationCustody} from "../scripts/v39_phase5b_hosted_operation_custody_v39.mjs";
import {readInventory,readNativeShapeInventory} from "../scripts/v39_phase5b_retention_p7_inventory_owner.mjs";
import {withPrimaryExpiryReadSnapshot,runP5PrimaryExpiry,trackPrimaryExpiryConnectionFaults} from "../scripts/v39_phase5_primary_fids_expiry_github_v39.mjs";
import {readP6NonpaidCalendarSnapshot} from "../scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
import {readP6ConditionalQueryScope} from "../scripts/v39_phase5b_conditional_query_scope_owner.mjs";
import {readP6SourceSlotRows,readP6SourceRunReceiptRows} from "../scripts/v39_phase5b_signed_calendar_coverage_owner.mjs";
const adminUrl="postgresql://postgres:postgres@127.0.0.1:5432/neondb?sslmode=disable";
const ownerUrl="postgresql://neondb_owner:ci-only-scope@127.0.0.1:5432/neondb?sslmode=disable";
const digest=x=>createHash("sha256").update(x).digest("hex");
test("T086 real PostgreSQL 16 parses and executes the actual owner query with production-shaped columns",async t=>{
 assert.equal(process.env.P6_SCOPE_DISPOSABLE_PG16,"1");
 assert.equal(process.env.DATABASE_URL,adminUrl);
 assert.equal(process.env.ADB_AUTO_COLLECT,"0");
 assert.equal(process.env.V39_PHASE6_PROCESS_ARMED,"0");
 for(const key of ["AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","V39_DATABASE_RUNTIME_URL"])assert.ok(!process.env[key]);
 const a=new pg.Client({connectionString:adminUrl});
 const c=new pg.Client({connectionString:ownerUrl});
 try{
  await a.connect();
  const identity=(await a.query("SELECT current_database() db, current_user AS actor, current_setting('server_version_num')::int v, inet_server_addr()::text ip")).rows[0];
  assert.equal(identity.db,"neondb");assert.equal(identity.actor,"postgres");assert.ok(identity.v>=160000&&identity.v<170000);
  // Deliberately use a fresh fixture schema, no migration or production DSN.
  await a.query("CREATE ROLE neondb_owner LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD 'ci-only-scope'");
  await a.query("ALTER DATABASE neondb OWNER TO neondb_owner");
  await c.connect();
  await c.query("CREATE SCHEMA clean; CREATE SCHEMA phase6_private");
  await c.query("CREATE TABLE clean.adb_phase6_authorization(manifest_sha256 text,calendar_hash text,enabled boolean,revoked_at_utc timestamptz); CREATE TABLE clean.adb_phase6_calendar_day(calendar_hash text,run_day_index integer,scheduled_start_utc timestamptz,PRIMARY KEY(calendar_hash,run_day_index)); CREATE TABLE clean.phase5_fids_allowed_query_v39(query_digest text PRIMARY KEY,manifest_sha256 text,run_day_index integer,horizon text,planned_dispatch_utc timestamptz,rights_review_sha256 text); CREATE TABLE phase6_private.frozen_native_packet_v39(logical_path text PRIMARY KEY,run_day_index integer,manifest_sha256 text,kind text,retention_not_after_utc timestamptz,externally_reviewed_at_utc timestamptz,rights_sha256 text,content_sha256 text,payload_bytes bytea)");
  const m=digest("manifest"),cal=digest("calendar"),rights=digest("rights"),protocol=digest("protocol");
  const at=Date.now(),stamp=n=>new Date(at+n*3600000).toISOString();
  const reviewed=stamp(-1),planned=stamp(2),cohort=stamp(26),expiry=stamp(30);
  await c.query("INSERT INTO clean.adb_phase6_authorization VALUES($1,$2,true,NULL)",[m,cal]);
  await c.query("INSERT INTO clean.adb_phase6_calendar_day VALUES($1,3,$2),($1,4,$3)",[cal,stamp(24),cohort]);
  async function fixture(name,{marker=true,extra=false,expired=false,absent=false,drift=false,hashDrift=false,wrongRights=false,late=false}={}){
   const q=digest(name);
   await c.query("INSERT INTO clean.phase5_fids_allowed_query_v39 VALUES($1,$2,4,'T-24h',$3,$4)",[q,m,planned,rights]);
   if(absent)return;
   const body={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:m,queryDigestSha256:q,plan:{
    independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,reviewedProviderRightsSha256:wrongRights?digest("other"):rights,
    day:{runDayIndex:4,scheduledStartUtc:cohort},acquisition:{runDayIndex:4,horizon:"T-24h",scheduledRequestUtc:drift?stamp(3):planned}
   }};
   if(marker)body.plan.conditionalService={cohortStartUtc:cohort,effectiveUtc:stamp(-2),protocolSha256:protocol,reviewedConditionalServiceScope:true,...(extra?{extra:true}:{})};
   const b=Buffer.from(JSON.stringify(body));
   await c.query("INSERT INTO phase6_private.frozen_native_packet_v39 VALUES($1,4,$2,'SOURCE_QUERY_PACKET',$3,$4,$5,$6,$7)",["data-collection/phase5/frozen/sourceq_d4_"+q+".json",m,expired?stamp(-1):expiry,late?planned:reviewed,wrongRights?digest("other"):rights,hashDrift?digest("wrong"):digest(b),b]);
  }
  await fixture("valid");await fixture("native",{marker:false});await fixture("extra",{extra:true});
  await fixture("expired",{expired:true});await fixture("absent",{absent:true});await fixture("drift",{drift:true});
  await fixture("hash",{hashDrift:true});await fixture("rights",{wrongRights:true});await fixture("late",{late:true});
  const x=await readP6ConditionalQueryScope(c),cell=x.cells.find(z=>z.day===4&&z.horizon==="T-24h");
  assert.equal(cell.prepared,9);assert.equal(cell.futurePrepared,9);
  assert.deepEqual(cell.counts,{LIVE_PACKET_UNAVAILABLE:2,PACKET_LEDGER_PARITY_UNVERIFIED:4,NO_CONDITIONAL_SOURCE_MARKER:1,CONDITIONAL_MARKER_INVALID:1,CONDITIONAL_MARKER_CLOCK_AND_SHAPE_MATCH_NOT_SIGNATURE_PROOF:1});
  assert.equal(x.packetSignatureVerified,false);assert.equal(x.actualPreCommitVerified,false);
  assert.equal(x.databaseWrites,0);assert.equal(x.providerCalls,0);
  const counts=(await c.query("SELECT (SELECT count(*)::int FROM clean.phase5_fids_allowed_query_v39) q,(SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39) p")).rows[0];
  assert.deepEqual(counts,{q:9,p:8});
  const who=(await c.query("SELECT current_user=session_user AS same, NOT rolsuper AS non_super FROM pg_roles WHERE rolname=current_user")).rows[0];
  assert.deepEqual(who,{same:true,non_super:true});
  await t.test("T102/T103 exact combined calendar and custody snapshot uses restricted login and rolls back",async()=>{
   // Fixture ACL only: no production grant or proof of production permissions.
   const role="phase5_p30_prepare_login_20261107";
   await a.query("CREATE ROLE phase5_p30_prepare_login_20261107 LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD 'ci-only-custody'");
   await c.query("GRANT USAGE ON SCHEMA clean TO phase5_p30_prepare_login_20261107");
   // Match only the calendar/draw columns needed by the combined read;
   // preserve all fixture restrictions on the prepared rows and writes.
   await c.query("ALTER TABLE clean.adb_phase6_calendar_day ADD COLUMN config_hash text, ADD COLUMN frame_hash text; CREATE TABLE clean.adb_sampling_draw(run_day_index integer)");
   await c.query("UPDATE clean.adb_phase6_calendar_day SET config_hash=$1,frame_hash=$2",[digest("config"),digest("frame")]);
   await c.query("INSERT INTO clean.adb_sampling_draw VALUES(4),(4),(4),(4)");
   await c.query("GRANT SELECT ON clean.adb_phase6_calendar_day,clean.adb_sampling_draw,clean.phase5_fids_allowed_query_v39 TO phase5_p30_prepare_login_20261107");
   const pool=new pg.Pool({connectionString:"postgresql://"+role+":ci-only-custody@127.0.0.1:5432/neondb?sslmode=disable",max:1});
   const ctx={mode:"conditional_custody",trust:{manifestSha256:m},requestedDay:4};
   try{
    const who=(await pool.query("SELECT current_user AS actor, NOT rolsuper AS non_super FROM pg_roles WHERE rolname=current_user")).rows[0];
    assert.deepEqual(who,{actor:role,non_super:true});
    const positive=await readP6NonpaidCalendarSnapshot(pool,ctx);
    assert.equal(positive.prepared.count,9);
    assert.equal(new Date(positive.prepared.clock).toISOString(),positive.prepared.clock);
    assert.ok(Date.parse(positive.prepared.clock)>=Date.parse(positive.clock));
    assert.deepEqual(positive.calendar.map(x=>[x.run_day_index,x.draw_n]),[[3,0],[4,4]]);
    assert.equal((await readP6NonpaidCalendarSnapshot(pool,{...ctx,requestedDay:5})).prepared.count,0);
    assert.equal((await readP6NonpaidCalendarSnapshot(pool,{...ctx,trust:{manifestSha256:digest("foreign")}})).prepared.count,0);
    // The same reusable connection must leave read-only transaction state.
    assert.equal((await pool.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
    await assert.rejects(pool.query("UPDATE clean.phase5_fids_allowed_query_v39 SET run_day_index=5"),e=>e.code==="42501");
    await c.query("REVOKE SELECT ON clean.phase5_fids_allowed_query_v39 FROM phase5_p30_prepare_login_20261107");
    await assert.rejects(readP6NonpaidCalendarSnapshot(pool,ctx),e=>e.code==="42501");
    assert.equal((await pool.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
    // Ordinary mode must not access the revoked prepared table.
    const ordinary=await readP6NonpaidCalendarSnapshot(pool,{mode:"manual"});
    assert.equal(ordinary.prepared,null);assert.equal(ordinary.calendar.length,2);
    await c.query("GRANT SELECT ON clean.phase5_fids_allowed_query_v39 TO phase5_p30_prepare_login_20261107");
    assert.equal((await readP6NonpaidCalendarSnapshot(pool,ctx)).prepared.count,9);
    await c.query("REVOKE SELECT ON clean.adb_sampling_draw FROM phase5_p30_prepare_login_20261107");
    await assert.rejects(readP6NonpaidCalendarSnapshot(pool,ctx),e=>e.code==="42501");
    assert.equal((await pool.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
    await c.query("GRANT SELECT ON clean.adb_sampling_draw TO phase5_p30_prepare_login_20261107");
   }finally{await pool.end();}
  });
  await t.test("T092 execute actual slot aggregate with real PG16, bound and missing reservations separated",async()=>{
   await c.query("ALTER TABLE clean.phase5_fids_allowed_query_v39 ADD COLUMN slot_id text NOT NULL DEFAULT 'HUB', ADD COLUMN airport_icao text NOT NULL DEFAULT 'WSSS', ADD COLUMN state text NOT NULL DEFAULT 'PREPARED', ADD COLUMN hard_latest_dispatch_utc timestamptz, ADD COLUMN prediction_cutoff_utc timestamptz");
   await c.query("UPDATE clean.phase5_fids_allowed_query_v39 SET hard_latest_dispatch_utc=$1,prediction_cutoff_utc=$2",[stamp(4),stamp(5)]);
   await c.query("CREATE TABLE clean.phase5_fids_physical_attempt_v39(manifest_sha256 text,query_digest text, reservation_sha256 text,charged_reserved_units int); CREATE TABLE clean.phase5_fids_original_binding_v39(manifest_sha256 text,query_digest text,reservation_sha256 text,population_query_id uuid,bound_at_utc timestamptz,normalized_members_count int)");
   await c.query("INSERT INTO clean.phase5_fids_physical_attempt_v39 VALUES($1,$2,$3,2),($1,$4,$5,2)",[m,digest("valid"),digest("r1"),digest("native"),digest("r2")]);
   await c.query("INSERT INTO clean.phase5_fids_original_binding_v39 VALUES($1,$2,$3,'00000000-0000-0000-0000-000000000001',$4,12)",[m,digest("valid"),digest("r1"),stamp(2)]);
   await c.query("ALTER TABLE clean.phase5_fids_physical_attempt_v39 ADD COLUMN github_run_id text");
   await c.query("UPDATE clean.phase5_fids_physical_attempt_v39 SET github_run_id=CASE WHEN query_digest=$1 THEN '123' ELSE '456' END",[digest("valid")]);
   await c.query("UPDATE clean.phase5_fids_allowed_query_v39 SET slot_id='MID_A',airport_icao='KBUF' WHERE query_digest=$1",[digest("native")]);
   await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   try{
    const rows=await readP6SourceSlotRows(c,m);
    const hub=rows.find(x=>x.slot_id==="HUB"),mid=rows.find(x=>x.slot_id==="MID_A");
    assert.deepEqual(hub,{run_day_index:4,horizon:"T-24h",slot_id:"HUB",airport_icao:"WSSS",prepared:8,reservations:1,bindings:1,timely_bindings:1,stopped_unreserved:0,elapsed_unreserved:0,open_unreserved:0,future_unreserved:7,reserved_units:2,normalized_member_observations:12});
    assert.deepEqual(mid,{run_day_index:4,horizon:"T-24h",slot_id:"MID_A",airport_icao:"KBUF",prepared:1,reservations:1,bindings:0,timely_bindings:0,stopped_unreserved:0,elapsed_unreserved:0,open_unreserved:0,future_unreserved:0,reserved_units:2,normalized_member_observations:0});
    const receipts=[{runId:123,status:"TIMELY_ORIGINAL_REPORTED_BY_CHILD"},{runId:456,status:"HTTP_NO_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF"}];
    const corroborated=await readP6SourceRunReceiptRows(c,m,receipts);
    assert.deepEqual(corroborated.rows.map(x=>[x.slot_id,x.runs,x.bound,x.timely_bindings]),[["HUB",1,1,1],["MID_A",1,0,0]]);
    await assert.rejects(readP6SourceRunReceiptRows(c,m,[{...receipts[0],runId:999}]),/RUN_RECEIPT_LEDGER_IDENTITY/);
    await assert.rejects(readP6SourceRunReceiptRows(c,m,[{...receipts[1],runId:123}]),/RUN_RECEIPT_CUSTODY_CONTRADICTION/);
   }finally{await c.query("ROLLBACK");}
  });

  await t.test("T118 native field census uses actual PG16, overlapping failures, exact live originals and count parity",async()=>{
   await c.query("ALTER TABLE clean.phase5_fids_original_binding_v39 ADD COLUMN response_hash text, ADD COLUMN source_expires_at_utc timestamptz");
   await c.query("UPDATE clean.phase5_fids_original_binding_v39 SET response_hash=$1,source_expires_at_utc=$2,bound_at_utc=$3,normalized_members_count=7",[digest("response"),stamp(3),stamp(-1)]);
   await c.query("CREATE TABLE clean.fids_query_response(population_query_id uuid PRIMARY KEY,response_hash text,raw_payload jsonb,raw_expired_at_utc timestamptz,source_airport_icao text,query_direction text); CREATE TABLE clean.flight_population(id integer PRIMARY KEY,population_query_id uuid,analytic_identity_id text,canonical_flight_instance_id text,source_airport_icao text,dep_airport_icao text,population_role text,scope_classification text,codeshare_resolution_status text,source_type text,response_hash text,provider_content_expired_at_utc timestamptz,query_direction text,population_member_id text,dep_scheduled_utc timestamptz)");
   const pop="00000000-0000-0000-0000-000000000001",expiredPop="00000000-0000-0000-0000-000000000002";
   const response=digest("response");
   await c.query("INSERT INTO clean.fids_query_response VALUES($1,$2,'{}',NULL,'WSSS','Departure'),($3,NULL,NULL,$4,'KBUF','Departure')",[pop,response,expiredPop,stamp(-1)]);
   await c.query("INSERT INTO clean.phase5_fids_original_binding_v39(manifest_sha256,query_digest,reservation_sha256,population_query_id,bound_at_utc,normalized_members_count,response_hash,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,1,$6,$5)",[m,digest("native"),digest("r2"),expiredPop,stamp(-1),digest("expired")]);
   const row=async(id,identity,canonical,dep,scope,leg,hash,scheduled)=>{
    await c.query("INSERT INTO clean.flight_population VALUES($1,$2,$3,$4,'WSSS',$5,'requested_airport_primary',$6,$7,'fids',$8,NULL,'Departure','member',$9)",[id,pop,identity,canonical,dep,scope,leg,hash,scheduled]);
   };
   await row(1,"native-good","native-good","WSSS","confirmed_core","confirmed_operating_leg",response,stamp(30));
   await row(2,"provisional-1",null,null,"unknown","unknown",response,null);
   await row(3,"native-dup","native-dup","WSSS","confirmed_core","confirmed_operating_leg",response,stamp(30));
   await row(4,"native-dup","native-dup","WSSS","confirmed_core","confirmed_operating_leg",response,stamp(30));
   await row(5,"native-other","native-other","WSSS","confirmed_core","confirmed_operating_leg",digest("wrong"),stamp(30));
   await row(6,"leg:p5v1:invalid","leg:p5v1:invalid","WSSS","confirmed_core","confirmed_operating_leg",response,stamp(30));
   await c.query("INSERT INTO clean.flight_population VALUES(7,$1,'native-bad','native-bad','KBUF','WSSS','context','confirmed_core','confirmed_operating_leg','other',$2,$3,'Arrival',NULL,$4)",[pop,response,stamp(-1),stamp(30)]);
   const result=await readNativeShapeInventory(c,4);
   assert.equal(result.cells.length,1);
   const cell=result.cells[0];
   assert.equal(cell.live_originals,1);assert.equal(cell.observed_members,7);assert.equal(cell.expected_members,7);
   assert.equal(cell.all_shape_fields_pass,1);assert.equal(cell.duplicate_identity,2);
   assert.equal(cell.invalid_identity_shape,1);assert.equal(cell.source_airport_mismatch,1);assert.equal(cell.nonprimary_role,1);
   assert.equal(cell.nonfids_source,1);assert.equal(cell.expired_member_marker,1);assert.equal(cell.wrong_direction,1);assert.equal(cell.missing_member_id,1);
   assert.equal(cell.canonical_mismatch,1);assert.equal(cell.departure_airport_mismatch,1);
   assert.equal(cell.noncore_scope,1);assert.equal(cell.unconfirmed_operating_leg,1);
   assert.equal(cell.response_mismatch,1);assert.equal(cell.missing_scheduled_time,1);
   assert.equal(cell.member_count_mismatch_originals,0);assert.equal(result.actualPreCommitVerified,false);
   assert.equal(result.databaseWrites,0);assert.equal(result.providerCalls,0);
   assert.ok(!JSON.stringify(result).includes("native-good"));assert.ok(!JSON.stringify(result).includes(response));
   assert.deepEqual((await readNativeShapeInventory(c,5)).cells,[]);
   await c.query("UPDATE clean.phase5_fids_original_binding_v39 SET normalized_members_count=8 WHERE population_query_id=$1",[pop]);
   assert.equal((await readNativeShapeInventory(c,4)).cells[0].member_count_mismatch_originals,1);
   await assert.rejects(readNativeShapeInventory(c,32),/NATIVE_SHAPE_SCOPE/);
   assert.equal((await c.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
  });
  await t.test("T127 exact near-expiry owner reconciliation executes on restricted PG16 with no writes",async()=>{
   const q=digest("near-expiry"),pqi="00000000-0000-0000-0000-000000000003",response=digest("near-response");
   await c.query("ALTER TABLE clean.phase5_fids_allowed_query_v39 ADD COLUMN service_window_start_utc timestamptz, ADD COLUMN service_window_end_utc timestamptz");
   await c.query("UPDATE clean.phase5_fids_allowed_query_v39 SET service_window_start_utc=$1,service_window_end_utc=$2",[stamp(-1),stamp(4)]);
   await c.query("ALTER TABLE clean.fids_query_response ADD COLUMN available_at timestamptz, ADD COLUMN raw_persisted_at_utc timestamptz");
   await c.query("UPDATE clean.fids_query_response SET available_at=$1,raw_persisted_at_utc=$2 WHERE population_query_id=$3",[stamp(-1),stamp(-2),"00000000-0000-0000-0000-000000000001"]);
   await c.query("ALTER TABLE clean.flight_population ADD COLUMN available_at timestamptz");
   await c.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,horizon,planned_dispatch_utc,rights_review_sha256,slot_id,airport_icao,state,prediction_cutoff_utc,service_window_start_utc,service_window_end_utc) VALUES($1,$2,4,'T-90m',$3,$4,'HUB','WSSS','ACTIVE',$5,$6,$7)",[q,m,stamp(-1),rights,stamp(30),stamp(-1),stamp(4)]);
   await c.query("INSERT INTO clean.fids_query_response(population_query_id,response_hash,raw_payload,raw_expired_at_utc,source_airport_icao,query_direction,available_at,raw_persisted_at_utc) VALUES($1,$2,'{}',NULL,'WSSS','Departure',$3,$4)",[pqi,response,stamp(-1),stamp(-2)]);
   await c.query("INSERT INTO clean.phase5_fids_original_binding_v39(manifest_sha256,query_digest,reservation_sha256,population_query_id,bound_at_utc,normalized_members_count,response_hash,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,1,$6,$7)",[m,q,digest("near-reservation"),pqi,stamp(-0.5),response,stamp(40/60)]);
   await c.query("INSERT INTO clean.flight_population(id,population_query_id,analytic_identity_id,canonical_flight_instance_id,source_airport_icao,dep_airport_icao,population_role,scope_classification,codeshare_resolution_status,source_type,response_hash,provider_content_expired_at_utc,query_direction,population_member_id,dep_scheduled_utc,available_at) VALUES(8,$1,'near-valid','near-valid','WSSS','WSSS','requested_airport_primary','confirmed_core','confirmed_operating_leg','fids',$2,NULL,'Departure','member-near',$3,$4)",[pqi,response,stamp(120/60),stamp(-50/60)]);
   await c.query("CREATE TABLE clean.phase5_cd_pre_task_v39(manifest_sha256 text,source_population_query_id text,source_response_sha256 text,horizon text,state text); CREATE TABLE clean.flight_snapshots(id bigint,population_query_id text,fids_response_hash text,horizon text,prediction_state text,created_at timestamptz,prediction_cutoff_utc timestamptz,selected_t_milestone_utc timestamptz,population_member_id text,flight_instance_id text); CREATE SCHEMA phase7_private; CREATE TABLE phase7_private.pre_fragment_v39(row_id uuid,split text,horizon text,research_expiry_utc timestamptz,cohort_bucket integer,contract_sha256 text,profile_sha256 text); CREATE TABLE phase7_private.derived_release_bundle_v39(research_expiry_utc timestamptz); CREATE TABLE phase7_private.pre_source_link_v39(id bigint,snapshot_id bigint,row_id uuid,expires_at_utc timestamptz); CREATE TABLE phase7_private.pre_preservation_policy_v39(id bigint,manifest_sha256 text,rights_sha256 text,contract_sha256 text,profile_sha256 text,valid_from_utc timestamptz,valid_until_utc timestamptz,research_expiry_utc timestamptz)");
   await c.query("ALTER TABLE clean.phase5_fids_original_binding_v39 ADD COLUMN rights_review_sha256 text");
   await c.query("UPDATE clean.phase5_fids_original_binding_v39 SET rights_review_sha256=$1",[rights]);
   const before=(await c.query("SELECT count(*)::int n FROM clean.fids_query_response WHERE raw_payload IS NOT NULL AND raw_expired_at_utc IS NULL")).rows[0].n;
   const x=await readInventory(c);
   assert.equal(x.nearExpiry.globalEligibleNextHour,1);
   assert.equal(x.nearExpiry.studyScopedCandidates,1);
   assert.equal(x.nearExpiry.candidates[0].runDayIndex,4);
   assert.equal(x.nearExpiry.candidates[0].airportStratum,"HUB");
   assert.equal(x.nearExpiry.candidates[0].horizon,"T-90m");
   assert.equal(x.nearExpiry.candidates[0].cutoffLeadPreScreenMembers,1);
   assert.equal(x.nearExpiry.candidates[0].existingV0087Tasks.total,0);
   assert.equal(x.nearExpiry.candidates[0].sourceLinkedPreRows,0);
   const near=x.studyPreservation.nearExpiry.find(z=>z.candidateOrdinal===x.nearExpiry.candidates[0].candidateOrdinal);
   assert.ok(near);assert.equal(near.exactSourceBinding,true);assert.equal(near.exactLivePreRows,0);assert.equal(near.livePacketBMetadataLinks,0);
   assert.equal(x.studyPreservation.trainingEligibilityCertified,false);
   assert.equal(x.nearExpiry.candidates[0].privatePacketsForStudyDay.sourceLinkedToThisOriginal,false);
   assert.equal(x.nearExpiry.finalScientificEligibilityCertified,false);
   assert.equal(x.nearExpiry.stage14PermitIssued,false);
   assert.equal(x.databaseWrites,0);
   assert.equal((await c.query("SELECT count(*)::int n FROM clean.fids_query_response WHERE raw_payload IS NOT NULL AND raw_expired_at_utc IS NULL")).rows[0].n,before);
   assert.equal((await c.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
   assert.ok(!JSON.stringify(x).includes(pqi));
  });
  await t.test("S035/T127 real PG16 shares day-grain packet counts across independent near-expiry originals",async()=>{
   // All new rows are disposable fixtures. Retain the prior T127 original
   // and remove these exact temporary keys before later independent tests.
   const q4=digest("s035-same-day"),q5=digest("s035-empty-day"),foreign=digest("s035-foreign-manifest");
   const p4="00000000-0000-0000-0000-000000000004",p5="00000000-0000-0000-0000-000000000005",unbound="00000000-0000-0000-0000-000000000006";
   const paths=["fixture-s035-active-packet","fixture-s035-foreign-packet","fixture-s035-foreign-day5"];
   const counts=async day=>(await c.query("SELECT count(*)::int rows,count(*) FILTER(WHERE kind='T24_PRE_PACKET')::int t24 FROM phase6_private.frozen_native_packet_v39 WHERE manifest_sha256=$1 AND run_day_index=$2",[m,day])).rows[0];
   const old4=await counts(4);
   try{
    for(const [q,p,day,horizon] of [[q4,p4,4,"T-90m"],[q5,p5,5,"T-6h"]]){
     const response=digest("s035-response-"+day);
     await c.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,horizon,planned_dispatch_utc,rights_review_sha256,slot_id,airport_icao,state,prediction_cutoff_utc,service_window_start_utc,service_window_end_utc) VALUES($1,$2,$3,$4,$5,$6,'MID_B','WSSS','ACTIVE',$7,$8,$9)",[q,m,day,horizon,stamp(-1),rights,stamp(30),stamp(-1),stamp(4)]);
     await c.query("INSERT INTO clean.fids_query_response(population_query_id,response_hash,raw_payload,raw_expired_at_utc,source_airport_icao,query_direction,available_at,raw_persisted_at_utc) VALUES($1,$2,'{}',NULL,'WSSS','Departure',$3,$4)",[p,response,stamp(-1),stamp(-2)]);
     await c.query("INSERT INTO clean.phase5_fids_original_binding_v39(manifest_sha256,query_digest,reservation_sha256,population_query_id,bound_at_utc,normalized_members_count,response_hash,source_expires_at_utc,rights_review_sha256) VALUES($1,$2,$3,$4,$5,0,$6,$7,$8)",[m,q,digest("s035-reservation-"+day),p,stamp(-0.5),response,stamp(48/60),rights]);
    }
    await c.query("INSERT INTO clean.fids_query_response(population_query_id,response_hash,raw_payload,raw_expired_at_utc,source_airport_icao,query_direction,available_at,raw_persisted_at_utc) VALUES($1,$2,'{}',NULL,'WSSS','Departure',$3,$4)",[unbound,digest("s035-unbound"),stamp(-22),stamp(-23.25)]);
    for(const [path,day,manifest] of [[paths[0],4,m],[paths[1],4,foreign],[paths[2],5,foreign]]){
     const bytes=Buffer.from("synthetic metadata-only fixture");
     await c.query("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,manifest_sha256,kind,retention_not_after_utc,externally_reviewed_at_utc,rights_sha256,content_sha256,payload_bytes) VALUES($1,$2,$3,'T24_PRE_PACKET',$4,$5,$6,$7,$8)",[path,day,manifest,expiry,reviewed,rights,digest(bytes),bytes]);
    }
    const day4=await counts(4),day5=await counts(5);
    assert.deepEqual(day4,{rows:old4.rows+1,t24:old4.t24+1});
    assert.deepEqual(day5,{rows:0,t24:0});
    const report=await readInventory(c),near=report.nearExpiry;
    assert.equal(near.globalEligibleNextHour,4);
    assert.equal(near.studyScopedCandidates,3);
    const shared=near.candidates.filter(x=>x.runDayIndex===4);
    assert.equal(shared.length,2);
    const view=x=>x.privatePacketsForStudyDay;
    for(const row of shared)assert.deepEqual(view(row),{rows:day4.rows,t24PrePackets:day4.t24,sourceLinkedToThisOriginal:false});
    assert.deepEqual(view(near.candidates.find(x=>x.runDayIndex===5)),{rows:0,t24PrePackets:0,sourceLinkedToThisOriginal:false});
    const unscoped=near.candidates.find(x=>x.studyScope==="UNBOUND");
    assert.ok(unscoped);assert.equal(unscoped.runDayIndex,null);
    assert.deepEqual(view(unscoped),{rows:0,t24PrePackets:0,sourceLinkedToThisOriginal:false});
    assert.equal(report.databaseWrites,0);assert.equal(report.providerCalls,0);
    assert.equal(report.studyPreservation.trainingEligibilityCertified,false);
    assert.equal((await c.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
    assert.ok(!JSON.stringify(report).includes(unbound));
   }finally{
    await c.query("DELETE FROM clean.phase5_fids_original_binding_v39 WHERE population_query_id=ANY($1::uuid[])",[[p4,p5]]);
    await c.query("DELETE FROM clean.fids_query_response WHERE population_query_id=ANY($1::uuid[])",[[p4,p5,unbound]]);
    await c.query("DELETE FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=ANY($1::text[])",[[q4,q5]]);
    await c.query("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=ANY($1::text[])",[paths]);
   }
  });
  await t.test("S009/S012 actual PG16 aggregate owner parity and function-only restricted ACL",async()=>{
   await c.query("ALTER TABLE clean.phase5_fids_allowed_query_v39 ADD COLUMN query_key text; ALTER TABLE clean.phase5_cd_pre_task_v39 ADD COLUMN task_id bigint, ADD COLUMN verified_snapshot_id bigint, ADD COLUMN verified_receipt_sha256 text, ADD COLUMN packet_sha256 text, ADD COLUMN selected_native_t_utc timestamptz, ADD COLUMN prediction_cutoff_utc timestamptz, ADD COLUMN reviewed_source_rights_sha256 text, ADD COLUMN source_expires_at_utc timestamptz, ADD COLUMN verified_at_utc timestamptz, ADD COLUMN flight_instance_id text; ALTER TABLE clean.flight_snapshots ADD COLUMN frame_hash text, ADD COLUMN config_hash text; ALTER TABLE phase7_private.pre_fragment_v39 ADD COLUMN packet_sha256 text, ADD COLUMN packet_bytes bytea; CREATE TABLE clean.phase5_t24_postcommit_witness_v39(snapshot_id bigint,flight_instance_id text,source_query_digest text,population_query_id text,fids_response_hash text,rights_review_sha256 text,frame_hash text,config_hash text,selected_t_native_utc timestamptz,t24_cutoff_utc timestamptz,post_pre_commit_db_observed_at_utc timestamptz); CREATE TABLE clean.adb_incident_stop(resolved boolean); CREATE TABLE phase6_private.signed_run_day_index_revision_v39(id bigint)");
   const role="phase6_private_frozen_reader_v39",login="phase6_private_reader_login_day8_ci";
   await a.query("CREATE ROLE "+role+" NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS; CREATE ROLE "+login+" LOGIN NOINHERIT NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD 'ci-only-scope'; GRANT "+role+" TO "+login+" WITH INHERIT FALSE, SET TRUE");
   await c.query("GRANT USAGE ON SCHEMA phase6_private TO "+role+"; GRANT SELECT ON phase6_private.signed_run_day_index_revision_v39,phase6_private.frozen_native_packet_v39 TO "+role);
   await c.query("UPDATE clean.adb_phase6_authorization SET enabled=false");
   await c.query("INSERT INTO clean.adb_phase6_authorization VALUES($1,$2,true,NULL)",[PILOT_MANIFEST,PILOT_CALENDAR]);
   const scope=readProspectivePilotScope("T-24h",undefined,8);
   await c.query("INSERT INTO clean.adb_phase6_calendar_day VALUES($1,8,$2)",[PILOT_CALENDAR,scope.serviceStartUtc]);
   for(const k of scope.queryKeys)await c.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,query_key,manifest_sha256,run_day_index,horizon,planned_dispatch_utc,rights_review_sha256,prediction_cutoff_utc) VALUES($1,$2,$3,8,'T-24h',$4,$5,'2026-12-02T04:00:00Z')",[digest(k),k,PILOT_MANIFEST,scope.plannedDispatchUtc,rights]);
   await c.query(readFileSync(DAY8_T24_PROJECTION_PATH,"utf8"));
   const reader=new pg.Client({connectionString:ownerUrl.replace("neondb_owner:ci-only-scope",login+":ci-only-scope")});
   try{
    await reader.connect();await reader.query("SET ROLE "+role);
    const at=(await c.query("SELECT clock_timestamp() at")).rows[0].at;
    const rows=(await c.query(PILOT_PRESERVATION_SQL,[PILOT_MANIFEST,"T-24h",scope.plannedDispatchUtc,8])).rows;
    const owner=projectProspectivePilotPreservation(scope,rows,at),ctx={mainSha:"a".repeat(40),readerLogin:login};
    const hosted=await readHostedDay8T24Preservation(reader,ctx);
    assert.deepEqual(hosted.perQuery,owner.perQuery);assert.equal(hosted.aggregateProjectionVerified,true);
    assert.equal(hosted.independentRestrictedReadback,true);assert.equal(hosted.independentOwnerReadback,false);
    assert.equal(hosted.durable_packet_b_rows,0);assert.equal(hosted.phase6PaidGo,false);
    assert(!JSON.stringify(hosted).includes(rows[0].query_digest));
    await assert.rejects(reader.query("SELECT raw_payload FROM clean.fids_query_response"),e=>e.code==="42501");
    await assert.rejects(reader.query("SELECT packet_bytes FROM phase7_private.pre_fragment_v39"),e=>e.code==="42501");
    await assert.rejects(reader.query(DAY8_T24_PROJECTION_READ_SQL),/RESTRICTED_READONLY_CONTEXT/);
    await c.query("INSERT INTO clean.adb_incident_stop VALUES(false)");
    const stopped=await readHostedDay8T24Preservation(reader,ctx);
    assert.equal(stopped.status,"HOLD_HOSTED_T24_UNRESOLVED_STOP");assert.equal(stopped.unresolvedDatabaseStops,1);
    await c.query("DELETE FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=$1",[digest(scope.queryKeys[0])]);
    await assert.rejects(readHostedDay8T24Preservation(reader,ctx),/ORIGINAL_QUERY_DENOMINATOR/);
    assert.equal((await reader.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
   }finally{await reader.end();}
  });
  await t.test("S009 actual PG16 append-only Day8 hosted operation custody, separate readback and no duplicate intent",async()=>{
   const pub="phase6_private_frozen_publisher_v39",rd="phase6_private_frozen_reader_v39",pubLogin="phase6_private_publisher_login_day8_ci",readLogin="phase6_private_reader_login_day8_ci";
   await a.query("CREATE ROLE "+pub+" NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS; CREATE ROLE "+pubLogin+" LOGIN NOINHERIT NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD 'ci-only-scope'; GRANT "+pub+" TO "+pubLogin+" WITH INHERIT FALSE, SET TRUE");
   await c.query("GRANT USAGE ON SCHEMA phase6_private TO "+pub+"; GRANT SELECT,INSERT ON phase6_private.signed_run_day_index_revision_v39,phase6_private.frozen_native_packet_v39 TO "+pub);
   await c.query("DELETE FROM clean.adb_incident_stop");
   await c.query(readFileSync(DAY8_OPERATION_CUSTODY_PATH,"utf8"));
   const open=async(login,role)=>{const x=new pg.Client({connectionString:ownerUrl.replace("neondb_owner:ci-only-scope",login+":ci-only-scope")});await x.connect();await x.query("SET ROLE "+role);return x;};
   const w1=await open(pubLogin,pub),w2=await open(pubLogin,pub),reader=await open(readLogin,rd);
   try{
    const ctx={operation:"SOURCE:T-24h",head:"b".repeat(40),reviewSha256:digest("ci-review"),writerLogin:pubLogin,readerLogin:readLogin};
    const append=(writer,ordinal,childRunId,parentRunId=901)=>appendHostedDay8OperationCustody({writer,reader,ctx,parentRunId,ordinal,childRunId});
    await assert.rejects(append(w1,0,null),/WRITER_POLICY/);
    await c.query("INSERT INTO phase6_private.day8_operation_policy_v39 VALUES(true,$1,$2,$3,$4)",[ctx.head,digest("ci-review"),pubLogin,readLogin]);
    await assert.rejects(readHostedDay8OperationCustody(reader,{...ctx,reviewSha256:digest("wrong-review")}),/READER_POLICY/);
    await assert.rejects(appendHostedDay8OperationCustody({writer:w1,reader,ctx:{...ctx,reviewSha256:digest("wrong-review")},parentRunId:901,ordinal:0,childRunId:null}),/WRITER_POLICY/);
    const initial=await readHostedDay8OperationCustody(reader,ctx);assert.equal(initial.events.length,0);assert.equal(initial.permitDispatch,false);
    const result=await append(w1,0,null);assert.equal(result.event.ordinal,0);assert.equal(result.event.childRunId,null);assert.equal(result.independentRestrictedReadback,true);
    await assert.rejects(append(w2,0,null,902),e=>e.code==="23505");
    await assert.rejects(append(w1,2,904),/ACK_SEQUENCE/);
    await assert.rejects(append(w1,1,904,902),/ORIGINAL_INTENT_REQUIRED/);
    const ack=await append(w1,1,904);assert.equal(ack.event.childRunId,904);assert.equal(ack.events.length,2);
    await assert.rejects(append(w2,1,905),/ACK_SEQUENCE/);
    await c.query("INSERT INTO clean.adb_incident_stop VALUES(false)");
    const stopped={...ctx,operation:"SOURCE:T-6h"};
    await assert.rejects(appendHostedDay8OperationCustody({writer:w1,reader,ctx:stopped,parentRunId:903,ordinal:0,childRunId:null}),/NEW_INTENT_HOLD/);
    assert.equal((await append(w1,2,905)).event.childRunId,905);
    await c.query("DELETE FROM clean.adb_incident_stop");
    const next={...ctx,operation:"PUBLISH:HUB"};
    const claim=writer=>writer.query(DAY8_CUSTODY_APPEND_SQL,[next.operation,next.head,next.reviewSha256,910,0,null]);
    const race=await Promise.allSettled([claim(w1),claim(w2)]);
    assert.equal(race.filter(x=>x.status==="fulfilled").length,1);assert.equal(race.filter(x=>x.status==="rejected").length,1);
    await assert.rejects(appendHostedDay8OperationCustody({writer:w1,reader,ctx:next,parentRunId:910,ordinal:1,childRunId:904}),e=>e.code==="23505");
    await assert.rejects(reader.query(DAY8_CUSTODY_APPEND_SQL,[ctx.operation,ctx.head,ctx.reviewSha256,901,3,906]),e=>e.code==="42501");
    await assert.rejects(w1.query("DELETE FROM phase6_private.day8_operation_custody_v39"),e=>e.code==="42501");
    await assert.rejects(reader.query("SELECT * FROM phase6_private.day8_operation_policy_v39"),e=>e.code==="42501");
    await assert.rejects(reader.query(DAY8_CUSTODY_READ_SQL,[ctx.operation,ctx.head,ctx.reviewSha256]),/READER_POLICY/);
    const history=await readHostedDay8OperationCustody(reader,ctx);assert.deepEqual(history.events.map(e=>e.childRunId),[null,904,905]);
    assert(history.events.every(e=>!Object.hasOwn(e,"queryDigest")));assert.equal(history.phase6PaidGo,false);
   }finally{await Promise.allSettled([w1.end(),w2.end(),reader.end()]);}
  });

  await t.test("actual PG16 restricted Day8 settlement projection, ACL, original custody and no premature terminal receipt",async()=>{
   const rd="phase6_private_frozen_reader_v39",pub="phase6_private_frozen_publisher_v39",readLogin="phase6_private_reader_login_day8_ci",pubLogin="phase6_private_publisher_login_day8_ci";
   const head="b".repeat(40),review=digest("ci-review"),scope=readProspectivePilotScope("T-6h",undefined,8),q=digest("ci-day8-settlement"),source=9111,published=9121,post=9131;
   const W=Date.parse(scope.serviceStartUtc)+7200000,now=Date.now(),iso=n=>new Date(n).toISOString(),expiry=iso(Math.max(now,W)+36000000),research="2039-01-01T00:00:00.000Z";
   const grp="00000000-0000-4000-8000-000000000091",population="00000000-0000-4000-8000-000000000092",response=digest("settlement-response"),contract=digest("contract"),profile=digest("profile"),dict=digest("dictionary"),policy=digest("conditional-policy");
   // Fixture-only production-shaped columns, not migrations to the real database.
   await c.query("ALTER TABLE clean.phase5_fids_allowed_query_v39 ADD COLUMN github_run_id text; ALTER TABLE phase7_private.pre_fragment_v39 ADD COLUMN group_id uuid; ALTER TABLE phase7_private.pre_preservation_policy_v39 ADD COLUMN contract_version text, ADD COLUMN feature_dictionary_sha256 text, ADD COLUMN feature_bucket_limits jsonb, ADD COLUMN label_bucket_limits jsonb; ALTER TABLE phase7_private.derived_release_bundle_v39 ADD COLUMN packet_id uuid, ADD COLUMN bundle_sha256 text, ADD COLUMN approval_sha256 text, ADD COLUMN row_count int, ADD COLUMN created_at_utc timestamptz, ADD COLUMN payload_bytes bytea");
   await c.query(readFileSync(DAY8_SETTLEMENT_MIGRATION,"utf8"));
   for(let ordinal=0;ordinal<5;ordinal++)await c.query("INSERT INTO phase6_private.day8_operation_custody_v39(operation,ordinal,reviewed_main_sha,parent_run_id,child_run_id) VALUES('SOURCE:T-6h',$1,$2,9110,$3)",[ordinal,head,ordinal?source+ordinal-1:null]);
   await c.query("INSERT INTO phase6_private.day8_operation_custody_v39(operation,ordinal,reviewed_main_sha,parent_run_id,child_run_id) VALUES('PUBLISH:HUB',1,$1,910,$2),('POST:HUB',0,$1,9130,NULL),('POST:HUB',1,$1,9130,$3)",[head,published,post]);
   await c.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,query_key,manifest_sha256,run_day_index,horizon,planned_dispatch_utc,rights_review_sha256,prediction_cutoff_utc,github_run_id) VALUES($1,$2,$3,8,'T-6h',$4,$5,$6,$7)",[q,scope.queryKeys[0],PILOT_MANIFEST,scope.plannedDispatchUtc,rights,iso(W-8*3600000),String(source)]);
   const open=async(login,role)=>{const x=new pg.Client({connectionString:ownerUrl.replace("neondb_owner:ci-only-scope",login+":ci-only-scope")});await x.connect();await x.query("SET ROLE "+role);return x;};
   const reader=await open(readLogin,rd),writer=await open(pubLogin,pub),ctx={head,reviewSha256:review,readerLogin:readLogin,writerLogin:pubLogin};
   const pre=Buffer.from(JSON.stringify({schema:"v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1",reviewedCodeSha:P6_PHASE5B_REVIEWED_POLICY_ANCHOR,nonce:"x".repeat(400)}));
   const flight="leg:g5a:"+digest("ci-private-flight"),frame=digest("ci-private-frame");
   const packet={schema:"v39.phase5.github-future-post-reviewed-release.v1",approvedCodeSha:P6_PHASE5B_REVIEWED_POLICY_ANCHOR,
    conditionalPostSourceBinding:{schema:"v39.phase6.conditional-post-source-binding.v1",queryDigestSha256:q,prePacketSha256:digest(pre),prePacketBase64:pre.toString("base64"),policySha256:policy,assessmentWatermarkUtc:iso(W)},
    reviewed:{manifestSha256:PILOT_MANIFEST,runDayIndex:8,postDispatchEarliestUtc:iso(W-300000),postDispatchHardLatestUtc:iso(W-60000),plannedSourceFromUtc:scope.serviceStartUtc,plannedSourceToUtc:scope.serviceWindowEndUtc,flightInstanceId:flight,reviewedFrameSha256:frame,expectedSelectedTNativeUtc:iso(W-7200000)}};
   const bytes=Buffer.from(JSON.stringify(packet)),packetHash=digest(bytes),args=["HUB",head,review,source,published,post,q,packetHash];
   const operation={slot:"HUB",queryDigest:q,sourceRunId:source,publicationRunId:published,childRunId:post,executionVerified:true,executionObservedAtUtc:iso(W+30000),
    publication:{sourceQuerySha256:q,runDayIndex:8,postPacketSha256:packetHash,assessmentWatermarkUtc:iso(W),postDispatchEarliestUtc:iso(W-300000),postDispatchHardLatestUtc:iso(W-60000)}};
   const read=async(a=args)=>{await reader.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");try{return (await reader.query(DAY8_SETTLEMENT_READ_SQL,a)).rows[0].v;}finally{await reader.query("ROLLBACK");}};
   try{
    assert.equal((await verifyHostedDay8SettlementReadiness({reader,writer,ctx,guard:async()=>{}})).databaseWrites,0);
    await assert.rejects(reader.query("SELECT * FROM phase6_private.day8_post_settlement_v39"),e=>e.code==="42501");
    await assert.rejects(writer.query("SELECT * FROM phase7_private.pre_fragment_v39"),e=>e.code==="42501");
    await assert.rejects(reader.query("SELECT phase6_private.day8_post_settlement_evidence_v39($1,$2,$3,$4)",["HUB",q,packetHash,source]),e=>e.code==="42501");
    await assert.rejects(reader.query(DAY8_SETTLEMENT_READ_SQL,args),/READER_POLICY/);
    await assert.rejects(read(["MID_A",...args.slice(1)]),/ORIGINAL_CUSTODY/);
    await assert.rejects(read([args[0],args[1],digest("wrong review"),...args.slice(3)]),/READER_POLICY/);
    const missing=await read();assert.deepEqual(missing.evidence,{stored:[],anchors:[],rows:[]});assert.equal(missing.receipt,undefined);
    const noProof=await settleHostedDay8OriginalPost({reader,writer,ctx,operation,guard:async()=>{}});assert.equal(noProof.externalIndependentSettlementVerified,false);
    await c.query("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,manifest_sha256,kind,retention_not_after_utc,externally_reviewed_at_utc,rights_sha256,content_sha256,payload_bytes) VALUES($1,8,$2,'POST_PACKET',$3,$4,$5,$6,$7)",["data-collection/phase5/frozen/post_conditional_"+q+".json",PILOT_MANIFEST,expiry,iso(now-120000),rights,packetHash,bytes]);
    const created=iso(Math.min(now-120000,W-8*3600000-120000)),bound=iso(Date.parse(created)-60000),cutoff=iso(W-8*3600000);
    await c.query("INSERT INTO clean.fids_query_response(population_query_id,response_hash,raw_payload,raw_expired_at_utc,raw_persisted_at_utc) VALUES($1,$2,'{}',NULL,$3)",[population,response,iso(now-240000)]);
    await c.query("INSERT INTO clean.phase5_fids_original_binding_v39(manifest_sha256,query_digest,reservation_sha256,population_query_id,bound_at_utc,normalized_members_count,response_hash,source_expires_at_utc,rights_review_sha256) VALUES($1,$2,$3,$4,$5,1,$6,$7,$8)",[PILOT_MANIFEST,q,digest("ci-reservation"),population,bound,response,expiry,rights]);
    await c.query("INSERT INTO clean.flight_snapshots(id,population_query_id,fids_response_hash,horizon,prediction_state,created_at,prediction_cutoff_utc,selected_t_milestone_utc,flight_instance_id,frame_hash) VALUES(981,$1,$2,'T-6h','PRE_DEPARTURE',$3,$4,$5,$6,$7)",[population,response,created,cutoff,iso(W-7200000),flight,frame]);
    await c.query("INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,source_population_query_id,source_response_sha256,horizon,state,task_id,verified_snapshot_id,verified_receipt_sha256,packet_sha256,selected_native_t_utc,prediction_cutoff_utc,reviewed_source_rights_sha256,source_expires_at_utc,verified_at_utc,flight_instance_id) VALUES($1,$2,$3,'T-6h','VERIFIED_ON_TIME',982,981,$4,$5,$6,$7,$8,$9,$10,$11)",[PILOT_MANIFEST,population,response,digest("ci-verification"),digest(pre),iso(W-7200000),cutoff,rights,expiry,iso(Date.parse(created)+1000),flight]);
    const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
    const fragments=["T-24h","T-6h"].map((h,i)=>({releaseRowId:"00000000-0000-4000-8000-00000000009"+(i+3),horizon:h,cohortBucket:7,split:"train",featureBuckets:{status_bin:1},labelBuckets:{delay_bin:null},missingness:{status_bin:false,delay_bin:true},qualityFlags:0,censoring:"not_due"}));
    const pkt=(id,rows)=>({schema:"v39.phase6.phase7-derived-release-packet.v1",packetId:id,contractVersion:"v01",featureDictionarySha256:dict,rows});
    const p=pkt(grp,fragments.map(r=>({...r,censoring:"censored",qualityFlags:0x10000000}))),ph=digest(canonical(p));
    const bundle={schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet:p,paired:{schema:"v39.phase7.paired-derived-association-reviewed.v1",packetSha256:ph,reviewEvidenceSha256:digest("paired"),groups:[{groupId:grp,split:"train",rows:fragments.map(r=>({horizon:r.horizon,releaseRowId:r.releaseRowId}))}],sourceMappingPersisted:false,approvedForUse:true},
     conditional:{schema:"v39.phase7.conditional-schedule-target.v1",policySha256:policy,derivedPacketSha256:ph,targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,rows:[{releaseRowId:fragments[1].releaseRowId,value:0,censoring:"observed"}]}};
    const bundleBytes=Buffer.from(canonical(bundle));
    await c.query("INSERT INTO phase7_private.pre_preservation_policy_v39(id,manifest_sha256,rights_sha256,contract_sha256,profile_sha256,valid_from_utc,valid_until_utc,research_expiry_utc,contract_version,feature_dictionary_sha256,feature_bucket_limits,label_bucket_limits) VALUES(991,$1,$2,$3,$4,$5,$6,$7,'v01',$8,'{\"status_bin\":6}','{\"delay_bin\":3}')",[PILOT_MANIFEST,rights,contract,profile,bound,expiry,research,dict]);
    for(const f of fragments){const body=Buffer.from(canonical(pkt(f.releaseRowId,[f])));await c.query("INSERT INTO phase7_private.pre_fragment_v39(row_id,split,horizon,research_expiry_utc,cohort_bucket,contract_sha256,profile_sha256,packet_sha256,packet_bytes,group_id) VALUES($1,'train',$2,$3,7,$4,$5,$6,$7,$8)",[f.releaseRowId,f.horizon,research,contract,profile,digest(body),body,grp]);}
    await c.query("INSERT INTO phase7_private.pre_source_link_v39(id,snapshot_id,row_id,expires_at_utc) VALUES(992,981,$1,$2)",[fragments[1].releaseRowId,iso(Math.min(Date.parse(expiry),now+12*3600000))]);
    await c.query("INSERT INTO phase7_private.derived_release_bundle_v39(research_expiry_utc,packet_id,bundle_sha256,approval_sha256,row_count,created_at_utc,payload_bytes) VALUES($1,$2,$3,$4,2,$5,$6)",[research,grp,digest(bundleBytes),digest("approval"),iso(W+1000),bundleBytes]);
    const actual=await read();assert.equal(actual.evidence.rows.length,2);assert.equal(actual.evidence.anchors[0].group_id,grp);assert.equal(actual.evidenceSha256.length,64);
    if(Date.now()>=W+60000){
     const proof=await settleHostedDay8OriginalPost({reader,writer,ctx,operation,guard:async()=>{}});
     assert.equal(proof.externalIndependentSettlementVerified,true);assert.equal(proof.conditionalObserved,1);assert(!JSON.stringify(proof).includes(grp));assert(!JSON.stringify(proof).includes(q));
     await c.query("UPDATE phase7_private.pre_source_link_v39 SET expires_at_utc=clock_timestamp()-interval '1 second' WHERE id=992");
     assert.deepEqual(await settleHostedDay8OriginalPost({reader,writer,ctx,operation,guard:async()=>{}}),proof);
    }else{
     // Before the frozen assessment watermark the real DB must refuse any
     // terminal receipt, even when disposable fixture bytes exist.
     await assert.rejects(writer.query(DAY8_SETTLEMENT_RECORD_SQL,[...args,actual.evidenceSha256,iso(Date.now()-1000),iso(Date.now()-2000),2]),/CONDITIONAL_PROOF/);
     assert.equal((await c.query("SELECT count(*)::int n FROM phase6_private.day8_post_settlement_v39")).rows[0].n,0);
     await c.query("UPDATE phase7_private.pre_source_link_v39 SET expires_at_utc=clock_timestamp()-interval '1 second' WHERE id=992");
     const expired=await read();assert.equal(expired.evidence.anchors[0].group_id,null);assert.deepEqual(expired.evidence.rows,[]);
    }
   }finally{await Promise.allSettled([reader.end(),writer.end()]);}
  });

  await t.test("atomic V0117-V0120 existing nonsuperuser owner installation, last-stage rollback, exact independent readback and refusal to replay",async()=>{
   // ONLY this disposable fixture: remove earlier synthetic migration objects
   // so the production installer sees an absent stack. No production DROP.
   await c.query("DROP FUNCTION phase6_private.record_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text,text,timestamptz,timestamptz,integer),phase6_private.read_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text),phase6_private.day8_post_settlement_evidence_v39(text,text,text,bigint),phase6_private.check_day8_post_settlement_scope_v39(text,text,text,bigint,bigint,bigint),phase6_private.append_day8_operation_custody_v39(text,text,text,bigint,integer,bigint),phase6_private.read_day8_operation_custody_v39(text,text,text),phase6_private.read_day8_t24_preservation_aggregate_v39(); DROP TABLE phase6_private.day8_post_settlement_v39,phase6_private.day8_operation_custody_v39,phase6_private.day8_operation_policy_v39");
   await c.query("CREATE TABLE clean.phase5_fids_cycle_budget_v39(manifest_sha256 text,cycle_api_ceiling int,other_category_reserved_units int,protected_api_floor_units int,physically_reserved_units int); CREATE TABLE clean.phase5_fids_cycle_rest_category_cap_v39(manifest_sha256 text,category text,ceiling_units int); CREATE TABLE clean.phase5_fids_utc_charge_budget_v39(manifest_sha256 text,charge_day_utc date,daily_api_ceiling int,daily_other_reserved_units int,physically_reserved_units int); CREATE TABLE clean.phase5_fids_utc_rest_category_budget_v39(manifest_sha256 text,charge_day_utc date,category text,planned_units int,physically_reserved_units int); CREATE TABLE clean.phase5_fids_exact_query_partition_v39(manifest_sha256 text,query_digest text,rest_category text); CREATE TABLE clean.phase5_other_rest_physical_reservation_v39(manifest_sha256 text,charged_utc_date date,rest_category text,approved_api_units int); ALTER TABLE clean.phase5_fids_physical_attempt_v39 ADD COLUMN charged_utc_date date");
   const {DAY8_MIGRATIONS,inspectDay8MigrationStack,installDay8MigrationStack,reviewedDay8MigrationBodies}=await import("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs");
   const sqlBytes=DAY8_MIGRATIONS.map(([name])=>readFileSync("migrations/staged/"+name));
   const open=async()=>{const x=new pg.Client({connectionString:ownerUrl});await x.connect();return x;};
   let intents=0,checks=0;
   const args={open,sqlBytes,assertPinned:async()=>{checks++;},persistIntent:async()=>{intents++;}};
   assert.equal((await inspectDay8MigrationStack(args)).state,"ABSENT_STACK_NO_GO");
   assert.throws(()=>reviewedDay8MigrationBodies([Buffer.from("tampered"),...sqlBytes.slice(1)]),/SQL_BLOB_DRIFT/);
   await c.query("GRANT SELECT ON phase7_private.derived_release_bundle_v39 TO phase6_private_frozen_publisher_v39");
   await assert.rejects(installDay8MigrationStack(args),/P6_V0120_PRIVATE_BASE_ACCESS/);
   assert.equal((await inspectDay8MigrationStack(args)).state,"ABSENT_STACK_NO_GO");
   await c.query("REVOKE SELECT ON phase7_private.derived_release_bundle_v39 FROM phase6_private_frozen_publisher_v39");
   const result=await installDay8MigrationStack(args);
   assert.equal(result.schemaDdlCommitted,true);assert.equal(result.phase6PaidGo,false);assert.equal(result.policyRowsWritten,0);
   const after=await inspectDay8MigrationStack(args);assert.equal(after.catalogSha256,result.catalogSha256);
   assert.equal((await c.query("SELECT count(*)::int n FROM phase6_private.day8_operation_policy_v39")).rows[0].n,0);
   await assert.rejects(installDay8MigrationStack(args),/ABSENT_STACK_AND_CLEAR_STOP_REQUIRED/);
   assert.equal(intents,2);assert.equal(checks,4);
   const {commissionDay8HostedPolicyOnce,inspectDay8HostedPolicy}=await import("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs");
   const head="d".repeat(40),review=digest("staged-review"),scope={...args,head,review,assertScope:async()=>{},persistIntent:async()=>{}};
   assert.equal((await inspectDay8HostedPolicy(scope)).status,"POLICY_ABSENT_READBACK_ONLY");
   const staged=await commissionDay8HostedPolicyOnce(scope);assert.equal(staged.exactPolicy,true);assert.equal(staged.policyRowsWritten,1);
   assert.equal((await inspectDay8HostedPolicy(scope)).exactPolicy,true);
   assert.equal((await inspectDay8HostedPolicy({...scope,review:digest("other")})).exactPolicy,false);
   await assert.rejects(commissionDay8HostedPolicyOnce(scope),/POLICY_ORIGINAL_CUSTODY_PRESENT_NO_REPLAY/);
   const loginR="phase6_private_reader_login_day8_ci",loginW="phase6_private_publisher_login_day8_ci";
   const restricted=async(login,role)=>{const x=new pg.Client({connectionString:ownerUrl.replace("neondb_owner:ci-only-scope",login+":ci-only-scope")});await x.connect();await x.query("SET ROLE "+role);return x;};
   const reader=await restricted(loginR,"phase6_private_frozen_reader_v39"),writer=await restricted(loginW,"phase6_private_frozen_publisher_v39");
   try{
    const {verifyHostedDay8EmptyCustody}=await import("../scripts/v39_phase5b_hosted_operation_custody_v39.mjs");
    const {verifyHostedDay8T24CatalogReadiness}=await import("../scripts/v39_phase5b_hosted_t24_preservation_readonly.mjs");
    const ctx={head,reviewSha256:review,readerLogin:loginR,writerLogin:loginW};
    assert.equal((await verifyHostedDay8EmptyCustody({reader,writer,ctx})).originalCustodyKeys,11);
    assert.equal((await verifyHostedDay8T24CatalogReadiness(reader,ctx)).t24CatalogVerified,true);
    await assert.rejects(verifyHostedDay8EmptyCustody({reader,writer,ctx:{...ctx,reviewSha256:digest("wrong")}}),/READER_POLICY/);
    assert.equal((await c.query("SELECT count(*)::int n FROM phase6_private.day8_operation_custody_v39")).rows[0].n,0);
   }finally{await Promise.allSettled([reader.end(),writer.end()]);}
   // Only this disposable database: prove existing policy is never replaced,
   // then clear the synthetic row to model the actual unused installed stack.
   const {day8OwnerAdmissionAuthority,DAY8_OWNER_AUTHORITY_MIGRATION}=await import("../review-tools/v39_phase5b_day8_migration_stack_owner.mjs");
   const authority=day8OwnerAdmissionAuthority({actor:"HKcode22",main:"3984639013b4672e0fa4690c8e5b0eb78f91a453",head:"5cb08049526732c3ba93f2ab9a2db347858cbfa9",amendment:"23db3944093abf8f5bcb69a74cfb47a3b5cdad20"});
   const ownerScope={...scope,head:"3984639013b4672e0fa4690c8e5b0eb78f91a453",review:authority.digest,authority,authoritySqlBytes:readFileSync(DAY8_OWNER_AUTHORITY_MIGRATION[0])};
   await assert.rejects(commissionDay8HostedPolicyOnce(ownerScope),/POLICY_ORIGINAL_CUSTODY_PRESENT_NO_REPLAY/);
   await c.query("DELETE FROM phase6_private.day8_operation_policy_v39");
   await assert.rejects(commissionDay8HostedPolicyOnce({...ownerScope,review:digest("fake-review")}),/TYPED_OWNER_AUTHORITY/);
   const ownerPolicy=await commissionDay8HostedPolicyOnce(ownerScope);
   assert.equal(ownerPolicy.releaseAuthority,"OWNER_APPROVED_BOUNDED_PAID");assert.equal(ownerPolicy.independentApproval,false);assert.equal(ownerPolicy.authorityMigrationCommitted,true);
   assert.equal((await inspectDay8HostedPolicy(ownerScope)).exactPolicy,true);
   const typed=(await c.query("SELECT release_authority_kind,release_authority_receipt,release_authority_sha256,independent_review_sha256 FROM phase6_private.day8_operation_policy_v39")).rows[0];
   assert.equal(typed.release_authority_kind,authority.kind);assert.equal(typed.release_authority_receipt,authority.receipt);assert.equal(typed.release_authority_sha256,authority.digest);assert.equal(typed.independent_review_sha256,authority.digest);
   assert.equal(JSON.parse(typed.release_authority_receipt).independentHumanReview,false);
   await assert.rejects(c.query("UPDATE phase6_private.day8_operation_policy_v39 SET release_authority_receipt='{}'"),e=>e.code==="23514");
   await assert.rejects(c.query("UPDATE phase6_private.day8_operation_policy_v39 SET independent_review_sha256=$1",[digest("fake")]),e=>e.code==="428C9");
   await assert.rejects(commissionDay8HostedPolicyOnce(ownerScope),/TABLE_CATALOG_DRIFT/);
   const r2=await restricted(loginR,"phase6_private_frozen_reader_v39"),w2=await restricted(loginW,"phase6_private_frozen_publisher_v39");
   try{
    const {verifyHostedDay8EmptyCustody}=await import("../scripts/v39_phase5b_hosted_operation_custody_v39.mjs");
    const {verifyHostedDay8SettlementReadiness}=await import("../scripts/v39_phase5b_hosted_day8_post_settlement_v39.mjs");
    const ctx={head:ownerScope.head,reviewSha256:authority.digest,readerLogin:loginR,writerLogin:loginW};
    assert.equal((await verifyHostedDay8EmptyCustody({reader:r2,writer:w2,ctx})).originalCustodyKeys,11);
    assert.equal((await verifyHostedDay8SettlementReadiness({reader:r2,writer:w2,ctx,guard:async()=>{}})).status,"EXACT_RESTRICTED_SETTLEMENT_CATALOG_READY_NO_PAID_GO");
    await assert.rejects(verifyHostedDay8EmptyCustody({reader:r2,writer:w2,ctx:{...ctx,reviewSha256:digest("fake-independent-review")}}),/READER_POLICY/);
    await assert.rejects(r2.query("SELECT * FROM phase6_private.day8_operation_policy_v39"),e=>e.code==="42501");
   }finally{await Promise.allSettled([r2.end(),w2.end()]);}

   // Exact candidate statements on disposable PG16, then rollback. Frozen
   // receipt clock is only a SQL fixture, not a production authorization.
   const {day8SameCalendarSuccessorAuthority,day8SuccessorPolicyStatements,DAY8_SAME_CALENDAR_CONFIRM,replaceUnusedDay8OwnerAuthorityOnce}=await import("../review-tools/v39_phase5b_day8_successor_authority.mjs");
   const prospective=day8SameCalendarSuccessorAuthority({actor:"HKcode22",confirmation:DAY8_SAME_CALENDAR_CONFIRM,originalReceipt:authority.receipt,main:"a".repeat(40),head:"b".repeat(40),approvedAtUtc:"2026-12-02T01:00:00.000Z"});
   await c.query("BEGIN");
   try{
    for(const step of day8SuccessorPolicyStatements(prospective)){
     const written=await c.query(step.text,step.values);if(step.expectOne)assert.equal(written.rowCount,1);
    }
    const {rows:[replacement]}=await c.query("SELECT reviewed_main_sha,release_authority_receipt,release_authority_sha256,independent_review_sha256,writer_login::text,reader_login::text FROM phase6_private.day8_operation_policy_v39");
    assert.equal(replacement.reviewed_main_sha,"a".repeat(40));assert.equal(replacement.release_authority_sha256,prospective.digest);
    assert.equal(replacement.independent_review_sha256,prospective.digest);assert.equal(replacement.writer_login,loginW);assert.equal(replacement.reader_login,loginR);
    assert.equal(JSON.parse(replacement.release_authority_receipt).previousAuthorityReceipt,authority.receipt);
    for(const [sql,params] of [
     ["UPDATE phase6_private.day8_operation_policy_v39 SET release_authority_receipt=$1",[authority.receipt]],
     ["UPDATE phase6_private.day8_operation_policy_v39 SET reviewed_main_sha=$1",[ownerScope.head]],
     ["UPDATE phase6_private.day8_operation_policy_v39 SET release_authority_sha256=$1",[authority.digest]]
    ]){
     await c.query("SAVEPOINT invalid_successor");
     await assert.rejects(c.query(sql,params),e=>e.code==="23514");
     await c.query("ROLLBACK TO SAVEPOINT invalid_successor");await c.query("RELEASE SAVEPOINT invalid_successor");
    }
   }finally{await c.query("ROLLBACK");}
   assert.equal((await inspectDay8HostedPolicy(ownerScope)).exactPolicy,true);
   // Actual retirement SQL on the installed disposable V0121 schema,
   // not a mocked query. Synthetic rows here are never collection evidence.
   const {readRetirementDb}=await import("../review-tools/phase5b_day8_retire_owner.mjs");
   const empty=await readRetirementDb(open);
   assert.equal(empty.identityOk,true);assert.equal(empty.exactPolicy,true);
   assert.equal(empty.unresolvedStops,0);assert.deepEqual(empty.custody,[]);assert.deepEqual(empty.settlements,[]);
   assert.equal(new Date(empty.dbNow).toISOString(),empty.dbNow);
   await c.query("INSERT INTO phase6_private.day8_operation_custody_v39(operation,ordinal,reviewed_main_sha,parent_run_id,child_run_id) VALUES('POST:HUB',0,$1,99101,NULL),('POST:HUB',1,$1,99101,99102)",[ownerScope.head]);
   await c.query("INSERT INTO phase6_private.day8_post_settlement_v39(slot,reviewed_main_sha,post_run_id,observed_at_utc,recorded_at_utc,evidence_expiry_utc,retained_pre_rows) VALUES('HUB',$1,99102,statement_timestamp(),statement_timestamp(),statement_timestamp()+interval '1 hour',2)",[ownerScope.head]);
   const populated=await readRetirementDb(open);
   assert.equal(populated.exactPolicy,true);
   assert.deepEqual(populated.custody,[{operation:"POST:HUB",ordinal:0,reviewed_main_sha:ownerScope.head,parent:99101,child:null},{operation:"POST:HUB",ordinal:1,reviewed_main_sha:ownerScope.head,parent:99101,child:99102}]);
   assert.deepEqual(populated.settlements,[{slot:"HUB",reviewed_main_sha:ownerScope.head,postRun:99102,beforeExpiry:true}]);
   assert.deepEqual((await readRetirementDb(open)).custody,populated.custody);
   let transitionIntents=0;
   await assert.rejects(replaceUnusedDay8OwnerAuthorityOnce({open,sqlBytes,main:"a".repeat(40),head:"b".repeat(40),actor:"HKcode22",confirmation:DAY8_SAME_CALENDAR_CONFIRM,assertScope:async()=>{},persistIntent:async()=>{transitionIntents++;}}),/SUCCESSOR_ORIGINAL_CUSTODY_OR_POLICY/);
   assert.equal(transitionIntents,0);
   assert.equal((await c.query("SELECT release_authority_receipt FROM phase6_private.day8_operation_policy_v39")).rows[0].release_authority_receipt,authority.receipt);
   assert.equal((await c.query("SELECT count(*)::int n FROM phase6_private.day8_post_settlement_v39")).rows[0].n,1);
   // Positive full transaction on the SAME disposable PG16 fixture. Remove
   // ONLY synthetic prior evidence; production data are never connected.
   // The authorization clock is a fixed fixture, all other queries, locks,
   // constraints, transaction and independent connections execute real SQL.
   await c.query("DELETE FROM phase6_private.day8_post_settlement_v39; DELETE FROM phase6_private.day8_operation_custody_v39");
   await c.query("DELETE FROM clean.phase5_fids_physical_attempt_v39 WHERE manifest_sha256=$1",[PILOT_MANIFEST]);
   await c.query("DELETE FROM clean.phase5_fids_original_binding_v39 WHERE manifest_sha256=$1",[PILOT_MANIFEST]);
   await c.query("DELETE FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1",[PILOT_MANIFEST]);
   await c.query("DELETE FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1",[PILOT_MANIFEST]);
   await c.query("CREATE TABLE IF NOT EXISTS clean.phase5_fids_github_prearm_v39(manifest_sha256 text,query_digest text)");
   await c.query("ALTER TABLE phase6_private.signed_run_day_index_revision_v39 ADD COLUMN manifest_sha256 text,ADD COLUMN run_day_index int,ADD COLUMN revision int,ADD COLUMN previous_index_sha256 text,ADD COLUMN content_sha256 text,ADD COLUMN retention_not_after_utc timestamptz,ADD COLUMN committed_at_utc timestamptz,ADD COLUMN payload_bytes bytea,ADD COLUMN review_wire_bytes bytea");
   await c.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,horizon,planned_dispatch_utc,rights_review_sha256,query_key) SELECT encode(sha256(convert_to('fixture-transfer-'||i,'UTF8')),'hex'),$1,8,'T-24h','2026-12-02T03:45:00Z',$2,'fixture-transfer-'||i FROM generate_series(1,192) i",[PILOT_MANIFEST,rights]);
   const {inspectDay8TransferState}=await import("../review-tools/v39_phase5b_day8_successor_authority.mjs");
   const nextMain="a".repeat(40),nextHead="b".repeat(40);
   const before=await inspectDay8TransferState({open,sqlBytes,main:ownerScope.head,head:nextHead});
   assert.equal(before.status,"ORIGINAL_UNUSED_POLICY_VERIFIED_NO_GO");assert.equal(before.counts.prepared,192);
   const fixedClockOpen=async()=>{
    const real=await open();
    return {query:async(text,values)=>{
     const r=await real.query(text,values);
     if(text==="SELECT clock_timestamp() at"){assert.equal(r.rowCount,1);return {...r,rows:[{at:new Date("2026-12-02T01:00:00.000Z")}]};}
     return r;
    },end:()=>real.end()};
   };
   const stages=[],successorIntents=[];
   const transfer=await replaceUnusedDay8OwnerAuthorityOnce({open:fixedClockOpen,sqlBytes,main:nextMain,head:nextHead,actor:"HKcode22",confirmation:DAY8_SAME_CALENDAR_CONFIRM,
    assertScope:async x=>{stages.push(x.stage);},persistIntent:async x=>{successorIntents.push(x);}});
   assert.equal(transfer.status,"SUCCESSOR_POLICY_COMMITTED_NO_PAID_GO");assert.equal(transfer.policyRowsWritten,1);
   assert.deepEqual(stages,["BEFORE_TRANSACTION","BEFORE_COMMIT"]);assert.equal(successorIntents.length,1);
   const afterTransfer=await inspectDay8TransferState({open,sqlBytes,main:nextMain,head:nextHead,successor:true});
   assert.equal(afterTransfer.releaseAuthoritySha256,transfer.releaseAuthoritySha256);assert.equal(afterTransfer.counts.indexes,0);
   assert.equal(JSON.parse((await c.query("SELECT release_authority_receipt FROM phase6_private.day8_operation_policy_v39")).rows[0].release_authority_receipt).previousAuthorityReceipt,authority.receipt);
   await assert.rejects(replaceUnusedDay8OwnerAuthorityOnce({open:fixedClockOpen,sqlBytes,main:nextMain,head:nextHead,actor:"HKcode22",confirmation:DAY8_SAME_CALENDAR_CONFIRM,assertScope:async()=>{},persistIntent:async()=>{throw Error("no second intent");}}),/OWNER_AUTHORITY_CATALOG_DRIFT|SUCCESSOR_ORIGINAL_CUSTODY_OR_POLICY/);
   await assert.rejects(inspectDay8TransferState({open,sqlBytes,main:nextMain,head:nextHead,successor:true,requirePublished:true}),/SUCCESSOR_PUBLICATION_DENOMINATOR/);
   const packet=Buffer.from("fixture-index-bytes-not-real-signature"),digestPacket=digest(packet);
   await c.query("INSERT INTO phase6_private.signed_run_day_index_revision_v39(manifest_sha256,run_day_index,revision,content_sha256,retention_not_after_utc,committed_at_utc,payload_bytes,review_wire_bytes) VALUES($1,8,1,$2,clock_timestamp()+interval '1 hour',clock_timestamp(),$3,$3)",[PILOT_MANIFEST,digestPacket,packet]);
   assert.equal((await inspectDay8TransferState({open,sqlBytes,main:nextMain,head:nextHead,successor:true,requirePublished:true})).status,"SUCCESSOR_LIVE_SIGNED_INDEX_OBSERVED_NO_PAID_GO");
   await c.query("UPDATE phase6_private.signed_run_day_index_revision_v39 SET payload_bytes='bad'::bytea WHERE manifest_sha256=$1",[PILOT_MANIFEST]);
   await assert.rejects(inspectDay8TransferState({open,sqlBytes,main:nextMain,head:nextHead,successor:true,requirePublished:true}),/SUCCESSOR_LIVE_GENESIS_READBACK/);
  });
  await t.test("T208 actual V0115 pre-W refusal at settlement and V0122 mode-scoped live T6 groups",async()=>{
   await c.query("ALTER TABLE clean.phase5_fids_allowed_query_v39 ADD COLUMN provider_contract_sha256 text; ALTER TABLE clean.flight_population ADD COLUMN arr_airport_icao text, ADD COLUMN flight_number text");
   const legacy="phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text)";
   const successor="phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text)";
   await c.query(readFileSync("migrations/staged/V0115__phase5b_conditional_t6_scoped_packet_b_read_v39.sql","utf8"));
   const oldCatalog=async()=> (await c.query("SELECT pg_get_functiondef(oid) definition,proacl::text acl FROM pg_proc WHERE oid=to_regprocedure($1)",[legacy])).rows[0];
   const prior=await oldCatalog();
   await c.query(readFileSync("migrations/staged/V0122__phase5b_conditional_t6_watermark_scoped_group_v39.sql","utf8"));
   assert.deepEqual(await oldCatalog(),prior);
   const role="phase7_post_scoped_prod20261120";
   await a.query("CREATE ROLE "+role+" LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD 'ci-only-scope'");
   await c.query("GRANT USAGE ON SCHEMA phase7_private TO "+role+"; GRANT EXECUTE ON FUNCTION "+legacy+" TO "+role);
   const reader=new pg.Client({connectionString:ownerUrl.replace("neondb_owner:ci-only-scope",role+":ci-only-scope")});
   const iso=n=>new Date(n).toISOString(),now=(await c.query("SELECT clock_timestamp() at")).rows[0].at.getTime();
   const frame=digest("T208-frame"),manifest=digest("T208-manifest"),contract=digest("T208-contract"),profile=digest("T208-profile"),provider=digest("T208-provider"),proto=digest("T208-protocol");
   const exp=iso(now+5*3600000),research=iso(now+30*3600000),fixtures=[];
   for(const [i,T] of [[1,now+3600000],[2,now-3*3600000]]){
    const q=digest("T208-query-"+i),response=digest("T208-response-"+i),flight="leg:g5a:"+digest("T208-flight-"+i),pop="00000000-0000-4000-8000-00000000208"+i,
     group="00000000-0000-4000-8000-00000000218"+i,row="00000000-0000-4000-8000-00000000228"+i;
    const snapshot=2080+i,cut=iso(T-6*3600000),issued=iso(T-6*3600000-60000),available=iso(T-6*3600000-120000),packet=Buffer.from("T208 fixture fragment "+i);
    const raw={phase5PopulationIdentityVersion:"P5_CANONICAL_SHA256_V1",fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false,airportIcao:"WSSS",openapiSha256:provider,phase5ConditionalService:{protocolSha256:proto}}};
    await c.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,horizon,planned_dispatch_utc,rights_review_sha256,slot_id,airport_icao,state,prediction_cutoff_utc,service_window_start_utc,service_window_end_utc,provider_contract_sha256) VALUES($1,$2,4,'T-6h',$3,$4,'HUB','WSSS','ACTIVE',$5,$6,$7,$8)",[q,manifest,available,rights,cut,iso(T-1800000),iso(T+1800000),provider]);
    await c.query("INSERT INTO clean.fids_query_response(population_query_id,response_hash,raw_payload,source_airport_icao,query_direction,available_at,raw_persisted_at_utc) VALUES($1,$2,$3,'WSSS','Departure',$4,$4)",[pop,response,JSON.stringify(raw),available]);
    await c.query("INSERT INTO clean.phase5_fids_original_binding_v39(manifest_sha256,query_digest,reservation_sha256,population_query_id,bound_at_utc,normalized_members_count,response_hash,source_expires_at_utc,rights_review_sha256) VALUES($1,$2,$3,$4,$5,1,$6,$7,$8)",[manifest,q,digest("T208-reservation-"+i),pop,available,response,exp,rights]);
    await c.query("INSERT INTO clean.flight_population(id,population_query_id,canonical_flight_instance_id,source_airport_icao,dep_airport_icao,population_role,scope_classification,codeshare_resolution_status,source_type,response_hash,query_direction,population_member_id,dep_scheduled_utc,available_at,arr_airport_icao,flight_number) VALUES($1,$2,$3,'WSSS','WSSS','requested_airport_primary','unknown','g5a_conditional_operator_composite_no_native_id','fids',$4,'Departure','T208-member',$5,$6,'LFQQ','SQ123')",[snapshot,pop,flight,response,iso(T),available]);
    await c.query("INSERT INTO clean.flight_snapshots(id,population_query_id,fids_response_hash,horizon,prediction_state,created_at,prediction_cutoff_utc,selected_t_milestone_utc,population_member_id,flight_instance_id,frame_hash) VALUES($1,$2,$3,'T-6h','PRE_DEPARTURE',$4,$5,$6,'T208-member',$7,$8)",[snapshot,pop,response,issued,cut,iso(T),flight,frame]);
    await c.query("INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,source_population_query_id,source_response_sha256,horizon,state,task_id,verified_snapshot_id,verified_receipt_sha256,packet_sha256,selected_native_t_utc,prediction_cutoff_utc,reviewed_source_rights_sha256,source_expires_at_utc,verified_at_utc,flight_instance_id) VALUES($1,$2,$3,'T-6h','VERIFIED_ON_TIME',$4,$4,$5,$6,$7,$8,$9,$10,$11,$12)",[manifest,pop,response,snapshot,digest("T208-receipt-"+i),digest("T208-packet-"+i),iso(T),cut,rights,exp,iso(Date.parse(issued)+1000),flight]);
    await c.query("INSERT INTO phase7_private.pre_fragment_v39(row_id,split,horizon,research_expiry_utc,cohort_bucket,contract_sha256,profile_sha256,packet_sha256,packet_bytes,group_id) VALUES($1,'train','T-6h',$2,3,$3,$4,$5,$6,$7)",[row,research,contract,profile,digest(packet),packet,group]);
    await c.query("INSERT INTO phase7_private.pre_source_link_v39(id,snapshot_id,row_id,expires_at_utc) VALUES($1,$1,$2,$3)",[snapshot,row,exp]);
    fixtures.push({args:[manifest,String(snapshot),rights,q,4,"WSSS",frame,proto],pop,packet,group});
   }
   await c.query("INSERT INTO phase7_private.pre_preservation_policy_v39(id,manifest_sha256,rights_sha256,contract_sha256,profile_sha256,valid_from_utc,valid_until_utc,research_expiry_utc) VALUES(2080,$1,$2,$3,$4,$5,$6,$7)",[manifest,rights,contract,profile,iso(now-24*3600000),exp,research]);
   try{
    await reader.connect();
    const select="SELECT * FROM phase7_private.read_bound_conditional_t6_group_v39($1,$2::bigint,$3,$4,$5::integer,$6,$7,$8";
    const read=async(f,mode)=>{
     await reader.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
     try{return (await reader.query(select+(mode===undefined?")":",$9)"),mode===undefined?f.args:[...f.args,mode])).rows;}
     finally{await reader.query("ROLLBACK");}
    };
    await assert.rejects(read(fixtures[0],"PLANNING_BEFORE_W"),e=>e.code==="42501");
    await c.query("GRANT EXECUTE ON FUNCTION "+successor+" TO "+role);
    assert.equal((await read(fixtures[0]))[0].group_id,fixtures[0].group);
    await assert.rejects(read(fixtures[1]),e=>e.code==="P0002");
    const planning=await read(fixtures[0],"PLANNING_BEFORE_W"),settlement=await read(fixtures[1],"SETTLEMENT_AFTER_FROZEN_W");
    assert.equal(planning.length,1);assert.equal(settlement.length,1);
    assert.equal(planning[0].group_id,fixtures[0].group);assert.equal(settlement[0].group_id,fixtures[1].group);
    assert.deepEqual(settlement[0].packet_bytes,fixtures[1].packet);
    assert.equal(settlement[0].verified_task_packet_sha256,digest("T208-packet-2"));
    await assert.rejects(read(fixtures[0],"SETTLEMENT_AFTER_FROZEN_W"),e=>e.code==="P0002");
    await assert.rejects(read(fixtures[1],"PLANNING_BEFORE_W"),e=>e.code==="P0002");
    await assert.rejects(read(fixtures[1],"UNKNOWN"),/P7_CONDITIONAL_GROUP_WATERMARK_MODE/);
    await assert.rejects(reader.query("SELECT raw_payload FROM clean.fids_query_response"),e=>e.code==="42501");
    await assert.rejects(reader.query("SELECT packet_bytes FROM phase7_private.pre_fragment_v39"),e=>e.code==="42501");
    await c.query("UPDATE clean.fids_query_response SET raw_expired_at_utc=clock_timestamp(),raw_payload=NULL WHERE population_query_id=$1",[fixtures[1].pop]);
    await assert.rejects(read(fixtures[1],"SETTLEMENT_AFTER_FROZEN_W"),e=>e.code==="P0002");
    assert.equal((await read(fixtures[0],"PLANNING_BEFORE_W")).length,1);
    console.log("T208_ACTUAL_PG16_V0115_CLOCK_DEFECT_REPRODUCED_V0122_MODE_SCOPE_AND_EXPIRY_PASS");
   }finally{await reader.end();}
  });

  await t.test("T209 actual PG16 primary retention snapshot cleanup and failed-preflight connection disposal",async()=>{
   // The existing owner fixture uses disposable localhost only. Exercise
   // the real shared lifecycle and real pooled release; no retention data
   // writes or production actor bypass. Exact actor catalog regression
   // also lives in the dedicated primary FIDS expiry PG16 suite.
   const w=new pg.Pool({connectionString:ownerUrl,max:1});
   const r=new pg.Pool({connectionString:ownerUrl,max:1});
   try{
    const initial=await w.connect();
    try{
     const snapshot=await withPrimaryExpiryReadSnapshot(initial,async()=>{
      return (await initial.query("SELECT current_setting('transaction_read_only') ro, current_setting('transaction_isolation') iso")).rows[0];
     });
     assert.deepEqual(snapshot,{ro:"on",iso:"repeatable read"});
     assert.equal((await initial.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
    }finally{initial.release();}
    for(const actor of ["writer","reader"])for(const fault of ["BEGIN_ACK","ROLLBACK_ACK","ROLLBACK_NOT_SENT"]){
     const original=actor==="writer"?w:r,calls=[],releases=[];
     let originalPid;
     const damaged={connect:async()=>{
      const client=await original.connect();
      originalPid=(await client.query("SELECT pg_backend_pid() pid")).rows[0].pid;
      return {query:async(sql,args)=>{
       calls.push(sql);
       if(sql==="ROLLBACK"&&fault==="ROLLBACK_NOT_SENT")throw Error("CI_ROLLBACK_NOT_SENT");
       const result=await client.query(sql,args);
       if(sql.startsWith("BEGIN ")&&fault==="BEGIN_ACK")throw Error("CI_LOST_BEGIN_ACK");
       if(sql==="ROLLBACK"&&fault==="ROLLBACK_ACK")throw Error("CI_LOST_ROLLBACK_ACK");
       return result;
      },release:e=>{releases.push(e);client.release(e);}};
     }};
     let verified=0;
     const verify=async client=>withPrimaryExpiryReadSnapshot(client,async()=>{
      verified++;
      assert.equal((await client.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"on");
      return true;
     },"ACTOR_PREFLIGHT_ROLLBACK_UNKNOWN");
     await assert.rejects(runP5PrimaryExpiry({writer:actor==="writer"?damaged:w,reader:actor==="reader"?damaged:r,apply:true,verify}),
      fault==="BEGIN_ACK"?/CI_LOST_BEGIN_ACK/:/ACTOR_PREFLIGHT_ROLLBACK_UNKNOWN/);
     assert.equal(calls.filter(x=>x==="ROLLBACK").length,1);
     assert.equal(releases.length,1);assert.ok(releases[0] instanceof Error);
     assert.equal(verified,(actor==="reader"?1:0)+(fault==="BEGIN_ACK"?0:1));
     assert.ok(calls.every(sql=>!/sweep_v39|status_v39|receipt_v39|stop_v39/.test(sql)));
     const successor=await original.connect();
     try{
      assert.notEqual((await successor.query("SELECT pg_backend_pid() pid")).rows[0].pid,originalPid);
      assert.equal((await successor.query("SHOW transaction_read_only")).rows[0].transaction_read_only,"off");
     }finally{successor.release();}
    }
    // Exercise the actual pg Client error path, including an idle socket.
    // Each disposable pool is isolated so a prior expected fault cannot
    // make a later test pass. No production credentials or expiry writes.
    for(const checkedOut of [true,false]){
     const faultPool=new pg.Pool({connectionString:ownerUrl,max:1});
     const healthy=trackPrimaryExpiryConnectionFaults(faultPool);
     let victim;
     try{
      victim=await faultPool.connect();
      const pid=(await victim.query("SELECT pg_backend_pid() pid")).rows[0].pid;
      const disconnected=new Promise(resolve=>victim.once("error",resolve));
      if(!checkedOut){victim.release();victim=null;}
      assert.doesNotThrow(healthy);
      assert.equal((await a.query("SELECT pg_terminate_backend($1) terminated",[pid])).rows[0].terminated,true);
      await disconnected;
      assert.throws(healthy,/HOLD_P5_PRIMARY_FIDS_EXPIRY_CONNECTION_LOST_NO_REPLAY/);
      if(victim){victim.release(Error("CI_SOCKET_TERMINATED"));victim=null;}
      const successor=await faultPool.connect();
      try{
       assert.notEqual((await successor.query("SELECT pg_backend_pid() pid")).rows[0].pid,pid);
       assert.throws(healthy,/HOLD_P5_PRIMARY_FIDS_EXPIRY_CONNECTION_LOST_NO_REPLAY/);
      }finally{successor.release();}
     }finally{
      if(victim)victim.release(Error("CI_SOCKET_TEST_CLEANUP"));
      await faultPool.end();
     }
    }
    console.log("T209_PG16_PRIMARY_EXPIRY_ACK_FAULTS_DISCARDED_NO_SWEEP_PASS");
    console.log("T209_PG16_ACTIVE_AND_IDLE_SOCKET_FAULTS_HOLD_NO_REPLAY_PASS");
   }finally{await Promise.all([w.end(),r.end()]);}
  });

 }finally{await c.end().catch(()=>{});await a.end().catch(()=>{});}
});
