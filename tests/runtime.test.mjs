import {verifiedPrimaryIdle} from "./primary-idle-fixture.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {productionActors,parseRestrictedDatabaseUrl,verifyRestrictedSession,inspectRestrictedContracts} from "../server/collection/roles.mjs";
import {assembleProductionRuntime,runProductionCollector,summarizeRuntimeResult} from "../server/collection/runtime.mjs";
import {createProductionDetachedPostLane,createProductionDetachedPostRecoveryLane} from "../server/collection/production.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const host="ep-reviewed-fixture.us-east-1.aws.neon.tech",pin=hash(host+"/neondb"),login=productionActors.SOURCE.login;
test("W064/S019: supervisor builds optional independent PRE review without a new core gate",()=>{
 const signal=new AbortController().signal,plan=assembleProductionRuntime({source:{},preReview:{intervalMs:100,createTick:s=>{assert.equal(s,signal);return async()=>({status:"NO_DUE_WORK",providerCalls:0})}},signal});
 assert.deepEqual(Object.keys(plan.lanes),["PRE_REVIEW"]);
 assert.equal(plan.readiness.SOURCE,"CONFIGURATION_HELD");
 assert.equal(plan.readiness.PRE_REVIEW,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(plan.configuredCore,0);assert.equal(plan.coreExpected,8);
 assert.equal(plan.releaseReady,false);
});
test("C008/S005/S019: reviewed WEATHER and ADS-B adapters are executable optional non-core lanes",async()=>{
 const signal=new AbortController().signal,seen=[];
 const adapter=name=>({intervalMs:123,createTick:s=>{assert.equal(s,signal);return async()=>{seen.push(name);return {status:"NO_DUE_WORK",providerCalls:0,databaseWrites:0}}}});
 const plan=assembleProductionRuntime({weather:adapter("weather"),adsb:adapter("adsb"),signal});
 assert.deepEqual(Object.keys(plan.lanes),["WEATHER","ADS_B"]);
 assert.equal(plan.readiness.WEATHER,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(plan.readiness.ADS_B,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(plan.configuredCore,0);assert.equal(plan.coreExpected,8);
 assert.equal((await plan.lanes.WEATHER.tick()).status,"NO_DUE_WORK");
 assert.equal((await plan.lanes.ADS_B.tick()).status,"NO_DUE_WORK");
 assert.deepEqual(seen,["weather","adsb"]);
});
test("C008/S005/S019: malformed optional enrichment is lane-local and cannot gain hidden capability",()=>{
 const signal=new AbortController().signal,tick=()=>async()=>({status:"NO_DUE_WORK"});
 const plan=assembleProductionRuntime({
  weather:{intervalMs:100,createTick:tick,credential:"forbidden"},
  adsb:{intervalMs:100,createTick:tick},signal
 });
 assert.equal(plan.readiness.WEATHER,"CONFIGURATION_HELD");
 assert.equal(plan.readiness.ADS_B,"ASSEMBLED_NOT_COMMISSIONED");
 assert.deepEqual(Object.keys(plan.lanes),["ADS_B"]);
 assert.equal(plan.configuredCore,0);
});
test("S005/S019: PRE-only configuration never implicitly starts or holds unrelated PREPARE",async()=>{
 const signal=new AbortController().signal;
 const preOnly=assembleProductionRuntime({pre:{},signal});
 assert.equal(preOnly.readiness.PRE,"CONFIGURATION_HELD");
 assert.equal(preOnly.readiness.PREPARE,"NOT_CONNECTED");
 assert.equal(preOnly.configuredCore,0);
 const prepareOnly=assembleProductionRuntime({prepare:{},signal});
 assert.equal(prepareOnly.readiness.PREPARE,"CONFIGURATION_HELD");
 assert.equal(prepareOnly.readiness.PRE,"NOT_CONNECTED");
 const neither=assembleProductionRuntime({signal});
 assert.equal(neither.readiness.PREPARE,"NOT_CONNECTED");
 assert.equal(neither.readiness.PRE,"NOT_CONNECTED");
 // A broken PRE configuration must not make an independently configured
 // optional review look like an absent or failed enrollment worker.
 const controller=new AbortController(),reported=[];
 const run=await runProductionCollector({
  configuration:{pre:{},preReview:{intervalMs:10,createTick:()=>async()=>({status:"NO_DUE_WORK"})}},
  signal:controller.signal,sessionDeadlineMs:200,
  report:x=>{reported.push(x);controller.abort()}
 });
 assert.equal(run.readiness.PREPARE,"NOT_CONNECTED");
 assert.equal(run.readiness.PRE,"CONFIGURATION_HELD");
 assert.equal(run.readiness.PRE_REVIEW,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(run.status,"RUNTIME_SESSION_STOPPED_WITH_CONFIGURATION_HOLD");
 assert.equal(reported.length,1);
});

test("C009: scoped TLS URLs refuse app login, endpoint drift, disabled TLS, role confusion and injection",()=>{
 const raw="postgresql://"+login+":fixture-only@"+host+"/neondb?sslmode=require",base={actor:"SOURCE",raw,endpointSha256:pin};
 const a=parseRestrictedDatabaseUrl(base);
 assert.equal(a.config.ssl.rejectUnauthorized,true);assert.equal(a.config.ssl.servername,host);
 assert.throws(()=>parseRestrictedDatabaseUrl({...base,raw:raw.replace(login,"neondb_owner")}),/REFUSED/);
 assert.throws(()=>parseRestrictedDatabaseUrl({...base,endpointSha256:"0".repeat(64)}),/REFUSED/);
 assert.throws(()=>parseRestrictedDatabaseUrl({...base,raw:raw.replace("require","disable")}),/REFUSED/);
 assert.throws(()=>parseRestrictedDatabaseUrl({...base,raw:raw+"&options=-crole%3Dneondb_owner"}),/REFUSED/);
 assert.throws(()=>parseRestrictedDatabaseUrl({...base,raw:raw+"&sslmode=verify-full"}),/REFUSED/);
 assert.throws(()=>parseRestrictedDatabaseUrl({...base,actor:"POST_RESERVE"}),/REFUSED/);
});
function roleClient(change={}){
 const group=productionActors.SOURCE.group;let effective=login;const calls=[];
 const one=x=>({rowCount:1,rows:[x]});
 const c={query:async(sql,args)=>{
  calls.push(sql);
  if(sql.startsWith("SELECT current_database"))return one({db:"neondb",actor:effective,login,ver:160016,replica:false,can_login:true,tls:true,superuser:false,create_role:false,create_db:false,bypass:false,replication:false,inherits:false,...change.identity});
  if(sql.includes("FROM pg_catalog.pg_auth_members"))return one({target:group,set_option:true,inherit_option:false,admin_option:false,...change.membership});
  if(sql.startsWith("SELECT rolname,rolcanlogin"))return one({rolname:group,rolcanlogin:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,rolinherit:false});
  if(sql.includes("pg_has_role"))return {rows:[...new Set(Object.values(productionActors).map(x=>x.group))].map(rolname=>({rolname,can_set:rolname===group||rolname===change.other,inherits:false}))};
  if(sql==="SET ROLE "+group){effective=group;return {}}
  throw Error("unexpected SQL");
 }};return {c,calls};
}
test("C009: actual restricted role switch requires exact membership, TLS and no reachable peer role",async()=>{
 let x=roleClient();assert.equal((await verifyRestrictedSession(x.c,{actor:"SOURCE"})).tlsVerified,true);
 assert.equal(x.calls.filter(s=>s.startsWith("SET ROLE")).length,1);
 for(const change of [{identity:{tls:false}},{identity:{superuser:true}},{membership:{admin_option:true}},{membership:{inherit_option:true}},{other:productionActors.PRE.group}]){
  x=roleClient(change);await assert.rejects(verifyRestrictedSession(x.c,{actor:"SOURCE"}));
  assert.equal(x.calls.filter(s=>s.startsWith("SET ROLE")).length,0);
 }
});
test("C009: contract proof checks exact function body, security and role ACL without mutation",async()=>{
 const calls=[],signature="clean.fixture(text)",body="SELECT 1",relation="clean.fixture",owner="fixture_owner";
 const pool={connect:async()=>({release:x=>assert.equal(x,true),query:async(sql)=>{
  calls.push(sql);if(sql.includes("pg_proc"))return {rows:[{sig:signature,owner,body,definer:true,execute:true,public_execute:false}]};
  if(sql.includes("pg_class"))return {rows:[{rel:relation,select:true,select_any:true,insert:false,insert_any:false,update:false,delete:false,truncate:false}]};return {};
 }})};
 const cfg={pool,functions:[{signature,bodySha256:hash(body),securityDefiner:true,execute:true,owner}],tables:[{relation,select:true,insert:false,update:false,delete:false,truncate:false}]};
 assert.equal((await inspectRestrictedContracts(cfg)).status,"RESTRICTED_CONTRACTS_MATCH");
 assert.equal((await inspectRestrictedContracts({...cfg,functions:[{...cfg.functions[0],bodySha256:hash("other")}]})).status,"RESTRICTED_CONTRACTS_MISMATCH");
 assert.ok(calls.every(s=>/^(BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(s)));
 assert.equal(calls.filter(s=>s==="ROLLBACK").length,2); // one per successful snapshot, not two
});
test("S040/C009: runtime assembly keeps independently configured primary retention despite broken paid/private config",async()=>{
 const c=new AbortController(),p={connect:async()=>{throw Error("uncommissioned must not connect")}},q={connect:p.connect};
 const retention={primary:{writer:p,reader:q,assertCommissioned:async()=>false,limit:32,maxBatches:2,intervalMs:100},private:{}};
 const plan=assembleProductionRuntime({source:{},retention,signal:c.signal});
 assert.deepEqual(Object.keys(plan.lanes),["PRIMARY_RETENTION"]);
 assert.equal(plan.readiness.SOURCE,"CONFIGURATION_HELD");assert.equal(plan.readiness.PRIVATE_RETENTION,"CONFIGURATION_HELD");assert.equal(plan.readiness.POST_SETTLE,"NOT_CONNECTED");
 assert.equal((await plan.lanes.PRIMARY_RETENTION.tick()).status,"EXPIRY_COMMISSIONING_REQUIRED");
 const reports=[];
 const run=await runProductionCollector({configuration:{source:{},retention},signal:c.signal,sessionDeadlineMs:1000,report:x=>{reports.push(x);c.abort()}});
 assert.equal(run.status,"RUNTIME_LANE_RECONCILIATION_REQUIRED");assert.equal(reports.length,1);assert.equal(run.releaseReady,false);
 assert.equal(run.readiness.SOURCE,"CONFIGURATION_HELD");
 assert.equal(run.lanes.PRIMARY_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
});
test("S040/C009: rejected protected retention commissioning cannot finish as a clean runtime",async()=>{
 const c=new AbortController();let touches=0;
 const forbidden={connect:async()=>{touches++;throw Error("protected connection must not be opened")}};
 const primary={writer:forbidden,reader:{connect:forbidden.connect},assertCommissioned:async()=>false,limit:1,maxBatches:1,intervalMs:100};
 const reports=[];
 const run=await runProductionCollector({
  configuration:{retention:{primary}},signal:c.signal,sessionDeadlineMs:500,
  report:x=>{reports.push(x);c.abort()}
 });
 assert.equal(touches,0);
 assert.deepEqual(reports.map(x=>x.status),["EXPIRY_COMMISSIONING_REQUIRED"]);
 assert.equal(run.readiness.PRIMARY_RETENTION,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(run.status,"RUNTIME_LANE_RECONCILIATION_REQUIRED");
 assert.equal(run.executionAdmissionHold,true);
 assert.equal(run.lanes.PRIMARY_RETENTION.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(run.lanes.PRIMARY_RETENTION.executionAdmissionHold,true);
 assert.equal(run.releaseReady,false);
});

test("S019/S040: commissioning evidence survives later healthy ticks without blocking an independent lane",async()=>{
 const {runLaneLoop,runCollectorLanes}=await import("../server/collection/worker.mjs");
 const controller=new AbortController(),observed=[];
 let checked=0;
 const result=await runCollectorLanes({signal:controller.signal,wait:async()=>{},lanes:{
  PRIMARY_RETENTION:{intervalMs:100,tick:async()=>{
   checked++;
   if(checked===1)return {status:"EXPIRY_COMMISSIONING_UNAVAILABLE"};
   return verifiedPrimaryIdle();
  }},
  PRE_REVIEW:{intervalMs:100,tick:async()=>({status:"NO_DUE_WORK"})}
 },report:(name,result)=>{
  observed.push([name,result.status]);
  if(checked>=2&&name==="PRIMARY_RETENTION")controller.abort();
 }});
 assert.equal(checked,2);
 assert.ok(observed.some(([name,status])=>name==="PRE_REVIEW"&&status==="NO_DUE_WORK"));
 assert.equal(result.PRIMARY_RETENTION.status,"LANE_STOPPED");
 assert.equal(result.PRIMARY_RETENTION.executionAdmissionHold,true);
 assert.equal(result.PRE_REVIEW.status,"LANE_STOPPED");
 assert.equal(result.PRE_REVIEW.executionAdmissionHold,undefined);
});

test("C009: report contains aggregate status only, not private bytes, identifiers or arbitrary error",()=>{
 const x=summarizeRuntimeResult("POST_ACQUIRE",{status:"POST_ACQUISITION_TICK_COMPLETE",processed:3,captured:1,secret:"fixture",privateOriginal:{id:"secret"},outcomes:{PROVIDER_NO_CONTENT:2,"secret id":1}});
 assert.deepEqual(x,{lane:"POST_ACQUIRE",status:"POST_ACQUISITION_TICK_COMPLETE",processed:3,captured:1,outcomes:{PROVIDER_NO_CONTENT:2}});
});
test("W069/S039: acquisition requires signed routes, not optional settlement handoff; denied commissioning before connecting",async()=>{
 const pool=()=>({connect:async()=>{throw Error("must not connect")}}),signal=new AbortController().signal;
 const config={sourcePool:pool(),reviewPool:pool(),reservePool:pool(),credential:"fixture",githubRunId:"123456",intervalMs:100,limit:2,parallelism:1,signal,readReviewedRoutes:async()=>{throw Error("must not read")},liveAdmission:async()=>false,assertCommissioned:async()=>false,recordOutcomeOnce:async()=>{},consumeVerifiedCapture:async()=>{}};
 assert.throws(()=>createProductionDetachedPostLane({...config,readReviewedRoutes:undefined}),/DETACHED_LANE_SCOPE/);
 assert.equal((await createProductionDetachedPostLane({...config,consumeVerifiedCapture:undefined}).tick()).status,"POST_COMMISSIONING_REQUIRED");
 assert.throws(()=>createProductionDetachedPostLane({...config,consumeVerifiedCapture:true}),/DETACHED_LANE_SCOPE/);
 assert.equal((await createProductionDetachedPostLane(config).tick()).status,"POST_COMMISSIONING_REQUIRED");
});

test("F048: staged receipt/proof SQL is one transaction with intact exact digest and run fences",()=>{
 const sql=readFileSync(new URL("../migrations/staged/V0130__phase5_http_non200_receipt_v39.sql",import.meta.url),"utf8");
 assert.equal((sql.match(/^BEGIN;$/gm)||[]).length,1);
 assert.equal((sql.match(/^COMMIT;$/gm)||[]).length,1);
 // A non-200 receipt is an immutable original-attempt fact: a DELETE or
 // UPDATE could erase the evidence needed to prevent retrospective replay.
 assert.match(sql,/CREATE TRIGGER phase5_http_non200_immutable_v39 BEFORE UPDATE OR DELETE ON clean\.phase5_http_non200_receipt_v39/);
 const proof=sql.slice(sql.indexOf("CREATE FUNCTION clean.read_phase5_detached_reservation_proof_v39"));
 for(const name of ["p_manifest","p_request","p_rights","p_price","p_token","p_context","p_budget"])assert.ok(proof.includes(name+" !~ '^[a-f0-9]{64}$'"));
 assert.ok(proof.includes("p_run !~ '^[0-9]{5,25}$' OR p_run='00000'"));
 assert.ok(proof.includes("REVOKE ALL ON FUNCTION clean.read_phase5_detached_reservation_proof_v39"));
 assert.ok(!/^GRANT /m.test(sql));
});

test("W068/W075 S039: recovery has no paid or settlement prerequisite; denied commissioning precedes read",async()=>{
 const c=new AbortController(),p={connect:async()=>{throw Error("must not connect")}};
 const config={sourcePool:p,assertCommissioned:async()=>false,readReviewedRoutes:async()=>{throw Error("must not read")},signal:c.signal,intervalMs:100,limit:8};
 const lane=createProductionDetachedPostRecoveryLane(config);
 assert.equal((await lane.tick()).status,"POST_RECOVERY_COMMISSIONING_REQUIRED");
 c.abort();assert.equal((await lane.tick()).status,"COLLECTION_STOPPED");
 assert.throws(()=>createProductionDetachedPostRecoveryLane({...config,readReviewedRoutes:undefined}),/DETACHED_RECOVERY_LANE_SCOPE/);
});

test("F003/F017/F048: runtime reports exact HTTP counts separately from recovered receipts, no raw response data",()=>{
 const result={status:"COLLECTION_TICK_COMPLETE",non200HttpStatusCounts:{"204":2,"401":1,"403":1,"429":3,"503":4,"200":9,"600":9,"099":9,"secret":5,"502":-1},recoveredNon200HttpStatusCounts:{"503":1,"200":1},unacknowledgedOutcomes:1};
 const safe=summarizeRuntimeResult("SOURCE",result);
 assert.deepEqual(safe.non200HttpStatusCounts,{"204":2,"401":1,"403":1,"429":3,"503":4});
 assert.deepEqual(safe.recoveredNon200HttpStatusCounts,{"503":1});
 assert.equal(safe.unacknowledgedOutcomes,1);
});


// F034/F041/W069/S019/S039: a failure before any detached reservation or
// provider action is a known, retryable read-only hold, not a dead lane.
test("detached acquisition and recovery survive transient preflight failures without replay",async()=>{
 for(const mode of ["POST","POST_RECOVERY"]){
  let approvals=0,connections=0,reads=0,routeReads=0;
  const signal=new AbortController().signal;
  const clock=new Date("2026-12-15T04:00:00.000Z");
  const sourcePool={connect:async()=>{
   if(++connections===1)throw Error("temporary connection outage");
   return {release(){},query:async(sql)=>{
    assert.ok(/^(BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(sql),sql);
    if(sql.includes("current_database()"))return {rowCount:1,rows:[{
     db:"neondb",role:productionActors.SOURCE.group,login:productionActors.SOURCE.login,
     ro:"on",ver:160000,now:clock,rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false
    }]};
    return {rowCount:0,rows:[]};
   }};
  }};
  const forbidden=async()=>{assert.fail("preflight attempted a paid operation")};
  const config={sourcePool,signal,intervalMs:10,limit:1,
   assertCommissioned:async()=>{if(++approvals===1)throw Error("temporary commissioning read failure");return true},
   readReviewedRoutes:async({observedAtUtc})=>{
    routeReads++;assert.equal(observedAtUtc,clock.toISOString());
    if(++reads===1)throw Error("temporary archive outage");
    return [];
   }};
  const lane=mode==="POST"?createProductionDetachedPostLane({...config,
   reviewPool:{connect:forbidden},reservePool:{connect:forbidden},credential:"fixture",githubRunId:"123456",
   parallelism:1,liveAdmission:forbidden,recordOutcomeOnce:forbidden,requestImpl:forbidden
  }):createProductionDetachedPostRecoveryLane(config);
  assert.equal((await lane.tick()).status,mode+"_COMMISSIONING_UNAVAILABLE");
  assert.equal(connections,0);assert.equal(routeReads,0);
  assert.equal((await lane.tick()).status,mode+"_CLOCK_UNAVAILABLE");
  assert.equal(routeReads,0);
  assert.equal((await lane.tick()).status,mode+"_SELECTION_UNAVAILABLE");
  assert.equal((await lane.tick()).status,"NO_DUE_WORK");
  assert.equal(routeReads,2);
 }
});

test("C009: required runtime inventory includes detached recovery and settlement, not only paid and retention",()=>{
 const x=assembleProductionRuntime({signal:new AbortController().signal});
 assert.equal(x.coreExpected,8);assert.equal(x.configuredCore,0);
 assert.equal(x.readiness.POST_RECOVER,"NOT_CONNECTED");assert.equal(x.readiness.POST_SETTLE,"NOT_CONNECTED");assert.equal(x.releaseReady,false);
});


test("F042/F048 S019: detached POST selectors distinguish cancellation and malformed pages without mutation",async()=>{
 for(const mode of ["POST","POST_RECOVERY"]){
  for(const scenario of ["sparse","cancelled","cancelled-rejection"]){
   const c=new AbortController();let routeReads=0,connections=0;
   const sourcePool={connect:async()=>{connections++;return {release(){},query:async sql=>sql.includes("current_database()")?{rowCount:1,rows:[{db:"neondb",role:productionActors.SOURCE.group,login:productionActors.SOURCE.login,ro:"on",ver:160000,now:new Date("2026-12-15T04:00:00.000Z"),rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false}]}:{rows:[]}}}};
   const forbidden=async()=>assert.fail("must not attempt mutation");
   const cfg={sourcePool,signal:c.signal,intervalMs:10,limit:1,assertCommissioned:async()=>true,readReviewedRoutes:async()=>{routeReads++;if(scenario!=="sparse")c.abort();if(scenario==="cancelled-rejection")throw Error("cancelled");return Array(1)}};
   const lane=mode==="POST"?createProductionDetachedPostLane({...cfg,reviewPool:{connect:forbidden},reservePool:{connect:forbidden},credential:"fixture",githubRunId:"123456",parallelism:1,liveAdmission:forbidden,recordOutcomeOnce:forbidden,requestImpl:forbidden}):createProductionDetachedPostRecoveryLane(cfg);
   const r=await lane.tick();
   // A sparse index is an independently rejected selected member, not
   // authority to drop a healthy signed peer on the same page. Cancellation
   // remains an intentional STOP without any mutation or route readback.
   const sparseStatus=mode==="POST"?"POST_ACQUISITION_PARTIAL_RECONCILIATION_REQUIRED":"POST_RECOVERY_PARTIAL_READBACK";
   assert.equal(r.status,scenario==="sparse"?sparseStatus:"COLLECTION_STOPPED");
   if(scenario==="sparse"){assert.equal(r.selected,1);assert.equal(r.rejected,1);}
   assert.equal(r.processed,0);assert.equal(connections,1);assert.equal(routeReads,1);
  }
 }
});

test("C009/S019: misconfigured-only runtime remains explicit HOLD, not a normal empty session",async()=>{
 const result=await runProductionCollector({
  configuration:{source:{}},signal:new AbortController().signal,sessionDeadlineMs:100
 });
 assert.equal(result.status,"RUNTIME_CONFIGURATION_HELD_NO_ACTIVE_LANES");
 assert.equal(result.readiness.SOURCE,"CONFIGURATION_HELD");
 assert.equal(result.lanes,undefined);
 assert.equal(result.releaseReady,false);
 const genuinelyEmpty=await runProductionCollector({
  configuration:{},signal:new AbortController().signal,sessionDeadlineMs:100
 });
 assert.equal(genuinelyEmpty.status,"NO_CONFIGURED_LANES");
});

test("C009/S019: absent optional lanes do not manufacture a configuration failure",async()=>{
 const stop=new AbortController();let ticks=0;
 const result=await runProductionCollector({
  configuration:{preReview:{intervalMs:100,createTick:()=>async()=>{ticks++;return {status:"NO_DUE_WORK",providerCalls:0}}}},
  signal:stop.signal,sessionDeadlineMs:250,report:()=>stop.abort()
 });
 assert.equal(ticks,1);
 assert.equal(result.readiness.PRE_REVIEW,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(result.readiness.SOURCE,"NOT_CONNECTED");
 assert.equal(result.status,"RUNTIME_SESSION_STOPPED");
 assert.equal(result.releaseReady,false);
});

// The research-retention contract is distinct from primary/private expiry.
// Until a separately approved actor is wired, its request must be a HOLD.
test("S040: explicitly requested research retention is never a false clean no-work runtime",async()=>{
 const signal=new AbortController().signal;
 const configuration={retention:{research:{intervalMs:100}}};
 const plan=assembleProductionRuntime({...configuration,signal});
 assert.deepEqual(Object.keys(plan.lanes),[]);
 assert.equal(plan.readiness.RESEARCH_RETENTION,"CONFIGURATION_HELD");
 assert.equal(plan.readiness.PRIMARY_RETENTION,"NOT_CONNECTED");
 const run=await runProductionCollector({configuration,signal,sessionDeadlineMs:100});
 assert.equal(run.status,"RUNTIME_CONFIGURATION_HELD_NO_ACTIVE_LANES");
 assert.equal(run.readiness.RESEARCH_RETENTION,"CONFIGURATION_HELD");
 assert.equal(run.releaseReady,false);
 assert.equal(assembleProductionRuntime({retention:{},signal}).readiness.RESEARCH_RETENTION,"NOT_CONNECTED");
});

test("S019/C009: pre-aborted protected session cannot claim a clean stop or touch a paid/retention actor",async()=>{
 const c=new AbortController();c.abort();
 let touched=0;
 const configuration={source:{get runtime(){touched++;throw Error("source touched")}},retention:{primary:{get writer(){touched++;throw Error("retention touched")}}}};
 const result=await runProductionCollector({configuration,signal:c.signal,sessionDeadlineMs:100});
 assert.equal(result.status,"RUNTIME_ABORTED_BEFORE_START_NO_WORK");
 assert.equal(result.releaseReady,false);
 assert.deepEqual(result.lanes,{});
 assert.equal(result.readiness.SOURCE,"NOT_STARTED");
 assert.equal(result.readiness.PRIMARY_RETENTION,"NOT_STARTED");
 assert.equal(touched,0);
});

test("F026/F042/S019: supervised runtime admits both optional scientific review lanes and isolates a failed peer",async()=>{
 const c=new AbortController(),reports=[];
 const r=await runProductionCollector({
  signal:c.signal,sessionDeadlineMs:1000,
  configuration:{
   preAttestation:{intervalMs:10,createTick:()=>async()=>({status:"NO_DUE_WORK",providerCalls:0})},
   postReview:{intervalMs:10,createTick:()=>async()=>({status:"SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY",unverified:1,providerCalls:0})}
  },
  report:x=>{reports.push(x);if(new Set(reports.map(y=>y.lane)).size===2)c.abort()}
 });
 assert.equal(r.readiness.PRE_ATTEST,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(r.readiness.POST_REVIEW,"ASSEMBLED_NOT_COMMISSIONED");
 assert.ok(reports.some(x=>x.lane==="PRE_ATTEST"&&x.status==="NO_DUE_WORK"));
 assert.ok(reports.some(x=>x.lane==="POST_REVIEW"&&x.status==="SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY"));
 assert.equal(r.lanes.POST_REVIEW.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(r.lanes.PRE_ATTEST.status,"LANE_STOPPED");
 assert.equal(r.status,"RUNTIME_LANE_RECONCILIATION_REQUIRED");
 assert.equal(r.releaseReady,false);
});

test("S019/S040: the shared supervisor preserves an unresolved final scientific or retention tick",async()=>{
 const scenarios=[
  ["POST_REVIEW",{status:"POST_REVIEW_PUBLISHED_VERIFIED",unverified:1}],
  ["PRE_ATTEST",{status:"SIGNED_REVIEW_ISSUER_PARTIAL",issued:0,unverified:1}],
  ["PRIMARY_RETENTION",{status:"NO_DUE_WORK",dueCount:3,hardOverdue:0,foreignHardOverdue:0}],
  ["POST_SETTLE",{status:"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED",verified:1,pending:1}]
 ];
 for(const [name,receipt] of scenarios){
  const stop=new AbortController(),reports=[];
  const config={};
  if(name==="POST_REVIEW")config.postReview={intervalMs:10,createTick:()=>async()=>receipt};
  if(name==="PRE_ATTEST")config.preAttestation={intervalMs:10,createTick:()=>async()=>receipt};
  if(name==="POST_SETTLE")config.postSettlement={mode:"INVALID_MODE"};
  if(name==="PRIMARY_RETENTION")config.retention={primary:{writer:{connect:async()=>{}},reader:{connect:async()=>{}},assertCommissioned:async()=>false,intervalMs:10,limit:1,maxBatches:1}};
  // Use the same already-exported supervisor for a synthetic runtime lane;
  // never establish a provider, signing or database actor in this test.
  const {runCollectorLanes}=await import("../server/collection/worker.mjs");
  const result=await runCollectorLanes({lanes:{[name]:{intervalMs:10,tick:async()=>receipt}},signal:stop.signal,
   report:(lane,v)=>{reports.push([lane,v.status]);stop.abort()},wait:async()=>{}});
  assert.deepEqual(reports,[[name,name==="PRIMARY_RETENTION"?"PRIMARY_RETENTION_CENSUS_UNVERIFIED_NO_REPLAY":receipt.status]]);
  assert.equal(result[name].status,"LANE_HOLD_RECONCILIATION_REQUIRED",name);
 }
});
test("S019: later independently clean review tick clears transient partial without suppressing a healthy sibling",async()=>{
 const {runCollectorLanes}=await import("../server/collection/worker.mjs");
 const stop=new AbortController();let checks=0,peer=0;
 const result=await runCollectorLanes({signal:stop.signal,wait:async()=>{},lanes:{
  POST_REVIEW:{intervalMs:10,tick:async()=>++checks===1?{status:"SIGNED_REVIEW_ISSUER_PARTIAL",unverified:1}:{status:"NO_DUE_WORK",unverified:0}},
  PRE_ATTEST:{intervalMs:10,tick:async()=>{peer++;return {status:"NO_DUE_WORK"}}}
 },report:(name)=>{if(name==="POST_REVIEW"&&checks===2)stop.abort()}});
 assert.equal(checks,2);
 assert.ok(peer>=1);
 assert.equal(result.POST_REVIEW.status,"LANE_STOPPED");
 assert.equal(result.PRE_ATTEST.status,"LANE_STOPPED");
});

test("S019/S040/I254: held SOURCE selection, deferred review, remaining deletion and owner-only retirement readback stay unresolved",async()=>{
 const {runCollectorLanes,unresolvedWorkerStatus}=await import("../server/collection/worker.mjs");
 for(const status of ["SOURCE_SIGNED_SELECTION_HELD","PRE_DEFERRED_RECONCILIATION","RETENTION_REMAINS",
  "CLOSED_INDEX_RETIREMENT_COMMITTED_PREDEADLINE_RESTRICTED_ACTOR_UNVERIFIED"]){
  assert.equal(unresolvedWorkerStatus(status),true);
  const stop=new AbortController();
  const out=await runCollectorLanes({signal:stop.signal,wait:async()=>{},lanes:{
   SOURCE:{intervalMs:100,tick:async()=>({status,dueCount:2})},
   PRE_REVIEW:{intervalMs:100,tick:async()=>({status:"NO_DUE_WORK"})}
  },report:(name)=>{if(name==="SOURCE")stop.abort()}});
  assert.equal(out.SOURCE.status,"LANE_HOLD_RECONCILIATION_REQUIRED",status);
 }
 assert.equal(unresolvedWorkerStatus("SOURCE_WAITING_FOR_PACING"),false);
 assert.equal(unresolvedWorkerStatus("NO_DUE_WORK"),false);
});

test("S040: independently role-commissioned research expiry is never silently an empty/paid lane",async()=>{
 const controller=new AbortController();let opens=0,commission=0;
 const reader={connect:async()=>{opens++;throw Error("uncommissioned")}};
 const writer={connect:async()=>{opens++;throw Error("uncommissioned")}};
 const common={intervalMs:100,limit:10,maxBatches:2,maxDurationMs:5000,reader,assertCommissioned:async()=>{commission++;return false}};
 const verify=assembleProductionRuntime({retention:{research:{...common,mode:"VERIFY_ONLY"}},signal:controller.signal});
 assert.equal(verify.readiness.RESEARCH_RETENTION,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(verify.readiness.PRIMARY_RETENTION,"NOT_CONNECTED");
 assert.equal((await verify.lanes.RESEARCH_RETENTION.tick()).status,"P7_EXPIRY_COMMISSIONING_REQUIRED");
 const apply=assembleProductionRuntime({retention:{research:{...common,writer,mode:"APPLY_DUE_ONLY"}},signal:controller.signal});
 assert.equal(apply.readiness.RESEARCH_RETENTION,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal((await apply.lanes.RESEARCH_RETENTION.tick()).status,"P7_EXPIRY_COMMISSIONING_REQUIRED");
 assert.equal(opens,0);assert.equal(commission,2);
 for(const invalid of [
  {...common,writer,mode:"VERIFY_ONLY"},
  {...common,writer:reader,mode:"APPLY_DUE_ONLY"},
  {...common,mode:"APPLY_DUE_ONLY"},
  {...common,mode:"VERIFY_ONLY",limit:1001}
 ])assert.equal(assembleProductionRuntime({retention:{research:invalid},signal:controller.signal}).readiness.RESEARCH_RETENTION,"CONFIGURATION_HELD");
 const aborted=new AbortController();aborted.abort();
 assert.equal((await assembleProductionRuntime({retention:{research:{...common,mode:"VERIFY_ONLY"}},signal:aborted.signal}).lanes.RESEARCH_RETENTION.tick()).status,"P7_EXPIRY_STOPPED");
 assert.equal(opens,0);
});

test("S040: commissioned P7 research expiry runs verified census then due-only SQL with independent readback",async()=>{
 let due=2,commits=0,readerOpens=0,writerOpens=0,readbacks=0;
 const names=["phase7_private.pre_link_expiry_status_v39()","phase7_private.research_expiry_status_v39()",
  "phase7_private.sweep_due_pre_links_v39(integer)","phase7_private.sweep_due_research_outputs_v39(integer)"];
 const pool=read=>({connect:async()=>{
  if(read)readerOpens++;else writerOpens++;
  return {release(){},query:async(sql,args)=>{
   if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{
    actor:read?"phase7_expiry_reader_prod20261120":"phase7_expiry_writer_prod20261120",
    login:read?"phase7_expiry_reader_prod20261120":"phase7_expiry_writer_prod20261120",
    db:"neondb",ver:160000,ro:read?"on":"off",replica:false,rolcanlogin:true,rolinherit:false,
    rolsuper:false,rolcreatedb:false,rolcreaterole:false,rolbypassrls:false,rolreplication:false,
    member:false,can_use:true,can_create:false,direct:false
   }]};
   if(sql.startsWith("SELECT x.sig"))return {rowCount:4,rows:names.map((sig,i)=>({sig,ok:read?i<2:i>=2,public_execute:false,definer:true}))};
   if(sql.startsWith("SELECT phase7_private.pre_link_expiry_status")){
    readbacks++;
    const at=new Date(Date.UTC(2026,11,16,4,0,readbacks)).toISOString(),base={observedAtUtc:at,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
    return {rowCount:1,rows:[{links:{...base,schema:"v39.phase7.pre-link-expiry-status.v1",liveLinks:0,dueLinks:0,dueNextHour:0},
     research:{...base,schema:"v39.phase7.research-expiry-status.v1",dueLinks:0,dueBundles:due,dueFragments:0,liveLinksOnDueFragments:0}}]};
   }
   if(sql.startsWith("SELECT phase7_private.sweep_due_pre_links"))return {rowCount:1,rows:[{n:0}]};
   if(sql.startsWith("SELECT * FROM phase7_private.sweep_due_research")){const n=Math.min(due,args[0]);due-=n;return {rowCount:1,rows:[{bundle_rows:n,fragment_rows:0}]};}
   if(sql==="COMMIT")commits++;
   return {rowCount:0,rows:[]};
  }};
 }});
 const reader=pool(true),writer=pool(false),signal=new AbortController().signal;
 const base={intervalMs:100,limit:2,maxBatches:2,maxDurationMs:30000,reader,assertCommissioned:async()=>true};
 const verify=assembleProductionRuntime({retention:{research:{...base,mode:"VERIFY_ONLY"}},signal});
 const observed=await verify.lanes.RESEARCH_RETENTION.tick();
 assert.equal(observed.status,"P7_EXPIRY_VERIFY_ONLY_NO_GO");
 assert.equal(observed.dueCount,2);assert.equal(observed.deletedBundles,0);
 assert.equal(writerOpens,0);assert.equal(due,2);
 const apply=assembleProductionRuntime({retention:{research:{...base,writer,mode:"APPLY_DUE_ONLY"}},signal});
 const removed=await apply.lanes.RESEARCH_RETENTION.tick();
 assert.equal(removed.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");
 assert.equal(removed.deletedBundles,2);assert.equal(removed.dueCount,0);
 assert.equal(commits,1);assert.equal(due,0);
 assert.ok(readerOpens>=3&&writerOpens>=2&&readbacks>=3);
 const receipt=summarizeRuntimeResult("RESEARCH_RETENTION",removed);
 assert.equal(receipt.deletedBundles,2);assert.equal(receipt.initialHardOverdue,2);assert.equal(receipt.hardOverdue,0);assert.equal(receipt.deadlineEvidenceHold,true);
 assert.ok(Number.isSafeInteger(receipt.elapsedMs)&&receipt.elapsedMs>=0);
 assert.equal(receipt.softBudgetExceeded,removed.softBudgetExceeded);
 assert.equal(typeof receipt.softBudgetExceeded,"boolean");
 const postReviewSummary=summarizeRuntimeResult("POST_REVIEW",{status:"SIGNED_REVIEW_ISSUER_PARTIAL",unverified:2,unverifiedStages:{routeSetIncomplete:1,routeCustodyUnverified:1,badKey:-2,"1bad":3}});
 assert.deepEqual(postReviewSummary.unverifiedStages,{routeSetIncomplete:1,routeCustodyUnverified:1});
});

test("W068/S019: POST review diagnostics are descriptor-only and bounded by actual unverified count",()=>{
 const data={routeSetIncomplete:1},secret={get(){throw Error("never access arbitrary stage getter")},enumerable:true};
 Object.defineProperty(data,"privateRawFlight",{get:secret.get,enumerable:true});
 const valid=summarizeRuntimeResult("POST_REVIEW",{status:"SIGNED_REVIEW_ISSUER_PARTIAL",unverified:1,unverifiedStages:data});
 assert.deepEqual(valid.unverifiedStages,{routeSetIncomplete:1});
 assert.equal(JSON.stringify(valid).includes("privateRawFlight"),false);
 const impossible=summarizeRuntimeResult("POST_REVIEW",{status:"SIGNED_REVIEW_ISSUER_PARTIAL",unverified:1,unverifiedStages:{routeSetIncomplete:2}});
 assert.equal(Object.hasOwn(impossible,"unverifiedStages"),false);
 const accessor=Object.defineProperty({status:"SIGNED_REVIEW_ISSUER_PARTIAL",unverified:1},"unverifiedStages",{get(){throw Error("never inspect diagnostic getter")},enumerable:true});
 assert.equal(summarizeRuntimeResult("POST_REVIEW",accessor).status,"SIGNED_REVIEW_ISSUER_PARTIAL");
});

test("F048/S019: telemetry projection never invokes untrusted status, histogram, or stage getters",()=>{
 let gets=0;
 const report={status:"PRE_TICK_COMPLETE",verified:1};
 Object.defineProperty(report,"outcomes",{enumerable:true,get(){gets++;throw Error("histogram getter")}});
 Object.defineProperty(report,"unverifiedStages",{enumerable:true,get(){gets++;throw Error("stage getter")}});
 const x=summarizeRuntimeResult("PRE",report);
 assert.equal(x.status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(x.verified,undefined);assert.equal(x.outcomes,undefined);assert.equal(gets,0);
 const malformed={};
 Object.defineProperty(malformed,"status",{enumerable:true,get(){gets++;throw Error("status getter")}});
 assert.equal(summarizeRuntimeResult("PRE",malformed).status,"LANE_RESULT_INVALID_NO_REPLAY");
 const proxy=new Proxy({}, {ownKeys(){throw Error("introspection trap")}});
 assert.equal(summarizeRuntimeResult("PRE",proxy).status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(gets,0);
});

test("S019/F048: optional reviewer stage getter is ignored but valid peer evidence survives",()=>{
 let invoked=0;const valid={status:"PRE_TICK_COMPLETE",verified:1};
 Object.defineProperty(valid,"unverifiedStages",{enumerable:true,get(){
  invoked++;throw Error("untrusted optional diagnostic")}});
 const r=summarizeRuntimeResult("PRE",valid);
 assert.equal(r.status,"PRE_TICK_COMPLETE");assert.equal(r.verified,1);
 assert.equal(invoked,0);
});

test("C009/F048: operator report filters bad histogram keys but worker admission keeps strict original evidence",async()=>{
 const {snapshotWorkerReceipt,snapshotReportTelemetry}=await import("../server/collection/receipt.mjs");
 const value={status:"SOURCE_RECEIPT_VERIFIED",providerCalls:1,
  outcomes:{PROVIDER_NO_CONTENT:2,"unsafe\nprivate":4},
  non200HttpStatusCounts:{"503":1,"200":1,"secret":9}};
 assert.equal(snapshotWorkerReceipt(value).status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(snapshotReportTelemetry(value).status,"SOURCE_RECEIPT_VERIFIED");
 const r=summarizeRuntimeResult("SOURCE",value);
 assert.equal(r.status,"SOURCE_RECEIPT_VERIFIED");
 assert.deepEqual(r.outcomes,{PROVIDER_NO_CONTENT:2});
 assert.deepEqual(r.non200HttpStatusCounts,{"503":1});
 assert.equal(JSON.stringify(r).includes("private"),false);
});

test("S012/S024: operator report exposes only bounded T24/T6/T90 completion counts, never member keys",()=>{
 const h={};
 for(const label of ["T-24h","T-6h","T-90m"])
  h[label]={claimed:2,processed:2,verified:1,unstartedClaims:0,t24WitnessVerified:label==="T-24h"?1:0};
 const result=summarizeRuntimeResult("PRE",{status:"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED",
  selected:6,claimed:6,processed:6,verified:3,pagesScanned:3,
  horizonCounts:h,outcomes:{PRE_FRAGMENT_VERIFIED:3},
  memberKey:"private-flight",sourceBytes:"private-payload"});
 assert.equal(result.pagesScanned,3);
 assert.deepEqual(result.horizonCounts["T-24h"],h["T-24h"]);
 assert.deepEqual(Object.keys(result.horizonCounts),["T-24h","T-6h","T-90m"]);
 assert.equal(JSON.stringify(result).includes("private-flight"),false);
 assert.equal(JSON.stringify(result).includes("private-payload"),false);
});
test("S012/F048: malformed per-horizon source telemetry is omitted rather than invoking getters",()=>{
 const h={"T-24h":{claimed:0,processed:0,verified:0,unstartedClaims:0,t24WitnessVerified:0},
  "T-6h":{claimed:0,processed:0,verified:0,unstartedClaims:0,t24WitnessVerified:0},
  "T-90m":{claimed:0,processed:0,verified:0,unstartedClaims:0,t24WitnessVerified:0}};
 let called=0;
 Object.defineProperty(h["T-6h"],"verified",{enumerable:true,get(){
  called++;throw Error("no telemetry getter");
 }});
 const r=summarizeRuntimeResult("PRE",{status:"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED",
  verified:1,horizonCounts:h});
 assert.equal(called,0);assert.equal(r.horizonCounts,undefined);
 assert.equal(r.status,"PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(r.verified,1);
});

test("S009/S012/C009: offline operator inventory maps actual independent T24 witness and later PRE roles without a provider or SQL login",()=>{
 const r=spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--inventory"],
  {encoding:"utf8",timeout:15000,env:{...process.env,ADB_AUTO_COLLECT:"0",
   V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"}});
 assert.equal(r.status,0,r.stderr);
 const o=JSON.parse(r.stdout);
 const base=o.coreLaneRoleBindings.PRE.map(x=>x.alias);
 assert.deepEqual(o.preHorizonActorRequirements["T-6h"],base);
 assert.deepEqual(o.preHorizonActorRequirements["T-90m"],base);
 assert.deepEqual(o.preHorizonActorRequirements["T-24h"],[...base,"WITNESS"]);
 assert.equal(o.signedPolicyAndFieldProofStillRequired,true);
 assert.equal(o.roleGrantCreated,false);
 assert.equal(o.contractCommissioningVerified,false);
 assert.equal(o.providerCalls,0);assert.equal(o.databaseWrites,0);
});

test("F042/F048/S019: POST recovery reports next due without hiding an unresolved original",()=>{
 const waiting=summarizeRuntimeResult("POST_RECOVER",{
  status:"POST_RECOVERY_AWAITING_DUE",pending:1,processed:0,nextWakeMs:4000,
  providerCalls:0,databaseWrites:0,rawResponseBytes:"never emit"});
 assert.equal(waiting.status,"POST_RECOVERY_AWAITING_DUE");
 assert.equal(waiting.pending,1);assert.equal(waiting.nextWakeMs,4000);
 assert.equal(JSON.stringify(waiting).includes("never emit"),false);
 const unknown=summarizeRuntimeResult("POST_RECOVER",{
  status:"POST_RECOVERY_PARTIAL_READBACK",pendingReadback:1,
  unverified:1,pending:1,providerCalls:0,databaseWrites:0});
 assert.equal(unknown.pendingReadback,1);
 assert.equal(unknown.unverified,1);
});

test("I281/T278 protected owner-scoped route reader connects to POST recovery only",async()=>{
 const signal=new AbortController().signal,clock=new Date("2026-12-16T04:00:00.000Z");
 let connections=0,reads=0;
 const sourcePool={connect:async()=>{
  connections++;
  return {release(){},query:async sql=>{
   assert.ok(/^(BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(sql));
   return sql.includes("current_database()")?{rowCount:1,rows:[{
    db:"neondb",role:productionActors.SOURCE.group,login:productionActors.SOURCE.login,
    ro:"on",ver:160000,now:clock,rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false
   }]}:{rowCount:0,rows:[]};
  }};
 }};
 const ownerReader=async({limit,signal:passed,observedAtUtc})=>{
  reads++;assert.equal(limit,2);assert.equal(passed,signal);
  assert.equal(observedAtUtc,clock.toISOString());return [];
 };
 const postRecovery={sourcePool,readReviewedRoutes:ownerReader,
  assertCommissioned:async()=>true,intervalMs:100,limit:2};
 const preReview={intervalMs:100,createTick:()=>async()=>({status:"NO_DUE_WORK"})};
 const connected=assembleProductionRuntime({postRecovery,preReview,signal});
 assert.equal(connected.readiness.POST_RECOVER,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(connected.readiness.POST_ACQUIRE,"NOT_CONNECTED");
 assert.equal((await connected.lanes.POST_RECOVER.tick()).status,"NO_DUE_WORK");
 assert.equal(reads,1);assert.equal(connections,1);
 for(const invalid of [
  {...postRecovery,routeArchive:{}},
  {...postRecovery,readReviewedRoutes:undefined},
  {...postRecovery,routeArchive:{},readReviewedRoutes:undefined}
 ]){
  const held=assembleProductionRuntime({postRecovery:invalid,preReview,signal});
  assert.equal(held.readiness.POST_RECOVER,"CONFIGURATION_HELD");
  assert.equal(held.readiness.PRE_REVIEW,"ASSEMBLED_NOT_COMMISSIONED");
  assert.equal(held.lanes.POST_RECOVER,undefined);
 }
 assert.equal(connections,1);
});

// Phase 6B operator reports distinguish durable SOURCE prearm from paid
// original custody using only redacted, whitelisted bounded counts.
test("I333/T330: pacing deferrals are visible as non-paid progress without implying original acquisition",()=>{
 const r=summarizeRuntimeResult("SOURCE",{
  status:"SOURCE_WAITING_FOR_PACING",selected:2,processed:2,pacingDeferred:2,
  outcomes:{SOURCE_PREARMED_WAITING_FOR_PACING:2},providerCalls:0});
 assert.equal(r.status,"SOURCE_WAITING_FOR_PACING");
 assert.equal(r.pacingDeferred,2);
 assert.equal(r.providerCalls,0);
 assert.equal(r.selected,2);
 assert.equal(r.processed,2);
});

// I401/T398: continuous native supervisor has the same optional-source
// independence as the bounded wake. One failed optional probe is visible,
// never a synthetic PRE/SOURCE/retention reconciliation incident.
test("I401/T398: continuous core PRE-review survives held optional enrichment assembly",async()=>{
 const stop=new AbortController();
 const result=await runProductionCollector({
  configuration:{
   preReview:{intervalMs:100,createTick:()=>async()=>({status:"NO_DUE_WORK"})},
   weather:{intervalMs:100,createTick:()=>{throw Error("optional assembly unavailable")}}
  },
  signal:stop.signal,sessionDeadlineMs:2000,
  wait:async()=>{stop.abort()}
 });
 assert.equal(result.status,"RUNTIME_SESSION_STOPPED");
 assert.equal(result.readiness.WEATHER,"CONFIGURATION_HELD");
 assert.equal(result.lanes.PRE_REVIEW.status,"LANE_STOPPED");
 assert.equal(result.releaseReady,false);
});

test("I401/T398: continuous optional runtime refusal is lane-local beside a clean independent PRE review",async()=>{
 const controller=new AbortController();let pre=0,weather=0;
 const outcome=await runProductionCollector({
  configuration:{
   preReview:{intervalMs:100,createTick:()=>async()=>{pre++;return {status:"NO_DUE_WORK",providerCalls:0}}},
   weather:{intervalMs:100,createTick:()=>async()=>{weather++;return {status:"WEATHER_COMMISSIONING_REQUIRED",providerCalls:0}}}
  },
  signal:controller.signal,sessionDeadlineMs:1500,
  wait:async()=>{controller.abort()}
 });
 assert.equal(pre,1);assert.equal(weather,1);
 assert.equal(outcome.lanes.PRE_REVIEW.status,"LANE_STOPPED");
 assert.equal(outcome.lanes.WEATHER.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
 assert.equal(outcome.status,"RUNTIME_SESSION_STOPPED");
 assert.equal(outcome.releaseReady,false);
 const optionalOnly=new AbortController();
 const isolated=await runProductionCollector({
  configuration:{weather:{intervalMs:100,createTick:()=>async()=>({status:"WEATHER_COMMISSIONING_REQUIRED"})}},
  signal:optionalOnly.signal,sessionDeadlineMs:1500,wait:async()=>{optionalOnly.abort()}
 });
 assert.equal(isolated.status,"RUNTIME_LANE_RECONCILIATION_REQUIRED");
 assert.equal(isolated.lanes.WEATHER.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
});

test("G16: advisory research expiry timing survives redacted operator reporting only when consistent",()=>{
 const status="P7_EXPIRY_VERIFY_ONLY_NO_GO";
 for(const [lane,elapsedMs,softBudgetExceeded,expected] of [
  ["RESEARCH_RETENTION",150001,true,true],["RESEARCH_RETENTION",150000,false,false],
  ["RESEARCH_RETENTION",0,false,false],["RESEARCH_RETENTION",150001,false,undefined],
  ["RESEARCH_RETENTION",150000,true,undefined],["RESEARCH_RETENTION",150001,"true",undefined],
  ["RESEARCH_RETENTION",-1,true,undefined],["RESEARCH_RETENTION",undefined,true,undefined],
  ["PRE",150001,true,undefined]
 ]){
  const report=summarizeRuntimeResult(lane,{status,elapsedMs,softBudgetExceeded,privateOriginal:"never emit"});
  assert.equal(report.softBudgetExceeded,expected);
  assert.equal(JSON.parse(JSON.stringify(report)).softBudgetExceeded,expected);
  assert.equal(Object.hasOwn(report,"privateOriginal"),false);
  assert.equal(report.status,status);
 }
});
