// I244/T241: explicit conditional candidate storage adapter. No default
// credentials or authority. Candidate rows are NOT AIRBORNE/POST labels.
const SHA=/^[a-f0-9]{64}$/, UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const bad=()=>{throw Error("ADSB_CONDITIONAL_CANDIDATE_CUSTODY_HOLD");};
const hash=x=>typeof x==="string"&&SHA.test(x);
const utc=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const finite=(x,a,b)=>typeof x==="number"&&Number.isFinite(x)&&x>=a&&x<=b;
const optional=(x,a,b)=>x===null||finite(x,a,b);
const args=k=>[k.manifestSha256,k.reviewSha256,k.areaId,k.slotStartUtc,k.chargeDayUtc,k.dailyMax];
const one=x=>x&&Array.isArray(x.rows)&&x.rows.length===1?x.rows[0]:bad();
export function projectAdsbConditionalCandidatesV39(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>20000)bad();
 const seen=new Set(),out=[];
 for(const r of rows){
  const p=r?.position;
  if(!r||!p||r.conditionalServiceOnly!==true||r.assignmentEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||
   r.independentOperatingLegAndAircraftLink!==false||r.actualMovementOrEtaCertified!==false||
   r.independentMovementAndEtaVerificationStillRequired!==true||r.source!=="adsb.lol"||r.license!=="ODbL-1.0"||
   typeof r.flightInstanceId!=="string"||!/^leg:g5a:[a-f0-9]{64}$/.test(r.flightInstanceId)||seen.has(r.flightInstanceId)||
   !UUID.test(r.populationQueryId??"")||!hash(r.originalResponseSha256)||!hash(r.identityReviewSha256)||
   ![r.observationUtc,r.availableAtUtc,r.retentionNotAfterUtc].every(utc)||
   Date.parse(r.observationUtc)>Date.parse(r.availableAtUtc)||Date.parse(r.availableAtUtc)-Date.parse(r.observationUtc)>120000||
   Date.parse(r.retentionNotAfterUtc)<=Date.parse(r.availableAtUtc)||Date.parse(r.retentionNotAfterUtc)-Date.parse(r.availableAtUtc)>86400000||
   p.approximatePositionUtc!==r.observationUtc||p.receivedAtUtc!==r.availableAtUtc||
   p.identity!=="UNLINKED_AIRCRAFT_CANDIDATE"||p.timing!=="PROVIDER_NOW_MINUS_SEEN_POS_APPROXIMATE"||
   p.originalAeroDataBoxFlightMatched!==false||p.runwayEventActualVerified!==false||
   !finite(p.lat,-90,90)||!finite(p.lon,-180,180)||!optional(p.altitudeBarometricFt,-2000,100000)||
   !optional(p.groundspeedKt,0,1500)||!["GROUND_REPORTED","NOT_GROUND_REPORTED","UNKNOWN"].includes(p.groundState))bad();
  seen.add(r.flightInstanceId);
  // Keep source attribution/conditional status in the dedicated table contract.
  // No raw body, callsign, ICAO24, or unmatched aircraft retained.
  out.push({flight_instance_id:r.flightInstanceId,population_query_id:r.populationQueryId,
   original_response_sha256:r.originalResponseSha256,assignment_evidence_sha256:r.identityReviewSha256,
   observation_utc:r.observationUtc,available_at_utc:r.availableAtUtc,expires_at_utc:r.retentionNotAfterUtc,
   latitude:p.lat,longitude:p.lon,altitude_baro_ft:p.altitudeBarometricFt,groundspeed_kt:p.groundspeedKt,ground_state:p.groundState});
 }
 return out;
}
export function createAdsbConditionalCandidatePortsV39(writer,reader,scope){
 if(!writer||!reader||writer===reader||typeof writer.query!=="function"||typeof reader.query!=="function"||
  !scope||scope.independentlyVerified!==true||scope.stopClear!==true||scope.odblAndFidsUseRightsVerified!==true||
  scope.liveSourceAccessVerified!==true||scope.allowConditionalServiceCandidateTracking!==true||
  !hash(scope.manifestSha256)||!hash(scope.reviewSha256)||!hash(scope.fidsRightsReviewSha256))bad();
 const exact=k=>k?.manifestSha256===scope.manifestSha256&&k?.reviewSha256===scope.reviewSha256;
 return {
  async commitScopedCandidatesOnce(k,receipt,rows){
   if(!exact(k)||!hash(receipt))bad();
   const data=projectAdsbConditionalCandidatesV39(rows);
   const x=one(await writer.query("SELECT * FROM phase6_private.adsb_candidate_commit_v39($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)",[...args(k),receipt,scope.fidsRightsReviewSha256,JSON.stringify(data)]));
   if(!hash(x.receipt_sha256)||x.candidate_count!==data.length)bad();
   return {receiptSha256:x.receipt_sha256,count:x.candidate_count};
  },
  async verifyScopedCommit(k,receipt,count){
   if(!exact(k)||!hash(receipt)||!Number.isSafeInteger(count)||count<1||count>20000)return false;
   return one(await reader.query("SELECT phase6_private.adsb_candidate_verify_v39($1,$2,$3,$4,$5,$6,$7,$8) ok",[...args(k),receipt,count])).ok===true;
  }
 };
}
