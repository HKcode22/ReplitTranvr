// PG16 integration only: actual NOAA/ADSB one-wake source adapters use
// separate already-created restricted PostgreSQL fixture logins.
// Never call providers, install production grants, or assert real ODbL rights.
import assert from "node:assert/strict";
import pg from "pg";
import {createHash} from "node:crypto";
import {bindUv022ReviewedSupplementalRuntime} from "../scripts/uv022-supplemental-runtime.mjs";
import {createDisposableSupplementalPg16Ports} from "../server/collection/supplemental-pg16-fixture.mjs";
import {createDisposableSupplementalPg16ReviewedNoaaReader,createDisposableSupplementalPg16ReviewedAdsbReader} from "../server/collection/supplemental-pg16-fixture.mjs";

import {selectBoundPreFeatures} from "../server/collection/pre.mjs";
import {createDisposableSupplementalExpiryTick} from "../server/collection/supplemental-expiry-fixture.mjs";
import {assembleProductionRuntime} from "../server/collection/runtime.mjs";
import {runOneWakeLanes} from "../server/collection/one-wake.mjs";
const digest=x=>createHash("sha256").update(x).digest("hex");
const cfg=(user,password)=>({host:"127.0.0.1",port:5432,database:"uv022_offline",
 user,password,ssl:false,max:1});
const admin=new pg.Pool(cfg("postgres","uv022_disposable_fixture_only"));
const source=new pg.Pool(cfg("uv022_source_ci","uv022_source_fixture_only"));
const reader=new pg.Pool(cfg("uv022_reader_ci","uv022_reader_fixture_only"));
const expiry=new pg.Pool(cfg("uv022_retention_ci","uv022_retention_fixture_only"));
const study="free-supp-node";
const weather={sourceKind:"NOAA_METAR",airportIcao:"WSSS",
 manifestSha256:digest("node weather manifest"),rightsSha256:digest("node weather rights"),
 requestSha256:digest("node weather one-use request")};
const adsb={sourceKind:"ADSB_LOL",aircraftIcaoHex:"4ca87c",
 manifestSha256:weather.manifestSha256,rightsSha256:weather.rightsSha256,
 requestSha256:digest("node adsb one-use request"),
 reviewedODbLUseReviewSha256:digest("separate odbl fixture"),
 reviewedPhysicalAircraftLinkSha256:digest("separate same-tail fixture")};
async function enroll(p,kind,selector){
 await admin.query("INSERT INTO uv022_test.supplemental_plan(study_id,request_sha256,source_kind,source_ref,manifest_sha256,rights_sha256,fixture_reviewed,starts_at,ends_at,earliest_delete_at,hard_deadline_at) VALUES($1,$2,$3,$4,$5,$6,true,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours')",
 [study,p.requestSha256,kind,selector,p.manifestSha256,p.rightsSha256]);
}
let calls=0,stores=0,readbacks=0;
function port(plan,body,status=200){
 const countedSource={query:async(sql,params)=>{
  if(sql.includes("store_supplemental_original"))stores++;
  return source.query(sql,params);
 }};
 const countedReader={query:async(sql,params)=>{
  readbacks++;return reader.query(sql,params);
 }};
 return createDisposableSupplementalPg16Ports({
  sourcePool:countedSource,readerPool:countedReader,studyId:study,
  reviewedPlan:plan,authenticateReviewedPlan:async()=>true,
  requestImpl:async(url,options)=>{
   calls++;assert.equal(options.method,"GET");assert.equal(options.redirect,"error");
   assert.ok(url.startsWith("https://api.adsb.lol/")||
    url.startsWith("https://aviationweather.gov/"));
   return new Response(status===204?null:body,{status});
  }
 });
}
try{
 await admin.query("INSERT INTO uv022_test.study VALUES ($1,true,false,1000,1000,64)",[study]);
 await enroll(weather,"NOAA_METAR","WSSS");
 await enroll(adsb,"ADSB_LOL","4ca87c");
 const scienceNow=Date.now(),issueAt=scienceNow+300000,
  nativeAt=issueAt+21600000+1000,
  iso=at=>new Date(at).toISOString();
 const metarOriginal=JSON.stringify([{icaoId:"WSSS",metarType:"METAR",
  obsTime:Math.floor((scienceNow-90000)/1000),visib:"2",wspd:8}]);
  const bind=bindUv022ReviewedSupplementalRuntime({
  weather:port(weather,metarOriginal),
  adsb:port(adsb,JSON.stringify({ac:[{hex:"4ca87c",lat:1.36,lon:103.99,seen_pos:10,alt_baro:1200}],total:1,now:scienceNow-10000}))});
 const signal=new AbortController().signal;
 const runtime=assembleProductionRuntime({...bind.inputs,signal});
 assert.equal(runtime.readiness.WEATHER,"ASSEMBLED_NOT_COMMISSIONED");
 assert.equal(runtime.readiness.ADS_B,"ASSEMBLED_NOT_COMMISSIONED");
 const output=await runOneWakeLanes({lanes:runtime.lanes,signal});
 assert.equal(output.lanes.WEATHER.status,"WEATHER_ORIGINAL_VERIFIED");
 assert.equal(output.lanes.ADS_B.status,"ADSB_ORIGINAL_DURABLY_VERIFIED");
 assert.equal(output.lanes.WEATHER.verified,1);
 assert.equal(output.lanes.ADS_B.missing,0);
 assert.equal(output.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.deepEqual([calls,stores,readbacks],[2,2,2]);
 const repeated=await runOneWakeLanes({lanes:runtime.lanes,signal});
 assert.equal(repeated.lanes.WEATHER.providerCalls,0);
 assert.equal(repeated.lanes.ADS_B.providerCalls,0);
 assert.deepEqual([calls,stores,readbacks],[2,2,2]);
 for(const pool of [source,expiry]){
  await assert.rejects(pool.query("SELECT response_bytes FROM uv022_test.supplemental_original"));
 }
 await assert.rejects(reader.query("SELECT uv022_test.claim_supplemental_original($1)",[weather.requestSha256]));
 // Actual zero-byte 204 is durable scientific missingness only as a
 // non-content receipt; 503 is an outage/unknown original, never missing.
 // Both leave a one-use claim plus an expiring temporary plan, no raw body.
 // NOAA TAF is a separate forecast source, not METAR inferred weather.
 // Its original is held in the same restricted custody/readback path,
 // while forecast issue/validity and Packet B rights remain later reviews.
 const taf={sourceKind:"NOAA_TAF",airportIcao:"WSSS",
  manifestSha256:weather.manifestSha256,rightsSha256:weather.rightsSha256,
  requestSha256:digest("node TAF one-use")};
 await enroll(taf,"NOAA_TAF","WSSS");
 const startSec=Math.floor((scienceNow-3600000)/1000),
  endSec=Math.floor((scienceNow+86400000)/1000);
 const tafBody=JSON.stringify([{icaoId:"WSSS",
  issueTime:iso(scienceNow-90000).replace("T"," "),
  validTimeFrom:startSec,validTimeTo:endSec,
  fcsts:[{timeFrom:startSec,timeTo:endSec,fcstChange:null,
   visib:"2",clouds:[{cover:"BKN",base:800}]}]}]);
 const tafRuntime=assembleProductionRuntime({
  ...bindUv022ReviewedSupplementalRuntime({weather:port(taf,tafBody)}).inputs,signal});
 const t=await runOneWakeLanes({lanes:tafRuntime.lanes,signal});
 assert.equal(t.lanes.WEATHER.status,"WEATHER_ORIGINAL_VERIFIED");
 assert.equal(t.lanes.WEATHER.verified,1);
 assert.equal(t.lanes.WEATHER.missing,0);
 assert.equal(t.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal((await runOneWakeLanes({lanes:tafRuntime.lanes,signal})).lanes.WEATHER.providerCalls,0);
 assert.deepEqual([calls,stores,readbacks],[3,3,3]);
 const destinationTaf={...taf,airportIcao:"OMAA",requestSha256:digest("node destination TAF one-use")};
 await enroll(destinationTaf,"NOAA_TAF","OMAA");
 const destinationBody=JSON.stringify([{...JSON.parse(tafBody)[0],icaoId:"OMAA",
  fcsts:[{timeFrom:startSec,timeTo:endSec,fcstChange:null,visib:"6+",clouds:[{cover:"SCT",base:5000}]}]}]);
 const destinationRuntime=assembleProductionRuntime({
  ...bindUv022ReviewedSupplementalRuntime({weather:port(destinationTaf,destinationBody)}).inputs,signal});
 assert.equal((await runOneWakeLanes({lanes:destinationRuntime.lanes,signal})).lanes.WEATHER.status,"WEATHER_ORIGINAL_VERIFIED");
 assert.equal((await runOneWakeLanes({lanes:destinationRuntime.lanes,signal})).lanes.WEATHER.providerCalls,0);
 assert.deepEqual([calls,stores,readbacks],[4,4,4]);
 // Actual role-separated PostgreSQL custody -> reviewed temporary weather
 // evidence -> existing 16-field PRE selector. The simulated independent
 // reviewer supplies the external flight/purpose proof; the SQL adapter
 // NEVER grants source rights or flight identity by itself.
 const flight={memberKey:"leg:pg16:combined-noaa",originIcao:"WSSS",
  destinationIcao:"OMAA",selectedNativeTUtc:iso(nativeAt),
  predictionIssueUtc:iso(issueAt),
  reviewedPurposeSha256:digest("external fixture NOAA purpose approval")};
 const permit={airportIcao:"WSSS"};
 const makeWeatherReader=plan=>createDisposableSupplementalPg16ReviewedNoaaReader({
  readerPool:reader,reviewedPlan:plan,reviewedFlight:flight,
  reviewedWeatherHorizon:{horizon:"T-6h",cutoffUtc:iso(nativeAt-21600000)},
  authenticateReviewedFlight:async()=>true
 });
 const readReviewedMetar=makeWeatherReader(weather),
  readReviewedTaf=makeWeatherReader(taf),readReviewedDestinationTaf=makeWeatherReader(destinationTaf);
 const nativeClaim={flightInstanceId:flight.memberKey,
  selectedNativeTUtc:flight.selectedNativeTUtc,horizon:"T-6h",cutoffUtc:iso(nativeAt-21600000)};
 const claimMetar={...nativeClaim,manifestSha256:weather.manifestSha256,
  rightsSha256:weather.rightsSha256};
 const claimTaf={...nativeClaim,manifestSha256:taf.manifestSha256,
  rightsSha256:taf.rightsSha256};
 const foundMetar=await readReviewedMetar({claim:claimMetar,permit,signal}),
  foundTaf=await readReviewedTaf({claim:claimTaf,permit,signal});
 assert.equal(foundMetar.fetchedAtUtc<=foundMetar.durableReadAtUtc,true);
 assert.equal(foundTaf.fetchedAtUtc<=foundTaf.durableReadAtUtc,true);
 // The protected PRE supervisor's existing binding is the only
 // handoff path. No direct feature-release shortcut or second scheduler.
 const weatherPrePort=bindUv022ReviewedSupplementalRuntime({
  reviewedSupplementalSources:{readReviewedMetar,readReviewedTaf,readReviewedDestinationTaf}
 }).readReviewedSupplemental;
 const obsWeather=await weatherPrePort({claim:claimMetar,permit,
  fieldNames:["origin_metar_visibility_m","origin_metar_wind_kt","origin_taf_flight_category","destination_taf_flight_category"],signal});
 assert.equal(obsWeather.unavailableSources,0);
 const obsMetar=obsWeather.filter(x=>x.source==="NOAA_METAR"),obsTaf=obsWeather.filter(x=>x.source==="NOAA_TAF");
 assert.deepEqual(obsMetar.map(x=>[x.field,x.value]),
  [["origin_metar_visibility_m",3219],["origin_metar_wind_kt",8]]);
 assert.deepEqual(obsTaf.map(x=>[x.field,x.value]),
  [["origin_taf_flight_category","IFR"],["destination_taf_flight_category","VFR"]]);
 const adsbClaim={...nativeClaim,manifestSha256:adsb.manifestSha256,
  rightsSha256:adsb.rightsSha256,horizon:"T-6h",cutoffUtc:iso(nativeAt-21600000)};
 const readReviewedAdsb=createDisposableSupplementalPg16ReviewedAdsbReader({
  readerPool:reader,reviewedPlan:adsb,reviewedFlight:flight,
  reviewedAdsb:{horizon:adsbClaim.horizon,cutoffUtc:adsbClaim.cutoffUtc,
   originLatitude:1.36,originLongitude:103.99,maxDistanceKm:10,
   reviewedIncomingLegSha256:digest("independent inbound leg"),
   reviewedOutgoingLegSha256:digest("independent outbound leg"),
   inboundTailAssignmentAvailableAtUtc:iso(scienceNow-60000),
   outboundTailAssignmentAvailableAtUtc:iso(scienceNow-60000)},
  authenticateReviewedFlight:async()=>true
 });
 const adsbPrePort=bindUv022ReviewedSupplementalRuntime({reviewedSupplementalSources:{readReviewedAdsb}}).readReviewedSupplemental;
 const obsAdsb=await adsbPrePort({claim:adsbClaim,permit,signal,
  fieldNames:["prior_aircraft_adsb_not_ground_reported","prior_aircraft_adsb_position_age_seconds"]});
 assert.deepEqual(obsAdsb.map(x=>[x.field,x.value]),[
  ["prior_aircraft_adsb_not_ground_reported",true],
  ["prior_aircraft_adsb_position_age_seconds",320]]);
 assert.equal(obsAdsb.unavailableSources,0);
 const fidsDraft={memberKey:flight.memberKey,
  status:"MATCHED_TEMPORARY_FIELD_DRAFT",
  temporaryFields:{
   origin_icao:{state:"observed",value:"WSSS",availableMs:scienceNow-10000},
   destination_icao:{state:"observed",value:"OMAA",availableMs:scienceNow-10000}
  }};
 const assembled=selectBoundPreFeatures({
  memberKey:flight.memberKey,horizon:"T-6h",
  selectedNativeTUtc:flight.selectedNativeTUtc,
  cutoffUtc:iso(nativeAt-21600000),
  issuedAtUtc:flight.predictionIssueUtc,
  sourceDraft:fidsDraft,sourceRecordId:digest("separate signed ADB original"),
  supplemental:[...obsMetar,...obsTaf,...obsAdsb]
 });
 const values=Object.fromEntries(assembled.features.map(x=>[x.featureName,x.value]));
 assert.equal(assembled.features.length,16);
 assert.equal(values.origin_metar_visibility_m,3219);
 assert.equal(values.origin_metar_wind_kt,8);
 assert.equal(values.origin_taf_flight_category,"IFR");
 assert.equal(values.destination_taf_flight_category,"VFR");
 assert.equal(values.origin_icao,"WSSS");
 assert.equal(values.prior_aircraft_adsb_not_ground_reported,true);
 assert.equal(values.prior_aircraft_adsb_position_age_seconds,320);
 assert.equal(assembled.sourceRightsIndependentlyVerifiedHere,false);

 assert.equal(foundMetar.independentlyAuthenticated,true);
 assert.equal(foundTaf.independentlyAuthenticated,true);
 assert.equal(calls,4,"PRE evidence readers must not make a new provider request");
 console.log("UV022_PG16_NOAA_ADSB_SOURCE_TO_CUTOFF_SAFE_PRE_FEATURE_HANDBACK_PASS");
 const noContent={...weather,requestSha256:digest("node 204 weather")};
 const outage={...weather,requestSha256:digest("node 503 weather")};
 await enroll(noContent,"NOAA_METAR","WSSS");
 const missingRuntime=assembleProductionRuntime({
  ...bindUv022ReviewedSupplementalRuntime({
   weather:port(noContent,null,204)}).inputs,signal});
 const noContentResult=await runOneWakeLanes({lanes:missingRuntime.lanes,signal});
 assert.equal(noContentResult.lanes.WEATHER.status,"WEATHER_HTTP_MISSING");
 assert.equal(noContentResult.lanes.WEATHER.missing,1);
 assert.equal(noContentResult.lanes.WEATHER.databaseWrites,0);
 assert.equal((await runOneWakeLanes({lanes:missingRuntime.lanes,signal})).lanes.WEATHER.providerCalls,0);
 await enroll(outage,"NOAA_METAR","WSSS");
 const failureRuntime=assembleProductionRuntime({
  ...bindUv022ReviewedSupplementalRuntime({
   weather:port(outage,"provider outage",503)}).inputs,signal});
 const failureResult=await runOneWakeLanes({lanes:failureRuntime.lanes,signal});
 assert.equal(failureResult.lanes.WEATHER.status,"WEATHER_ORIGINAL_UNVERIFIED_NO_REPLAY");
 assert.equal(failureResult.lanes.WEATHER.missing,0);
 assert.equal(failureResult.lanes.WEATHER.databaseWrites,0);
 assert.equal((await runOneWakeLanes({lanes:failureRuntime.lanes,signal})).lanes.WEATHER.providerCalls,0);
 assert.deepEqual([stores,readbacks],[4,4]);
 const original=await admin.query("SELECT count(*)::int AS n FROM uv022_test.supplemental_original WHERE study_id=$1",[study]);
 assert.equal(original.rows[0].n,4);
 await admin.query("UPDATE uv022_test.temporary_original SET earliest_delete_at=clock_timestamp()-interval '1 second' WHERE study_id=$1",[study]);
 const retired=await expiry.query("SELECT * FROM uv022_test.retire_due($1,'primary',32)",[study]);
 assert.equal(retired.rows[0].removed,6);
 assert.equal(await readReviewedMetar({claim:claimMetar,permit,signal}),null,
  "expired temporary NOAA original must not remain readable to PRE");
 assert.equal(await readReviewedDestinationTaf({claim:claimTaf,permit,signal}),null,"expired destination TAF original must not remain readable");
 assert.equal(await readReviewedAdsb({claim:adsbClaim,permit,signal}),null,"expired ADS-B original must not remain readable");
 const empty=await reader.query("SELECT * FROM uv022_test.read_supplemental_original($1)",[weather.requestSha256]);
 assert.equal(empty.rowCount,0);
 const records=await admin.query("SELECT count(*)::int AS n FROM uv022_test.supplemental_attempt WHERE request_sha256=ANY($1::text[])",[[weather.requestSha256,adsb.requestSha256,taf.requestSha256,destinationTaf.requestSha256,noContent.requestSha256,outage.requestSha256]]);
 assert.equal(records.rows[0].n,6);
 const released=await admin.query("SELECT count(*)::int AS n FROM uv022_test.supplemental_plan WHERE study_id=$1",[study]);
 assert.equal(released.rows[0].n,0);
 for(const sha of [weather.requestSha256,adsb.requestSha256,taf.requestSha256,destinationTaf.requestSha256,noContent.requestSha256,outage.requestSha256]){
  const blocked=await source.query("SELECT uv022_test.claim_supplemental_original($1) AS x",[sha]);
  assert.equal(blocked.rows[0].x.status,"HOLD_NO_REPLAY");
 }
 const emptyRaw=await admin.query("SELECT count(*)::int AS n FROM uv022_test.supplemental_original WHERE study_id=$1",[study]);
 assert.equal(emptyRaw.rows[0].n,0);
 const unclaimed={...weather,requestSha256:digest("node-expired-unclaimed-only")};
 await admin.query("INSERT INTO uv022_test.supplemental_plan(study_id,request_sha256,source_kind,source_ref,manifest_sha256,rights_sha256,fixture_reviewed,starts_at,ends_at,earliest_delete_at,hard_deadline_at) VALUES($1,$2,'NOAA_METAR','WSSS',$3,$4,true,clock_timestamp()-interval '4 hours',clock_timestamp()-interval '3 hours',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour')",
 [study,unclaimed.requestSha256,unclaimed.manifestSha256,unclaimed.rightsSha256]);
 const expiryTick=createDisposableSupplementalExpiryTick({
  readerPool:reader,retentionPool:expiry,studyId:study,limit:1,signal});
 const ev=await expiryTick();
 assert.equal(ev.status,"SUPPLEMENTAL_EXPIRY_VERIFIED");
 assert.equal(ev.removed,1);assert.equal(ev.providerCalls,0);
 assert.equal(ev.initialHardOverdue,1);
 assert.equal(ev.deadlineEvidenceHold,true);
 assert.equal((await expiryTick()).status,"NO_DUE_WORK");
 await assert.rejects(source.query("SELECT * FROM uv022_test.read_unclaimed_supplemental_expiry_status($1)",[study]));
 await assert.rejects(reader.query("SELECT uv022_test.retire_unclaimed_supplemental_plans($1,1)",[study]));
 const afterExpiry=await admin.query("SELECT count(*)::int AS n FROM uv022_test.supplemental_plan WHERE study_id=$1",[study]);
 assert.equal(afterExpiry.rows[0].n,0);
 console.log("UV022_PG16_BOUNDED_UNCLAIMED_EXPIRY_INDEPENDENT_ROLE_READBACK_PASS");
 console.log("UV022_PG16_NODE_NOAA_ADSB_WORKER_ROLE_CUSTODY_RETENTION_NO_REPLAY_PASS");
}finally{
 await Promise.allSettled([admin.end(),source.end(),reader.end(),expiry.end()]);
}
