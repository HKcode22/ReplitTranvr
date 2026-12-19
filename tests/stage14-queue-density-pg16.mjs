// Disposable PG16 queue-selection benchmark. Reuse the actual installed V0087
// function and trigger in a fresh scratch schema. No Stage14 write, provider,
// signed roster, production capacity or scientific acceptance is simulated.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,appendFileSync} from "node:fs";
import {formatQueueDensitySummary,formatCommittedClaimSummary} from "./stage14-queue-density-report.mjs";
import pg from "pg";

const raw=process.env.DATABASE_URL;
const expected="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
if(process.env.GITHUB_ACTIONS!=="true"||process.env.UV022_DISPOSABLE_QUEUE_PROBE!=="1"||raw!==expected||
 process.env.ADB_AUTO_COLLECT!=="0"||process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
 [process.env.AERODATABOX_API_KEY,process.env.RAPIDAPI_KEY,
 process.env.AERODATABOX_WEBHOOK_SECRET,process.env.P5_V39_PRE_DATABASE_URL,
 process.env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL].some(Boolean))
 throw Error("UV022_QUEUE_PROBE_DISPOSABLE_ONLY");

const hash=s=>createHash("sha256").update(s).digest("hex");
const admin=new pg.Pool({connectionString:raw,max:2});
const workers=new pg.Pool({connectionString:raw,max:16});
const schema="uv022_queue_density_probe";
const table=schema+".phase5_cd_pre_task_v39";
let created=false;
const percentile=(samples,p)=>{
 const sorted=[...samples].sort((a,b)=>a-b);
 return Math.round(sorted[Math.ceil(sorted.length*p)-1]*100)/100;
};
const replaceOnce=(s,a,b)=>{
 if(s.split(a).length!==2)throw Error("UV022_QUEUE_PROBE_FUNCTION_DRIFT");
 return s.replace(a,b);
};
try{
 const who=(await admin.query("SELECT current_database() db,current_user actor,current_setting('server_version_num')::int ver")).rows[0];
 assert.equal(who.db,"neondb");assert.equal(who.actor,"postgres");
 assert.ok(who.ver>=160000&&who.ver<170000);
 const definition=async signature=>
  (await admin.query("SELECT pg_get_functiondef($1::regprocedure) AS body",[signature])).rows[0].body;
 const claim=await definition("clean.phase5_cd_claim_due_v39(text,integer,integer)");
 const trigger=await definition("clean.phase5_cd_task_immutable_v39()");
 let claimCopy=replaceOnce(claim,"FUNCTION clean.phase5_cd_claim_due_v39(","FUNCTION "+schema+".phase5_cd_claim_due_v39(");
 // The return type and all query references must point to the scratch table.
 assert.ok(claimCopy.includes("clean.phase5_cd_pre_task_v39"));
 claimCopy=claimCopy.replaceAll("clean.phase5_cd_pre_task_v39",table);
 const triggerCopy=replaceOnce(trigger,"FUNCTION clean.phase5_cd_task_immutable_v39(","FUNCTION "+schema+".phase5_cd_task_immutable_v39(");
 await admin.query("CREATE SCHEMA "+schema);created=true;
 await admin.query("CREATE TABLE "+table+" (LIKE clean.phase5_cd_pre_task_v39 INCLUDING ALL)");
 await admin.query(triggerCopy);
 await admin.query("CREATE TRIGGER phase5_cd_task_immutable_v39 BEFORE INSERT OR UPDATE OR DELETE ON "+table+
  " FOR EACH ROW EXECUTE FUNCTION "+schema+".phase5_cd_task_immutable_v39()");
 await admin.query(claimCopy);
 // V0092's real signed-roster selector is installed only after the original
 // queue is empty. Copy its exact pinned function into the scratch schema,
 // without running any migration, role grants or production DDL.
 const migration=readFileSync(new URL("../migrations/staged/V0092__phase5_cd_signed_roster_horizon_scoped_queue_claim_v39.sql",import.meta.url));
 assert.equal(hash(migration),"b79380856934e29b78aeae2b2b8dc5e5bce2dc3e70d146224cbef25baf4e0b1f");
 const sql=migration.toString("utf8");
 // V0092 adds this index before its selector. Include the exact index in
 // the scratch schema so the signed-roster query has its native access path.
 const index="CREATE UNIQUE INDEX phase5_cd_one_signed_packet_per_horizon_v39\n ON clean.phase5_cd_pre_task_v39(packet_sha256,horizon);";
 assert.ok(sql.includes(index));
 await admin.query(index.replace("clean.phase5_cd_pre_task_v39",table));
 const begin=sql.indexOf("CREATE FUNCTION clean.phase5_cd_claim_signed_roster_v39(");
 const end=sql.indexOf("$signed_claim$;",begin);
 assert.ok(begin>=0&&end>begin);
 let signed=sql.slice(begin,end+"$signed_claim$;".length);
 signed=replaceOnce(signed,"FUNCTION clean.phase5_cd_claim_signed_roster_v39(","FUNCTION "+schema+".phase5_cd_claim_signed_roster_v39(")
  .replaceAll("clean.phase5_cd_pre_task_v39",table);
 await admin.query(signed);
 const clients=[];
 try{
  for(let i=0;i<16;i++){
   const c=await workers.connect();clients.push(c);
   c.probePid=(await c.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
  }
  const results=[],allPins=[],selectorPlans=[];
  // The actual V0092 validator must reject invalid scope before claiming.
  const signedCall="SELECT * FROM "+schema+".phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,1,90)";
  await assert.rejects(admin.query(signedCall,[Array.from({length:97},(_,i)=>hash("invalid:"+i)),["T-24h"],"ci-density-invalid"]),/P5_CD_V0092_SIGNED_PACKET_SCOPE_OR_CLAIM_BOUNDS_INVALID/);
  await assert.rejects(admin.query(signedCall,[[hash("invalid")],["T-6h","T-6h"],"ci-density-invalid"]),/P5_CD_V0092_SIGNED_PACKET_SCOPE_OR_CLAIM_BOUNDS_INVALID/);
  let inserted=0;
  for(const density of [50,100,250,500]){
   const ids=Array.from({length:density-inserted},(_,i)=>"leg:ci:density:"+String(inserted+i).padStart(4,"0"));
   const pins=ids.map(x=>hash("uv022-queue-probe:"+x));
   await admin.query(`WITH t AS (SELECT clock_timestamp()+interval '170 seconds' AS cutoff)
    INSERT INTO ${table}(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,
     prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,
     reviewed_source_rights_sha256,source_expires_at_utc)
    SELECT $3,id,'T-24h',cutoff+interval '24 hours',cutoff,pin,'synthetic-density-original',
     $4,$5,clock_timestamp()+interval '1 hour'
    FROM unnest($1::text[],$2::text[]) AS v(id,pin) CROSS JOIN t`,
    [ids,pins,hash("manifest"),hash("response"),hash("rights")]);
   inserted=density;allPins.push(...pins);
   // V0092 accepts at most 96 exact packet hashes per signed roster.
   // At higher densities select the last 96 so the other ready rows remain
   // present but cannot be claimed by that scope.
   const roster=allPins.slice(-96);
   // Give the planner the current scratch-table distribution at each density.
   await admin.query("ANALYZE "+table);
   const plan=(await admin.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
    SELECT task_id FROM ${table} t WHERE t.state='READY'
     AND t.packet_sha256=ANY($1::text[]) AND t.horizon=ANY($2::text[])
     AND t.prediction_cutoff_utc-INTERVAL '180 seconds'<=clock_timestamp()
     AND t.prediction_cutoff_utc>clock_timestamp()+INTERVAL '2 seconds'
     AND t.source_expires_at_utc>clock_timestamp()
    ORDER BY t.prediction_cutoff_utc,t.task_id FOR UPDATE SKIP LOCKED LIMIT 1`,
    [roster,["T-24h"]])).rows[0]["QUERY PLAN"][0];
   const nodes=[];
   const visit=n=>{nodes.push(n["Node Type"]);for(const child of n.Plans??[])visit(child)};
   visit(plan.Plan);
   selectorPlans.push({density,selection:"V0092_EQUIVALENT_SELECT_ONLY",nodes,
    executionMs:plan["Execution Time"],sharedHitBlocks:plan.Plan["Shared Hit Blocks"]??0,
    sharedReadBlocks:plan.Plan["Shared Read Blocks"]??0});
   for(const selection of ["V0087_UNSCOPED","V0092_SIGNED_ROSTER"])
   for(const lanes of [1,2,4,8,16]){
    const samples=[],margins=[];let waitingLocksObservedAfterClaim=0;
    for(let wave=0;wave<5;wave++){
     const active=clients.slice(0,lanes);
     const settled=await Promise.allSettled(active.map(async(c,i)=>{
      const start=performance.now();
      await c.query("BEGIN");
      await c.query("SET LOCAL statement_timeout='10s'");
      const rows=(await (selection==="V0087_UNSCOPED"?
       c.query("SELECT * FROM "+schema+".phase5_cd_claim_due_v39($1,1,90)",["ci-density-"+i]):
       c.query("SELECT * FROM "+schema+".phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,1,90)",
        [roster,["T-24h"],"ci-density-"+i]))).rows;
      assert.equal(rows.length,1);assert.equal(rows[0].state,"CLAIMED");
      if(selection==="V0092_SIGNED_ROSTER")assert.ok(roster.includes(rows[0].packet_sha256));
      return {id:String(rows[0].task_id),ms:performance.now()-start,
       margin:new Date(rows[0].prediction_cutoff_utc).getTime()-Date.now()};
     }));
     try{
      const failure=settled.find(x=>x.status==="rejected");
      if(failure)throw failure.reason;
      const claimed=settled.map(x=>x.value);
      assert.equal(new Set(claimed.map(x=>x.id)).size,lanes);
      for(const x of claimed){assert.ok(x.margin>2000);samples.push(x.ms);margins.push(x.margin)}
      const locks=(await admin.query("SELECT count(*)::int n FROM pg_locks WHERE pid=ANY($1::int[]) AND NOT granted",
       [active.map(c=>c.probePid)])).rows[0].n;
      waitingLocksObservedAfterClaim+=locks;
     }finally{
      const rollbacks=await Promise.allSettled(active.map(c=>c.query("ROLLBACK")));
      const failed=rollbacks.find(x=>x.status==="rejected");
      if(failed)throw failed.reason;
     }
    }
    const ready=(await admin.query("SELECT count(*)::int n FROM "+table+" WHERE state='READY'")).rows[0].n;
    assert.equal(ready,density);
    results.push({selection,density,lanes,rosterSize:selection==="V0092_SIGNED_ROSTER"?roster.length:null,
     waves:5,samples:samples.length,
     claimTransactionP95Ms:percentile(samples,.95),claimTransactionP99Ms:percentile(samples,.99),
     minimumCutoffMarginMs:Math.min(...margins),waitingLocksObservedAfterClaim});
   }
  }
  // Measure real claim COMMIT latency separately. The rollback probe above
  // deliberately reuses READY rows. Here each committed claim consumes one
  // scratch row, and each signed roster excludes previously committed pins.
  const committedClaims=[],consumed=new Set();
  for(const lanes of [1,2,4,8,16]){
   const samples=[],margins=[],readbacks=[],readbackMargins=[];
   for(let wave=0;wave<5;wave++){
    const roster=allPins.filter(pin=>!consumed.has(pin)).slice(-96);
    assert.equal(roster.length,96);
    const active=clients.slice(0,lanes);
    const settled=await Promise.allSettled(active.map(async(c,i)=>{
     const start=performance.now();
     let committed=false;
     try{
      await c.query("BEGIN");
      await c.query("SET LOCAL statement_timeout='10s'");
      const rows=(await c.query("SELECT * FROM "+schema+".phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,1,90)",
       [roster,["T-24h"],"ci-committed-"+i])).rows;
      assert.equal(rows.length,1);assert.equal(rows[0].state,"CLAIMED");
      assert.ok(roster.includes(rows[0].packet_sha256));
      await c.query("COMMIT");
      committed=true;
      const commitMs=performance.now()-start,commitMargin=rows[0].prediction_cutoff_utc.getTime()-Date.now(),
       readStart=performance.now();
      // A different pool observes the exact committed claim. Include reader
      // pool wait and transaction time; the two-connection fixture reader
      // is deliberately reported separately from the writer lane count.
      const reader=await admin.connect();
      let observed,readerReusable=false,rollbackAttempted=false;
      try{
       await reader.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
       const found=await reader.query("SELECT state,lease_owner,packet_sha256,prediction_cutoff_utc,clock_timestamp() AS observed FROM "+table+" WHERE task_id=$1::bigint AND packet_sha256=$2",
        [rows[0].task_id,rows[0].packet_sha256]);
       assert.equal(found.rowCount,1);observed=found.rows[0];
       assert.equal(observed.state,"CLAIMED");assert.equal(observed.lease_owner,"ci-committed-"+i);
       assert.equal(observed.packet_sha256,rows[0].packet_sha256);
       rollbackAttempted=true;await reader.query("ROLLBACK");readerReusable=true;
      }catch(error){
       if(!rollbackAttempted){try{await reader.query("ROLLBACK");readerReusable=true}catch{}}
       throw error;
      }finally{reader.release(!readerReusable)}
      return {pin:rows[0].packet_sha256,ms:commitMs,readbackMs:performance.now()-readStart,
       margin:commitMargin,readbackMargin:observed.prediction_cutoff_utc.getTime()-observed.observed.getTime()};
     }catch(error){if(!committed)await c.query("ROLLBACK").catch(()=>{});throw error}
    }));
    const failure=settled.find(x=>x.status==="rejected");
    if(failure)throw failure.reason;
    for(const {value:x} of settled){
     assert.ok(!consumed.has(x.pin));assert.ok(x.margin>2000);
     consumed.add(x.pin);samples.push(x.ms);margins.push(x.margin);
     assert.ok(x.readbackMargin>2000);
     readbacks.push(x.readbackMs);readbackMargins.push(x.readbackMargin);
    }
   }
   committedClaims.push({lanes,waves:5,samples:samples.length,
    commitP95Ms:percentile(samples,.95),commitP99Ms:percentile(samples,.99),
    minimumCutoffMarginMs:Math.min(...margins),
    independentReadbackP95Ms:percentile(readbacks,.95),independentReadbackP99Ms:percentile(readbacks,.99),
    minimumReadbackCutoffMarginMs:Math.min(...readbackMargins)});
  }
  const claimedCount=(await admin.query("SELECT count(*)::int n FROM "+table+" WHERE state='CLAIMED'")).rows[0].n;
  assert.equal(claimedCount,consumed.size);assert.equal(claimedCount,155);
  const summary=formatQueueDensitySummary(results)+"\n"+formatCommittedClaimSummary(committedClaims);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
  console.log("UV022_STAGE14_QUEUE_DENSITY_PROBE "+JSON.stringify({
   postgresMajor:16,selection:"V0087_AND_V0092_SCRATCH_COPIES",writerMeasured:false,
   signedRosterMeasured:true,productionCapacityApproved:false,selectorPlans,results,committedClaims
  }));
 }finally{
  for(const c of clients)c.release(true);
 }
}finally{
 await workers.end();
 try{if(created)await admin.query("DROP SCHEMA "+schema+" CASCADE")}
 finally{await admin.end()}
}
