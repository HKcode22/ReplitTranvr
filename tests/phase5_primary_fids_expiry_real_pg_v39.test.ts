/** Actual disposable PG16 B0062/V0079/V0103 functions. No production. */
import {describe,it,expect,beforeAll,afterAll} from "vitest";
import {Pool, type PoolClient} from "pg";
import {createHash,randomUUID} from "node:crypto";
import {EventEmitter} from "node:events";
import {readFileSync} from "node:fs";
import {sha256} from "../server/lib/disruption/retentionExpiry_v39";
import {runP5PrimaryExpiry,admitP5PrimaryExpiryGithub,P5_PRIMARY_APPLY,P5_PRIMARY_MARGIN_PROFILE,trackPrimaryExpiryConnectionFaults,classifyP5PrimaryExpiryContinuation,retentionRuntimeDiagnostic} from "../scripts/v39_phase5_primary_fids_expiry_github_v39.mjs";
const URL="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
const SQL="migrations/staged/V0103__phase5_bounded_primary_fids_expiry_inert_v39.sql";
const F="clean.phase5_primary_fids_expiry_";
const suite=process.env.V39_P5_PRIMARY_FIDS_DISPOSABLE_PG16==="1"?describe:describe.skip;
const h=(s:string)=>createHash("sha256").update(s).digest("hex");
const planHash="abdb28da60e38a1c9c031bc4f931d3b8b09dd87be4ed0d686e18efe1991b4fd9";
it("pins the exact existing canonical Buffer plan hash and revokes all four PUBLIC functions",()=>{
 expect(sha256(readFileSync("data-collection/plans/V3.9_DataCollectPlan_f.8.md"))).toBe(planHash);
 const sql=readFileSync(SQL,"utf8");
 expect(sql).toContain(planHash);
 for(const [name,args] of [["status",""],["sweep","integer"],["receipt","text"],["stop","text"]]){
  expect(sql).toContain("REVOKE ALL ON FUNCTION "+F+name+"_v39("+args+") FROM PUBLIC;");
 }
});
it("T209: checked-out and idle connection errors are redacted sticky HOLDs, not unhandled errors or success",()=>{
 for(const location of ["checked-out","idle"]){
  const writer=new EventEmitter(),reader=new EventEmitter(),client=new EventEmitter();
  const healthy=trackPrimaryExpiryConnectionFaults(writer,reader);
  reader.emit("connect",client);
  expect(()=>healthy()).not.toThrow();
  const error=Error("CI_ONLY_UNREDACTED_SOCKET_DETAIL");
  expect(()=> (location==="checked-out"?client:writer).emit("error",error)).not.toThrow();
  expect(()=>healthy()).toThrow("HOLD_P5_PRIMARY_FIDS_EXPIRY_CONNECTION_LOST_NO_REPLAY");
  const replacement=new EventEmitter();reader.emit("connect",replacement);
  expect(()=>healthy()).toThrow("HOLD_P5_PRIMARY_FIDS_EXPIRY_CONNECTION_LOST_NO_REPLAY");
 }
});
suite("bounded primary expiry actual PG16",()=>{
 let db:Pool;
 let serial=0;
 const writer="ci_p5_primary_expiry_writer",reader="ci_p5_primary_expiry_reader";
 const status=async()=> (await db.query("SELECT "+F+"status_v39() AS r")).rows[0].r;
 const sweep=async(limit:number)=> (await db.query("SELECT "+F+"sweep_v39($1) AS r",[limit])).rows[0].r;
 const receipt=async(runId:string)=> (await db.query("SELECT "+F+"receipt_v39($1) AS r",[runId])).rows[0].r;
 async function asRole<T>(role:string,fn:(c:PoolClient)=>Promise<T>):Promise<T>{
  const c=await db.connect();
  try{await c.query("SET ROLE "+role);return await fn(c);}
  finally{await c.query("RESET ROLE").catch(()=>{});c.release();}
 }
 async function make(ageHours:number,bound=false){
  const n=++serial,pid=randomUUID(),member=randomUUID(),manifest=h("manifest "+pid);
  const query=h("query "+pid),reservation=h("reservation "+pid),rights=h("rights "+pid),contract=h("contract "+pid);
  const now=new Date((await db.query("SELECT clock_timestamp() at")).rows[0].at).getTime();
  const iso=(ms:number)=>new Date(ms).toISOString();
  const at=iso(now-ageHours*3600_000),start=iso(now+30*3600_000),end=iso(now+34*3600_000);
  const localFrom=start.slice(0,16),localTo=end.slice(0,16);
  const body=Buffer.from(JSON.stringify({departures:[{number:"CI"+n}]})),bodySha=h(body.toString("utf8"));
  const raw={originalDecodedEntityBodyPreserved:true,originalHttpWireBytesPreserved:false,
   originalDecodedEntityBodyEvidence:{representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",bodySha256:bodySha,bodyBase64:body.toString("base64"),bodyLengthBytes:body.length},synthetic:true};
  const rawHash=h("raw "+pid);
  if(bound){
   const req=iso(now+60000),latest=iso(now+120000),cutoff=iso(now+6*3600_000);
   await db.query("INSERT INTO clean.phase5_fids_cycle_budget_v39(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,protected_api_floor_units) VALUES($1,50000,10,100)",[manifest]);
   await db.query("INSERT INTO clean.phase5_fids_day_budget_v39(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units) VALUES($1,1,$2::date,$3,$4,$5,$6,1900,5)",[manifest,start.slice(0,10),h("calendar"),h("config"),h("frame"),h("draw")]);
   await db.query("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2::date,1900,0)",[manifest,req.slice(0,10)]);
   await db.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,state) VALUES($1,$2,1,$3,'HUB','T-24h','WSSS',$4,$5,$6,$7,'42360764143',$8,$9,$10,$11,'Asia/Singapore','ci','ci',$12,$13::date,$14,$15,2,1,'ACTIVE')",[query,manifest,"ci_primary_sweep_"+n,h("draw"),h("release"),rights,contract,start,end,localFrom,localTo,req,req.slice(0,10),latest,cutoff]);
   await db.query("INSERT INTO clean.phase5_fids_physical_attempt_v39(reservation_sha256,query_digest,manifest_sha256,github_run_id,observed_selected_at_utc,charged_utc_date,committed_at_utc) VALUES($1,$2,$3,'42360764143',$4,$5::date,$4)",[reservation,query,manifest,iso(now-ageHours*3600_000-1000),req.slice(0,10)]);
  }
  await db.query("INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','Departure',$2,$3,$4,$5,'Asia/Singapore',$6,$6,$6,$7,$8::jsonb,'ci','ci',$9)",[pid,start,end,localFrom,localTo,at,rawHash,JSON.stringify(raw),contract]);
  const identity="leg:ci:primary:"+n;
  await db.query("INSERT INTO clean.flight_population(source_airport_icao,window_start_utc,window_end_utc,cutoff_utc,source_type,population_query_id,analytic_identity_id,canonical_flight_instance_id,population_role,scope_classification,available_at,response_hash,flight_number,query_direction,from_local,to_local,airport_iana_timezone,codeshare_resolution_status,fids_retrieval_utc,provider_api_version,fids_protocol_version,openapi_sha256,population_member_id,dep_scheduled_utc,provider_record_key) VALUES('WSSS',$1,$2,$3,'fids',$4,$5,$5,'requested_airport_primary','confirmed_core',$3,$6,$7,'Departure',$8,$9,'Asia/Singapore','confirmed_operating_leg',$3,'ci','ci',$10,$11,$1,$5)",[start,end,at,pid,identity,rawHash,"CI"+n,localFrom,localTo,contract,member]);
  if(bound)await db.query("INSERT INTO clean.phase5_fids_original_binding_v39(population_query_id,reservation_sha256,query_digest,manifest_sha256,response_hash,decoded_original_body_sha256,rights_review_sha256,normalized_members_count,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,1,clock_timestamp()+interval '3 seconds')",[pid,reservation,query,manifest,rawHash,bodySha,rights]);
  return {pid,member};
 }
 async function cleared(pid:string){return (await db.query("SELECT raw_payload IS NULL AND response_hash IS NULL AND raw_expired_at_utc IS NOT NULL AS done FROM clean.fids_query_response WHERE population_query_id=$1",[pid])).rows[0].done as boolean;}
 beforeAll(async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||process.env.DATABASE_URL!==URL||process.env.V39_PHASE6_PROCESS_ARMED!=="0"||process.env.ADB_AUTO_COLLECT!=="0"||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY||process.env.AERODATABOX_WEBHOOK_SECRET)throw Error("DISPOSABLE_ONLY");
  db=new Pool({connectionString:URL,max:4});
  const v=(await db.query("SELECT current_database() db,current_setting('server_version_num')::int v")).rows[0];
  expect(v.db).toBe("neondb");expect(v.v).toBeGreaterThanOrEqual(160000);expect(v.v).toBeLessThan(170000);
 });
 afterAll(async()=>{await db?.end()});
 it("T209: real disposable checked-out socket termination is contained without retry",async()=>{
  const pool=new Pool({connectionString:URL,max:1});
  const healthy=trackPrimaryExpiryConnectionFaults(pool);
  const c=await pool.connect();
  try{
   const pid=(await c.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
   const disconnected=new Promise<void>(resolve=>c.once("error",()=>resolve()));
   expect((await db.query("SELECT pg_terminate_backend($1) AS terminated",[pid])).rows[0].terminated).toBe(true);
   await disconnected;
   expect(()=>healthy()).toThrow("HOLD_P5_PRIMARY_FIDS_EXPIRY_CONNECTION_LOST_NO_REPLAY");
  }finally{
   c.release(Error("CI_DISCONNECTED_CLIENT"));
   await pool.end();
  }
 });
 it("inert installation has no public execution, scoped actor grants cannot read raw content or broad tables",async()=>{
  await db.query("CREATE ROLE "+writer+" LOGIN NOINHERIT PASSWORD 'ci-primary-test-only'; CREATE ROLE "+reader+" LOGIN NOINHERIT PASSWORD 'ci-primary-test-only'");
  for(const role of [writer,reader]){
   await db.query("GRANT USAGE ON SCHEMA clean TO "+role);
   const a=(await db.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS s,has_function_privilege($1,$3,'EXECUTE') AS w,has_function_privilege($1,$4,'EXECUTE') AS r,has_function_privilege($1,$5,'EXECUTE') AS stop",[role,F+"status_v39()",F+"sweep_v39(integer)",F+"receipt_v39(text)",F+"stop_v39(text)"])).rows[0];
   expect(a).toEqual({s:false,w:false,r:false,stop:false});
  }
  await db.query("GRANT SELECT(expires_at_utc,deletion_verified_at_utc,content_class,storage_kind,retention_hours) ON clean.provider_content_blob_ref TO "+reader);
  // Disposable role grants only. Production migration grants nobody.
  await db.query("GRANT EXECUTE ON FUNCTION "+F+"sweep_v39(integer),"+F+"stop_v39(text) TO "+writer);
  await db.query("GRANT EXECUTE ON FUNCTION "+F+"status_v39(),"+F+"receipt_v39(text) TO "+reader);
  await asRole(reader,async c=>{
   expect((await c.query("SELECT "+F+"status_v39() r")).rows[0].r.liveOriginals).toBe(0);
   await expect(c.query("SELECT "+F+"sweep_v39(1)")).rejects.toMatchObject({code:"42501"});
  });
  await asRole(writer,async c=>{
   await expect(c.query("SELECT raw_payload FROM clean.fids_query_response")).rejects.toMatchObject({code:"42501"});
   await expect(c.query("UPDATE clean.fids_query_response SET raw_payload=NULL")).rejects.toMatchObject({code:"42501"});
  });
 });
 it("caps each batch, honors hard expiry, processes locked backlog later, and independent receipt confirms actual cleared rows",async()=>{
  const old=await make(30),old2=await make(29),fresh=await make(2);
  expect(await status()).toMatchObject({liveOriginals:3,eligibleOriginals:2,hardDueOriginals:2,unboundLiveOriginals:3});
  const locked=await db.connect();
  try{
   await locked.query("BEGIN");
   await locked.query("SELECT population_query_id FROM clean.fids_query_response WHERE population_query_id=$1 FOR UPDATE",[old.pid]);
   const first=await asRole(writer,async c=>(await c.query("SELECT "+F+"sweep_v39(1) r")).rows[0].r);
   expect(first).toMatchObject({originalsCleared:1,populationCleared:1,tombstones:2,remainingEligibleAtCutoff:1,remainingHardDueAtCutoff:1,providerCalls:0,phase6PaidGo:false});
   expect(await cleared(old2.pid)).toBe(true);expect(await cleared(old.pid)).toBe(false);
   expect(await asRole(reader,async c=>(await c.query("SELECT "+F+"receipt_v39($1) r",[first.runId])).rows[0].r)).toMatchObject({originalsCleared:1,populationCleared:1,tombstones:2,nonemptyPrimaryReceiptVerified:true,databaseWrites:0});
  }finally{await locked.query("ROLLBACK");locked.release();}
  const second=await sweep(1);
  expect(second).toMatchObject({originalsCleared:1,remainingEligibleAtCutoff:0});
  expect(await cleared(old.pid)).toBe(true);expect(await cleared(fresh.pid)).toBe(false);
  expect(await receipt(second.runId)).toMatchObject({tombstones:2,nonemptyPrimaryReceiptVerified:true});
  const empty=await sweep(4);expect(empty.originalsCleared).toBe(0);
  expect(await receipt(empty.runId)).toMatchObject({tombstones:0,nonemptyPrimaryReceiptVerified:false});
  await expect(sweep(33)).rejects.toThrow("SCOPE_INVALID");
 });
 it("clears a genuine V0079-bound original only after its shorter signed source-access deadline",async()=>{
  const original=await make(1,true);
  expect(await cleared(original.pid)).toBe(false);
  expect((await status()).eligibleOriginals).toBe(0);
  // A real 3-second DB-clock expiry boundary, not a simulated/future cutoff.
  await db.query("SELECT pg_sleep(3.2)");
  expect(await status()).toMatchObject({eligibleOriginals:1,hardDueOriginals:0});
  const r=await sweep(4);
  expect(r).toMatchObject({originalsCleared:1,populationCleared:1,tombstones:2,remainingHardDueAtCutoff:0});
  expect(await cleared(original.pid)).toBe(true);
  expect(await receipt(r.runId)).toMatchObject({originalsCleared:1,populationCleared:1,nonemptyPrimaryReceiptVerified:true});
 },30000);
 it("rolls back all mutations on failed child cascade and respects existing deletion STOP",async()=>{
  const old=await make(26);
  await db.query("ALTER TABLE clean.fids_query_response DISABLE TRIGGER trg_fids_response_expire_population");
  try{await expect(sweep(1)).rejects.toThrow("CHILD_NOT_CLEARED");}
  finally{await db.query("ALTER TABLE clean.fids_query_response ENABLE TRIGGER trg_fids_response_expire_population");}
  expect(await cleared(old.pid)).toBe(false);
  expect((await db.query("SELECT count(*)::int n FROM clean.retention_tombstone WHERE record_id=$1",["fids_query_response:"+old.pid+":raw_payload"])).rows[0].n).toBe(0);
  const runId="P5-PRIMARY-FIDS-SWEEP-"+randomUUID();
  await asRole(writer,async c=>{
   expect((await c.query("SELECT "+F+"stop_v39($1) r",[runId])).rows[0].r).toBe(true);
   expect((await c.query("SELECT "+F+"stop_v39($1) r",[runId])).rows[0].r).toBe(true);
  });
  const incidents=(await db.query("SELECT id FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved")).rows;
  expect(incidents).toHaveLength(1);
  await expect(sweep(1)).rejects.toThrow("DELETION_STOP");
  expect(await cleared(old.pid)).toBe(false);
  // Resolve only the synthetic disposable record, never a live incident.
  await db.query("UPDATE clean.adb_incident_stop SET resolved=true WHERE id=$1",[incidents[0].id]);
  expect((await sweep(1)).originalsCleared).toBe(1);
 });

 it("runs the actual scoped GitHub database core on distinct disposable logins and reconciles a lost COMMIT ACK without replay",async()=>{
  const old=await make(28);
  const w=new Pool({connectionString:"postgresql://"+writer+":ci-primary-test-only@localhost:5432/neondb?sslmode=disable",max:1});
  const r=new Pool({connectionString:"postgresql://"+reader+":ci-primary-test-only@localhost:5432/neondb?sslmode=disable",max:1});
  const opt=(role:string)=>({test:true,role,owner:"postgres",writerRole:writer,readerRole:reader});
  const options={writer:w,reader:r,verifyOptions:{writer:opt(writer),reader:opt(reader)},limit:1,maxBatches:1};
  try{
   const ro=await runP5PrimaryExpiry({...options,apply:false});
   expect(ro).toMatchObject({status:"PRIMARY_FIDS_VERIFY_ONLY_NO_WRITES",databaseWrites:0,before:{eligibleOriginals:1},distinctDbActorsVerified:true});
   expect(await cleared(old.pid)).toBe(false);
   // T209: actual distinct actor/catalog verification with driver ACK faults.
   // No sweep, receipt or STOP may follow an uncertain actor transaction.
   for(const actor of ["writer","reader"] as const){
    for(const fault of ["BEGIN","ROLLBACK"] as const){
     const original=actor==="writer"?w:r,calls:string[]=[],released:(Error|undefined)[]=[];
     const damaged={connect:async()=>{
      const c=await original.connect();
      return {query:async(...args:any[])=>{
       calls.push(args[0]);
       const result=await (c.query as any)(...args);
       if(args[0]===fault||fault==="BEGIN"&&args[0].startsWith("BEGIN "))throw Error("CI_LOST_"+fault+"_ACK");
       return result;
      },release:(e?:Error)=>{released.push(e);c.release(e);}};
     },query:(...args:any[])=>(original.query as any)(...args)};
     await expect(runP5PrimaryExpiry({...options,[actor]:damaged,apply:true})).rejects.toThrow(
      fault==="BEGIN"?"CI_LOST_BEGIN_ACK":"ACTOR_PREFLIGHT_ROLLBACK_UNKNOWN");
     expect(calls.filter(x=>x==="ROLLBACK")).toHaveLength(1);
     expect(calls.some(x=>x.includes("sweep_v39")&&x.startsWith("SELECT clean."))).toBe(false);
     expect(released).toHaveLength(1);expect(released[0]).toBeInstanceOf(Error);
     expect(await cleared(old.pid)).toBe(false);
    }
   }
   // A connection fault observed after the read preflight must prevent any sweep.
   await expect(runP5PrimaryExpiry({...options,apply:true,assertConnectionHealthy:()=>{throw Error("CI_CONNECTION_LOST_BEFORE_SWEEP");}})).rejects.toThrow("CI_CONNECTION_LOST_BEFORE_SWEEP");
   expect(await cleared(old.pid)).toBe(false);
   let lost=0;
   const simulated={
    connect:async()=>{
     const c=await w.connect();
     return {query:async(...args:any[])=>{
       const result=await (c.query as any)(...args);
       if(args[0]==="COMMIT"){lost++;throw Error("CI_LOST_COMMIT_ACK_AFTER_ACTUAL_COMMIT");}
       return result;
      },release:(e?:Error)=>c.release(e)};
    },
    query:(...args:any[])=>(w.query as any)(...args)
   };
   const actual=await runP5PrimaryExpiry({...options,writer:simulated,apply:true});
   expect(lost).toBe(1);
   expect(actual).toMatchObject({status:"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED",receipts:[{originalsCleared:1,populationCleared:1,tombstones:2,commitAck:false,independentReadback:true}]});
   expect(await cleared(old.pid)).toBe(true);
   expect((await status()).deletionStopUnresolved).toBe(false);
   const repeat=await runP5PrimaryExpiry({...options,apply:true});
   expect(repeat.receipts).toEqual([]);
   await db.query("GRANT SELECT(raw_payload) ON clean.fids_query_response TO "+writer);
   try{await expect(runP5PrimaryExpiry({...options,apply:true})).rejects.toThrow("UNRELATED_TABLE_OR_COLUMN_GRANT");}
   finally{await db.query("REVOKE SELECT(raw_payload) ON clean.fids_query_response FROM "+writer);}
  }finally{await Promise.all([w.end(),r.end()]);}
 });
});
it("production admission remains disabled unless separate exact-main approval and distinct scoped URLs",()=>{
 const base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"1234",GITHUB_SHA:"a".repeat(40),P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:"a".repeat(40),P5_PRIMARY_FIDS_EXPIRY_MODE:"APPLY_DUE_ONLY",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
 expect(()=>admitP5PrimaryExpiryGithub(base)).toThrow("SEPARATE_APPLY_APPROVAL_REQUIRED");
 expect(()=>admitP5PrimaryExpiryGithub({...base,P5_PRIMARY_FIDS_EXPIRY_APPROVAL:P5_PRIMARY_APPLY,P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true"})).toThrow("SCOPED_TLS_CONNECTION_REQUIRED");
 expect(()=>admitP5PrimaryExpiryGithub({...base,DATABASE_URL:"owner-secret"})).toThrow("EXACT_NONPAID_MAIN_SCOPE_REQUIRED");
 const backup={...base,P5_PRIMARY_FIDS_EXPIRY_APPROVAL:P5_PRIMARY_APPLY,P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_REQUEST:"1",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P6_PRIVATE_EPOCH_EXPIRY_MODE:"COMMISSION_VERIFY_ONLY"};
 expect(()=>admitP5PrimaryExpiryGithub(backup)).toThrow("SCOPED_TLS_CONNECTION_REQUIRED");
 for(const patch of [{P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY"},{P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"false"},{GITHUB_EVENT_NAME:"schedule"},{P5_PRIMARY_FIDS_EXPIRY_MODE:"VERIFY_ONLY"},{P6_PRIVATE_EPOCH_EXPIRY_MANIFEST_SHA256:"b".repeat(64)}])expect(()=>admitP5PrimaryExpiryGithub({...backup,...patch})).toThrow("BACKSTOP_PRIMARY_ONLY_SCOPE");
});


it("F015 primary historical deadline failure stays red while only independently acknowledged clean primary completion admits the distinct private expiry",()=>{
 const before={schema:"v39.phase5.primary-fids-expiry-status.v1",observedAtUtc:"2026-12-10T07:31:32.106Z",liveOriginals:87,eligibleOriginals:52,hardDueOriginals:52,eligibleNextHour:0,hardDueNextHour:0,unboundLiveOriginals:0,markedExpiredPayloadPresent:0,unlinkedUnexpiredPopulation:0,unexpiredPopulationWithoutLiveOriginal:0,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,completeRetentionDeploymentVerified:false,phase6PaidGo:false};
 const after={...before,observedAtUtc:"2026-12-10T07:31:34.500Z",liveOriginals:35,eligibleOriginals:0,hardDueOriginals:0};
 const receipt={runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-000000000001",originalsCleared:26,populationCleared:100,tombstones:126,remainingEligibleAtCutoff:26,remainingHardDueAtCutoff:26,commitAck:true,independentReadback:true,readbackObservedAtUtc:"2026-12-10T07:31:33.500Z",deadlineEvidenceHold:true};
 const r={status:"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED",before,after,receipts:[receipt,{...receipt,runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-000000000002",remainingEligibleAtCutoff:0,remainingHardDueAtCutoff:0,readbackObservedAtUtc:after.observedAtUtc}],deadlineEvidenceHold:true,distinctDbActorsVerified:true,providerCalls:0,phase6PaidGo:false,databaseWritesPossible:true};
 expect(classifyP5PrimaryExpiryContinuation(r)).toEqual({primaryHold:true,allowPrivate:true,historicalDeadlineHoldRetained:true});
 for(const x of [{...r,after:{...after,deletionStopUnresolved:true}},{...r,before:{...before,deletionStopUnresolved:true}},{...r,after:{...after,eligibleOriginals:1,hardDueOriginals:1}},{...r,status:"PRIMARY_FIDS_ELIGIBLE_BACKLOG_REMAINS"},{...r,after:{...after,markedExpiredPayloadPresent:1}},{...r,after:{...after,observedAtUtc:"2026-12-10T07:30:00.000Z"}},{...r,receipts:[]},{...r,receipts:[{...receipt,commitAck:false}]},{...r,receipts:[{...receipt,independentReadback:false}]},{...r,receipts:[receipt,receipt]},{...r,distinctDbActorsVerified:false}])expect(classifyP5PrimaryExpiryContinuation(x)).toEqual({primaryHold:true,allowPrivate:false,historicalDeadlineHoldRetained:false});
 const clean={...after};
 expect(classifyP5PrimaryExpiryContinuation({...r,before:clean,after:clean,deadlineEvidenceHold:false,receipts:[]})).toEqual({primaryHold:false,allowPrivate:true,historicalDeadlineHoldRetained:false});
});


describe("F015: primary retention fresh clock and acknowledged zero-work continuation",()=>{
 it.each(["fresh","same-clock","remaining","bound","regressed-sweep","regressed-readback","invalid-sweep-clock","unknown-zero-ack"])("keeps actual clocks, due-only bounds and no replay: %s",async mode=>{
  const first="2026-12-12T01:00:00.000Z",swept="2026-12-12T01:00:01.000Z",
   later="2026-12-12T01:00:02.000Z",second="2026-12-12T01:00:03.000Z",final="2026-12-12T01:00:04.000Z";
  const baseline={schema:"v39.phase5.primary-fids-expiry-status.v1",observedAtUtc:first,liveOriginals:2,
   eligibleOriginals:1,hardDueOriginals:0,eligibleNextHour:0,hardDueNextHour:0,unboundLiveOriginals:0,
   markedExpiredPayloadPresent:0,unlinkedUnexpiredPopulation:0,unexpiredPopulationWithoutLiveOriginal:0,
   deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,
   completeRetentionDeploymentVerified:false,phase6PaidGo:false};
  const states=[baseline,{...baseline,observedAtUtc:mode==="same-clock"?swept:mode==="regressed-readback"?first:later,
    liveOriginals:1,hardDueOriginals:1},{...baseline,observedAtUtc:final,liveOriginals:0,eligibleOriginals:0}];
  const zero={schema:"v39.phase5.primary-fids-expiry-sweep.v1",status:"PRIMARY_FIDS_SWEEP_IN_TRANSACTION_NOT_COMMIT_PROOF",
   runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-000000000001",
   observedAtUtc:mode==="regressed-sweep"?"2026-12-12T00:59:59.000Z":mode==="invalid-sweep-clock"?"invalid":swept,
   originalsCleared:0,populationCleared:0,tombstones:0,remainingEligibleAtCutoff:mode==="remaining"?1:0,
   remainingHardDueAtCutoff:0,earliestClearedHardDeadlineUtc:null,providerCalls:0,objectDeletions:0,
   phase6PaidGo:false,completeRetentionDeploymentVerified:false,backupOrPitrVerified:false};
  const positive={...zero,runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-000000000002",
   observedAtUtc:second,originalsCleared:1,populationCleared:1,tombstones:2,remainingEligibleAtCutoff:0,
   earliestClearedHardDeadlineUtc:later};
  const batches=[zero,positive];let reads=0,sweeps=0,commits=0,rollbacks=0,receiptReads=0,stopWrites=0;
  const writer={connect:async()=>({query:async(sql:string)=>{
   if(sql==="ROLLBACK")rollbacks++;
   if(sql==="COMMIT"){commits++;if(mode==="unknown-zero-ack")throw Error("synthetic lost zero ACK");}
   if(sql.includes("sweep_v39"))return {rows:[{v:batches[sweeps++]}]};
   return {rows:[]};
  },release:()=>{}}),query:async()=>{stopWrites++;return {rows:[{v:true}]};}};
  const reader={connect:async()=>({query:async(sql:string,args?:string[])=>{
   if(sql.includes("status_v39"))return {rows:[{v:stopWrites?{...baseline,deletionStopUnresolved:true}:states[reads++]}]};
   if(sql.includes("receipt_v39")){
    receiptReads++;
    const b=batches.find(x=>x.runId===args?.[0])!;
    return {rows:[{v:{schema:"v39.phase5.primary-fids-expiry-receipt.v1",runId:b.runId,
     originalsCleared:b.originalsCleared,populationCleared:b.populationCleared,tombstones:b.tombstones,
     nonemptyPrimaryReceiptVerified:b.tombstones>0,providerCalls:0,databaseWrites:0,phase6PaidGo:false}}]};
   }
   return {rows:[]};
  },release:()=>{}})};
  const options={writer,reader,apply:true,verify:async()=>true,maxBatches:mode==="bound"?1:8,
   verifyOptions:{writer:{primaryDeadlineProfile:P5_PRIMARY_MARGIN_PROFILE},reader:{primaryDeadlineProfile:P5_PRIMARY_MARGIN_PROFILE}}};
  const result=runP5PrimaryExpiry(options);
  if(mode==="regressed-sweep"||mode==="invalid-sweep-clock"){
   await expect(result).rejects.toThrow(mode==="regressed-sweep"?"SWEEP_CLOCK_REGRESSED":"INVALID_SWEEP_RECEIPT");
   expect([sweeps,commits,rollbacks,receiptReads,stopWrites]).toEqual([1,0,1,0,0]);return;
  }
  if(mode==="regressed-readback"){
   await expect(result).rejects.toThrow("POST_SWEEP_READBACK_CLOCK_REGRESSED_NO_REPLAY");
   expect([sweeps,commits,receiptReads,stopWrites]).toEqual([1,1,1,0]);return;
  }
  if(mode==="unknown-zero-ack"){
   await expect(result).rejects.toThrow("UNCERTAINTY_STOP_RECORDED_NO_REPLAY");
   expect([sweeps,commits,receiptReads,stopWrites]).toEqual([1,1,0,1]);return;
  }
  const report=await result,continued=mode==="fresh";
  expect(report.status).toBe(continued?"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED":"PRIMARY_FIDS_ELIGIBLE_BACKLOG_REMAINS");
  expect(report.deadlineEvidenceHold).toBe(true);
  expect(report.receipts).toHaveLength(continued?2:1);
  expect([sweeps,commits,receiptReads]).toEqual(continued?[2,2,2]:[1,1,1]);
  expect(report.receipts?.every(x=>!Object.hasOwn(x,"sweepObservedAtUtc"))).toBe(true);
  // A historical incident and externally cleared rows are not independently
  // attributed to our own receipts; the existing strict recovery classifier stays.
  expect(classifyP5PrimaryExpiryContinuation(report)).toMatchObject({primaryHold:true,allowPrivate:false});
 });
});


it("F015/F034/F041 W067/H067 I254/T251 I258/T255: exact retention refusal and SQL failure fault matrix",()=>{
 const rows=[["PRIVATE_EXPIRY",["P6_PRIVATE_EXPIRY_MANIFEST_MISMATCH","P6_PRIVATE_EXPIRY_INVALID_SCOPE","P6_PRIVATE_EXPIRY_STOP_LOCK_BUSY","P6_PRIVATE_EXPIRY_ALREADY_ACTIVE","P6_PRIVATE_EXPIRY_DELETION_STOP","P6_PRIVATE_EXPIRY_CHAIN_DRIFT","P6_PRIVATE_EXPIRY_LIVE_HEAD_WITH_EXPIRED_ANCESTOR","P6_PRIVATE_EXPIRY_INDEX_COUNT","P6_PRIVATE_EXPIRY_FENCE_OR_LIMIT","P6_PRIVATE_EXPIRY_INVALID_RECEIPT","P6_PRIVATE_EXPIRY_RECEIPT_SCOPE_DRIFT","P6_PRIVATE_EXPIRY_HARD_COUNT"]],["PRIMARY_EXPIRY",["P5_PRIMARY_FIDS_SWEEP_SCOPE_INVALID","P5_PRIMARY_FIDS_SWEEP_ALREADY_ACTIVE","P5_PRIMARY_FIDS_SWEEP_DELETION_STOP","P5_PRIMARY_FIDS_SWEEP_POPULATION_SCOPE_DRIFT","P5_PRIMARY_FIDS_SWEEP_PARENT_NOT_CLEARED","P5_PRIMARY_FIDS_SWEEP_CHILD_NOT_CLEARED","P5_PRIMARY_FIDS_SWEEP_TOMBSTONE_DRIFT"]]] as const;
 for(const [stage,codes] of rows)for(const code of codes){
  const e=Object.assign(new Error(code),{code:"P0001"});
  expect(retentionRuntimeDiagnostic(stage,e)).toEqual({stage,category:code,commitOutcomeInferred:false,replayAuthorized:false});
  expect(retentionRuntimeDiagnostic("ADMISSION",e).category).toBe("UNCLASSIFIED_REDACTED");
  expect(retentionRuntimeDiagnostic(stage,Object.assign(new Error(code+":private"),{code:"P0001"})).category).toBe("UNCLASSIFIED_REDACTED");
  expect(retentionRuntimeDiagnostic(stage,new Error(code)).category).toBe("UNCLASSIFIED_REDACTED");
 }
 for(const [code,category] of [["55P03","DB_LOCK_UNAVAILABLE"],["57014","DB_QUERY_CANCELLED_OR_TIMEOUT"],["40001","DB_SERIALIZATION_CONFLICT"],["40P01","DB_DEADLOCK"],["42501","DB_PERMISSION_DENIED"],["08006","DB_CONNECTION_FAILURE"],["ECONNRESET","TRANSPORT_FAILURE"]])
  for(const stage of ["ADMISSION","PRIMARY_EXPIRY","PRIMARY_READBACK","PRIVATE_EXPIRY","PRIVATE_READBACK"])
   expect(retentionRuntimeDiagnostic(stage,Object.assign(new Error("private-secret"),{code}))).toEqual({stage,category,commitOutcomeInferred:false,replayAuthorized:false});
 expect(retentionRuntimeDiagnostic("private-stage",new Error("private-secret"))).toEqual({stage:"UNKNOWN_STAGE",category:"UNCLASSIFIED_REDACTED",commitOutcomeInferred:false,replayAuthorized:false});
});


it("F015 W067/H067 T251/T255: forty hard-due primary rows require full acknowledged accounting before independent private continuation",()=>{
 const before={schema:"v39.phase5.primary-fids-expiry-status.v1",observedAtUtc:"2026-12-13T11:01:25.000Z",liveOriginals:44,eligibleOriginals:40,hardDueOriginals:40,eligibleNextHour:4,hardDueNextHour:0,unboundLiveOriginals:0,markedExpiredPayloadPresent:0,unlinkedUnexpiredPopulation:0,unexpiredPopulationWithoutLiveOriginal:0,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,completeRetentionDeploymentVerified:false,phase6PaidGo:false};
 const after={...before,observedAtUtc:"2026-12-13T11:01:28.000Z",liveOriginals:4,eligibleOriginals:0,hardDueOriginals:0};
 const batch=(i:number,count:number,remaining:number)=>({runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-00000000000"+i,originalsCleared:count,populationCleared:count,tombstones:count*2,remainingEligibleAtCutoff:remaining,remainingHardDueAtCutoff:remaining,earliestClearedHardDeadlineUtc:count?"2026-12-13T11:00:00.000Z":null,commitAck:true,independentReadback:true,readbackObservedAtUtc:"2026-12-13T11:01:2"+(5+i)+".000Z",deadlineEvidenceHold:count>0});
 const a=batch(1,32,8),b=batch(2,8,0),empty=batch(3,0,0),r={status:"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED",before,after,receipts:[a,b,empty],deadlineEvidenceHold:true,distinctDbActorsVerified:true,providerCalls:0,phase6PaidGo:false,databaseWritesPossible:true};
 const accepted={primaryHold:true,allowPrivate:true,historicalDeadlineHoldRetained:true};
 const refused={primaryHold:true,allowPrivate:false,historicalDeadlineHoldRetained:false};
 expect(classifyP5PrimaryExpiryContinuation(r)).toEqual(accepted);
 expect(classifyP5PrimaryExpiryContinuation({...r,receipts:[a,b],after:{...after,observedAtUtc:b.readbackObservedAtUtc}})).toEqual(accepted);
 for(const changed of [{...r,receipts:[a,empty]},{...r,receipts:[empty,a,b]},{...r,receipts:[a,b,{...empty,commitAck:false}]},{...r,receipts:[a,b,{...empty,independentReadback:false}]},{...r,receipts:[a,b,{...empty,remainingEligibleAtCutoff:1}]},{...r,receipts:[a,b,{...empty,readbackObservedAtUtc:b.readbackObservedAtUtc}]},{...r,receipts:[a,b,{...empty,deadlineEvidenceHold:true}]},{...r,after:{...after,liveOriginals:3}},{...r,after:{...after,deletionStopUnresolved:true}}])expect(classifyP5PrimaryExpiryContinuation(changed)).toEqual(refused);
});

it("F015 W067/H067 T251: fully accounted eight-batch exhaustion cannot strand independent private due work",()=>{
 const clock=(s:number)=>new Date(Date.parse("2026-12-13T11:01:00.000Z")+s*1000).toISOString();
 const before={schema:"v39.phase5.primary-fids-expiry-status.v1",observedAtUtc:clock(0),liveOriginals:304,eligibleOriginals:300,hardDueOriginals:300,eligibleNextHour:4,hardDueNextHour:0,unboundLiveOriginals:0,markedExpiredPayloadPresent:0,unlinkedUnexpiredPopulation:0,unexpiredPopulationWithoutLiveOriginal:0,deletionStopUnresolved:false,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,completeRetentionDeploymentVerified:false,phase6PaidGo:false};
 const after={...before,observedAtUtc:clock(8),liveOriginals:48,eligibleOriginals:44,hardDueOriginals:44};
 const receipts=Array.from({length:8},(_,i)=>({runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-00000000000"+(i+1),originalsCleared:32,populationCleared:32,tombstones:64,remainingEligibleAtCutoff:300-32*(i+1),remainingHardDueAtCutoff:300-32*(i+1),earliestClearedHardDeadlineUtc:clock(0),commitAck:true,independentReadback:true,readbackObservedAtUtc:clock(i+1),deadlineEvidenceHold:true}));
 const result={status:"PRIMARY_FIDS_ELIGIBLE_BACKLOG_REMAINS",before,after,receipts,deadlineEvidenceHold:true,distinctDbActorsVerified:true,providerCalls:0,phase6PaidGo:false,databaseWritesPossible:true};
 expect(classifyP5PrimaryExpiryContinuation(result)).toEqual({primaryHold:true,allowPrivate:true,historicalDeadlineHoldRetained:false,primaryBacklogRetained:true});
 const refused={primaryHold:true,allowPrivate:false,historicalDeadlineHoldRetained:false};
 const patchReceipt=(p:Partial<typeof receipts[number]>)=>[...receipts.slice(0,7),{...receipts[7],...p}];
 for(const changed of [
  {...result,receipts:receipts.slice(0,7)},
  {...result,receipts:patchReceipt({commitAck:false})},
  {...result,receipts:patchReceipt({independentReadback:false})},
  {...result,receipts:patchReceipt({originalsCleared:31,tombstones:63})},
  {...result,receipts:patchReceipt({remainingEligibleAtCutoff:43,remainingHardDueAtCutoff:43})},
  {...result,receipts:patchReceipt({runId:receipts[6].runId})},
  {...result,receipts:patchReceipt({readbackObservedAtUtc:clock(6)})},
  {...result,after:{...after,liveOriginals:49}},
  {...result,after:{...after,eligibleOriginals:45}},
  {...result,after:{...after,hardDueOriginals:43}},
  {...result,after:{...after,deletionStopUnresolved:true}},
  {...result,before:{...before,deletionStopUnresolved:true}},
  {...result,after:{...after,markedExpiredPayloadPresent:1}},
  {...result,after:{...after,unboundLiveOriginals:1}},
  {...result,distinctDbActorsVerified:false},
  {...result,databaseWritesPossible:false},
  {...result,deadlineEvidenceHold:false}
 ])expect(classifyP5PrimaryExpiryContinuation(changed)).toEqual(refused);
});
