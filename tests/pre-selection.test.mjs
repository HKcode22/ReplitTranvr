import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {selectBoundPreFeatures,FEATURE_NAMES} from "../server/collection/pre.mjs";
const now=Date.parse("2026-12-15T12:00:00.000Z"),iso=n=>new Date(n).toISOString(),id="leg:fixture";
const input={memberKey:id,horizon:"T-6h",selectedNativeTUtc:iso(now+21600000+1000),cutoffUtc:iso(now+1000),issuedAtUtc:iso(now),sourceRecordId:createHash("sha256").update("fixture original").digest("hex"),sourceDraft:{memberKey:id,status:"MATCHED_TEMPORARY_FIELD_DRAFT",temporaryFields:{origin_icao:{state:"observed",value:"WSSS",availableMs:now-10},scheduled_arrival_utc:{state:"observed",value:now+43200000,availableMs:now-10},provider_revised_departure_utc:{state:"observed",value:now+21600000+900000,availableMs:now-10},reported_pre_departure_status:{state:"observed",value:"Expected",availableMs:now+1}}}};
const weather=(field,value,at,sourceRecordId,rightsDisposition="EXTERNALLY_REVIEWED_ALLOW")=>({
 memberKey:id,field,value,source:field.includes("taf")?"NOAA_TAF":"NOAA_METAR",
 sourceRecordId,availableAtUtc:iso(at),observedAtUtc:iso(at-1000),rightsDisposition,
 ...(field.includes("taf")?{airportIcao:"WSSS",stationIcao:"WSSS",
  validFromUtc:iso(now-3600000),validToUtc:iso(now+21600000+2000)}:{})
});
test("one as-of selector joins real parsed FIDS and optional sources with exact UTC conversion",()=>{
 const x=selectBoundPreFeatures({...input,supplemental:[weather("origin_metar_wind_kt",12,now-10000,"wind-1"),weather("origin_metar_wind_kt",99,now+1,"future"),weather("origin_metar_visibility_m",1000,now-1000,"visibility-1","HOLD_UNVERIFIED"),weather("origin_taf_flight_category","VFR",now-1000,"taf-1"),weather("origin_taf_flight_category","IFR",now-1000,"taf-2")]});
 assert.deepEqual(x.features.map(v=>v.featureName),FEATURE_NAMES);const vals=Object.fromEntries(x.features.map(f=>[f.featureName,f.value]));
 assert.equal(vals.origin_icao,"WSSS");assert.equal(vals.scheduled_arrival_utc,iso(now+43200000));assert.equal(vals.provider_revised_departure_utc,iso(now+21600000+900000));assert.equal(vals.origin_metar_wind_kt,12);assert.equal(vals.origin_metar_visibility_m,null);assert.equal(vals.origin_taf_flight_category,null);assert.equal(vals.reported_pre_departure_status,null);assert.equal(x.diagnostics.origin_taf_flight_category,"AMBIGUOUS_LATEST_SOURCE");
 assert.equal(x.sourceRightsIndependentlyVerifiedHere,false);
});
test("missing or ambiguous optional observations cannot invent features; ineligible original never proceeds",()=>{
 const x=selectBoundPreFeatures(input);assert.equal(x.features.length,16);assert.equal(x.features.filter(f=>f.value!==null).length,3);
 assert.throws(()=>selectBoundPreFeatures({...input,sourceDraft:{...input.sourceDraft,status:"HOLD_ORIGINAL_IDENTITY_DRIFT"}}),/PRE_SELECTED_SOURCE_SCOPE/);
 assert.throws(()=>selectBoundPreFeatures({...input,issuedAtUtc:input.cutoffUtc}),/PRE_SELECTED_SOURCE_SCOPE/);
});


test("F026/S005: TAF must match source-bound ICAO and cover the frozen native flight time",()=>{
 const valid=weather("origin_taf_flight_category","IFR",now-1000,"taf-valid");
 const conditions=[
  [valid,"IFR"],
  [{...valid,stationIcao:"YSSY"},null],
  [{...valid,airportIcao:"YSSY"},null],
  [{...valid,validFromUtc:iso(now+21600000+2000)},null],
  [{...valid,validToUtc:iso(now+21600000+1000)},null],
  [{...valid,validFromUtc:undefined},null],
  [{...valid,observedAtUtc:null},null]
 ];
 for(const [candidate,want]of conditions){
  const result=selectBoundPreFeatures({...input,supplemental:[candidate]});
  const value=result.features.find(x=>x.featureName==="origin_taf_flight_category").value;
  assert.equal(value,want);
  assert.equal(result.features.find(x=>x.featureName==="origin_icao").value,"WSSS","optional forecast may never veto FIDS");
 }
 const noAirport={...input,sourceDraft:{...input.sourceDraft,temporaryFields:{
  ...input.sourceDraft.temporaryFields,origin_icao:{state:"missing"}
 }}};
 assert.equal(selectBoundPreFeatures({...noAirport,supplemental:[valid]}).features.find(x=>x.featureName==="origin_taf_flight_category").value,null);
});
