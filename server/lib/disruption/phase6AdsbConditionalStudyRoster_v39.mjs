// I244/T241 — actual original-bound conditional study-aircraft roster.
// This is a separately classified observation target, NOT native physical
// identity, PRE admission, POST actuals or a validated ETA. No paid GET.
// The existing restricted SOURCE login is reused only in a READ ONLY session.
// The caller still needs authenticated ADS-B scope, scoped writer and rights.
import {createHash} from "node:crypto";
import {verifyCanonicalFidsEnvelopeV39} from "./fidsEnvelopeCanonical_v39.ts";
import {verifyStoredDecodedFidsBodyV39} from "./phase4Gate5DecodedFidsReadback_v39.ts";
import {inspectP5ConditionalRoute,p5ConditionalPositiveOperator,p5ConditionalPositiveServiceCounts,p5ConditionalProviderIdAbsent,p5ConditionalServiceRouteKey,p5ConditionalStage14Id,p5ExplicitProviderUtcInstant} from "./phase5ConditionalServiceIdentity_v39.ts";

const SHA=/^[a-f0-9]{64}$/,UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,HEX=/^[a-f0-9]{6}$/,ICAO=/^[A-Z]{4}$/;
const hash=x=>typeof x==="string"&&SHA.test(x);
const time=x=>x instanceof Date?x.getTime():typeof x==="string"?Date.parse(x):NaN;
const iso=x=>new Date(x).toISOString();
const call=x=>typeof x==="string"&&/^[A-Za-z0-9 -]{2,20}$/.test(x)&&x.trim().length>=2?x.trim().toUpperCase():null;
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const deny=()=>{throw Error("ADSB_CONDITIONAL_ORIGINAL_ROSTER_HOLD");};
const TIER="CONDITIONAL_QUERY_FILTERED_SERVICE";
function scopeOk(s,now){
 return s&&s.independentlyVerified===true&&s.odblAndFidsUseRightsVerified===true&&s.liveSourceAccessVerified===true&&
  s.stopClear===true&&s.allowConditionalServiceCandidateTracking===true&&
  hash(s.manifestSha256)&&hash(s.reviewSha256)&&hash(s.fidsRightsReviewSha256)&&hash(s.conditionalProtocolSha256)&&
  Number.isFinite(now)&&time(s.validFromUtc)<=now&&now<time(s.validUntilUtc)&&
  Array.isArray(s.areas)&&s.areas.length>=1&&s.areas.length<=4&&
  new Set(s.areas.map(a=>a.areaId)).size===s.areas.length&&
  s.areas.every(a=>typeof a.areaId==="string"&&/^[A-Z0-9_-]{1,32}$/.test(a.areaId)&&ICAO.test(a.airportIcao));
}
/** Compile one exact, live V0079 original. All source fields must originate
 * in the joined DB read, never an arbitrary list of flight numbers.
 * No PRE snapshot required; missed PRE rows stay in the study denominator. */
export function compileAdsbConditionalOriginalRosterV39(scope,original,members,nowUtc){
 const now=time(nowUtc);
 if(!scopeOk(scope,now)||!original||!UUID.test(original.population_query_id??"")||
  original.manifest_sha256!==scope.manifestSha256||
  original.state!=="ACTIVE"||typeof original.github_run_id!=="string"||original.github_run_id!==original.attempt_run_id||
  !hash(original.response_hash)||original.fids_response_hash!==original.response_hash||
  !hash(original.decoded_original_body_sha256)||original.rights_review_sha256!==scope.fidsRightsReviewSha256||
  original.bound_rights!==scope.fidsRightsReviewSha256||!ICAO.test(original.airport_icao??"")||
  !["T-24h","T-6h","T-90m"].includes(original.horizon)||
  !Number.isSafeInteger(original.normalized_members_count)||original.normalized_members_count<0||original.normalized_members_count>2500||
  !Array.isArray(members)||members.length!==original.normalized_members_count||
  original.raw_expired_at_utc!==null)deny();
 const at=time(original.source_available),bound=time(original.bound_at_utc),expiry=time(original.source_expires_at_utc),persisted=time(original.raw_persisted_at_utc),start=time(original.service_window_start_utc),end=time(original.service_window_end_utc);
 if(![at,bound,expiry,persisted,start,end].every(Number.isFinite)||persisted>at||at>bound||bound>now||now>=expiry||
  now-persisted>=86400000||expiry>persisted+86400000||start>=end)deny();
 const raw=original.raw_payload,q=raw?.fidsRequestContract,marker=q?.phase5ConditionalService;
 if(verifyCanonicalFidsEnvelopeV39(raw)!=="verified"||
  verifyStoredDecodedFidsBodyV39({payload:raw,persisted_response_hash:original.response_hash})!=="verified"||
  raw.originalDecodedEntityBodyEvidence.bodySha256!==original.decoded_original_body_sha256||
  q.schema!=="v39.fids-request-frame.application-intent.v1"||q.direction!=="Departure"||q.endpointKind!=="airport_local_fids"||
  q.airportIcao!==original.airport_icao||q.withLeg!==true||q.withCargo!==false||q.withPrivate!==false||
  q.withCancelled!==true||q.withCodeshared!==true||q.withLocation!==false||
  marker?.protocolSha256!==scope.conditionalProtocolSha256||typeof marker.cohortStartUtc!=="string"||
  !Number.isFinite(time(marker.cohortStartUtc))||iso(time(marker.cohortStartUtc))!==marker.cohortStartUtc||
  time(marker.cohortStartUtc)>start||end>time(marker.cohortStartUtc)+6*3600000||
  !Array.isArray(raw.departures)||raw.departures.length>2500)deny();
 const by=new Map(),memberIds=new Set();
 for(const m of members){
  if(m.population_query_id!==original.population_query_id||m.response_hash!==original.response_hash||
   m.provider_content_expired_at_utc!==null||typeof m.population_member_id!=="string"||!m.population_member_id||memberIds.has(m.population_member_id))deny();
  memberIds.add(m.population_member_id);
  // The only acceptable identity match is unique. Avoid repeatedly copying
  // arrays of duplicate identities from the full original; an ambiguous
  // identity remains ambiguous for the entire immutable snapshot.
  const k=m.analytic_identity_id;by.set(k,by.has(k)?null:m);
 }
 const frequencies=p5ConditionalPositiveServiceCounts(raw.departures,original.airport_icao);
 const roster=[],counts={rawDepartures:raw.departures.length,normalizedMembers:members.length,conditionalMembers:members.filter(m=>m.codeshare_resolution_status==="g5a_conditional_operator_composite_no_native_id").length,positiveUnambiguousConditionalMatches:0,missingAircraftAssignment:0,conflictingOrMissingMember:0,outsideObservationWindow:0,targets:0};
 for(const f of raw.departures){
  if(!p5ConditionalPositiveOperator(f)||!p5ConditionalProviderIdAbsent(f)||f.isCargo===true||f.isPrivate===true||f.isGeneralAviation===true||f.isCharter===true||
   (f.isCargo===false&&f.isPrivate===false&&f.isCharter===false))continue;
  const route=inspectP5ConditionalRoute(f,original.airport_icao);
  if(route.status!=="ok"||frequencies.get(p5ConditionalServiceRouteKey(route.route))!==1)continue;
  const dep=p5ExplicitProviderUtcInstant(f.departure?.scheduledTime?.utc);
  if(!Number.isFinite(dep)||dep<start||dep>=end)continue;
  const k=p5ConditionalStage14Id(route.route,marker.cohortStartUtc),m=by.get(k);
  if(!m||m.canonical_flight_instance_id!==k||m.codeshare_resolution_status!=="g5a_conditional_operator_composite_no_native_id"||
   m.scope_classification!=="unknown"||m.source_type!=="fids"||m.query_direction!=="Departure"||m.population_role!=="requested_airport_primary"||
   m.source_airport_icao!==route.route.origin||m.dep_airport_icao!==route.route.origin||m.arr_airport_icao!==route.route.destination||
   m.flight_number!==route.route.carrier+route.route.number||time(m.dep_scheduled_utc)!==dep||
   !Number.isFinite(time(m.available_at))||time(m.available_at)<at||time(m.available_at)>now){counts.conflictingOrMissingMember++;continue;}
  counts.positiveUnambiguousConditionalMatches++;
  const hex=typeof f.aircraft?.modeS==="string"?f.aircraft.modeS.trim().toLowerCase():"",callsign=call(f.callSign);
  if(!HEX.test(hex)||!callsign||call(m.call_sign)!==callsign){counts.missingAircraftAssignment++;continue;}
  // Tracking interval, not a certified gate/runway event. The original is
  // never extended beyond its existing custody expiry. Missing arrival
  // schedule gives an explicitly bounded eight-hour observation window.
  const scheduledArrival=p5ExplicitProviderUtcInstant(f.arrival?.scheduledTime?.utc);
  const from=Math.max(bound,time(m.available_at),dep-45*60000,time(scope.validFromUtc));
  const to=Math.min(expiry,persisted+86400000,time(scope.validUntilUtc),
    Number.isFinite(scheduledArrival)&&scheduledArrival>dep?scheduledArrival+2*3600000:dep+8*3600000);
  if(!(from<=now&&now<to)){counts.outsideObservationWindow++;continue;}
  const evidence=digest(["ADSB_CONDITIONAL_ORIGINAL_ASSIGNMENT_V1",scope.manifestSha256,original.population_query_id,original.response_hash,
   original.decoded_original_body_sha256,m.population_member_id,k,hex,callsign,iso(Math.max(bound,time(m.available_at)))]);
  for(const a of scope.areas.filter(a=>a.airportIcao===route.route.origin||a.airportIcao===route.route.destination)){
   roster.push({manifestSha256:scope.manifestSha256,areaId:a.areaId,flightInstanceId:k,populationQueryId:original.population_query_id,
    originalResponseSha256:original.response_hash,identityReviewSha256:evidence,assignmentEvidenceTier:TIER,
    originalConditionalAssignmentBound:true,independentOperatingLegAndAircraftLink:false,aircraftSwapOrConflict:false,
    icao24Hex:hex,callsign,assignmentAvailableAtUtc:iso(Math.max(bound,time(m.available_at))),
    observeFromUtc:iso(from),observeUntilUtc:iso(to),sourceExpiresAtUtc:iso(Math.min(expiry,persisted+86400000))});
  }
 }
 counts.targets=roster.length;
 return Object.freeze(Object.defineProperty({status:"ADSB_CONDITIONAL_ORIGINAL_ROSTER_CANDIDATES",counts,nativePhysicalIdentityCertified:false,actualMovementOrEtaCertified:false,providerCalls:0,databaseWrites:0},"privateRoster",{value:Object.freeze(roster),enumerable:false}));
}
// An original partition starting more than 45 minutes after the authenticated
// initial read clock cannot have a poll-eligible member at that clock. Do not
// consume bounded hydration capacity on those future originals; a later tick
// reselects them normally. The member and final-clock checks remain mandatory.
const META_SQL="SELECT q.query_digest,b.population_query_id::text FROM clean.phase5_fids_allowed_query_v39 q JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest) JOIN clean.phase5_fids_original_binding_v39 b ON b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest AND b.reservation_sha256=a.reservation_sha256 JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash WHERE q.manifest_sha256=$1 AND q.rights_review_sha256=$2 AND b.rights_review_sha256=$2 AND q.airport_icao=ANY($3::text[]) AND q.state='ACTIVE' AND q.github_run_id=a.github_run_id AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL AND b.source_expires_at_utc>clock_timestamp() AND r.raw_persisted_at_utc>clock_timestamp()-interval '24 hours' AND r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,protocolSha256}'=$4 AND q.service_window_start_utc <= $5::timestamptz + interval '45 minutes' ORDER BY b.bound_at_utc,b.population_query_id LIMIT 193";
const ORIGINAL_SQL="SELECT q.manifest_sha256,q.state,q.horizon,q.airport_icao,q.github_run_id::text,a.github_run_id::text attempt_run_id,q.rights_review_sha256,q.service_window_start_utc,q.service_window_end_utc,b.population_query_id::text,b.response_hash,b.decoded_original_body_sha256,b.rights_review_sha256 bound_rights,b.source_expires_at_utc,b.normalized_members_count,b.bound_at_utc,r.available_at source_available,r.response_hash fids_response_hash,r.raw_expired_at_utc,r.raw_persisted_at_utc,r.raw_payload FROM clean.phase5_fids_allowed_query_v39 q JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest) JOIN clean.phase5_fids_original_binding_v39 b ON b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest AND b.reservation_sha256=a.reservation_sha256 JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash WHERE q.manifest_sha256=$1 AND q.query_digest=$2 AND b.population_query_id=$3::uuid AND q.state='ACTIVE' AND q.rights_review_sha256=$4 AND b.rights_review_sha256=$4 AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL AND b.source_expires_at_utc>clock_timestamp() AND r.raw_persisted_at_utc>clock_timestamp()-interval '24 hours' LIMIT 2";
const MEMBER_SQL="SELECT population_query_id::text,analytic_identity_id,canonical_flight_instance_id,source_airport_icao,dep_airport_icao,arr_airport_icao,population_role,scope_classification,codeshare_resolution_status,source_type,response_hash,provider_content_expired_at_utc,available_at,dep_scheduled_utc,population_member_id,flight_number,query_direction,call_sign FROM clean.flight_population WHERE population_query_id=$1::uuid ORDER BY analytic_identity_id,available_at,id LIMIT 2501";
// Keep each original's bounded member read inside the same read-only snapshot
// and materialize both results before reading the database clock. This
// reduces three round trips per original to one without changing its
// identity/rights/expiry checks or fetching a bulk unbounded payload set.
const COMBINED_ORIGINAL_SQL="WITH original AS MATERIALIZED ("+ORIGINAL_SQL+"), combined AS MATERIALIZED (SELECT o.*, (SELECT coalesce(jsonb_agg(m),'[]'::jsonb) FROM ("+MEMBER_SQL.replace("$1::uuid","$3::uuid")+") m) members FROM original o) SELECT combined.*,clock_timestamp() read_at FROM combined";
/** Real scoped read adapter; accepts the existing Stage28 source-role pool.
 * SQL is fixed, parameters bound; no default credentials/owner login. */
export async function readAdsbConditionalStudyRosterV39(pool,scope){
 const c=await pool.connect();let closed=false;
 try{
  await c.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='15s'");
  await c.query("SET LOCAL lock_timeout='2000ms'");
  const g=(await c.query("SELECT session_user::text login,current_user::text actor,current_database() db,current_setting('server_version_num')::int version,current_setting('transaction_read_only') ro,NOT pg_is_in_recovery() primary,clock_timestamp() at")).rows;
  if(g.length!==1||g[0].login!=="phase5_p5_source_login_20261108"||g[0].actor!=="phase5_fids_source_prod_20261107"||
   g[0].db!=="neondb"||g[0].version<160000||g[0].version>=170000||g[0].ro!=="on"||g[0].primary!==true||!scopeOk(scope,time(g[0].at)))deny();
  const ids=(await c.query(META_SQL,[scope.manifestSha256,scope.fidsRightsReviewSha256,[...new Set(scope.areas.map(a=>a.airportIcao))],scope.conditionalProtocolSha256,new Date(time(g[0].at)).toISOString()])).rows;
  if(!Array.isArray(ids)||ids.length>192||ids.some(x=>!hash(x?.query_digest)||!UUID.test(x?.population_query_id??""))||
   new Set(ids.map(x=>x.population_query_id)).size!==ids.length||new Set(ids.map(x=>x.query_digest)).size!==ids.length)deny();
  // Every subsequent observation must be monotonic on this exact
  // restricted primary, including the final whole-roster clock.
  let observed=time(g[0].at);
  const all=[],counts={liveOriginals:ids.length,expiredDuringRead:0,conditionalMatches:0,missingAssignment:0,targetRows:0};
  for(const x of ids){
   const o=(await c.query(COMBINED_ORIGINAL_SQL,[scope.manifestSha256,x.query_digest,x.population_query_id,scope.fidsRightsReviewSha256])).rows;
   if(o.length===0){counts.expiredDuringRead++;continue;}
   if(o.length!==1||o[0].population_query_id!==x.population_query_id||!Array.isArray(o[0].members)||
    !Number.isFinite(time(o[0].read_at))||time(o[0].read_at)<observed)deny();
   observed=time(o[0].read_at);
   if(observed>=time(o[0].source_expires_at_utc)||observed-time(o[0].raw_persisted_at_utc)>=86400000){counts.expiredDuringRead++;continue;}
   const v=compileAdsbConditionalOriginalRosterV39(scope,o[0],o[0].members,iso(observed));
   counts.conditionalMatches+=v.counts.positiveUnambiguousConditionalMatches;
   counts.missingAssignment+=v.counts.missingAircraftAssignment;
   all.push(...v.privateRoster);
   if(all.length>20000)deny();
  }
  const z=(await c.query("SELECT clock_timestamp() at")).rows;
  if(z.length!==1||time(z[0].at)<observed||!scopeOk(scope,time(z[0].at)))deny();
  const fresh=all.filter(x=>time(x.observeFromUtc)<=time(z[0].at)&&time(z[0].at)<Math.min(time(x.observeUntilUtc),time(x.sourceExpiresAtUtc)));
  counts.targetRows=fresh.length;
  await c.query("ROLLBACK");closed=true;
  return Object.freeze(Object.defineProperty({status:"ADSB_CONDITIONAL_STUDY_ROSTER_READONLY",counts,nativePhysicalIdentityCertified:false,actualMovementOrEtaCertified:false,providerCalls:0,databaseWrites:0},"privateRoster",{value:Object.freeze(fresh),enumerable:false}));
 }catch{throw Error("ADSB_CONDITIONAL_STUDY_ROSTER_READ_HOLD");}
 finally{if(!closed)await c.query("ROLLBACK").catch(()=>{});c.release(true);}
}
