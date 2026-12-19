// Disposable complete-main only: both original Stage14 selectors and the
// clean selector consume the same synthetic normalized member and reviewed
// observation values. No provider or database connection, no rights claim.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {FEATURE_NAMES,PRE_FEATURE_SOURCES,selectBoundPreFeatures,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
import {selectP5EStage14BoundRouteFeatures} from "../server/lib/disruption/phase5AmendmentEStage14BoundRouteFeatures_v39.ts";
import {selectP5EReviewedSupplementalFeatures} from "../server/lib/disruption/phase5AmendmentESignedSupplementalFeatures_v39.ts";
import {phase7SelectedFeatureDigest} from "../server/lib/disruption/phase7SignedPreFieldProof_v39.ts";
const hash=x=>createHash("sha256").update(x).digest("hex");
const issued=Date.parse("2026-12-17T12:00:00.000Z"),iso=x=>new Date(x).toISOString();
const original=hash("synthetic exact original"),flight="synthetic-flight-1",query="abcdef01-1234-4123-8123-123456789abc";
const values=["WSSS","YSSY","SQ",iso(issued+36000000),iso(issued+21600000+900000),"Expected",1500,0,"VFR","IFR",90,false,120,-15,18,23];
test("I294/T291: all sixteen exact feature values and signed digests match at the native Stage14 and clean selectors",()=>{
 for(const horizon of ["T-24h","T-6h","T-90m"]){
  const cutoff=issued+1000,native=cutoff+{"T-24h":86400000,"T-6h":21600000,"T-90m":5400000}[horizon],memberAt=issued-1000;
  const rows=FEATURE_NAMES.slice(2).map((field,j)=>{
   const source=PRE_FEATURE_SOURCES[field],fids=source==="AERODATABOX_FIDS",adsb=source==="ADSB_LOL";
   const airport=field==="destination_taf_flight_category"?"YSSY":"WSSS";
   return {flightInstanceId:flight,field,value:values[j+2],source,sourceRecordId:fids?original:hash(field),
    observedAtUtc:iso(adsb?issued-120000:issued-2000),availableAtUtc:iso(memberAt),rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW",
    ...(fids?{}:{airportIcao:airport,stationIcao:airport,stationDistanceKm:0,validFromUtc:iso(issued-3600000),validToUtc:iso(native+3600000),destinationIcao:"YSSY",reviewedHistorySha256:hash("history review"),reviewedPhysicalAircraftLinkSha256:hash("leg"),reviewedODbLUseReviewSha256:hash("rights")})};
  });
  const common={flightInstanceId:flight,horizon,selectedNativeTUtc:iso(native),cutoffUtc:iso(cutoff),issuedAtUtc:iso(issued)};
  const route=selectP5EStage14BoundRouteFeatures({...common,expectedOriginalResponseSha256:original,expectedPopulationQueryId:query,originalSourceUseIndependentlyReviewedOutsideThisFunction:true,normalizedMember:{analytic_identity_id:flight,population_query_id:query,response_hash:original,dep_airport_icao:"WSSS",arr_airport_icao:"YSSY",available_at:new Date(memberAt),fids_retrieval_utc:new Date(issued-2000)}});
  const supplement=selectP5EReviewedSupplementalFeatures({...common,sourceOriginalSha256:original,sourcePopulationQueryId:query,memberAvailableAtUtc:iso(memberAt),originIcao:"WSSS",destinationIcao:"YSSY",
   bundle:{schema:"v39.phase5.e-signed-source-supplement.v1",flightInstanceId:flight,populationQueryId:query,originalResponseSha256:original,observationsSha256:hash(JSON.stringify(rows)),externalSourceAndContentsReviewReceiptSha256:hash("synthetic review"),fields:FEATURE_NAMES.slice(2),observations:rows}});
  const temporaryFields=Object.fromEntries(FEATURE_NAMES.slice(0,6).map((field,i)=>[field,{state:"observed",availableMs:memberAt,value:field.endsWith("_utc")?Date.parse(values[i]):values[i]}]));
  const clean=selectBoundPreFeatures({...common,memberKey:flight,sourceRecordId:original,sourceDraft:{status:"MATCHED_TEMPORARY_FIELD_DRAFT",memberKey:flight,temporaryFields},supplemental:rows.filter(r=>r.source!=="AERODATABOX_FIDS").map(r=>({...r,memberKey:flight}))});
  const legacy=[...route.features,...supplement.features];
  assert.deepEqual(clean.features.map(x=>x.value),values);
  assert.deepEqual(legacy.map(x=>x.featureName),FEATURE_NAMES);
  assert.deepEqual(legacy,clean.features);
  for(let i=0;i<legacy.length;i++)assert.equal(phase7SelectedFeatureDigest(legacy[i]),selectedPreFeatureDigest(clean.features[i]));
 }
});


test("I302/T299: malformed FIDS values cannot become selected feature evidence",()=>{
 const cutoff=issued+1000,native=cutoff+21600000,memberAt=issued-1000;
 const common={memberKey:flight,horizon:"T-6h",selectedNativeTUtc:iso(native),cutoffUtc:iso(cutoff),issuedAtUtc:iso(issued),sourceRecordId:original};
 const temporaryFields={origin_icao:{state:"observed",availableMs:memberAt,value:"WSSS"},destination_icao:{state:"observed",availableMs:memberAt,value:"bad!"},operating_carrier:{state:"observed",availableMs:memberAt,value:123},reported_pre_departure_status:{state:"observed",availableMs:memberAt,value:true},scheduled_arrival_utc:{state:"observed",availableMs:memberAt,value:native+3600000},provider_revised_departure_utc:{state:"observed",availableMs:memberAt,value:native+60000}};
 const result=selectBoundPreFeatures({...common,sourceDraft:{status:"MATCHED_TEMPORARY_FIELD_DRAFT",memberKey:flight,temporaryFields}});
 const byName=Object.fromEntries(result.features.map(x=>[x.featureName,x]));
 for(const name of ["destination_icao","operating_carrier","reported_pre_departure_status"]){assert.equal(byName[name].value,null);assert.equal(byName[name].sourceVersion,null);assert.equal(result.diagnostics[name],"SOURCE_VALUE_INVALID");}
 assert.equal(byName.origin_icao.value,"WSSS");assert.equal(byName.scheduled_arrival_utc.value,iso(native+3600000));assert.equal(byName.provider_revised_departure_utc.value,iso(native+60000));
 // Noncanonical carrier strings stay missing locally; other FIDS slots
 // remain eligible. Use the same 2/3 uppercase domain as Packet B.
 for(const carrier of ["SQ extended","sq","ABCD","A","AA!"]){
  const fields={...temporaryFields,operating_carrier:{state:"observed",availableMs:memberAt,value:carrier}};
  const selected=selectBoundPreFeatures({...common,sourceDraft:{status:"MATCHED_TEMPORARY_FIELD_DRAFT",memberKey:flight,temporaryFields:fields}});
  const byName=Object.fromEntries(selected.features.map(x=>[x.featureName,x]));
  assert.equal(byName.operating_carrier.value,null,carrier);
  assert.equal(selected.diagnostics.operating_carrier,"SOURCE_VALUE_INVALID");
  assert.equal(byName.origin_icao.value,"WSSS");
 }
 for(const carrier of ["SQ","SIA","A1"]){
  const fields={...temporaryFields,operating_carrier:{state:"observed",availableMs:memberAt,value:carrier}};
  const selected=selectBoundPreFeatures({...common,sourceDraft:{status:"MATCHED_TEMPORARY_FIELD_DRAFT",memberKey:flight,temporaryFields:fields}});
  assert.equal(selected.features.find(x=>x.featureName==="operating_carrier").value,carrier);
 }

});
