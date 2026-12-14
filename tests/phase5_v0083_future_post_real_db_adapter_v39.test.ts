import {describe,it,expect,vi} from "vitest";
import {createHash} from "node:crypto";
import {
 p5V0083FuturePostReservationSha256,
 verifyP5FuturePostReviewedFrame,auditP5FuturePostActualPriorPre,readP5FuturePostActualPriorPreAndClock,auditP5FuturePostActualPriorPreBatch,P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL,
 reserveP5FuturePostV0083OnePhysicalGet,
 verifyP5FuturePostOriginalBeforeCommit,
 verifyP5FuturePostOriginalAfterCommit,
 type P5ReviewedFuturePostOneGet,
 type P5ActualV0083PostReserved
} from "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39";
import {buildFidsRequestContractV39} from
 "../server/lib/disruption/fidsCensus_v3";
import {fetchFidsAirport} from "../server/lib/disruption/aerodataboxLimiter_v3";
const sh=(c:string)=>c.repeat(64);
const stamp=(s:string)=>new Date(s);
function approved():P5ReviewedFuturePostOneGet{
 return{
 schema:"v39.phase5.future-post-reviewed-outcome-one-get.v1",
 manifestSha256:sh("a"),requestSha256:sh("b"),githubRunId:"1234567890",
 reviewedSourceRightsSha256:sh("c"),reviewedProviderPriceSha256:sh("d"),
 reviewedCategoryBudgetSha256:sh("e"),
 reviewedRequestContextSha256:sh("f"),
 reviewedProviderContractSha256:sh("9"),
 reviewedFrameSha256:sh("8"),
 runDayIndex:1,slot:"HUB",airportIcao:"WSSS",
 flightInstanceId:"leg:phase5:abcd012345",
 expectedSelectedTNativeUtc:"2027-02-02T10:00:00.000Z",
 plannedSourceFromUtc:"2027-02-02T09:00:00.000Z",
 plannedSourceToUtc:"2027-02-02T11:00:00.000Z",
 fromLocal:"2027-02-02T17:00",toLocal:"2027-02-02T19:00",
 airportIanaTimezone:"Asia/Singapore",
 postDispatchEarliestUtc:"2027-02-02T12:00:00.000Z",
 postDispatchHardLatestUtc:"2027-02-02T12:20:00.000Z",
 expectedApiUnitsPerGet:2,
 independentFuturePostRequestAndRightsReview:true
 };
}
function reservation(p=approved()):P5ActualV0083PostReserved{
 return{
  schema:"v39.phase5.v0083.future-post-physical-reservation.v1",
  reservationSha256:p5V0083FuturePostReservationSha256(p),
  requestSha256:p.requestSha256,manifestSha256:p.manifestSha256,
  githubRunId:p.githubRunId,
  reservedAtUtc:"2027-02-02T12:01:00.000Z",
  physicallyChargedUtcDate:"2027-02-02",
  category:"OUTCOME_REST_UNIT_BUDGET",approvedApiUnits:2,
  physicalPaidAttemptReserved:true,providerResponseSucceeded:false,
  providerOriginalCommitted:false,
  phase5ScientificFreezeGrantedByThisCode:false,
  phase6PaidGoGrantedByThisCode:false
 };
}
const now=stamp("2027-02-02T12:01:00.000Z");
function fakeDatabase(p=approved()){
 const res=reservation(p);
 let call=0,hasPreviouslyReserved=false;
 const history:string[]=[];
 const q=async (sql:string)=>{
  history.push(sql);
  if(sql.startsWith("SELECT current_user"))
   return {rowCount:1,rows:[{
    role:"phase5_other_rest_reserve_prod_20261108",
    login:"phase5_rest_reserve_login_20261110",
    db:"neondb",now,ro:"off"
   }]};
  if(sql.includes("FROM clean.phase5_other_rest_reviewed_call_v39"))
   return{rowCount:1,rows:[{
    rest_category:"OUTCOME_REST_UNIT_BUDGET",
    manifest_sha256:p.manifestSha256,request_sha256:p.requestSha256,
    github_run_id:p.githubRunId,
    rights_review_sha256:p.reviewedSourceRightsSha256,
    provider_price_sha256:p.reviewedProviderPriceSha256,
    reviewed_category_budget_sha256:p.reviewedCategoryBudgetSha256,
    reviewed_request_context_sha256:p.reviewedRequestContextSha256,
    api_units_per_get:2,planned_charge_day_utc:"2027-02-02",
    earliest_dispatch_utc:stamp(p.postDispatchEarliestUtc),
    hard_latest_dispatch_utc:stamp(p.postDispatchHardLatestUtc),
    source_query_digest:null
   }]};
  if(sql.includes("SELECT clean.reserve_phase5_other_rest_once_v39")){
   if(hasPreviouslyReserved)throw Error("P5_V0083_DUPLICATE_PHYSICAL_GET_NEVER_RETRY");
   hasPreviouslyReserved=true;call++;
   return {rowCount:1,rows:[{reserved_at:now}]};
  }
  if(sql.includes("FROM clean.phase5_other_rest_physical_reservation_v39"))
   return{rowCount:1,rows:[{
    reservation_sha256:res.reservationSha256,request_sha256:p.requestSha256,
    manifest_sha256:p.manifestSha256,rest_category:"OUTCOME_REST_UNIT_BUDGET",
    approved_api_units:2,github_run_id:p.githubRunId,
    rights_review_sha256:p.reviewedSourceRightsSha256,
    provider_price_sha256:p.reviewedProviderPriceSha256,
    charged_utc_date:stamp("2027-02-02T00:00:00.000Z"),
    reserved_at_utc:now
   }]};
  return{rowCount:0,rows:[]};
 };
 const client=()=>({query:q,release:()=>history.push("RELEASE")});
 return{
  pool:{connect:async()=>client()},
  getPaidReservationCalls:()=>call,
  history
 };
}
describe("Phase5 V0083 paid POST DB port — real SQL paths but NEVER provider in tests",()=>{
 it("binds deterministic SHA exactly to installed V0083 PG formula",()=>{
  const p=approved();
  const expected=createHash("sha256").update(
   [p.manifestSha256,p.requestSha256,p.githubRunId,"2",
    p.reviewedSourceRightsSha256,p.reviewedProviderPriceSha256].join("|")
  ).digest("hex");
  expect(p5V0083FuturePostReservationSha256(p)).toBe(expected);
  expect(verifyP5FuturePostReviewedFrame(p).chargeDateUtc).toBe("2027-02-02");
 });
 it("executes ONE serializable V0083 SECURITY DEFINER reservation without forbidden table SELECT",async()=>{
  const p=approved(),f=fakeDatabase(p);
  const x=await reserveP5FuturePostV0083OnePhysicalGet(f.pool as any,p);
  expect(x.physicalPaidAttemptReserved).toBe(true);
  expect(x.providerResponseSucceeded).toBe(false);
  expect(x.approvedApiUnits).toBe(2);
  expect(x.phase6PaidGoGrantedByThisCode).toBe(false);
  expect(f.getPaidReservationCalls()).toBe(1);
  expect(f.history).toContain("COMMIT");
  expect(f.history.some(s=>s.includes(
   "SELECT clean.reserve_phase5_other_rest_once_v39"))).toBe(true);
  expect(f.history.some(s=>s.includes(
   "FROM clean.phase5_other_rest_physical_reservation_v39"))).toBe(false);
  expect(f.history.some(s=>s.includes(
   "FROM clean.phase5_other_rest_reviewed_call_v39"))).toBe(false);
 });
 it("cannot silently retry physical request after an irreversible reservation",async()=>{
  const p=approved(),f=fakeDatabase(p);
  await reserveP5FuturePostV0083OnePhysicalGet(f.pool as any,p);
  await expect(reserveP5FuturePostV0083OnePhysicalGet(f.pool as any,p))
   .rejects.toThrow("P5_V0083_DUPLICATE_PHYSICAL_GET_NEVER_RETRY");
  expect(f.getPaidReservationCalls()).toBe(1);
 });
 it("refuses timestamps, wrong frame source, unreviewed rights and a midnight-crossing charge",()=>{
  const p=approved();p.postDispatchHardLatestUtc=
   "2027-02-03T00:00:00.000Z";
  expect(()=>verifyP5FuturePostReviewedFrame(p))
   .toThrow("POST_SOURCE_WINDOW_NOT_PROSPECTIVE_OR_BOUNDED");
  const x=approved();x.expectedSelectedTNativeUtc=
   "2027-02-02T11:01:00.000Z";
  expect(()=>verifyP5FuturePostReviewedFrame(x))
   .toThrow("POST_SOURCE_WINDOW_NOT_PROSPECTIVE_OR_BOUNDED");
  const y=approved();y.independentFuturePostRequestAndRightsReview=false as true;
  expect(()=>verifyP5FuturePostReviewedFrame(y))
   .toThrow("MISSING_REVIEWED_POST_SOURCE_QUERY");
 });
 it("fails closed on wrong budget role before physical reservation",async()=>{
  const p=approved();
  const x=fakeDatabase(p);
  const f={connect:async()=>({query:async(sql:string)=>{
    if(sql.startsWith("SELECT current_user"))
     return{rowCount:1,rows:[{role:"app_runtime",db:"neondb",ro:"off",now}]};
    return {rowCount:0,rows:[]};
   },release:()=>{}})};
  await expect(reserveP5FuturePostV0083OnePhysicalGet(f as any,p))
   .rejects.toThrow("NOT_RESTRICTED_V0083_REST_RESERVE_ROLE");
  expect(x.getPaidReservationCalls()).toBe(0);
 });
 it("guarantees no application POST marker in ordinary PRE and refuses fake POST category",()=>{
  const p=approved();
  const q={
   airportIcao:"WSSS",fromLocal:p.fromLocal,toLocal:p.toLocal,
   ianaTimezone:p.airportIanaTimezone,withCancelled:true,
   withCodeshared:true,direction:"Departure" as const,
   serviceWindowStartUtc:stamp(p.plannedSourceFromUtc),
   serviceWindowEndUtc:stamp(p.plannedSourceToUtc),
   cutoffUtc:stamp(p.postDispatchEarliestUtc),
   restCategory:"outcome" as const,
   providerApiVersion:"test",fidsProtocolVersion:"P5-POST",
   openapiSha256:p.reviewedProviderContractSha256,
   phase5PostReservationSha256:reservation(p).reservationSha256
  };
  const contract=buildFidsRequestContractV39(q);
  expect(contract.phase5PostReservationSha256)
   .toBe(reservation(p).reservationSha256);
  expect(()=>buildFidsRequestContractV39(
   {...q,restCategory:"fids_base" as const}))
   .toThrow("P5_POST_V0083_RESERVATION_FRAME_INVALID_HOLD");
  expect(()=>buildFidsRequestContractV39({
   ...q,phase5PostReservationSha256:undefined
  })).not.toThrow();
 });
 it("validates ORIGINAL and reservation readback in same PG atomic persist tx",async()=>{
  const p=approved(),res=reservation(p),id=
   "11111111-2222-4333-8444-555555555555";
  const query:any={
   populationQueryId:id,sourceAirportIcao:p.airportIcao,
   queryDirection:"Departure",
   serviceWindowStartUtc:stamp(p.plannedSourceFromUtc),
   serviceWindowEndUtc:stamp(p.plannedSourceToUtc),
   fromLocal:p.fromLocal,toLocal:p.toLocal,
   airportIanaTimezone:p.airportIanaTimezone,
   openapiSha256:p.reviewedProviderContractSha256,
   fidsRetrievalUtc:stamp("2027-02-02T12:02:00.000Z"),
   responseHash:sh("4"),
   rawPayload:{
    phase5PostReservationSha256:res.reservationSha256,
    phase5PostPurpose:"FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL",
    originalDecodedEntityBodyPreserved:true,
    originalDecodedEntityBodyEvidence:{
     representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
     bodySha256:sh("5")
    }
   }
  };
  const rows:any[]=[{batchId:res.reservationSha256,
   populationQueryId:id,responseHash:sh("4")}];
  let reads=0;
  const db={query:async()=>{reads++;return{rowCount:1,rows:[{
   reservation_sha256:res.reservationSha256,request_sha256:p.requestSha256,
   manifest_sha256:p.manifestSha256,rest_category:"OUTCOME_REST_UNIT_BUDGET",
   approved_api_units:2,github_run_id:p.githubRunId,
   rights_review_sha256:p.reviewedSourceRightsSha256,
   provider_price_sha256:p.reviewedProviderPriceSha256,
   reserved_at_utc:now
  }]}}};
  await verifyP5FuturePostOriginalBeforeCommit(
   db as any,p,res,query,rows,{
    durableAvailableAt:stamp("2027-02-02T12:02:30.000Z"),
    normalizedInsertedRows:1});
  expect(reads).toBe(0); // SOURCE cannot read V0083 reservation table
  await expect(verifyP5FuturePostOriginalBeforeCommit(
   db as any,p,res,{...query,sourceAirportIcao:"YSSY"},rows,{
    durableAvailableAt:stamp("2027-02-02T12:02:30.000Z"),
    normalizedInsertedRows:1}))
   .rejects.toThrow("UNBOUND_OR_PARTIAL_POST_SOURCE_ORIGINAL");
 });
 it("REVIEW inserts with its installed INSERT-only right, never SELECT/RETURNING",async()=>{
  const p=approved();
  const commands:string[]=[];
  const db={
   query:async(sql:string)=>{
    commands.push(sql);
    if(sql.startsWith("SELECT current_database()"))
     return {rowCount:1,rows:[{
      db:"neondb",role:"phase5_other_rest_review_prod_20261108",
      ro:"off",now:stamp("2027-02-02T11:59:00.000Z")
     }]};
    if(sql.startsWith("INSERT INTO clean.phase5_other_rest_reviewed_call_v39"))
     return {rowCount:1,rows:[]};
    return {rowCount:0,rows:[]};
   },release:()=>{}
  };
  const pool={connect:async()=>db};
  const {prepareP5FuturePostV0083ReviewedCall}=await import(
   "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39");
  const result=await prepareP5FuturePostV0083ReviewedCall(pool as any,p);
  expect(result.status).toBe("ONE_REAL_GITHUB_FUTURE_POST_CALL_PREPARED_NO_GET");
  expect(result.physicalReservations).toBe(0);
  expect(commands).toContain("COMMIT");
  expect(commands.filter(x=>x.startsWith("INSERT INTO clean.phase5_other_rest_reviewed_call_v39"))).toHaveLength(1);
  expect(commands.some(x=>/RETURNING request_sha256/.test(x))).toBe(false);
  expect(commands.some(x=>/FROM clean.adb_phase6_authorization/.test(x))).toBe(false);
  expect(commands.some(x=>/FROM clean.phase5_fids_seven_rest_release_v39/.test(x))).toBe(false);
 });
 it("W068: both POST write actors quarantine uncertain transactions and never replay immutable writes",async()=>{
  const {prepareP5FuturePostV0083ReviewedCall}=await import("../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39");
  for(const actor of ["review","reserve"] as const){
   for(const fault of ["BEGIN","BEGIN_ROLLBACK","WRITE","WRITE_ROLLBACK","COMMIT","NONE"]){
    const commands:string[]=[],released:boolean[]=[];
    const p=approved();
    const db={query:async(sql:string)=>{
     commands.push(sql);
     if(sql.startsWith("BEGIN")&&fault.startsWith("BEGIN"))throw Error("BEGIN_ACK_LOST");
     if(sql==="ROLLBACK"&&fault.endsWith("ROLLBACK"))throw Error("ROLLBACK_ACK_LOST");
     if(sql==="COMMIT"&&fault==="COMMIT")throw Error("COMMIT_ACK_LOST");
     if(sql.startsWith("SELECT current_database()")||sql.startsWith("SELECT current_user"))
      return {rowCount:1,rows:[{role:actor==="review"?"phase5_other_rest_review_prod_20261108":"phase5_other_rest_reserve_prod_20261108",db:"neondb",ro:"off",now}]};
     if(sql.startsWith("INSERT INTO clean.phase5_other_rest_reviewed_call_v39")||sql.startsWith("SELECT clean.reserve_phase5_other_rest_once_v39")){
      if(fault.startsWith("WRITE"))throw Error("WRITE_FAILED");
      return {rowCount:1,rows:[{reserved_at:now}]};
     }
     return {rowCount:0,rows:[]};
    },release:(discard:boolean)=>released.push(discard)};
    const pool={connect:async()=>db};
    const call=actor==="review"?prepareP5FuturePostV0083ReviewedCall(pool as any,p):reserveP5FuturePostV0083OnePhysicalGet(pool as any,p);
    if(fault==="NONE")await expect(call).resolves.toBeDefined();
    else await expect(call).rejects.toThrow(fault.endsWith("ROLLBACK")?"WRITE_ROLLBACK_UNACKNOWLEDGED_NO_REPLAY":fault==="COMMIT"?"WRITE_COMMIT_UNACKNOWLEDGED_NO_REPLAY":fault==="BEGIN"?"BEGIN_ACK_LOST":"WRITE_FAILED");
    const writes=commands.filter(s=>s.startsWith("INSERT INTO clean.phase5_other_rest_reviewed_call_v39")||s.startsWith("SELECT clean.reserve_phase5_other_rest_once_v39"));
    expect(writes).toHaveLength(fault.startsWith("BEGIN")?0:1);
    expect(commands.filter(s=>s==="COMMIT")).toHaveLength(fault==="COMMIT"||fault==="NONE"?1:0);
    expect(commands.filter(s=>s==="ROLLBACK")).toHaveLength(fault==="COMMIT"||fault==="NONE"?0:1);
    expect(released).toEqual([fault==="COMMIT"||fault.endsWith("ROLLBACK")]);
   }
  }
 });
 it("checks original and all normalized members again AFTER their COMMIT",async()=>{
  const p=approved(),res=reservation(p);
  const id="11111111-2222-4333-8444-555555555555";
  const pool={connect:async()=>({
   query:async()=>({rowCount:1,rows:[{
    id,response_hash:sh("4"),source_airport_icao:"WSSS",
    raw_payload:{phase5PostReservationSha256:res.reservationSha256,
     originalDecodedEntityBodyPreserved:true},
    members:2
   }]}),release:()=>{}
  })};
  const x=await verifyP5FuturePostOriginalAfterCommit(
   pool as any,p,res,id,sh("4"),2);
  expect(x.status).toBe(
   "FUTURE_POST_ORIGINAL_COMMITTED_NOT_ACTUAL_FLIGHT_OUTCOME");
  expect(x.actualPhysicalDepartureCertified).toBe(false);
  expect(x.normalizedMembers).toBe(2);
 });
});

describe("V0083 onePhysicalAttemptOnly: no hidden FIDS transport retry after one reserved REST call",()=>{
 it.each([429,500,503])("POST HTTP %s still executes exactly one charged attempt",async status=>{
  let charged=0,networkCalls=0;
  const result=await fetchFidsAirport("WSSS","2027-02-02T17:00",
   "2027-02-02T19:00",{
    direction:"Departure",category:"outcome",
    strictDepartureList:true,strictArrivalList:false,
    onePhysicalAttemptOnly:true,
    budgetOwner:{reserve:async(category,units,attempt)=>{
     charged++;expect(category).toBe("outcome");
     expect(units).toBe(2);expect(attempt).toBe(1);
     return "prepaid-one-physical-attempt";
    }},
    fetchImpl:vi.fn(async()=>{
     networkCalls++;
     return new Response("provider not ready",{status});
    }) as typeof fetch,
    sleepImpl:async()=>{throw Error("NO_POST_RETRY_SLEEP_ALLOWED");}
   });
  expect(result).toBeNull();
  expect(charged).toBe(1);
  expect(networkCalls).toBe(1);
 });
 it("a network transport exception does not cause the second HTTP GET",async()=>{
  let charged=0,calls=0;
  const result=await fetchFidsAirport("WSSS","2027-02-02T17:00",
   "2027-02-02T19:00",{
    direction:"Departure",category:"outcome",
    onePhysicalAttemptOnly:true,
    budgetOwner:{reserve:async()=>{charged++;return "reservation";}},
    fetchImpl:vi.fn(async()=>{
     calls++;throw new Error("SIMULATED_NETWORK_RESET_AFTER_PAID_DISPATCH");
    }) as typeof fetch,
    sleepImpl:async()=>{throw Error("NO_RETRY_SLEEP_ALLOWED");}
   });
  expect(result).toBeNull();
  expect(charged).toBe(1);
  expect(calls).toBe(1);
 });
});

describe("stored signed SOURCE registry provenance for POST PRE audit",()=>{
 function fake(q1=sh("1"),q2=sh("2"),fault="",completedAt="2027-02-02T11:00:01.000Z" ){
  const p=approved(),rows=[
   {snapshot_id:"101",horizon:"T-24h",query_digest:q1,prediction_cutoff_utc:stamp("2027-02-01T10:00:00.000Z"),
    created_at:stamp("2027-02-01T09:59:00.000Z"),original_available_at:stamp("2027-02-01T09:58:00.000Z")},
   {snapshot_id:"102",horizon:"T-6h",query_digest:q2,prediction_cutoff_utc:stamp("2027-02-02T04:00:00.000Z"),
    created_at:stamp("2027-02-02T03:59:00.000Z"),original_available_at:stamp("2027-02-02T03:58:00.000Z")}
  ].map(x=>({...x,source_expires_at_utc:stamp("2027-02-05T09:58:00.000Z"),
   selected_t_milestone_utc:stamp(p.expectedSelectedTNativeUtc),fids_response_hash:sh("a"),binding_response_hash:sh("a")}));
  const sqls:string[]=[],released:boolean[]=[];
  const pool={connect:async()=>({query:async(sql:string)=>{
   sqls.push(sql);
   if(fault.includes("BEGIN")&&sql.startsWith("BEGIN"))throw Error("BEGIN_ACK_LOST");
   if(fault.includes("ROLLBACK")&&sql==="ROLLBACK")throw Error("ROLLBACK_ACK_LOST");
   if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",db:"neondb",ro:"on",version:160016,replica:false,now:stamp("2027-02-02T11:00:00.000Z")}]};
   if(sql.includes("FROM clean.flight_snapshots"))return {rowCount:rows.length,rows};
   if(sql==="SELECT clock_timestamp() AS now")return fault==="CLOCK_MISSING"?{rowCount:0,rows:[]}:{rowCount:1,rows:[{now:stamp(completedAt)}]};
   return{rowCount:0,rows:[]};
  },release:(discard:boolean)=>released.push(discard)})};
  return{pool,p,rows,sqls,released};
 }
 it("one bound PRE is sufficient and another valid horizon from a different shard remains valid",async()=>{
  const f=fake(),x=await auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("1")]);
  expect(x.boundSourceRegistryValidHorizonCount).toBe(1);
  expect(x.observedValidHorizonCount).toBe(2);
  expect(x.missingPreHorizons).toEqual(["T-90m"]);
  expect(x.providerCalls).toBe(0);
  expect(f.sqls.some(s=>s.includes("q.query_digest"))).toBe(true);
  expect(f.sqls).toContain("ROLLBACK");
 });
 it("W068 uses the completed clock on the same restricted snapshot and rejects a newly expired bound anchor",async()=>{
  const f=fake(),x=await readP5FuturePostActualPriorPreAndClock(f.pool as any,f.p,[sh("1")]);
  expect(x.dbClockUtc).toBe("2027-02-02T11:00:01.000Z");
  expect(x.pre.observedValidHorizonCount).toBe(2);
  expect(f.sqls.filter(s=>s.startsWith("BEGIN"))).toHaveLength(1);
  expect(f.sqls.filter(s=>s.includes("FROM clean.flight_snapshots"))).toHaveLength(1);
  expect(f.sqls.filter(s=>s==="SELECT clock_timestamp() AS now")).toHaveLength(1);
  expect(f.sqls.at(-1)).toBe("ROLLBACK");
  f.rows[0].source_expires_at_utc=stamp("2027-02-02T11:00:00.500Z");
  await expect(readP5FuturePostActualPriorPreAndClock(f.pool as any,f.p,[sh("1")])).rejects.toThrow("NO_VALID_PRE_FROM_EXACT_SIGNED_SOURCE_REGISTRY");
  expect((await readP5FuturePostActualPriorPreAndClock(f.pool as any,f.p,[sh("2")])).pre.observedValidHorizons).toEqual(["T-6h"]);
  for(const at of ["2027-02-02T10:59:59.999Z","2027-02-02T11:02:00.001Z"]){
   const g=fake(sh("1"),sh("2"),"",at);
   await expect(readP5FuturePostActualPriorPreAndClock(g.pool as any,g.p,[sh("1")])).rejects.toThrow("POST_PRE_CLOCK_DRIFT");
   expect(g.sqls.at(-1)).toBe("ROLLBACK");
  }
  const missing=fake(sh("1"),sh("2"),"CLOCK_MISSING");
  await expect(readP5FuturePostActualPriorPreAndClock(missing.pool as any,missing.p,[sh("1")])).rejects.toThrow("POST_PRE_CLOCK_READ");
 });
 it("single PRE read uses one cleanup, rejects lost BEGIN and destroys uncertain rollback",async()=>{
  for(const fault of ["BEGIN","ROLLBACK","BEGIN_ROLLBACK"]){
   const f=fake(sh("1"),sh("2"),fault);
   await expect(auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("1")])).rejects.toThrow(fault.includes("ROLLBACK")?"READONLY_ROLLBACK_UNACKNOWLEDGED":"BEGIN_ACK_LOST");
   expect(f.sqls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
   expect(f.released).toEqual([fault.includes("ROLLBACK")]);
   if(fault.includes("BEGIN"))expect(f.sqls.filter(s=>s.startsWith("SELECT"))).toHaveLength(0);
  }
 });
 it("distinguishes zero bound-registry PRE from no valid PRE anywhere; legacy mode unchanged",async()=>{
  const f=fake();
  await expect(auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("3")])).rejects.toThrow("NO_VALID_PRE_FROM_EXACT_SIGNED_SOURCE_REGISTRY");
  const legacy=await auditP5FuturePostActualPriorPre(f.pool as any,f.p);
  expect(legacy.observedValidHorizonCount).toBe(2);
  expect(legacy.boundSourceRegistryValidHorizonCount).toBeUndefined();
  f.rows.splice(0);
  await expect(auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("1")])).rejects.toThrow("NO_VALID_NATIVE_T_SOURCE_PRE_FOR_THIS_POST");
 });
 it("only an unexpired source at the actual child DB clock may qualify",async()=>{
  const f=fake();
  f.rows[0].source_expires_at_utc=stamp("2027-02-02T11:00:00.000Z");
  const result=await auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("2")]);
  expect(result.observedValidHorizons).toEqual(["T-6h"]);
  await expect(auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("1")])).rejects.toThrow("NO_VALID_PRE_FROM_EXACT_SIGNED_SOURCE_REGISTRY");
  f.rows[1].source_expires_at_utc=stamp("2027-02-02T10:59:59.999Z");
  await expect(auditP5FuturePostActualPriorPre(f.pool as any,f.p)).rejects.toThrow("NO_VALID_NATIVE_T_SOURCE_PRE_FOR_THIS_POST");
  expect(f.sqls.some(s=>s.includes("b.source_expires_at_utc>transaction_timestamp()")&&s.includes("r.raw_expired_at_utc IS NULL"))).toBe(true);
 });
 it("rejects malformed or duplicate digest list before DB and rejects ambiguous query provenance",async()=>{
  const f=fake();
  await expect(auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("1"),sh("1")])).rejects.toThrow("INVALID_SIGNED_SOURCE_REGISTRY_QUERY_SCOPE");
  expect(f.sqls.length).toBe(0);
  f.rows.push({...f.rows[0],query_digest:sh("3")});
  await expect(auditP5FuturePostActualPriorPre(f.pool as any,f.p,[sh("1")])).rejects.toThrow("AMBIGUOUS_PRE_SOURCE_QUERY_PROVENANCE");
 });
});


describe("bounded same-source PRE batch for future POST",()=>{
 const p=approved(),clock="2027-02-02T11:00:00.000Z",id=p.flightInstanceId;
 const row=(flight_instance_id:string,horizon="T-6h",snapshot_id="1")=>{
  const t=Date.parse(p.expectedSelectedTNativeUtc),off=horizon==="T-6h"?21600000:horizon==="T-90m"?5400000:86400000;
  const at=t-off;
  return {flight_instance_id,snapshot_id,horizon,query_digest:sh("b"),created_at:new Date(at-30000),
   prediction_cutoff_utc:new Date(at),selected_t_milestone_utc:new Date(t),fids_response_hash:sh("c"),
   original_available_at:new Date(at-120000),source_expires_at_utc:new Date(Date.parse(clock)+3600000),binding_response_hash:sh("c")};
 };
 const ids=[id,"leg:test:missing","leg:test:expired","leg:test:ambiguous","leg:test:partial"];
 const scope={manifestSha256:p.manifestSha256,runDayIndex:p.runDayIndex,airportIcao:p.airportIcao,reviewedFrameSha256:p.reviewedFrameSha256,
  candidates:ids.map(flightInstanceId=>({flightInstanceId,expectedSelectedTNativeUtc:p.expectedSelectedTNativeUtc,boundSourceQueryDigests:[sh("b")]}))};
 function mock(rows:any[],role="phase5_fids_source_prod_20261107",fault="",completedClock=clock){
  const calls:string[]=[],released:boolean[]=[];const pool={connect:async()=>({query:async(sql:string,args?:unknown[])=>{
   calls.push(sql);let result:any[]=[];
   if(fault.includes("BEGIN")&&sql.startsWith("BEGIN"))throw Error("BEGIN_ACK_LOST");
   if(fault.includes("ROLLBACK")&&sql==="ROLLBACK")throw Error("ROLLBACK_ACK_LOST");
   if(sql.startsWith("SELECT current_user"))result=[{role,login:"phase5_p5_source_login_20261108",db:"neondb",ro:"on",version:160016,replica:false,now:clock}];
   else if(sql===P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL){
    expect(args).toEqual([scope.manifestSha256,1,"WSSS",ids,scope.reviewedFrameSha256,31]);result=rows;
   }else if(sql.startsWith("SELECT clock_timestamp"))result=[{now:completedClock}];
   return {rows:result,rowCount:result.length};},release:(discard:boolean)=>{calls.push("RELEASE");released.push(discard);}})};
  return {pool,calls,released};
 }
 it("one exact metadata read, actual horizon cutoff checks, ordinary missingness and no expired source use",async()=>{
  const f=mock([row(id),{...row(ids[2]),source_expires_at_utc:clock},row(ids[3],"T-6h","5"),row(ids[3],"T-6h","6"),row(ids[4],"T-90m","7")]);
  const x=await auditP5FuturePostActualPriorPreBatch(f.pool as any,scope);
  expect(x).toMatchObject({candidateCount:5,eligibleCount:2,unavailableCount:3,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
  expect(x.privateDecisions.map(d=>d.status)).toEqual(["VALID_ACTUAL_PRE_FOR_POST_REVIEW","POST_PRE_UNAVAILABLE_OR_AMBIGUOUS","POST_PRE_UNAVAILABLE_OR_AMBIGUOUS","POST_PRE_UNAVAILABLE_OR_AMBIGUOUS","VALID_ACTUAL_PRE_FOR_POST_REVIEW"]);
  expect(x.privateDecisions[4]).toMatchObject({pre:{observedValidHorizons:["T-90m"],boundSourceRegistryValidHorizonCount:1}});
  expect(f.calls.filter(s=>s===P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL)).toHaveLength(1);
  expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  expect(f.calls.filter(s=>s.startsWith("SET LOCAL"))).toEqual(["SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'"]);
  expect(f.released).toEqual([false]);expect(JSON.stringify(x)).not.toContain("leg:");
 });
 it("W068: rechecks every peer's retention at the completed DB clock, without blocking still-live peers",async()=>{
  const completed="2027-02-02T11:00:10.000Z";
  const f=mock([{...row(id),source_expires_at_utc:completed},
   {...row(ids[2]),source_expires_at_utc:"2027-02-02T11:00:09.999Z"},
   {...row(ids[4],"T-90m"),source_expires_at_utc:"2027-02-02T11:00:10.001Z"}],
   "phase5_fids_source_prod_20261107","",completed);
  const x=await auditP5FuturePostActualPriorPreBatch(f.pool as any,scope);
  expect(x).toMatchObject({observedDbClockUtc:clock,completedDbClockUtc:completed,eligibleCount:1,unavailableCount:4});
  expect(x.privateDecisions[0]).toMatchObject({status:"POST_PRE_UNAVAILABLE_OR_AMBIGUOUS"});
  expect(x.privateDecisions[2]).toMatchObject({status:"POST_PRE_UNAVAILABLE_OR_AMBIGUOUS"});
  expect(x.privateDecisions[4]).toMatchObject({status:"VALID_ACTUAL_PRE_FOR_POST_REVIEW",boundPreRetentionNotAfterUtc:"2027-02-02T11:00:10.001Z"});
  expect(f.calls.filter(s=>s===P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL)).toHaveLength(1);
  expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
 });
 it("W068: refuses a regressed or excessively old completed observation",async()=>{
  for(const end of ["2027-02-02T10:59:59.999Z","2027-02-02T11:02:00.001Z"]){
   const f=mock([row(id)],"phase5_fids_source_prod_20261107","",end);
   await expect(auditP5FuturePostActualPriorPreBatch(f.pool as any,scope)).rejects.toThrow("POST_PRE_BATCH_CLOCK_DRIFT");
   expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
  }
 });
 it("batch PRE read never retries uncertain cleanup or reads after lost BEGIN",async()=>{
  for(const fault of ["BEGIN","ROLLBACK","BEGIN_ROLLBACK"]){
   const f=mock([row(id)],"phase5_fids_source_prod_20261107",fault);
   await expect(auditP5FuturePostActualPriorPreBatch(f.pool as any,scope)).rejects.toThrow(fault.includes("ROLLBACK")?"READONLY_ROLLBACK_UNACKNOWLEDGED":"BEGIN_ACK_LOST");
   expect(f.calls.filter(s=>s==="ROLLBACK")).toHaveLength(1);
   expect(f.released).toEqual([fault.includes("ROLLBACK")]);
   if(fault.includes("BEGIN"))expect(f.calls.filter(s=>s.startsWith("SELECT"))).toHaveLength(0);
  }
 });
 it("rejects wrong actual role, duplicate selection and out-of-scope SQL row",async()=>{
  const f=mock([],"app_runtime");await expect(auditP5FuturePostActualPriorPreBatch(f.pool as any,scope)).rejects.toThrow("POST_BATCH_NOT_REAL");
  expect(f.calls).not.toContain(P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL);
  const g=mock([]);await expect(auditP5FuturePostActualPriorPreBatch(g.pool as any,{...scope,candidates:[scope.candidates[0],scope.candidates[0]]})).rejects.toThrow("DUPLICATE");expect(g.calls).toHaveLength(0);
  const k=mock([row("leg:unexpected")]);await expect(auditP5FuturePostActualPriorPreBatch(k.pool as any,scope)).rejects.toThrow("CROSS_FLIGHT_ROW");expect(k.calls).toContain("ROLLBACK");
 });
 it("a valid PRE from a different source binding cannot qualify this signed SOURCE registry",async()=>{
  const f=mock([{...row(id),query_digest:sh("d")}]);
  const x=await auditP5FuturePostActualPriorPreBatch(f.pool as any,scope);
  expect(x.eligibleCount).toBe(0);
  expect(x.privateDecisions[0]).toMatchObject({reason:"REFUSED_P5_FUTURE_POST_V0083_NO_VALID_PRE_FROM_EXACT_SIGNED_SOURCE_REGISTRY"});
 });
});
