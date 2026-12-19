// Exact complete-main test of the existing bitemporal SQL port and the
// protected UV022 receipt binder. No database credentials or provider calls.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createP7ReviewedHistoryAsOfReadback} from "../server/lib/disruption/historicalFeatureStore_v3.ts";
import {bindReviewedPreSupplementalConnection} from "../server/collection/adsb-pre.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
test("I296/T293: original bitemporal lookup feeds the protected history receipt only through its explicit executor",async()=>{
 const issue="2026-12-20T05:55:00.000Z",prior="2026-12-20T05:00:00.000Z",native="2026-12-20T12:00:00.000Z",cutoff="2026-12-20T06:00:00.000Z";
 const field="prior_route_departure_delay_median_minutes",entity="reviewed-WSSS-YSSY",signal=new AbortController().signal;
 const entry={originIcao:"WSSS",destinationIcao:"YSSY",observedAtUtc:prior,publishedAtUtc:prior,availableAtUtc:prior,validFromUtc:prior,validToUtc:null,evidenceSha256:h("source payload"),field,value:-12,supportCount:5,coverageComplete:true};
 const historyBytes=Buffer.from(JSON.stringify([entry]));
 const receipt={memberKey:"leg:history-native",originIcao:"WSSS",destinationIcao:"YSSY",predictionIssueUtc:issue,selectedNativeTUtc:native,cutoffUtc:cutoff,horizon:"T-6h",reviewedHistorySha256:h(historyBytes),reviewedRightsSha256:h("rights review"),reviewedHistoryPolicySha256:h("policy"),historyBytes,independentHistoryReviewAccepted:true,independentRightsReviewAccepted:true,independentlyAuthenticated:true,manifestSha256:h("manifest"),rightsSha256:h("rights"),reviewedRouteEntityId:entity};
 const claim={flightInstanceId:receipt.memberKey,selectedNativeTUtc:native,horizon:"T-6h",cutoffUtc:cutoff,manifestSha256:receipt.manifestSha256,rightsSha256:receipt.rightsSha256};
 let n=0;
 const readHistoricalAsOfRows=createP7ReviewedHistoryAsOfReadback({query:async(sql,params)=>{
  n++;assert.match(sql,/FROM clean\.historical_feature_store/);
  assert.match(sql,/information_available_at <= \$4/);
  assert.match(sql,/valid_to IS NULL OR valid_to > \$4/);
  assert.deepEqual(params,["route",entity,[field],issue]);
  return {rows:[{entity_type:"route",entity_id:entity,feature_name:field,feature_value:-12,feature_text:null,source:"reviewed archive",source_version:"fixture",source_timestamp:new Date(prior),information_available_at:new Date(prior),valid_from:new Date(prior),valid_to:null,batch_id:null,payload_sha256:entry.evidenceSha256}]};
 }});
 const read=bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{readReviewedHistory:async()=>receipt,readHistoricalAsOfRows}});
 const got=await read({claim,permit:{airportIcao:"WSSS"},fieldNames:[field],signal});
 assert.equal(got[0].value,-12);assert.equal(got.unavailableSources,0);assert.equal(n,1);
 await assert.rejects(readHistoricalAsOfRows({entityType:"tail",entityId:entity,fieldNames:[field],issuedAtUtc:issue,signal}),/READBACK_SCOPE/);
 assert.equal(n,1);assert.throws(()=>createP7ReviewedHistoryAsOfReadback(),/EXPLICIT_READER_REQUIRED/);
});
