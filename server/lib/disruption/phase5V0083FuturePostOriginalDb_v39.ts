/**
 * Phase5 future OUTCOME one-GET: V0083 physical UTC REST reservation and
 * actual same-source FIDS original custody. This is a REAL PG adapter, not
 * another synthetic approval. NOT a workflow, an approved source-use license,
 * a signed reviewed-call installer, or an automatic paid owner.
 *
 * Independent reviewed-call insertion + isolated REST reserve login/grants,
 * actual Phase6 auth, provider source rights and exact source POST frame are
 * necessary; absent privileges, this code MUST refuse, not fall back to app DB.
 */
import {createHash} from "node:crypto";
import type {Pool,PoolClient} from "pg";
import type {P6ConditionalPhysicalPostRouteProjection,P6DetachedPhysicalPostReview,P6DetachedPhysicalPostReviewPins} from "./phase6ConditionalPostRequestBinding_v39";
import {fetchFidsPopulation,persistFidsObservation,type FidsCensusParams,type FidsQueryObservation,
 type PopulationRow} from "./fidsCensus_v3";
import {fetchFidsAirport} from "./aerodataboxLimiter_v3";
const H=/^[0-9a-f]{64}$/,G=/^[0-9]{5,25}$/,ICAO=/^[A-Z]{4}$/;
const UTC=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const fail=(why:string):never=>{throw Error("REFUSED_P5_FUTURE_POST_V0083_"+why);};
const utc=(s:unknown):string=>{
 if(typeof s!=="string"||!UTC.test(s)||!Number.isFinite(Date.parse(s))||
    new Date(s).toISOString()!==s)fail("INVALID_UTC");
 return s as string;
};
const sqlClock=(d:unknown):string=>{
 const v=d instanceof Date?d:new Date(String(d));
 if(!Number.isFinite(v.getTime()))fail("NO_ACTUAL_DATABASE_CLOCK");
 return v.toISOString();
};
const sha=(x:string)=>createHash("sha256").update(x).digest("hex");
const dbUtcDate=(value:unknown):string=>{
 const d=value instanceof Date?value.toISOString().slice(0,10):
  typeof value==="string"&&/^\d{4}-\d\d-\d\d$/.test(value)?
    value:"";
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||
    !Number.isFinite(Date.parse(d+"T00:00:00.000Z"))||
    new Date(d+"T00:00:00.000Z").toISOString().slice(0,10)!==d)
  fail("INVALID_ACTUAL_PHYSICAL_UTC_CHARGE_DATE");
 return d;
};
export interface P5ReviewedFuturePostOneGet {
 schema:"v39.phase5.future-post-reviewed-outcome-one-get.v1";
 manifestSha256:string;
 requestSha256:string;
 githubRunId:string;
 reviewedSourceRightsSha256:string;
 reviewedProviderPriceSha256:string;
 reviewedCategoryBudgetSha256:string;
 reviewedRequestContextSha256:string;
 reviewedProviderContractSha256:string;
 reviewedFrameSha256:string;
 runDayIndex:number;
 slot:"HUB"|"MID_A"|"MID_B"|"REGIONAL";
 airportIcao:string;
 flightInstanceId:string;
 expectedSelectedTNativeUtc:string;
 plannedSourceFromUtc:string;
 plannedSourceToUtc:string;
 fromLocal:string;toLocal:string;airportIanaTimezone:string;
 postDispatchEarliestUtc:string;
 postDispatchHardLatestUtc:string;
 expectedApiUnitsPerGet:2;
 independentFuturePostRequestAndRightsReview:true;
}
export function p5V0083FuturePostReservationSha256(
 p:Pick<P5ReviewedFuturePostOneGet,
 "manifestSha256"|"requestSha256"|"githubRunId"|
 "expectedApiUnitsPerGet"|"reviewedSourceRightsSha256"|
 "reviewedProviderPriceSha256">
):string {
 if(![p?.manifestSha256,p?.requestSha256,
  p?.reviewedSourceRightsSha256,p?.reviewedProviderPriceSha256].every(x=>
    typeof x==="string"&&H.test(x))||
    !G.test(p.githubRunId)||p.expectedApiUnitsPerGet!==2)
  fail("UNREVIEWED_RESERVATION_DIGEST_INPUT");
 return sha([p.manifestSha256,p.requestSha256,p.githubRunId,
  String(p.expectedApiUnitsPerGet),p.reviewedSourceRightsSha256,
  p.reviewedProviderPriceSha256].join("|"));
}
// Physical partition/window geometry does not require the private PRE
// permit, flight identity or selected schedule. Reuse this exact check in
// the original fully reviewed path and the prospective detached projection.
// It is a geometry check only, never V0083 admission or a rights decision.
export type P5FuturePostPhysicalGeometry=Pick<P5ReviewedFuturePostOneGet,
 "airportIcao"|"plannedSourceFromUtc"|"plannedSourceToUtc"|"fromLocal"|"toLocal"|
 "airportIanaTimezone"|"postDispatchEarliestUtc"|"postDispatchHardLatestUtc">;
export function verifyP5FuturePostPhysicalGeometry(p:P5FuturePostPhysicalGeometry){
 if(!p||!ICAO.test(p.airportIcao??"")||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.fromLocal??"")||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.toLocal??"")||
    typeof p.airportIanaTimezone!=="string"||
    p.airportIanaTimezone.length<3||p.airportIanaTimezone.length>60)
  fail("MISSING_REVIEWED_POST_SOURCE_QUERY");
 const from=Date.parse(utc(p.plannedSourceFromUtc)),to=Date.parse(utc(p.plannedSourceToUtc));
 const start=Date.parse(utc(p.postDispatchEarliestUtc)),end=Date.parse(utc(p.postDispatchHardLatestUtc));
 if(from>=to||to-from>6*3600000||start>end||end-start>30*60000||
    p.postDispatchEarliestUtc.slice(0,10)!==p.postDispatchHardLatestUtc.slice(0,10))
  fail("POST_SOURCE_WINDOW_NOT_PROSPECTIVE_OR_BOUNDED");
 // The provider uses airport-local minute strings. A well-shaped and
 // correctly hashed route is not necessarily the same physical UTC window.
 // Convert both signed instants independently, including an offset change.
 let formatter:Intl.DateTimeFormat;
 try{
  formatter=new Intl.DateTimeFormat("en-CA",{timeZone:p.airportIanaTimezone,calendar:"iso8601",numberingSystem:"latn",
   year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 }catch{return fail("POST_SOURCE_LOCAL_UTC_DRIFT");}
 const localMinute=(instant:number)=>{
  const parts=formatter.formatToParts(instant),part=(type:Intl.DateTimeFormatPartTypes)=>parts.find(x=>x.type===type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
 };
 if(localMinute(from)!==p.fromLocal||localMinute(to)!==p.toLocal)fail("POST_SOURCE_LOCAL_UTC_DRIFT");
 return {chargeDateUtc:p.postDispatchEarliestUtc.slice(0,10),from,to,start,end};
}
export function verifyP5FuturePostReviewedFrame(p:P5ReviewedFuturePostOneGet){
 if(!p||p.schema!=="v39.phase5.future-post-reviewed-outcome-one-get.v1"||
    ![p.manifestSha256,p.requestSha256,p.reviewedSourceRightsSha256,
      p.reviewedProviderPriceSha256,p.reviewedCategoryBudgetSha256,
      p.reviewedRequestContextSha256,p.reviewedProviderContractSha256,
      p.reviewedFrameSha256].every(
        x=>typeof x==="string"&&H.test(x))||
    !G.test(p.githubRunId??"")||
    !Number.isInteger(p.runDayIndex)||p.runDayIndex<1||
    p.runDayIndex>31||
    !["HUB","MID_A","MID_B","REGIONAL"].includes(p.slot)||
    typeof p.flightInstanceId!=="string"||
    !/^[a-zA-Z0-9_.:|-]{5,200}$/.test(p.flightInstanceId)||
    p.expectedApiUnitsPerGet!==2||
    p.independentFuturePostRequestAndRightsReview!==true)
  fail("MISSING_REVIEWED_POST_SOURCE_QUERY");
 const {chargeDateUtc,from,to,start,end}=verifyP5FuturePostPhysicalGeometry(p);
 const t=Date.parse(utc(p.expectedSelectedTNativeUtc));
 if(t<from||t>=to||start<t)fail("POST_SOURCE_WINDOW_NOT_PROSPECTIVE_OR_BOUNDED");
 return {reservedSha256:p5V0083FuturePostReservationSha256(p),chargeDateUtc,t,from,to,start,end};
}
export interface P5ActualV0083PostReserved {
 schema:"v39.phase5.v0083.future-post-physical-reservation.v1";
 reservationSha256:string;requestSha256:string;
 manifestSha256:string;githubRunId:string;
 reservedAtUtc:string;physicallyChargedUtcDate:string;
 category:"OUTCOME_REST_UNIT_BUDGET";
 approvedApiUnits:2;
 physicalPaidAttemptReserved:true;
 // This is a physical attempt, not proof of provider acceptance or delivery.
 providerResponseSucceeded:false;
 providerOriginalCommitted:false;
 phase5ScientificFreezeGrantedByThisCode:false;
 phase6PaidGoGrantedByThisCode:false;
}
/**
 * The independently approved V0083 reviewed_call row must already exist
 * and bind the actual GitHub-run ID. It is NEVER inserted here. Thus the
 * original immutable source review and category plan must be prepared by
 * a distinct authorized reviewer, not self-signed by this POST worker.
 */
export async function reserveP5FuturePostV0083OnePhysicalGet(
 pool:Pick<Pool,"connect">,p:P5ReviewedFuturePostOneGet
):Promise<P5ActualV0083PostReserved>{
 // Bind the actual committed receipt to an immutable physical frame. The
 // capture function cannot accept a caller-constructed reservation or
 // a later mutation of the reviewed packet.
 const scope=Object.freeze(structuredClone(p)),f=verifyP5FuturePostReviewedFrame(scope);
 const receipt=Object.freeze(await reserveP5FuturePostV0083ReviewedCall(pool,()=>({p:scope,f}),false));
 nativeCaptureCustody.set(receipt,Object.freeze({scope,frame:Object.freeze(f)}));
 return receipt;
}

/** Prospective detached reservation; not connected to a live caller. The
 * separately reviewed V0129 interface must be installed and commissioned.
 * Both actors independently verify the same signed context. No fallback to
 * the legacy reservation function if the detached interface is unavailable. */
export async function reserveP5DetachedFuturePostV0083OnePhysicalGet(
 pool:Pick<Pool,"connect">,input:P5DetachedFuturePostV0083ReviewInput
):Promise<P5ActualV0083PostReserved>{
 const read=await readP5DetachedFuturePostV0083ReviewedCall(input);
 const receipt=await reserveP5FuturePostV0083ReviewedCall(pool,read,true);
 // Only a positively acknowledged reservation can enter the original
 // custody hooks. No serializable/caller-manufactured receipt or replay.
 const {p,f,route,routeRetentionNotAfterUtc}=read(receipt.reservedAtUtc);
 const bound=Object.freeze(receipt);
 detachedCustody.set(bound,Object.freeze({scope:Object.freeze({...route,...p}),
  frame:Object.freeze({...f,reservedSha256:receipt.reservationSha256}),routeRetentionNotAfterUtc}));
 return bound;
}

/** Both existing independent POST write actors use one bounded transaction.
 * Lost BEGIN acknowledgement still needs cleanup. Lost COMMIT is an
 * unknown immutable write: discard the client, return no authority, never
 * retry or attempt a fallback reservation. A failed ROLLBACK must not
 * return an uncertain session to the pool. */
async function withP5PostSerializableWrite<T>(pool:Pick<Pool,"connect">,run:(db:PoolClient)=>Promise<T>):Promise<T>{
 const db=await pool.connect();
 let discard=false,commitAttempted=false;
 try{
  await db.query("BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE READ WRITE");
  await db.query("SET LOCAL statement_timeout='12000ms'");
  await db.query("SET LOCAL lock_timeout='2000ms'");
  const result=await run(db);
  commitAttempted=true;
  try{await db.query("COMMIT");}
  catch{discard=true;return fail("WRITE_COMMIT_UNACKNOWLEDGED_NO_REPLAY");}
  return result;
 }catch(e){
  if(!commitAttempted){
   try{await db.query("ROLLBACK");}
   catch{discard=true;return fail("WRITE_ROLLBACK_UNACKNOWLEDGED_NO_REPLAY");}
  }
  throw e;
 }finally{db.release(discard);}
}

async function reserveP5FuturePostV0083ReviewedCall(
 pool:Pick<Pool,"connect">,
 readReviewedCall:(actualDbClockUtc:string)=>{p:P5FuturePostReviewedCallFields;f:ReturnType<typeof verifyP5FuturePostPhysicalGeometry>},
 detachedContextBound:boolean
):Promise<P5ActualV0083PostReserved>{
 if(!pool||typeof pool.connect!=="function")fail("NO_RESTRICTED_RESERVE_POOL");
 return withP5PostSerializableWrite(pool,async db=>{
  const session=await db.query(
   "SELECT current_user AS role,session_user AS login,"+
   "current_database() AS db,clock_timestamp() AS now,"+
   "current_setting('transaction_read_only') AS ro");
  const role=session.rows[0];
  if(session.rowCount!==1||role?.role!==
      "phase5_other_rest_reserve_prod_20261108"||
     role.db!=="neondb"||role.ro!=="off")
   fail("NOT_RESTRICTED_V0083_REST_RESERVE_ROLE");
  const at=sqlClock(role.now),now=Date.parse(at),{p,f}=readReviewedCall(at);
  if(now<f.start||now>f.end)
   fail("ACTUAL_DB_CLOCK_OUTSIDE_REVIEWED_GET_WINDOW");
  const reservedSha256=p5V0083FuturePostReservationSha256({...p,expectedApiUnitsPerGet:2});
  // The existing reservation digest, category budget, STOP, and one-shot
  // ledger remain authoritative. The detached interface additionally binds
  // the exact immutable reviewed-call context and original signed window.
  const common=[p.manifestSha256,p.requestSha256,p.githubRunId,
   p.reviewedSourceRightsSha256,p.reviewedProviderPriceSha256,reservedSha256];
  const reserved=await db.query(detachedContextBound?
   "SELECT clean.reserve_phase5_detached_post_once_v39($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS reserved_at":
   "SELECT clean.reserve_phase5_other_rest_once_v39($1,$2,$3,$4,$5,$6) AS reserved_at",
   detachedContextBound?[...common,p.reviewedRequestContextSha256,p.reviewedCategoryBudgetSha256,
    p.postDispatchEarliestUtc,p.postDispatchHardLatestUtc]:common);
  if(reserved.rowCount!==1||!reserved.rows[0]?.reserved_at)
   fail("NO_DURABLE_V0083_ONE_SHOT_RESERVATION");
  const clock=sqlClock(reserved.rows[0].reserved_at);
  if(detachedContextBound&&(Date.parse(clock)<now||Date.parse(clock)>f.end))
   fail("DETACHED_RESERVATION_CLOCK_DRIFT");
  // The shared transaction returns this receipt only after an
  // acknowledged COMMIT. Unknown COMMIT never enters capture custody.
  return{
   schema:"v39.phase5.v0083.future-post-physical-reservation.v1",
   reservationSha256:reservedSha256,requestSha256:p.requestSha256,
   manifestSha256:p.manifestSha256,githubRunId:p.githubRunId,
   reservedAtUtc:clock,physicallyChargedUtcDate:f.chargeDateUtc,
   category:"OUTCOME_REST_UNIT_BUDGET",approvedApiUnits:2,
   physicalPaidAttemptReserved:true,providerResponseSucceeded:false,
   providerOriginalCommitted:false,
   phase5ScientificFreezeGrantedByThisCode:false,
   phase6PaidGoGrantedByThisCode:false
  };
 });
}

/**
 * This hook is called INSIDE persistFidsObservation's same transaction,
 * after raw source insert and all normalized population members, BEFORE
 * final COMMIT. FIDS SOURCE must NOT receive V0083 table SELECT; it checks
 * the signed one-shot receipt and original's reservation marker instead.
 * An independent postcommit FIDS original readback must follow. No separate V0084 schema required.
 */
type P5PhysicalCustodyScope=P5FuturePostPhysicalGeometry&Pick<P5ReviewedFuturePostOneGet,
 "manifestSha256"|"requestSha256"|"githubRunId"|"reviewedProviderContractSha256">;
type P5PhysicalCustodyFrame=ReturnType<typeof verifyP5FuturePostPhysicalGeometry>&{reservedSha256:string};
const detachedCustody=new WeakMap<P5ActualV0083PostReserved,Readonly<{scope:P5PhysicalCustodyScope;
 frame:P5PhysicalCustodyFrame;routeRetentionNotAfterUtc:string}>>();
function requireDetachedCustody(receipt:P5ActualV0083PostReserved){
 const b=detachedCustody.get(receipt);
 if(!b)throw Error("REFUSED_P5_FUTURE_POST_V0083_DETACHED_COMMITTED_RESERVATION_REQUIRED");
 return b;
}
const nativeCaptureCustody=new WeakMap<P5ActualV0083PostReserved,Readonly<{scope:P5PhysicalCustodyScope;frame:P5PhysicalCustodyFrame}>>();
const physicalCaptureStarted=new WeakSet<P5ActualV0083PostReserved>();

// Same restricted SOURCE clock before staging and at the irreversible
// provider boundary; no original PRE or member lookup.
async function readP5DetachedSourceClock(source:Pick<Pool,"connect">){
 return readP5ActualPostPre(source,false,async c=>{
  const x=await c.query("SELECT current_user role,session_user login,current_database() db,"+
   "current_setting('transaction_read_only') ro,current_setting('server_version_num')::int version,"+
   "pg_is_in_recovery() replica,clock_timestamp() now"),r=x.rows[0];
  if(x.rowCount!==1||r?.role!=="phase5_fids_source_prod_20261107"||
     r.login!=="phase5_p5_source_login_20261108"||r.db!=="neondb"||r.ro!=="on"||
     !Number.isInteger(Number(r.version))||Number(r.version)<160000||Number(r.version)>=170000||r.replica!==false)
   fail("DETACHED_DISPATCH_RESTRICTED_CLOCK_REQUIRED");
  return sqlClock(r.now);
 });
}

/** The actual existing physical POST execution path, shared by the legacy
 * owner and an independently reviewed detached reservation. The only
 * entry capability is this process's positively acknowledged immutable
 * V0083/V0129 reservation; no caller-supplied route, PRE, GET, or retry.
 * Does not admit a new route or confer authority to settle labels.
 */
export async function captureP5ReservedFuturePostOriginal(
 source:Pick<Pool,"connect">,reservation:P5ActualV0083PostReserved
){
 const detached=detachedCustody.get(reservation),b=detached??nativeCaptureCustody.get(reservation);
 if(!b||physicalCaptureStarted.has(reservation)||!source||typeof source.connect!=="function")
  return fail("PHYSICAL_CAPTURE_COMMITTED_RESERVATION_REQUIRED_NO_REPLAY");
 // Once attempted, even an unacknowledged provider or DB operation is
 // terminal for this in-memory reservation. V0083 remains the cross-run fence.
 physicalCaptureStarted.add(reservation);
 const p=b.scope,f=b.frame;
 let budgetCalls=0,committedOriginal=false,fetchStarted=false;
 let postReadback:Awaited<ReturnType<typeof verifyP5PhysicalPostOriginalAfterCommit>>|null=null;
 const params:FidsCensusParams={
  airportIcao:p.airportIcao,fromLocal:p.fromLocal,toLocal:p.toLocal,
  ianaTimezone:p.airportIanaTimezone,
  withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,
  direction:"Departure",
  serviceWindowStartUtc:new Date(p.plannedSourceFromUtc),serviceWindowEndUtc:new Date(p.plannedSourceToUtc),
  cutoffUtc:new Date(p.postDispatchEarliestUtc),restCategory:"outcome",
  batchId:reservation.reservationSha256,phase5PostReservationSha256:reservation.reservationSha256,
  providerApiVersion:"V39-FUTURE-POST-REVIEWED-SOURCE-V1",fidsProtocolVersion:"P5-FUTURE-POST-V0083-ONE-GET-V1",
  openapiSha256:p.reviewedProviderContractSha256
 };
 const result=await fetchFidsPopulation(params,{
  fetchAirport:async(icao,from,to,opts)=>{
   if(fetchStarted||icao!==p.airportIcao||from!==p.fromLocal||to!==p.toLocal||
      opts?.direction!=="Departure"||opts?.category!=="outcome"||
      opts?.strictDepartureList!==true||opts?.strictArrivalList!==false)
    fail("PROVIDER_FRAME_CHANGED_FROM_APPROVED_FIDS_QUERY");
   fetchStarted=true;
   return fetchFidsAirport(icao,from,to,{...opts,onePhysicalAttemptOnly:true,
    budgetOwner:{reserve:async(category,units,physicalAttempt)=>{
     if(++budgetCalls!==1||category!=="outcome"||units!==2||physicalAttempt!==1)
      fail("SECOND_PROVIDER_GET_OR_WRONG_REST_CATEGORY_FORBIDDEN");
     // Detached authority may lapse between SQL reservation and the actual
     // physical GET. Recheck the actual restricted DB clock at the existing
     // limiter's irreversible request boundary, without rereading old PRE.
     if(detached){
      const now=Date.parse(await readP5DetachedSourceClock(source));
      if(now<Date.parse(reservation.reservedAtUtc)||now<f.start||now>f.end||
         now>=Date.parse(detached.routeRetentionNotAfterUtc))fail("DETACHED_DISPATCH_WINDOW_ELAPSED_NO_REPLAY");
     }
     return reservation.reservationSha256;
    }}});
  },
  persist:async(q:FidsQueryObservation,rows:PopulationRow[])=>{
   if(!fetchStarted||budgetCalls!==1||committedOriginal)fail("ORIGINAL_CUSTODY_WITHOUT_EXACT_PHYSICAL_ATTEMPT");
   let checked=false;
   const n=await persistFidsObservation(q,rows,async(client,facts)=>{
    if(checked)fail("DUPLICATE_ORIGINAL_CUSTODY_HOOK");checked=true;
    if(detached)await verifyP5DetachedFuturePostOriginalBeforeCommit(client,reservation,q,rows,facts);
    else await verifyP5PhysicalPostOriginalBeforeCommit(client,p,f,reservation,q,rows,facts);
   },source as Pool);
   if(!checked||n!==rows.length)fail("NO_ATOMIC_POST_ORIGINAL_AND_POPULATION_COMMIT");
   postReadback=await verifyP5PhysicalPostOriginalAfterCommit(source,p,f,reservation,q.populationQueryId,q.responseHash,n,detached?.routeRetentionNotAfterUtc);
   committedOriginal=true;return n;
  }
 });
 if(!result||!committedOriginal||!postReadback)return null;
 return result;
}

export async function verifyP5FuturePostOriginalBeforeCommit(
 db:Pick<PoolClient,"query">,p:P5ReviewedFuturePostOneGet,
 reservation:P5ActualV0083PostReserved,
 source:FidsQueryObservation,rows:PopulationRow[],
 facts:{durableAvailableAt:Date;normalizedInsertedRows:number}
):Promise<void>{
 return verifyP5PhysicalPostOriginalBeforeCommit(db,p,verifyP5FuturePostReviewedFrame(p),reservation,source,rows,facts);
}
/** Same existing source writer checks, using only the real detached
 * committed reservation's exact geometry. No old PRE access or labels. */
export async function verifyP5DetachedFuturePostOriginalBeforeCommit(
 db:Pick<PoolClient,"query">,reservation:P5ActualV0083PostReserved,
 source:FidsQueryObservation,rows:PopulationRow[],
 facts:{durableAvailableAt:Date;normalizedInsertedRows:number}
):Promise<void>{
 const b=requireDetachedCustody(reservation);
 if(!(facts.durableAvailableAt instanceof Date)||!Number.isFinite(facts.durableAvailableAt.getTime())||
    facts.durableAvailableAt.getTime()>=Date.parse(b.routeRetentionNotAfterUtc))
  fail("DETACHED_ORIGINAL_ROUTE_RETENTION");
 return verifyP5PhysicalPostOriginalBeforeCommit(db,b.scope,b.frame,reservation,source,rows,facts);
}
async function verifyP5PhysicalPostOriginalBeforeCommit(
 db:Pick<PoolClient,"query">,p:P5PhysicalCustodyScope,f:P5PhysicalCustodyFrame,
 reservation:P5ActualV0083PostReserved,source:FidsQueryObservation,rows:PopulationRow[],
 facts:{durableAvailableAt:Date;normalizedInsertedRows:number}
):Promise<void>{
 const raw=source.rawPayload as Record<string,unknown>|null;
 const evidence=raw?.originalDecodedEntityBodyEvidence as
  Record<string,unknown>|undefined;
 if(!raw||Array.isArray(raw)||reservation.reservationSha256!==
     f.reservedSha256||reservation.requestSha256!==p.requestSha256||
    raw.phase5PostReservationSha256!==f.reservedSha256||
    raw.phase5PostPurpose!==
     "FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL"||
    raw.originalDecodedEntityBodyPreserved!==true||
    !evidence||!H.test(String(evidence.bodySha256??""))||
    evidence.representation!==
     "FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE"||
    source.sourceAirportIcao!==p.airportIcao||
    source.queryDirection!=="Departure"||
    source.serviceWindowStartUtc.toISOString()!==p.plannedSourceFromUtc||
    source.serviceWindowEndUtc.toISOString()!==p.plannedSourceToUtc||
    source.fromLocal!==p.fromLocal||source.toLocal!==p.toLocal||
    source.airportIanaTimezone!==p.airportIanaTimezone||
    source.openapiSha256!==p.reviewedProviderContractSha256||
    !Number.isSafeInteger(facts.normalizedInsertedRows)||
    facts.normalizedInsertedRows!==rows.length||
    rows.some(x=>x.batchId!==f.reservedSha256||
       x.populationQueryId!==source.populationQueryId||
       x.responseHash!==source.responseHash)||
    !(facts.durableAvailableAt instanceof Date)||
    !Number.isFinite(facts.durableAvailableAt.getTime())||
    source.fidsRetrievalUtc.getTime()>
      facts.durableAvailableAt.getTime())
  fail("UNBOUND_OR_PARTIAL_POST_SOURCE_ORIGINAL");
 // SOURCE only has FIDS original/normalized write rights, not V0083
 // table SELECT. It checks the original's V0083 reservation marker against
 // the separately committed signed result passed by the owner.
 if(reservation.physicalPaidAttemptReserved!==true||
    reservation.providerResponseSucceeded!==false||
    reservation.requestSha256!==p.requestSha256||
    reservation.githubRunId!==p.githubRunId||
    reservation.manifestSha256!==p.manifestSha256||
    reservation.physicallyChargedUtcDate!==f.chargeDateUtc||
    Date.parse(utc(reservation.reservedAtUtc))>
      source.fidsRetrievalUtc.getTime())
  fail("V0083_POST_RESERVED_AFTER_ORIGINAL_OR_WRONG_GITHUB_CALL");

}
export async function verifyP5FuturePostOriginalAfterCommit(
 pool:Pick<Pool,"connect">,p:P5ReviewedFuturePostOneGet,
 reservation:P5ActualV0083PostReserved,
 sourceQueryId:string,expectedResponseSha256:string,
 expectedMembers:number
){
 return verifyP5PhysicalPostOriginalAfterCommit(pool,p,verifyP5FuturePostReviewedFrame(p),reservation,sourceQueryId,expectedResponseSha256,expectedMembers);
}
export async function verifyP5DetachedFuturePostOriginalAfterCommit(
 pool:Pick<Pool,"connect">,reservation:P5ActualV0083PostReserved,
 sourceQueryId:string,expectedResponseSha256:string,expectedMembers:number
){
 const b=requireDetachedCustody(reservation);
 return verifyP5PhysicalPostOriginalAfterCommit(pool,b.scope,b.frame,reservation,sourceQueryId,expectedResponseSha256,expectedMembers,b.routeRetentionNotAfterUtc);
}
/** Read only the exact new POST's custody markers inside PostgreSQL. Do
 * not transport the provider payload or any retained PRE into settlement
 * admission. This is new-original readback, not a verified outcome.
 */
async function readP5DetachedPostOriginalMetadata(pool:Pick<Pool,"connect">,s:Readonly<{
 populationQueryId:string;responseSha256:string;reservationSha256:string;normalizedMembers:number;
 airportIcao:string;routeRetentionNotAfterUtc:string;
}>){
 const expiry=utc(s.routeRetentionNotAfterUtc);
 return readP5ActualPostPre(pool,false,async db=>{
  const q=await db.query("SELECT q.population_query_id::text AS id,q.response_hash,q.source_airport_icao,"+
   "q.raw_payload->>'phase5PostReservationSha256' AS reservation_marker,"+
   "(q.raw_payload->'originalDecodedEntityBodyPreserved'='true'::jsonb) AS original_preserved,"+
   "current_user AS role,session_user AS login,current_database() AS db,current_setting('transaction_read_only') AS ro,"+
   "current_setting('server_version_num')::int AS version,pg_is_in_recovery() AS replica,clock_timestamp() AS observed_at,"+
   "q.raw_persisted_at_utc AS persisted_at,"+
   "(SELECT count(*)::int FROM clean.flight_population fp WHERE fp.population_query_id=q.population_query_id AND fp.batch_id=$2) AS members"+
   " FROM clean.fids_query_response q WHERE q.population_query_id=$1 AND q.raw_expired_at_utc IS NULL"+
   " AND q.raw_payload IS NOT NULL AND clock_timestamp() < $3::timestamptz"+
   " AND clock_timestamp()<q.raw_persisted_at_utc+interval '24 hours'",
   [s.populationQueryId,s.reservationSha256,expiry]);
  const r=q.rows[0];
  if(q.rowCount!==1||r?.id!==s.populationQueryId||r.response_hash!==s.responseSha256||
     r.source_airport_icao!==s.airportIcao||r.reservation_marker!==s.reservationSha256||r.original_preserved!==true||
     r.role!=="phase5_fids_source_prod_20261107"||r.login!=="phase5_p5_source_login_20261108"||
     r.db!=="neondb"||r.ro!=="on"||r.replica!==false||!Number.isInteger(Number(r.version))||
     Number(r.version)<160000||Number(r.version)>=170000||Number(r.members)!==s.normalizedMembers)
   return fail("POST_COMMIT_FIDS_ORIGINAL_OR_MEMBERS_NOT_DURABLE");
  const at=sqlClock(r.observed_at),persisted=sqlClock(r.persisted_at);
  if(at<persisted||at>=expiry||Date.parse(at)>=Date.parse(persisted)+86400000)
   return fail("POST_COMMIT_FIDS_ORIGINAL_OR_MEMBERS_NOT_DURABLE");
  return at;
 });
}

async function verifyP5PhysicalPostOriginalAfterCommit(
 pool:Pick<Pool,"connect">,p:P5PhysicalCustodyScope,f:P5PhysicalCustodyFrame,
 reservation:P5ActualV0083PostReserved,
 sourceQueryId:string,expectedResponseSha256:string,expectedMembers:number,
 routeRetentionNotAfterUtc?:string
){
 if(!/^[a-f0-9-]{36}$/.test(sourceQueryId)||!H.test(expectedResponseSha256)||
    !Number.isSafeInteger(expectedMembers)||expectedMembers<0||
    reservation.reservationSha256!==f.reservedSha256)
  fail("INVALID_POST_COMMIT_ORIGINAL_REFERENCE");
 if(routeRetentionNotAfterUtc!==undefined){
  await readP5DetachedPostOriginalMetadata(pool,{populationQueryId:sourceQueryId,responseSha256:expectedResponseSha256,
   reservationSha256:f.reservedSha256,normalizedMembers:expectedMembers,airportIcao:p.airportIcao,
   routeRetentionNotAfterUtc});
  return {schema:"v39.phase5.future-post-original-after-v0083-reservation.v1" as const,
   status:"FUTURE_POST_ORIGINAL_COMMITTED_NOT_ACTUAL_FLIGHT_OUTCOME" as const,
   reservationSha256:f.reservedSha256,populationQueryId:sourceQueryId,normalizedMembers:expectedMembers,
   actualPhysicalDepartureCertified:false as const,phase6ModelLabelApproved:false as const};
 }
 const db=await pool.connect();
 try{
  const q=await db.query(
   "SELECT q.population_query_id::text AS id,q.response_hash,"+
   "q.source_airport_icao,q.raw_payload,"+
   "(SELECT COUNT(*)::int FROM clean.flight_population fp"+
   " WHERE fp.population_query_id=q.population_query_id"+
   " AND fp.batch_id=$2) AS members"+
   " FROM clean.fids_query_response q WHERE q.population_query_id=$1",
   [sourceQueryId,f.reservedSha256]);
  const row=q.rows[0],raw=row?.raw_payload;
  if(q.rowCount!==1||row.id!==sourceQueryId||
     row.response_hash!==expectedResponseSha256||
     row.source_airport_icao!==p.airportIcao||
     raw?.phase5PostReservationSha256!==f.reservedSha256||
     raw?.originalDecodedEntityBodyPreserved!==true||
     Number(row.members)!==expectedMembers)
   fail("POST_COMMIT_FIDS_ORIGINAL_OR_MEMBERS_NOT_DURABLE");
  return{
   schema:"v39.phase5.future-post-original-after-v0083-reservation.v1" as const,
   status:"FUTURE_POST_ORIGINAL_COMMITTED_NOT_ACTUAL_FLIGHT_OUTCOME" as const,
   reservationSha256:f.reservedSha256,
   populationQueryId:sourceQueryId,
   normalizedMembers:expectedMembers,
   actualPhysicalDepartureCertified:false as const,
   phase6ModelLabelApproved:false as const
  };
 }finally{db.release();}
}


export interface P5FuturePostActualPreReadback {
 status:"ACTUAL_SAME_FLIGHT_SOURCE_BOUND_PRE_PARTIAL_ALLOWED";
 manifestSha256:string;
 runDayIndex:number;flightInstanceId:string;
 observedValidHorizonCount:number;
 observedValidHorizons:string[];
 missingPreHorizons:string[];
 actualSourcePREReferenceIds:string[];
 /** Present only for an independently signed SOURCE registry scope. */
 boundSourceRegistryValidHorizonCount?:number;
 observedFromIndependentRestrictedDb:true;
 providerCalls:0;databaseWrites:0;
}
/**
 * The POST source GET is permitted for usefulness review only if its own
 * preflight CURRENT DB already has at least one truly source-bound PRE for
 * the same flight/manifest/T, committed on-time with a matching original.
 * Distinct T24/T6/T90 PRE may be absent; that is a counted loss, not an
 * experiment-wide reason to abandon a valid future observation.
 *
 * This uses SOURCE-scoped SELECT, requiring narrowly commissioned SELECT
 * on existing PRE metadata; privilege missing => refuses, never app fallback.
 */
/** Original same-flight SQL retained as one source of truth. The batched
 * read-only planner below changes only flight-ID projection and predicates,
 * not the original PRE lineage or cutoff rules. */
export const P5_FUTURE_POST_ACTUAL_PRE_SQL=
   "SELECT s.id::text AS snapshot_id,s.horizon,q.query_digest,"+
   " s.created_at,s.prediction_cutoff_utc,"+
   " s.selected_t_milestone_utc,s.fids_response_hash,"+
   " r.available_at AS original_available_at,"+
   " b.source_expires_at_utc,b.response_hash AS binding_response_hash"+
   " FROM clean.flight_snapshots s"+
   " JOIN clean.phase5_fids_original_binding_v39 b"+
   " ON b.population_query_id::text=s.population_query_id"+
   " JOIN clean.phase5_fids_allowed_query_v39 q"+
   " ON q.query_digest=b.query_digest"+
   " AND q.manifest_sha256=b.manifest_sha256"+
   " JOIN clean.fids_query_response r"+
   " ON r.population_query_id=b.population_query_id"+
   " AND r.response_hash=b.response_hash"+
   " JOIN clean.flight_population fp"+
   " ON fp.population_query_id=b.population_query_id"+
   " AND fp.population_member_id=s.population_member_id"+
   " AND fp.canonical_flight_instance_id=s.flight_instance_id"+
   " WHERE q.manifest_sha256=$1 AND q.run_day_index=$2"+
   " AND q.airport_icao=$3 AND s.flight_instance_id=$4"+
   " AND s.frame_hash=$5 AND s.prediction_state='PRE_DEPARTURE'"+
   " AND fp.source_airport_icao=q.airport_icao"+
   " AND fp.population_role='requested_airport_primary'"+
   " AND fp.source_type='fids'"+
   " AND fp.codeshare_resolution_status='confirmed_operating_leg'"+
   " AND s.flight_instance_id NOT LIKE 'leg:g5a:%'"+
   " AND fp.available_at<=s.prediction_cutoff_utc"+
   " AND fp.provider_content_expired_at_utc IS NULL"+
   " AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL"+
   " AND b.source_expires_at_utc>transaction_timestamp()"+
   " AND s.fids_response_hash=b.response_hash"+
   " AND q.horizon=s.horizon"+
   " AND s.horizon IN ('T-24h','T-6h','T-90m')";
export const P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL=P5_FUTURE_POST_ACTUAL_PRE_SQL
 .replace("SELECT s.id::text AS snapshot_id","SELECT s.flight_instance_id,s.id::text AS snapshot_id")
 .replace("s.flight_instance_id=$4","s.flight_instance_id=ANY($4::text[])")
 +" ORDER BY s.flight_instance_id,s.horizon,s.id LIMIT $6";
type P5PostPreIdentity=Pick<P5ReviewedFuturePostOneGet,"manifestSha256"|"runDayIndex"|"flightInstanceId"|"expectedSelectedTNativeUtc">;
function classifyP5PostPreRows(p:P5PostPreIdentity,rows:readonly Record<string,any>[],bound:Set<string>|null):P5FuturePostActualPreReadback{
  const offsets:Record<string,number>={
   "T-24h":86400000,"T-6h":21600000,"T-90m":5400000
  };
  const t=Date.parse(p.expectedSelectedTNativeUtc);
  const valid=new Map<string,string>(),validQuery=new Map<string,string>();
  const boundHorizons=new Set<string>();
  for(const row of rows){
   const offset=offsets[String(row.horizon)];
   if(!offset)continue;
   const cutoff=Date.parse(sqlClock(row.prediction_cutoff_utc));
   const committed=Date.parse(sqlClock(row.created_at));
   const original=Date.parse(sqlClock(row.original_available_at));
   const expires=Date.parse(sqlClock(row.source_expires_at_utc));
   const native=Date.parse(sqlClock(row.selected_t_milestone_utc));
   if(native!==t||cutoff!==t-offset||original>cutoff||
      committed>cutoff||committed<original||committed>=expires||
      row.fids_response_hash!==row.binding_response_hash||
      !row.snapshot_id||!/^[0-9]+$/.test(String(row.snapshot_id)))continue;
   if(valid.has(row.horizon)&&valid.get(row.horizon)!==row.snapshot_id)
    fail("DUPLICATED_SOURCE_PRE_SAME_FLIGHT_HORIZON");
   if(bound){
    if(typeof row.query_digest!=="string"||!H.test(row.query_digest)||
       (validQuery.has(row.horizon)&&validQuery.get(row.horizon)!==row.query_digest))
     fail("AMBIGUOUS_PRE_SOURCE_QUERY_PROVENANCE");
    validQuery.set(row.horizon,row.query_digest);
    if(bound.has(row.query_digest))boundHorizons.add(row.horizon);
   }
   valid.set(row.horizon,String(row.snapshot_id));
  }
  if(valid.size===0)fail("NO_VALID_NATIVE_T_SOURCE_PRE_FOR_THIS_POST");
  if(bound&&boundHorizons.size===0)fail("NO_VALID_PRE_FROM_EXACT_SIGNED_SOURCE_REGISTRY");
  const names=["T-24h","T-6h","T-90m"];
  return{
   status:"ACTUAL_SAME_FLIGHT_SOURCE_BOUND_PRE_PARTIAL_ALLOWED",
   manifestSha256:p.manifestSha256,runDayIndex:p.runDayIndex,
   flightInstanceId:p.flightInstanceId,
   observedValidHorizonCount:valid.size,
   observedValidHorizons:names.filter(n=>valid.has(n)),
   missingPreHorizons:names.filter(n=>!valid.has(n)),
   actualSourcePREReferenceIds:names.filter(n=>valid.has(n))
    .map(n=>valid.get(n)!),
   ...(bound?{boundSourceRegistryValidHorizonCount:boundHorizons.size}:{}),
   observedFromIndependentRestrictedDb:true,
   providerCalls:0,databaseWrites:0
  };
}

/** Shared read-only custody for the three existing actual PRE readers.
 * One bounded setup request, one acknowledged cleanup, no returned result
 * on uncertain rollback (including a lost BEGIN acknowledgement).
 * Scientific scope and row/clock validation stay with the individual reader.
 */
export async function readP5ActualPostPre<T>(pool:Pick<Pool,"connect">,lockBound:boolean,read:(c:PoolClient)=>Promise<T>):Promise<T>{
 const c=await pool.connect();let discard=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query(lockBound?"SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'":"SET LOCAL statement_timeout='12000ms'");
  return await read(c);
 }finally{
  try{await c.query("ROLLBACK");}
  catch{discard=true;fail("READONLY_ROLLBACK_UNACKNOWLEDGED");}
  finally{c.release(discard);}
 }
}
export async function readP5FuturePostActualPriorPreAndClock(
 pool:Pick<Pool,"connect">,p:P5ReviewedFuturePostOneGet,
 boundSourceQueryDigests?:readonly string[]
):Promise<{pre:P5FuturePostActualPreReadback;dbClockUtc:string}>{
 verifyP5FuturePostReviewedFrame(p);
 if(boundSourceQueryDigests!==undefined&&(!Array.isArray(boundSourceQueryDigests)||
    boundSourceQueryDigests.length<1||boundSourceQueryDigests.length>96||
    boundSourceQueryDigests.some(x=>typeof x!=="string"||!H.test(x))||
    new Set(boundSourceQueryDigests).size!==boundSourceQueryDigests.length))
  fail("INVALID_SIGNED_SOURCE_REGISTRY_QUERY_SCOPE");
 const bound=boundSourceQueryDigests===undefined?null:new Set(boundSourceQueryDigests);
 return readP5ActualPostPre(pool,false,async db=>{
  const who=await db.query(
   "SELECT current_user AS role,current_database() AS db,"+
   " current_setting('transaction_read_only') AS ro,session_user AS login,"+
   " current_setting('server_version_num')::int AS version,pg_is_in_recovery() AS replica,clock_timestamp() AS now");
  if(who.rowCount!==1||
     who.rows[0]?.role!=="phase5_fids_source_prod_20261107"||
     who.rows[0]?.db!=="neondb"||who.rows[0]?.ro!=="on"||
     who.rows[0]?.login!=="phase5_p5_source_login_20261108"||
     Number(who.rows[0]?.version)<160000||Number(who.rows[0]?.version)>=170000||who.rows[0]?.replica!==false)
   fail("POST_PRE_NOT_IN_ACTUAL_RESTRICTED_SOURCE_SESSION");
  const x=await db.query(P5_FUTURE_POST_ACTUAL_PRE_SQL,
   [p.manifestSha256,p.runDayIndex,p.airportIcao,p.flightInstanceId,p.reviewedFrameSha256]);
  const initial=Date.parse(sqlClock(who.rows[0].now));
  // Use the completed clock in this SAME restricted read-only transaction.
  // A retained source at query entry may have expired before the result.
  const completed=await db.query("SELECT clock_timestamp() AS now");
  if(completed.rowCount!==1)fail("POST_PRE_CLOCK_READ");
  const dbClockUtc=sqlClock(completed.rows[0]?.now),now=Date.parse(dbClockUtc);
  if(now<initial||now-initial>120000)fail("POST_PRE_CLOCK_DRIFT");
  if(!Array.isArray(x.rows)||x.rowCount!==x.rows.length)fail("POST_PRE_READ_SHAPE");
  const retained=x.rows.filter(row=>Date.parse(sqlClock(row.source_expires_at_utc))>now);
  return {pre:classifyP5PostPreRows(p,retained,bound),dbClockUtc};
 });
}
export async function auditP5FuturePostActualPriorPre(
 pool:Pick<Pool,"connect">,p:P5ReviewedFuturePostOneGet,
 boundSourceQueryDigests?:readonly string[]
):Promise<P5FuturePostActualPreReadback>{
 return (await readP5FuturePostActualPriorPreAndClock(pool,p,boundSourceQueryDigests)).pre;
}


/**
 * Restricted REST REVIEW worker only: binds the true GitHub run ID to an
 * independently signed static reviewed POST request. Review and reservation
 * MUST be different dedicated login/NOLOGIN roles. No provider GET here.
 */
type P5FuturePostReviewedCallFields=Pick<P5ReviewedFuturePostOneGet,
 "requestSha256"|"manifestSha256"|"postDispatchEarliestUtc"|"postDispatchHardLatestUtc"|"githubRunId"|
 "reviewedSourceRightsSha256"|"reviewedProviderPriceSha256"|"reviewedRequestContextSha256"|"reviewedCategoryBudgetSha256">;
type P5FuturePostReviewedCallResult={status:"ONE_REAL_GITHUB_FUTURE_POST_CALL_PREPARED_NO_GET";
 requestSha256:string;physicalReservations:0;providerCalls:0};
async function insertP5FuturePostV0083ReviewedCall(pool:Pick<Pool,"connect">,
 readReviewedCall:(actualDbClockUtc:string)=>{p:P5FuturePostReviewedCallFields;f:ReturnType<typeof verifyP5FuturePostPhysicalGeometry>}):Promise<P5FuturePostReviewedCallResult>{
 if(!pool||typeof pool.connect!=="function")
  fail("NO_INDEPENDENT_OTHER_REST_REVIEW_POOL");
 return withP5PostSerializableWrite(pool,async db=>{
  const session=await db.query(
   "SELECT current_database() AS db,current_user AS role,"+
   " current_setting('transaction_read_only') AS ro,"+
   " clock_timestamp() AS now");
  if(session.rowCount!==1||session.rows[0]?.db!=="neondb"||
     session.rows[0]?.role!=="phase5_other_rest_review_prod_20261108"||
     session.rows[0]?.ro!=="off")
   fail("OTHER_REST_REVIEW_ROLE_NOT_ISOLATED");
  const at=sqlClock(session.rows[0].now),now=Date.parse(at),{p,f}=readReviewedCall(at);
  if(now>f.end||now<f.start-90*60000)
   fail("REVIEW_NOT_IN_FUTURE_DISPATCH_ADMISSION_WINDOW");
  // REVIEW is INSERT-only; real Phase6 GO and seven REST budget are checked
  // by the independently privileged V0083 SECURITY DEFINER reserve call.
  // No extra SELECT grants, invented DB readback or escalation.
  const ins=await db.query(
   "INSERT INTO clean.phase5_other_rest_reviewed_call_v39("+
   "request_sha256,manifest_sha256,rest_category,source_query_digest,"+
   "planned_charge_day_utc,earliest_dispatch_utc,"+
   "hard_latest_dispatch_utc,github_run_id,rights_review_sha256,"+
   "provider_price_sha256,reviewed_request_context_sha256,"+
   "reviewed_category_budget_sha256,api_units_per_get)"+
   " VALUES($1,$2,'OUTCOME_REST_UNIT_BUDGET',NULL,"+
   "$3,$4,$5,$6,$7,$8,$9,$10,2)",
   [p.requestSha256,p.manifestSha256,f.chargeDateUtc,
    p.postDispatchEarliestUtc,p.postDispatchHardLatestUtc,p.githubRunId,
    p.reviewedSourceRightsSha256,p.reviewedProviderPriceSha256,
    p.reviewedRequestContextSha256,p.reviewedCategoryBudgetSha256]);
  if(ins.rowCount!==1)
   fail("V0083_IMMUTABLE_REVIEWED_CALL_NOT_INSERTED");
  // Duplicate attempts cannot replace this immutable reviewed-call primary
  // key. The shared transaction requires acknowledged COMMIT before returning;
  // the RESERVE function performs the next independent verification.
  return{
   status:"ONE_REAL_GITHUB_FUTURE_POST_CALL_PREPARED_NO_GET",
   requestSha256:p.requestSha256,physicalReservations:0,providerCalls:0
  };
 });
}

export async function prepareP5FuturePostV0083ReviewedCall(
 pool:Pick<Pool,"connect">,p:P5ReviewedFuturePostOneGet
):Promise<P5FuturePostReviewedCallResult>{
 const f=verifyP5FuturePostReviewedFrame(p);
 return insertP5FuturePostV0083ReviewedCall(pool,()=>({p,f}));
}

/** Staged detached review adapter, not wired into any production workflow.
 * Independently authenticated pins must come from the commissioned rights
 * and reviewer authority, not the wire. Reuse the exact existing INSERT-only
 * role and immutable physical key. No reserve, provider GET or settlement. */
type P5DetachedFuturePostV0083ReviewInput={
 route:P6ConditionalPhysicalPostRouteProjection;
 wire:{review:P6DetachedPhysicalPostReview;signatureBase64:string};
 pins:P6DetachedPhysicalPostReviewPins;reviewerPublicKeyPem:string;githubRunId:string;
};
async function readP5DetachedFuturePostV0083ReviewedCall(input:P5DetachedFuturePostV0083ReviewInput){
 if(!input||Object.keys(input).sort().join("|")!=="githubRunId|pins|reviewerPublicKeyPem|route|wire"||
    typeof input.githubRunId!=="string"||!G.test(input.githubRunId)||typeof input.reviewerPublicKeyPem!=="string")
  fail("DETACHED_REVIEWED_CALL_SCOPE");
 const {route,wire,pins,reviewerPublicKeyPem,githubRunId}=structuredClone(input);
 const {verifyP6DetachedPhysicalPostReview,p6DetachedPhysicalPostReviewPreimage}=await import("./phase6ConditionalPostRequestBinding_v39");
 return (actualDbClockUtc:string)=>{
  verifyP6DetachedPhysicalPostReview(route,wire,pins,reviewerPublicKeyPem,actualDbClockUtc);
  const f=verifyP5FuturePostPhysicalGeometry(route),r=wire.review;
  const p:P5FuturePostReviewedCallFields={requestSha256:route.requestSha256,manifestSha256:route.manifestSha256,
   postDispatchEarliestUtc:route.postDispatchEarliestUtc,postDispatchHardLatestUtc:route.postDispatchHardLatestUtc,githubRunId,
   reviewedSourceRightsSha256:r.reviewedSourceRightsSha256,reviewedProviderPriceSha256:r.reviewedProviderPriceSha256,
   reviewedCategoryBudgetSha256:r.reviewedCategoryBudgetSha256,
   reviewedRequestContextSha256:sha(JSON.stringify({schema:"v39.phase6.detached-v0083-reviewed-call-context.v1",
    requestSha256:route.requestSha256,detachedReviewSha256:createHash("sha256").update(p6DetachedPhysicalPostReviewPreimage(r)).digest("hex"),githubRunId}))};
  return {p,f,route,routeRetentionNotAfterUtc:r.routeRetentionNotAfterUtc};
 };
}

export async function prepareP5DetachedFuturePostV0083ReviewedCall(pool:Pick<Pool,"connect">,input:P5DetachedFuturePostV0083ReviewInput):Promise<P5FuturePostReviewedCallResult>{
 return insertP5FuturePostV0083ReviewedCall(pool,await readP5DetachedFuturePostV0083ReviewedCall(input));
}


/** Exact original reference for a subsequent independently authenticated
 * settlement role. In-process provenance is NOT a signature, settlement
 * approval, or permission to retain or read after the existing deadline. */
type P5DetachedCommittedCaptureScope=Readonly<{
 manifestSha256:string;requestSha256:string;githubRunId:string;reservationSha256:string;
 populationQueryId:string;responseSha256:string;normalizedMembers:number;routeRetentionNotAfterUtc:string;
}>;
const detachedCommittedCaptures=new WeakMap<object,P5DetachedCommittedCaptureScope>();
// The exact airport is transient physical geometry, not a durable research
// mapping. Keep it only within the captured capability's process.
const detachedCaptureAirports=new WeakMap<object,string>();
export function readP5DetachedCommittedCaptureScope(receipt:object){
 const scope=detachedCommittedCaptures.get(receipt);
 if(!scope)return fail("DETACHED_COMMITTED_CAPTURE_REQUIRED");
 return Object.freeze({...scope});
}

/** A separate read-only SOURCE connection can recheck the just-committed
 * POST for the independent settlement role. It does not access old PRE,
 * mint a new reservation, disclose provider bytes or establish a label.
 * A serialized/copied receipt cannot enter this in-process adapter.
 */
export async function readP5DetachedCaptureForSettlement(pool:Pick<Pool,"connect">,receipt:object){
 const s=readP5DetachedCommittedCaptureScope(receipt),airportIcao=detachedCaptureAirports.get(receipt);
 if(!airportIcao)return fail("DETACHED_COMMITTED_CAPTURE_REQUIRED");
 const observedDbClockUtc=await readP5DetachedPostOriginalMetadata(pool,{...s,airportIcao});
 return Object.freeze({status:"DETACHED_POST_ORIGINAL_READBACK_FOR_INDEPENDENT_SETTLEMENT" as const,
  observedDbClockUtc,normalizedMembers:s.normalizedMembers,providerCalls:0 as const,databaseWrites:0 as const,
  originalPreRead:false as const,actualPhysicalEventCertified:false as const,settlementCertified:false as const});
}

/** Staged lower-level detached execution adapter for a future commissioned
 * protected child. Caller must supply externally authenticated review pins
 * and the three dedicated ports. No scheduler, new paid authority, fallback
 * or caller-supplied GET. The existing V0083 ledger remains the replay fence. */
export async function runP5DetachedFuturePostCapture(
 ports:Readonly<{reviewer:Pick<Pool,"connect">;spender:Pick<Pool,"connect">;source:Pick<Pool,"connect">}>,
 input:P5DetachedFuturePostV0083ReviewInput
){
 if(!ports||[ports.reviewer,ports.spender,ports.source].some(p=>!p||typeof p.connect!=="function")||
    new Set([ports.reviewer,ports.spender,ports.source]).size!==3)
  return fail("DETACHED_DISTINCT_ROLE_PORTS_REQUIRED");
 const {reviewer,spender,source}=ports,exactInput=structuredClone(input);
 const read=await readP5DetachedFuturePostV0083ReviewedCall(exactInput);
 const before=await readP5DetachedSourceClock(source),{f}=read(before);
 if(Date.parse(before)<f.start||Date.parse(before)>f.end)
  return fail("ACTUAL_DB_CLOCK_OUTSIDE_REVIEWED_GET_WINDOW");
 await insertP5FuturePostV0083ReviewedCall(reviewer,read);
 const reservation=await reserveP5DetachedFuturePostV0083OnePhysicalGet(spender,exactInput);
 const original=await captureP5ReservedFuturePostOriginal(source,reservation);
 if(!original)return Object.freeze({
  status:"DETACHED_POST_RESERVED_OR_PROVIDER_UNOBSERVED_NO_REPLAY" as const,
  reservedApiUnits:2 as const,providerOriginalCommitted:false as const,
  actualPhysicalEventCertified:false as const,phase6DataCollectionComplete:false as const
 });
 const out=Object.freeze({
  status:"DETACHED_POST_ORIGINAL_COMMITTED_SETTLEMENT_REQUIRED_NO_REPLAY" as const,
  reservedApiUnits:2 as const,providerOriginalCommitted:true as const,
  normalizedMembers:original.persistedPopulationRows,
  actualPhysicalEventCertified:false as const,phase6DataCollectionComplete:false as const
 });
 const {routeRetentionNotAfterUtc}=requireDetachedCustody(reservation);
 detachedCommittedCaptures.set(out,Object.freeze({
  manifestSha256:reservation.manifestSha256,requestSha256:reservation.requestSha256,
  githubRunId:reservation.githubRunId,reservationSha256:reservation.reservationSha256,
  populationQueryId:original.populationQueryId,responseSha256:original.responseHash,
  normalizedMembers:original.persistedPopulationRows,routeRetentionNotAfterUtc
 }));
 detachedCaptureAirports.set(out,exactInput.route.airportIcao);
 return out;
}

export interface P5PostPreBatchScope{
 manifestSha256:string;runDayIndex:number;airportIcao:string;reviewedFrameSha256:string;
 candidates:readonly {flightInstanceId:string;expectedSelectedTNativeUtc:string;
  boundSourceQueryDigests:readonly string[]}[];
}
/** For an already authenticated private signed registry candidate page,
 * read the exact original POST PRE lineage for all flights in one session.
 * No raw provider body transfer, no external approval, no POST request or
 * mutation. Each flight with zero usable PRE is ordinary missingness. */
export async function auditP5FuturePostActualPriorPreBatch(pool:Pick<Pool,"connect">,scope:P5PostPreBatchScope){
 if(!scope||!H.test(scope.manifestSha256??"")||!H.test(scope.reviewedFrameSha256??"")||
    !Number.isSafeInteger(scope.runDayIndex)||scope.runDayIndex<1||scope.runDayIndex>31||
    !ICAO.test(scope.airportIcao??"")||!Array.isArray(scope.candidates)||
    scope.candidates.length<1||scope.candidates.length>384||typeof pool?.connect!=="function")fail("INVALID_POST_PRE_BATCH_SCOPE");
 const ids=new Set<string>();
 for(const p of scope.candidates){
  if(!p||!/^[-A-Za-z0-9_.:|]{5,200}$/.test(p.flightInstanceId??"")||ids.has(p.flightInstanceId)||
     !Array.isArray(p.boundSourceQueryDigests)||p.boundSourceQueryDigests.length<1||p.boundSourceQueryDigests.length>96||
     new Set(p.boundSourceQueryDigests).size!==p.boundSourceQueryDigests.length||
     p.boundSourceQueryDigests.some((x:unknown)=>typeof x!=="string"||!H.test(x)))fail("UNBOUND_OR_DUPLICATE_POST_PRE_BATCH_CANDIDATE");
  utc(p.expectedSelectedTNativeUtc);ids.add(p.flightInstanceId);
 }
 return readP5ActualPostPre(pool,true,async db=>{
  const who=await db.query("SELECT current_user AS role,session_user AS login,current_database() AS db,"+
   "current_setting('transaction_read_only') AS ro,current_setting('server_version_num')::integer AS version,"+
   "pg_is_in_recovery() AS replica,clock_timestamp() AS now");
  const row=who.rows[0];
  if(who.rowCount!==1||row?.role!=="phase5_fids_source_prod_20261107"||
    row.login!=="phase5_p5_source_login_20261108"||row.db!=="neondb"||row.ro!=="on"||
    Number(row.version)<160000||Number(row.version)>=170000||row.replica!==false)
   fail("POST_BATCH_NOT_REAL_RESTRICTED_READONLY_SOURCE_SESSION");
  const clock=sqlClock(row.now),now=Date.parse(clock),limit=scope.candidates.length*6+1;
  const q=await db.query(P5_FUTURE_POST_ACTUAL_PRE_BATCH_SQL,[scope.manifestSha256,scope.runDayIndex,
   scope.airportIcao,[...ids],scope.reviewedFrameSha256,limit]);
  if(!Array.isArray(q.rows)||q.rowCount!==q.rows.length||q.rows.length>=limit)fail("POST_PRE_BATCH_UNBOUNDED_ROWS");
  const by=new Map<string,Record<string,any>[]>();
  for(const x of q.rows){
   const id=String(x.flight_instance_id);
   if(!ids.has(id))fail("POST_PRE_BATCH_CROSS_FLIGHT_ROW");
   const a=by.get(id)??[];a.push(x);by.set(id,a);
  }
  // Match the single-child and conditional readers: evaluate eligibility
  // using the completed restricted DB clock, not the earlier snapshot clock.
  // A peer expiring while the batch is read does not block live peers.
  const end=await db.query("SELECT clock_timestamp() AS now");
  const completed=sqlClock(end.rows[0]?.now);
  if(end.rowCount!==1||Date.parse(completed)<now||Date.parse(completed)-now>120000)fail("POST_PRE_BATCH_CLOCK_DRIFT");
  const completedMs=Date.parse(completed);
  const decisions=scope.candidates.map(p=>{
   // No fresh use of an expired original even when the retention job has
   // not yet run. Do not infer longer rights from still-present metadata.
   const retained=(by.get(p.flightInstanceId)??[]).filter(x=>Date.parse(sqlClock(x.source_expires_at_utc))>completedMs);
   try{
    const pre=classifyP5PostPreRows({...p,manifestSha256:scope.manifestSha256,runDayIndex:scope.runDayIndex},
      retained,new Set(p.boundSourceQueryDigests));
    const validBoundRows=retained.filter(x=>pre.actualSourcePREReferenceIds.includes(String(x.snapshot_id))&&
      p.boundSourceQueryDigests.includes(String(x.query_digest)));
    if(!validBoundRows.length)fail("BATCH_VALID_BOUND_PRE_RETENTION_UNKNOWN");
    const boundPreRetentionNotAfterUtc=new Date(Math.max(...validBoundRows.map(x=>Date.parse(sqlClock(x.source_expires_at_utc))))).toISOString();
    return {flightInstanceId:p.flightInstanceId,status:"VALID_ACTUAL_PRE_FOR_POST_REVIEW" as const,pre,boundPreRetentionNotAfterUtc};
   }catch(e){
    const s=e instanceof Error?e.message:"";
    if(s=== "REFUSED_P5_FUTURE_POST_V0083_NO_VALID_NATIVE_T_SOURCE_PRE_FOR_THIS_POST"||
      s==="REFUSED_P5_FUTURE_POST_V0083_NO_VALID_PRE_FROM_EXACT_SIGNED_SOURCE_REGISTRY"||
      s==="REFUSED_P5_FUTURE_POST_V0083_DUPLICATED_SOURCE_PRE_SAME_FLIGHT_HORIZON"||
      s==="REFUSED_P5_FUTURE_POST_V0083_AMBIGUOUS_PRE_SOURCE_QUERY_PROVENANCE")
     return {flightInstanceId:p.flightInstanceId,status:"POST_PRE_UNAVAILABLE_OR_AMBIGUOUS" as const,reason:s};
    throw e;
   }
  });
  const eligible=decisions.filter(d=>d.status==="VALID_ACTUAL_PRE_FOR_POST_REVIEW").length;
  const out={status:"ACTUAL_SOURCE_BOUND_PRE_BATCH_FOR_POST_REVIEW_NO_GO",runDayIndex:scope.runDayIndex,
   observedDbClockUtc:clock,completedDbClockUtc:completed,candidateCount:decisions.length,
   eligibleCount:eligible,unavailableCount:decisions.length-eligible,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
  return Object.freeze(Object.defineProperty(out,"privateDecisions",{value:Object.freeze(decisions),enumerable:false})) as typeof out&
   {readonly privateDecisions:readonly (typeof decisions)[number][]};
 });
}

/** Separate conditional T6 planning read. Never use native physical POST
 * eligibility as conditional authority. Only retained T6 SOURCE metadata
 * is read; T24 raw contents are NOT required or resurrected. The independent
 * T24 receipt, Packet B anchor, separate POST issuer and rights review still
 * must be verified before any POST packet can be signed or paid. */
export interface P5ConditionalPostT6BatchScope {
 manifestSha256:string;runDayIndex:number;airportIcao:string;reviewedFrameSha256:string;
 queryDigestSha256:string;rightsSha256:string;protocolSha256:string;
 releaseSha256:string;providerContractSha256:string;slot:string;
 serviceWindowStartUtc:string;serviceWindowEndUtc:string;cohortStartUtc:string;
 candidates:readonly {flightInstanceId:string;expectedSelectedTNativeUtc:string;
  expectedPacketSha256:string;boundSourceQueryDigests:readonly string[]}[];
}
export const P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL=
 "SELECT s.flight_instance_id,s.id::text AS snapshot_id,s.horizon,q.query_digest,"+
 " s.created_at,s.prediction_cutoff_utc,s.selected_t_milestone_utc,s.fids_response_hash,s.config_hash,s.selected_t_version,"+
 " r.available_at AS original_available_at,b.population_query_id::text AS population_query_id,"+
 " b.source_expires_at_utc,b.response_hash AS binding_response_hash,"+
 " fp.available_at AS member_available_at,fp.dep_scheduled_utc AS reported_departure_utc"+
 " FROM clean.flight_snapshots s"+
 " JOIN clean.phase5_fids_original_binding_v39 b ON b.population_query_id::text=s.population_query_id"+
 " JOIN clean.phase5_fids_allowed_query_v39 q ON q.query_digest=b.query_digest AND q.manifest_sha256=b.manifest_sha256"+
 " JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash"+
 " JOIN clean.flight_population fp ON fp.population_query_id=b.population_query_id"+
 " AND fp.population_member_id=s.population_member_id AND fp.canonical_flight_instance_id=s.flight_instance_id"+
 " WHERE q.manifest_sha256=$1 AND q.run_day_index=$2 AND q.airport_icao=$3"+
 " AND s.flight_instance_id=ANY($4::text[]) AND s.frame_hash=$5 AND q.query_digest=$6"+
 " AND q.rights_review_sha256=$7 AND b.rights_review_sha256=$7"+
 " AND r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,protocolSha256}'=$8"+
 " AND q.reviewed_release_sha256=$9 AND q.provider_contract_sha256=$10 AND q.slot_id=$11"+
 " AND q.service_window_start_utc=$12::timestamptz AND q.service_window_end_utc=$13::timestamptz"+
 " AND r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,cohortStartUtc}'=$14"+
 " AND q.state='ACTIVE' AND q.horizon='T-6h' AND s.horizon='T-6h' AND s.prediction_state='PRE_DEPARTURE'"+
 " AND s.flight_instance_id ~ '^leg:g5a:[a-f0-9]{64}$'"+
 " AND fp.scope_classification='unknown' AND fp.codeshare_resolution_status='g5a_conditional_operator_composite_no_native_id'"+
 " AND fp.source_airport_icao=q.airport_icao AND fp.dep_airport_icao=q.airport_icao"+
 " AND fp.arr_airport_icao ~ '^[A-Z]{4}$' AND fp.arr_airport_icao<>q.airport_icao"+
 " AND fp.flight_number ~ '^[A-Z0-9]{2}[0-9]{1,4}$'"+
 " AND fp.population_role='requested_airport_primary' AND fp.source_type='fids' AND fp.query_direction='Departure'"+
 " AND r.source_airport_icao=q.airport_icao AND r.query_direction='Departure'"+
 " AND r.raw_payload->>'phase5PopulationIdentityVersion'='P5_CANONICAL_SHA256_V1'"+
 " AND (r.raw_payload->'fidsRequestContract') @> '{\"schema\":\"v39.fids-request-frame.application-intent.v1\",\"endpointKind\":\"airport_local_fids\",\"direction\":\"Departure\",\"withLeg\":true,\"withCargo\":false,\"withPrivate\":false,\"withCancelled\":true,\"withCodeshared\":true,\"withLocation\":false}'::jsonb"+
 " AND r.raw_payload#>>'{fidsRequestContract,airportIcao}'=q.airport_icao"+
 " AND r.raw_payload#>>'{fidsRequestContract,openapiSha256}'=q.provider_contract_sha256"+
 " AND fp.response_hash=b.response_hash AND s.fids_response_hash=b.response_hash"+
 " AND fp.provider_content_expired_at_utc IS NULL AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL"+
 " AND b.source_expires_at_utc>transaction_timestamp()"+
 " ORDER BY s.flight_instance_id,s.id LIMIT $15";
const conditionalPostId=(x:unknown):x is string=>typeof x==="string"&&/^leg:g5a:[a-f0-9]{64}$/.test(x);
const conditionalPostHash=(x:unknown):x is string=>typeof x==="string"&&H.test(x);
const conditionalPostUuid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
function conditionalDbClock(x:unknown){
 if(x instanceof Date){if(!Number.isFinite(x.getTime()))fail("CONDITIONAL_POST_DB_CLOCK");return x.getTime();}
 if(typeof x!=="string")fail("CONDITIONAL_POST_DB_CLOCK");
 return Date.parse(utc(x));
}
export async function auditP5ConditionalPostActualT6Batch(pool:Pick<Pool,"connect">,scope:P5ConditionalPostT6BatchScope,mode:"PLANNING_BEFORE_W"|"SETTLEMENT_AFTER_FROZEN_W"="PLANNING_BEFORE_W"){
 if(!["PLANNING_BEFORE_W","SETTLEMENT_AFTER_FROZEN_W"].includes(mode))fail("CONDITIONAL_POST_READ_MODE");
 if(!scope||![scope.manifestSha256,scope.reviewedFrameSha256,scope.queryDigestSha256,
  scope.rightsSha256,scope.protocolSha256,scope.releaseSha256,scope.providerContractSha256].every(conditionalPostHash)||
  !Number.isSafeInteger(scope.runDayIndex)||scope.runDayIndex<1||scope.runDayIndex>31||
  typeof scope.airportIcao!=="string"||!ICAO.test(scope.airportIcao)||
  !["HUB","MID_A","MID_B","REGIONAL"].includes(scope.slot)||
  !Array.isArray(scope.candidates)||scope.candidates.length<1||scope.candidates.length>384||typeof pool?.connect!=="function")
  fail("CONDITIONAL_POST_T6_SCOPE");
 const start=Date.parse(utc(scope.serviceWindowStartUtc)),end=Date.parse(utc(scope.serviceWindowEndUtc)),cohort=Date.parse(utc(scope.cohortStartUtc));
 if(start>=end||cohort>start||end>cohort+21600000)fail("CONDITIONAL_POST_T6_GEOMETRY");
 const ids=new Set<string>();
 for(const p of scope.candidates){
  if(!p||!conditionalPostId(p.flightInstanceId)||ids.has(p.flightInstanceId)||
   !conditionalPostHash(p.expectedPacketSha256)||!Array.isArray(p.boundSourceQueryDigests)||
   p.boundSourceQueryDigests.length!==1||p.boundSourceQueryDigests[0]!==scope.queryDigestSha256)
   fail("CONDITIONAL_POST_T6_CANDIDATE");
  const T=Date.parse(utc(p.expectedSelectedTNativeUtc));if(T<start||T>=end)fail("CONDITIONAL_POST_T6_GEOMETRY");
  ids.add(p.flightInstanceId);
 }
 return readP5ActualPostPre(pool,true,async c=>{
  const who=await c.query("SELECT current_user AS role,session_user AS login,current_database() AS db,"+
   "current_setting('transaction_read_only') AS ro,current_setting('server_version_num')::integer AS version,"+
   "pg_is_in_recovery() AS replica,clock_timestamp() AS now");
  const w=who.rows[0];
  if(who.rowCount!==1||w?.role!=="phase5_fids_source_prod_20261107"||
   w.login!=="phase5_p5_source_login_20261108"||w.db!=="neondb"||w.ro!=="on"||
   Number(w.version)<160000||Number(w.version)>=170000||w.replica!==false)
   fail("CONDITIONAL_POST_T6_RESTRICTED_SOURCE_SESSION");
  const now=conditionalDbClock(w.now),limit=scope.candidates.length*2+1;
  const q=await c.query(P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL,[scope.manifestSha256,scope.runDayIndex,
   scope.airportIcao,[...ids],scope.reviewedFrameSha256,scope.queryDigestSha256,scope.rightsSha256,
   scope.protocolSha256,scope.releaseSha256,scope.providerContractSha256,scope.slot,
   scope.serviceWindowStartUtc,scope.serviceWindowEndUtc,scope.cohortStartUtc,limit]);
  if(!Array.isArray(q.rows)||q.rowCount!==q.rows.length||q.rows.length>=limit)fail("CONDITIONAL_POST_T6_UNBOUNDED_ROWS");
  const by=new Map<string,Record<string,any>[]>();
  for(const x of q.rows){
   if(!conditionalPostId(x.flight_instance_id)||!ids.has(x.flight_instance_id))fail("CONDITIONAL_POST_T6_CROSS_FLIGHT");
   const a=by.get(x.flight_instance_id)??[];a.push(x);by.set(x.flight_instance_id,a);
  }
  const observed=await c.query("SELECT clock_timestamp() AS now"),completed=conditionalDbClock(observed.rows[0]?.now);
  if(observed.rowCount!==1||completed<now||completed-now>120000)fail("CONDITIONAL_POST_T6_CLOCK_DRIFT");
  const decisions=scope.candidates.map(p=>{
   const a=by.get(p.flightInstanceId)??[],T=Date.parse(p.expectedSelectedTNativeUtc),W=T+7200000;
   const unavailable=(reason:string)=>Object.freeze({flightInstanceId:p.flightInstanceId,status:"CONDITIONAL_T6_UNAVAILABLE_OR_AMBIGUOUS" as const,reason});
   if(a.length!==1)return unavailable(a.length?"DUPLICATE_T6":"NO_ACTUAL_RETAINED_T6");
   const x=a[0];
   if(typeof x.snapshot_id!=="string"||! /^[1-9][0-9]{0,17}$/.test(x.snapshot_id)||
    x.horizon!=="T-6h"||x.query_digest!==scope.queryDigestSha256||!conditionalPostHash(x.fids_response_hash)||
    x.fids_response_hash!==x.binding_response_hash||!conditionalPostUuid(x.population_query_id)||
    !conditionalPostHash(x.config_hash)||typeof x.selected_t_version!=="string"||x.selected_t_version.length<10||x.selected_t_version.length>512)
    return unavailable("T6_SOURCE_BINDING");
   const native=conditionalDbClock(x.selected_t_milestone_utc),cutoff=conditionalDbClock(x.prediction_cutoff_utc),
    issued=conditionalDbClock(x.created_at),available=conditionalDbClock(x.original_available_at),
    member=conditionalDbClock(x.member_available_at),expiry=conditionalDbClock(x.source_expires_at_utc),
    reported=conditionalDbClock(x.reported_departure_utc);
   if(native!==T||cutoff!==T-21600000||available>member||member>issued||issued>=cutoff||issued>now||
    reported<start||reported>=end||issued>=expiry||expiry<=completed||expiry<=W||(mode==="PLANNING_BEFORE_W"?completed>=W:completed<W))
    return unavailable("T6_CLOCK_RETENTION_OR_WATERMARK");
   return Object.freeze({flightInstanceId:p.flightInstanceId,status:"ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW" as const,
    snapshotId:x.snapshot_id,queryDigestSha256:scope.queryDigestSha256,expectedSignedPacketSha256:p.expectedPacketSha256,
    originalPopulationQueryId:x.population_query_id,originalSourceResponseSha256:x.fids_response_hash,
    configSha256:x.config_hash as string,selectedTVersion:x.selected_t_version as string,
    originalSourceAvailableAtUtc:new Date(available).toISOString(),preIssuedAtUtc:new Date(issued).toISOString(),
    selectedScheduledDepartureUtc:new Date(T).toISOString(),reportedScheduledDepartureUtc:new Date(reported).toISOString(),
    predictionCutoffUtc:new Date(cutoff).toISOString(),sourceExpiresAtUtc:new Date(expiry).toISOString(),
    assessmentWatermarkUtc:new Date(W).toISOString()});
  });
  const eligible=decisions.filter(x=>x.status==="ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW").length;
  const out={status:"ACTUAL_CONDITIONAL_T6_POST_CANDIDATE_BATCH_NO_GO",runDayIndex:scope.runDayIndex,
   observedDbClockUtc:new Date(now).toISOString(),completedDbClockUtc:new Date(completed).toISOString(),
   candidateCount:decisions.length,eligibleCount:eligible,unavailableCount:decisions.length-eligible,
   independentT24WitnessVerified:false,packetBAnchorVerified:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
  return Object.freeze(Object.defineProperty(out,"privateDecisions",{value:Object.freeze(decisions),enumerable:false})) as typeof out&
    {readonly privateDecisions:readonly (typeof decisions)[number][]};
 });
}
