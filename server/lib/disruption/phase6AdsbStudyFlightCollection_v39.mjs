/**
 * Phase 6B prospective, free ADSB.lol study-cohort collection core.
 * Reuses the reviewed Gate05 position normalizer via the private adapter.
 * NO default credentials, scheduler, fetch, DB role or authority. The
 * protected caller must implement independently authenticated scope, durable
 * reservation, scoped write and separate readback ports. Do not import this
 * into an existing paid SOURCE worker or reinterpret a return as ETA proof.
 */
const SHA=/^[a-f0-9]{64}$/;
const HEX=/^[a-f0-9]{6}$/;
const UTC=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const SLOT=15*60*1000;
const MAX_BODY=8_000_000;
const MAX_DAILY=384; // conservative project ceiling, NOT a provider quota grant
const MAX_SCOPE_MS=32*24*60*60*1000;
const safe=(status,extra={})=>({status,...extra,paidProviderCalls:0,
 preWrites:0,actualEtaCertified:false,physicalOutcomeCertified:false});
const time=s=>typeof s==="string"&&UTC.test(s)&&Number.isFinite(Date.parse(s))&&
 new Date(s).toISOString()===s?Date.parse(s):NaN;
const within=(n,a,b)=>Number.isFinite(n)&&Number.isFinite(a)&&Number.isFinite(b)&&a<=n&&n<b;
const hash=s=>typeof s==="string"&&SHA.test(s);
const id=s=>typeof s==="string"&&s.length>=5&&s.length<=200;
const call=s=>typeof s==="string"&&/^[A-Z0-9 -]{2,20}$/.test(s)&&s.trim().length>=2?s.trim():null;
const hold=()=>{throw Error("ADSB_STUDY_SCOPE_OR_ROSTER_HOLD");};
function validateScope(scope,now){
 if(!scope||!hash(scope.manifestSha256)||!hash(scope.reviewSha256)||
  !within(now,time(scope.validFromUtc),time(scope.validUntilUtc))||
  time(scope.validUntilUtc)-time(scope.validFromUtc)>MAX_SCOPE_MS||
  !Number.isSafeInteger(scope.dailyMax)||scope.dailyMax<1||scope.dailyMax>MAX_DAILY||
  !Array.isArray(scope.areas)||!scope.areas.length||scope.areas.length>4)hold();
 const seen=new Set();
 for(const a of scope.areas){
  if(!a||!/^[A-Z0-9_-]{1,32}$/.test(a.areaId)||seen.has(a.areaId)||
   !Number.isFinite(a.lat)||Math.abs(a.lat)>90||!Number.isFinite(a.lon)||Math.abs(a.lon)>180||
   !Number.isFinite(a.radiusNm)||a.radiusNm<=0||a.radiusNm>250)hold();
  seen.add(a.areaId);
 }
}
function qualifiesAssignment(scope,r){
 // The conditional service tier has no native-provider physical identity.
 // Preserve the established independent path unchanged; never fabricate
 // its boolean from an observed transponder/callsign.
 if(r.assignmentEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE")
  return scope.allowConditionalServiceCandidateTracking===true&&
   r.originalConditionalAssignmentBound===true&&r.independentOperatingLegAndAircraftLink===false&&
   /^leg:g5a:[a-f0-9]{64}$/.test(r.flightInstanceId);
 return (r.assignmentEvidenceTier===undefined||r.assignmentEvidenceTier==="INDEPENDENT_OPERATING_LEG_AIRCRAFT_LINK")&&
  r.independentOperatingLegAndAircraftLink===true;
}
function rosterForScope(roster,scope,now){
 if(!Array.isArray(roster)||roster.length>20000)hold();
 // Cross-area identity is a property of the study flight, not of the poll.
 // Inspect all in-scope active assignments before selecting a specific area.
 const areaIds=new Set(scope.areas.map(a=>a.areaId)),selected=[],conflictingLegs=new Set();
 const aircraftLegs=new Map();
 for(const r of roster){
  if(!r||r.manifestSha256!==scope.manifestSha256||!areaIds.has(r.areaId)||
   !id(r.flightInstanceId)||!Number.isFinite(time(r.assignmentAvailableAtUtc))||
   time(r.assignmentAvailableAtUtc)>now||!within(now,time(r.observeFromUtc),time(r.observeUntilUtc))||
   !Number.isFinite(time(r.sourceExpiresAtUtc))||now>=time(r.sourceExpiresAtUtc))continue;
  if(r.aircraftSwapOrConflict===true)conflictingLegs.add(r.flightInstanceId);
  if(!id(r.populationQueryId)||!hash(r.originalResponseSha256)||
   !hash(r.identityReviewSha256)||!qualifiesAssignment(scope,r)||
   !HEX.test(r.icao24Hex??"")||!call(r.callsign))continue;
  // Even a conflicting reviewed assignment can make another leg ambiguous.
  const legs=aircraftLegs.get(r.icao24Hex)??new Set();
  legs.add(r.flightInstanceId);aircraftLegs.set(r.icao24Hex,legs);
  if(r.aircraftSwapOrConflict!==false)continue;
  selected.push(r);
 }
 return {selected,conflictingLegs,aircraftLegs};
}
/** No calls, no writes. Only an independently linked existing FIDS cohort
 * member can be a target. Multiple horizons of one exact flight collapse;
 * conflicting original/aircraft bindings are deliberately not guessed. */
export function planAdsbStudyAreaPollV39(scope,roster,areaId,nowUtc){
 const now=time(nowUtc);validateScope(scope,now);
 const area=scope.areas.find(a=>a.areaId===areaId);
 if(!area)hold();
 const {selected,conflictingLegs,aircraftLegs}=rosterForScope(roster,scope,now);
 const candidates=selected.filter(r=>r.areaId===areaId);
 const grouped=new Map();
 for(const r of selected){
  const items=grouped.get(r.flightInstanceId)??[];
  items.push(r);grouped.set(r.flightInstanceId,items);
 }
 const unique=[];
 for(const items of grouped.values()){
  const r=items[0];
  if(conflictingLegs.has(r.flightInstanceId)||aircraftLegs.get(r.icao24Hex)?.size!==1||
   items.some(x=>x.icao24Hex!==r.icao24Hex||call(x.callsign)!==call(r.callsign)||
    (x.assignmentEvidenceTier??"INDEPENDENT_OPERATING_LEG_AIRCRAFT_LINK")!==(r.assignmentEvidenceTier??"INDEPENDENT_OPERATING_LEG_AIRCRAFT_LINK")))continue;
  // Same verified leg can appear in multiple areas and at multiple horizons;
  // choose latest original within the requested area, never a different leg.
  const areaItems=items.filter(x=>x.areaId===areaId);
  if(areaItems.length)unique.push([...areaItems].sort((a,b)=>
   time(b.assignmentAvailableAtUtc)-time(a.assignmentAvailableAtUtc)||
   a.originalResponseSha256.localeCompare(b.originalResponseSha256)||
   a.populationQueryId.localeCompare(b.populationQueryId))[0]);
 }
 const slotStart=Math.floor(now/SLOT)*SLOT;
 const slotEnd=Math.min(slotStart+SLOT,time(scope.validUntilUtc));
 return {area,targets:unique,unmatchedOrConflicting:candidates.length-unique.length,
  scopeValidFromUtc:scope.validFromUtc,
  slotStartUtc:new Date(slotStart).toISOString(),slotEndUtc:new Date(slotEnd).toISOString(),
  chargeDayUtc:new Date(now).toISOString().slice(0,10),dailyMax:scope.dailyMax,
  manifestSha256:scope.manifestSha256,reviewSha256:scope.reviewSha256};
}
/** Private data only; never log these rows. Exclude future/expired points and
 * duplicates; use the existing Gate05 normalized provenance, not raw rows. */
export function matchAdsbStudyPositionsV39(plan,normalized,receiptUtc){
 const receipt=time(receiptUtc);
 if(!Number.isFinite(receipt)||!normalized||!Array.isArray(normalized.points)||
  normalized.points.length>50000)hold();
 if(!within(receipt,Math.max(time(plan.slotStartUtc),time(plan.scopeValidFromUtc)),time(plan.slotEndUtc)))return [];
 // Index the already-scoped targets once, rather than scanning the entire
 // flight roster for every aircraft in a large area response. Keep the
 // original exact identity, temporal and duplicate rejection semantics.
 const indexed=new Map();
 for(const r of plan.targets){
  const k=r.icao24Hex+"|"+call(r.callsign);
  const bucket=indexed.get(k)??[];bucket.push(r);indexed.set(k,bucket);
 }
 const matched=new Map(),blocked=new Set();
 for(const p of normalized.points){
  if(!p||p.identity!=="UNLINKED_AIRCRAFT_CANDIDATE"||
   p.originalAeroDataBoxFlightMatched!==false||p.runwayEventActualVerified!==false||
   p.timing!=="PROVIDER_NOW_MINUS_SEEN_POS_APPROXIMATE"||
   !HEX.test(p.icao24Hex??"")||!Number.isFinite(time(p.approximatePositionUtc))||
   time(p.receivedAtUtc)!==receipt||time(p.approximatePositionUtc)>receipt||
   receipt-time(p.approximatePositionUtc)>120000)continue;
  const observation=time(p.approximatePositionUtc);
  const targets=(indexed.get(p.icao24Hex+"|"+call(p.callsign))??[]).filter(r=>
   within(receipt,time(r.observeFromUtc),Math.min(time(r.observeUntilUtc),time(r.sourceExpiresAtUtc)))&&
   within(observation,Math.max(time(r.assignmentAvailableAtUtc),time(r.observeFromUtc),time(plan.scopeValidFromUtc)),
    Math.min(time(r.observeUntilUtc),time(r.sourceExpiresAtUtc))));
  if(targets.length!==1)continue;
  const r=targets[0],key=r.flightInstanceId;
  if(matched.has(key)){matched.delete(key);blocked.add(key);}
  if(blocked.has(key))continue;
  matched.set(key,{flightInstanceId:key,populationQueryId:r.populationQueryId,
   originalResponseSha256:r.originalResponseSha256,identityReviewSha256:r.identityReviewSha256,
   assignmentEvidenceTier:r.assignmentEvidenceTier??"INDEPENDENT_OPERATING_LEG_AIRCRAFT_LINK",
   independentOperatingLegAndAircraftLink:r.independentOperatingLegAndAircraftLink===true,
   conditionalServiceOnly:r.assignmentEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE",
   actualMovementOrEtaCertified:false,
   source:"adsb.lol",license:"ODbL-1.0",availableAtUtc:receiptUtc,
   observationUtc:p.approximatePositionUtc,retentionNotAfterUtc:r.sourceExpiresAtUtc,
   position:p,independentMovementAndEtaVerificationStillRequired:true});
 }
 return [...matched.values()];
}
async function boundedBody(response){
 // Fetch Response body only, never redirect or unbounded .text().
 if(!response?.body||typeof response.body.getReader!=="function")hold();
 const header=response.headers?.get("content-length");
 if(header!=null&&(!/^\d+$/.test(header)||Number(header)>MAX_BODY))hold();
 const reader=response.body.getReader();
 let length=0;const chunks=[];
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(!(value instanceof Uint8Array))hold();
   length+=value.byteLength;if(length>MAX_BODY)hold();
   chunks.push(value);
  }
 }catch(e){await reader.cancel().catch(()=>{});throw e;}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(length);let offset=0;
 for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
/**
 * One area / one 15m slot. There is no retry on HTTP, unknown reservation or
 * commit. Scoped caller must verify signature and STOP and supply a project-
 * wide irreversible quota/slot reservation. The caller is not provided here.
 * Scope receipt and each reservation/commit are checked for exact identity.
 */
export async function runAdsbStudyAreaPollV39(ports,areaId){
 let phase="SCOPE",requests=0;
 try{
  const scope=await ports.readAuthenticatedScope();
  if(!scope||scope.independentlyVerified!==true||scope.stopClear!==true||
   scope.odblAndFidsUseRightsVerified!==true||scope.liveSourceAccessVerified!==true)
   return safe("ADSB_SCOPE_NOT_AUTHORIZED",{publicGetAttempts:0});
  const roster=await ports.readScopedOriginalRoster(scope);
  const plan=planAdsbStudyAreaPollV39(scope,roster,areaId,await ports.clockUtc());
  if(plan.targets.length===0)return safe("ADSB_NO_LINKED_STUDY_TARGETS",{publicGetAttempts:0});
  phase="RESERVATION";
  const key={manifestSha256:plan.manifestSha256,reviewSha256:plan.reviewSha256,
   areaId,slotStartUtc:plan.slotStartUtc,chargeDayUtc:plan.chargeDayUtc,dailyMax:plan.dailyMax};
  const reserved=await ports.reserveOnce(key);
  if(!reserved||reserved.status!=="NEW_RESERVED"||!hash(reserved.receiptSha256)||
   Object.keys(key).some(k=>reserved[k]!==key[k])||
   !Number.isSafeInteger(reserved.dayAttemptNumber)||reserved.dayAttemptNumber<1||
   reserved.dayAttemptNumber>plan.dailyMax)
   return safe("ADSB_RESERVATION_NOT_NEW_OR_UNKNOWN_NO_REPLAY",{publicGetAttempts:0,
    // Emit only known database enums, never a returned receipt, key or error.
    reservationDisposition:["HOLD_CLOCK_OR_KEY","HOLD_ACTIVE_MANIFEST_OR_STOP","HOLD_ALREADY_RESERVED_NO_REPLAY",
     "HOLD_OUTSTANDING_ACK_NO_REPLAY","HOLD_SHARED_PROVIDER_BACKOFF","HOLD_PROJECT_DAILY_LIMIT","HOLD_LIVE_SCOPE_OR_EXPIRY"].includes(reserved?.status)?reserved.status:"UNKNOWN_OR_INVALID_ACK"});
  phase="BEFORE_GET";
  const slotFrom=Math.max(time(plan.slotStartUtc),time(plan.scopeValidFromUtc)),slotEnd=time(plan.slotEndUtc);
  if(!within(time(await ports.clockUtc()),slotFrom,slotEnd)||
   (await ports.verifyStillAdmitted(key,reserved.receiptSha256))!==true)
   return safe("ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY",{publicGetAttempts:0});
  // The admission read itself can consume the remaining slot.
  const before=time(await ports.clockUtc());
  if(!within(before,slotFrom,slotEnd))
   return safe("ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY",{publicGetAttempts:0});
  // The exact reservation has just passed independent live admission.
  // If only its own target population has elapsed, do not treat that
  // local scientific exclusion as a shared STOP for another area.
  if(!plan.targets.some(r=>within(before,time(r.observeFromUtc),Math.min(time(r.observeUntilUtc),time(r.sourceExpiresAtUtc))))){
   if(!plan.targets.every(r=>Number.isFinite(time(r.observeUntilUtc))&&Number.isFinite(time(r.sourceExpiresAtUtc))&&
    before>=Math.min(time(r.observeUntilUtc),time(r.sourceExpiresAtUtc))))
    return safe("ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY",{publicGetAttempts:0});
   return safe("ADSB_RESERVED_TARGETS_ELAPSED_NO_GET_NO_REPLAY",{publicGetAttempts:0});
  }
  phase="GET";requests=1;
  const a=plan.area;
  const url="https://api.adsb.lol/v2/point/"+a.lat+"/"+a.lon+"/"+a.radiusNm;
  const response=await ports.get(url,{method:"GET",redirect:"error",
   headers:{accept:"application/json"},signal:AbortSignal.timeout(12000)});
  if(response.status===429)return safe("ADSB_RATE_LIMIT_NO_REPLAY",{publicGetAttempts:1,
   backoffRequired:true,rawResponseRetained:false});
  if(response.status!==200)return safe("ADSB_HTTP_UNAVAILABLE_NO_REPLAY",{publicGetAttempts:1});
  phase="NORMALIZE";
  const body=await boundedBody(response),receipt=await ports.clockUtc();
  if(!within(time(receipt),before,time(plan.slotEndUtc)))
   return safe("ADSB_RECEIPT_OUTSIDE_SLOT_NO_REPLAY",{publicGetAttempts:1});
  const normalized=await ports.normalizeExistingGate05(body,receipt,{
   centerLat:a.lat,centerLon:a.lon,radiusNm:a.radiusNm,maxAgeSeconds:30});
  const rows=matchAdsbStudyPositionsV39(plan,normalized,receipt);
  if(!rows.length)return safe("ADSB_NO_UNAMBIGUOUS_MATCH_NO_REPLAY",{publicGetAttempts:1,matched:0});
  phase="COMMIT";
  // Do not write expired original linkage, or treat the source point as a
  // verified movement milestone or rewrite previously issued PRE.
  if(!within(time(await ports.clockUtc()),time(receipt),slotEnd)||
   (await ports.verifyStillAdmitted(key,reserved.receiptSha256))!==true)
   return safe("ADSB_MATCH_EXPIRED_OR_STOP_NO_REPLAY",{publicGetAttempts:1,matched:rows.length});
  const at=time(await ports.clockUtc());
  if(!within(at,time(receipt),slotEnd)||rows.some(r=>!Number.isFinite(time(r.retentionNotAfterUtc))))
   return safe("ADSB_MATCH_EXPIRED_OR_STOP_NO_REPLAY",{publicGetAttempts:1,matched:rows.length});
  // A positively elapsed per-candidate deadline must not discard a
  // still-live peer. Keep the original clocks/rights, shared admission,
  // single reservation and one scoped commit. SQL still independently
  // enforces every submitted row's identity, source and expiry.
  const live=rows.filter(r=>at<time(r.retentionNotAfterUtc));
  const counts={matched:rows.length,expiredBeforeCommit:rows.length-live.length};
  if(!live.length)return safe("ADSB_ALL_MATCHES_ELAPSED_NO_COMMIT_NO_REPLAY",{publicGetAttempts:1,...counts});
  const committed=await ports.commitScopedCandidatesOnce(key,reserved.receiptSha256,live);
  if(!committed||!hash(committed.receiptSha256)||committed.count!==live.length)
   return safe("ADSB_COMMIT_UNKNOWN_NO_REPLAY",{publicGetAttempts:1,...counts});
  phase="READBACK";
  const verified=await ports.verifyScopedCommit(key,committed.receiptSha256,live.length);
  if(verified!==true)return safe("ADSB_COMMIT_READBACK_UNKNOWN_NO_REPLAY",{publicGetAttempts:1,...counts});
  return safe("ADSB_CANDIDATE_COMMIT_READBACK_VERIFIED",{publicGetAttempts:1,...counts,
   candidateRowsVerified:live.length,independentMovementAndEtaVerificationStillRequired:true});
 }catch{return safe("ADSB_"+phase+"_HOLD_NO_REPLAY",{publicGetAttempts:requests});}
}
