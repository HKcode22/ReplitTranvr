import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {FEATURE_NAMES,PRE_FEATURE_SOURCES,PRE_SOURCE_SLOT_COUNTS,selectBoundPreFeatures} from "../server/collection/pre.mjs";
import {validateSelectedPreVector} from "../server/collection/packet.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const iso=x=>new Date(x).toISOString();
const native="2026-12-20T12:00:00.000Z",cutoff="2026-12-20T06:00:00.000Z",
 issued="2026-12-20T05:30:00.000Z",available="2026-12-20T05:00:00.000Z";
const memberKey="leg:reviewed-full16-fixture",sourceRecordId=hash("authentic FIDS fixture original");
const fields={
 origin_icao:"WSSS",destination_icao:"OMAA",operating_carrier:"SQ",
 scheduled_arrival_utc:Date.parse("2026-12-20T13:30:00.000Z"),
 provider_revised_departure_utc:Date.parse("2026-12-20T12:05:00.000Z"),
 reported_pre_departure_status:"Expected"
};
const sourceDraft=()=>({
 memberKey,status:"MATCHED_TEMPORARY_FIELD_DRAFT",
 temporaryFields:Object.fromEntries(Object.entries(fields).map(([name,value])=>[
  name,{state:"observed",value,availableMs:Date.parse(available)}
 ]))
});
const observed={
 origin_metar_visibility_m:5000,origin_metar_wind_kt:12,
 origin_taf_flight_category:"VFR",destination_taf_flight_category:"IFR",
 prior_aircraft_turnaround_minutes:210,prior_aircraft_adsb_not_ground_reported:true,
 prior_aircraft_adsb_position_age_seconds:120,
 prior_route_departure_delay_median_minutes:-14,
 prior_airport_departure_delay_median_minutes:8,airport_congestion_1h:14
};
const optional=()=>Object.entries(observed).map(([field,value])=>{
 const source=PRE_FEATURE_SOURCES[field],taf=source==="NOAA_TAF",
 adsb=source==="ADSB_LOL",history=source==="REVIEWED_HISTORIC_CONTEXT";
 return {
  field,value,memberKey,source,sourceRecordId:hash("original "+field),
  rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW",
  availableAtUtc:taf?"2026-12-20T04:00:00.000Z":
   adsb?"2026-12-20T05:29:00.000Z":available,
  observedAtUtc:taf?"2026-12-20T03:00:00.000Z":
   adsb?"2026-12-20T05:28:00.000Z":"2026-12-20T04:00:00.000Z",
  ...(source==="NOAA_METAR"?{airportIcao:"WSSS",stationIcao:"WSSS",stationDistanceKm:1}:{}),
  ...(taf?{airportIcao:field.startsWith("origin_")?"WSSS":"OMAA",
   stationIcao:field.startsWith("origin_")?"WSSS":"OMAA",
   validFromUtc:"2026-12-20T02:00:00.000Z",validToUtc:"2026-12-20T16:00:00.000Z"}:{}),
  ...(adsb?{airportIcao:"WSSS",reviewedPhysicalAircraftLinkSha256:hash("signed physical link"),
   reviewedODbLUseReviewSha256:hash("ODbL separate review")}:{}),
  ...(history?{airportIcao:"WSSS",destinationIcao:"OMAA",
   validFromUtc:"2026-12-20T02:00:00.000Z",validToUtc:"2026-12-20T16:00:00.000Z",
   reviewedHistorySha256:hash("independent historic original")}: {})
 };
});
const choose=(supplemental=optional())=>selectBoundPreFeatures({
 memberKey,horizon:"T-6h",selectedNativeTUtc:native,cutoffUtc:cutoff,
 issuedAtUtc:issued,sourceDraft:sourceDraft(),sourceRecordId,supplemental
});
test("F026/Amendment E: 16 native field slots from five reviewed-source families reach Stage14 without source omission",()=>{
 const selected=choose();
 assert.deepEqual(selected.features.map(x=>x.featureName),FEATURE_NAMES);
 assert.equal(selected.features.filter(x=>x.value!==null).length,16);
 assert.ok(Object.values(selected.diagnostics).every(s=>s==="OBSERVED_AS_OF"));
 assert.deepEqual(PRE_SOURCE_SLOT_COUNTS,{
  AERODATABOX_FIDS:6,NOAA_METAR:2,NOAA_TAF:2,
  ADSB_LOL:2,REVIEWED_HISTORIC_CONTEXT:4
 });
 const s=validateSelectedPreVector({
  issuedAtUtc:issued,sourceResponseSha256:sourceRecordId
 },selected.features);
 assert.equal(s.snapshotFeatures.length,16);
 assert.equal(Object.values(s.missingness).filter(x=>x==="missing").length,0);
 assert.equal(s.snapshotFeatures.find(x=>x.name==="origin_icao").value,"WSSS");
 assert.equal(s.snapshotFeatures.find(x=>x.name==="prior_aircraft_adsb_position_age_seconds").value,120);
 assert.equal(selected.sourceRightsIndependentlyVerifiedHere,false);
});
test("F026/S014: an unreviewed ADS-B source is absent without erasing lawful FIDS, NOAA and historic PRE",()=>{
 const supplements=optional(),denied=supplements.find(x=>x.field==="prior_aircraft_adsb_not_ground_reported");
 denied.rightsDisposition="UNREVIEWED_SOURCE";
 const selected=choose(supplements);
 assert.equal(selected.features.length,16);
 assert.equal(selected.features.find(x=>x.featureName===denied.field).value,null);
 assert.equal(selected.diagnostics[denied.field],"RIGHTS_UNVERIFIED");
 assert.equal(selected.features.filter(x=>x.value!==null).length,15);
 const s=validateSelectedPreVector({issuedAtUtc:issued,sourceResponseSha256:sourceRecordId},selected.features);
 assert.equal(s.missingness[denied.field],"missing");
 assert.equal(s.missingness.origin_icao,null);
 assert.throws(()=>selectBoundPreFeatures({
  memberKey,horizon:"T-6h",selectedNativeTUtc:native,cutoffUtc:cutoff,
  issuedAtUtc:"2026-12-20T06:00:00.000Z",sourceDraft:sourceDraft(),
  sourceRecordId,supplemental:supplements}),/PRE_SELECTED_SOURCE_SCOPE/);
});

test("F026: history congestion is a nonnegative integer count at selection and Stage14",()=>{
 const supplements=optional(),field="airport_congestion_1h";
 supplements.find(x=>x.field===field).value=1.5;
 const selected=choose(supplements);
 assert.equal(selected.diagnostics[field],"SOURCE_VALUE_INVALID");
 assert.equal(selected.features.filter(x=>x.value!==null).length,15);
 const valid=choose();
 const malformed=valid.features.map(x=>x.featureName===field?{...x,value:1.5}:x);
 assert.throws(()=>validateSelectedPreVector({issuedAtUtc:issued,sourceResponseSha256:sourceRecordId},malformed));
 supplements.find(x=>x.field===field).value=0;
 assert.equal(choose(supplements).features.find(x=>x.featureName===field).value,0);
});

test("I417/T414: optional station and route evidence must join the same admitted FIDS identity as the native PRE vector",()=>{
 const select=(draft)=>selectBoundPreFeatures({
  memberKey,horizon:"T-6h",selectedNativeTUtc:native,cutoffUtc:cutoff,
  issuedAtUtc:issued,sourceDraft:draft,sourceRecordId,supplemental:optional()
 });
 const val=(result,field)=>result.features.find(f=>f.featureName===field).value;
 const originDependent=["origin_metar_visibility_m","origin_metar_wind_kt","origin_taf_flight_category",
  "prior_aircraft_adsb_not_ground_reported","prior_aircraft_adsb_position_age_seconds",
  "prior_aircraft_turnaround_minutes","prior_route_departure_delay_median_minutes",
  "prior_airport_departure_delay_median_minutes","airport_congestion_1h"];
 for(const availability of [-1,-0,Date.parse(issued)+1]){
  const draft=sourceDraft();
  draft.temporaryFields.origin_icao.availableMs=availability;
  const result=select(draft);
  assert.equal(val(result,"origin_icao"),null);
  for(const field of originDependent)assert.equal(val(result,field),null,field);
  assert.equal(val(result,"destination_icao"),"OMAA");
  assert.equal(val(result,"destination_taf_flight_category"),"IFR");
  assert.equal(val(result,"operating_carrier"),"SQ");
  assert.equal(result.features.length,16);
 }
 const invalidDestination=sourceDraft();
 invalidDestination.temporaryFields.destination_icao.availableMs=-1;
 const selected=select(invalidDestination);
 for(const field of ["destination_icao","destination_taf_flight_category",
  "prior_aircraft_turnaround_minutes","prior_route_departure_delay_median_minutes"])
  assert.equal(val(selected,field),null,field);
 assert.equal(val(selected,"origin_icao"),"WSSS");
 assert.equal(val(selected,"origin_metar_wind_kt"),12);
 assert.equal(val(selected,"prior_airport_departure_delay_median_minutes"),8);
 assert.equal(val(selected,"airport_congestion_1h"),14);
 const boundary=sourceDraft();
 boundary.temporaryFields.origin_icao.availableMs=Date.parse(issued);
 boundary.temporaryFields.destination_icao.availableMs=Date.parse(issued);
 assert.equal(select(boundary).features.filter(x=>x.value!==null).length,16);
});
