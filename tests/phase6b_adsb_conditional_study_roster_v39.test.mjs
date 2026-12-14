import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {addCanonicalFidsEnvelopeHashV39} from "../server/lib/disruption/fidsEnvelopeCanonical_v39.ts";
import {p5ConditionalStage14Id} from "../server/lib/disruption/phase5ConditionalServiceIdentity_v39.ts";
import {compileAdsbConditionalOriginalRosterV39,readAdsbConditionalStudyRosterV39} from "../server/lib/disruption/phase6AdsbConditionalStudyRoster_v39.mjs";
import {planAdsbStudyAreaPollV39,matchAdsbStudyPositionsV39} from "../server/lib/disruption/phase6AdsbStudyFlightCollection_v39.mjs";
const h=x=>x.repeat(64),t=x=>"2026-12-10T"+x+":00.000Z",now=t("11:20"),cohort=t("08:00");
const scope={manifestSha256:h("a"),reviewSha256:h("b"),fidsRightsReviewSha256:h("c"),conditionalProtocolSha256:h("d"),validFromUtc:t("00:00"),validUntilUtc:t("23:59"),dailyMax:384,areas:[{areaId:"HUB",airportIcao:"WSSS",lat:1.36,lon:103.99,radiusNm:60}],independentlyVerified:true,stopClear:true,odblAndFidsUseRightsVerified:true,liveSourceAccessVerified:true,allowConditionalServiceCandidateTracking:true};
const id=p5ConditionalStage14Id({carrier:"SQ",number:"78",origin:"WSSS",destination:"YSSY"},cohort),pop="c23e4567-e89b-42d3-a456-426614174013";
const f={number:"SQ 0078",codeshareStatus:"IsOperator",isCargo:false,callSign:"SIA78",aircraft:{modeS:"ABC123"},departure:{scheduledTime:{utc:t("11:00")}},arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:t("19:00")}}};
const member={population_query_id:pop,response_hash:h("e"),provider_content_expired_at_utc:null,population_member_id:"member-123",analytic_identity_id:id,canonical_flight_instance_id:id,scope_classification:"unknown",codeshare_resolution_status:"g5a_conditional_operator_composite_no_native_id",source_type:"fids",query_direction:"Departure",population_role:"requested_airport_primary",source_airport_icao:"WSSS",dep_airport_icao:"WSSS",arr_airport_icao:"YSSY",flight_number:"SQ78",dep_scheduled_utc:t("11:00"),available_at:t("09:02"),call_sign:"SIA78"};
function original(rows=[f],over={}){
 const bytes=Buffer.from(JSON.stringify({departures:rows,arrivals:[]})),bodyHash=createHash("sha256").update(bytes).digest("hex");
 const payload=addCanonicalFidsEnvelopeHashV39({fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",direction:"Departure",airportIcao:"WSSS",endpointKind:"airport_local_fids",withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false,phase5ConditionalService:{protocolSha256:scope.conditionalProtocolSha256,cohortStartUtc:cohort}},payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",bodySha256:bodyHash,bodyLengthBytes:bytes.length,bodyBase64:bytes.toString("base64")},departures:rows,arrivals:[],fetchedAtUtc:t("09:00")});
 return {manifest_sha256:scope.manifestSha256,state:"ACTIVE",github_run_id:"12345",attempt_run_id:"12345",horizon:"T-90m",airport_icao:"WSSS",population_query_id:pop,response_hash:h("e"),fids_response_hash:h("e"),decoded_original_body_sha256:bodyHash,rights_review_sha256:scope.fidsRightsReviewSha256,bound_rights:scope.fidsRightsReviewSha256,normalized_members_count:1,raw_expired_at_utc:null,raw_persisted_at_utc:t("09:00"),source_available:t("09:01"),bound_at_utc:t("09:02"),source_expires_at_utc:t("23:00"),service_window_start_utc:cohort,service_window_end_utc:t("14:00"),raw_payload:payload,...over};
}
test("actual same conditional PRE study key, exact original transponder and no PRE prerequisite",()=>{
 const x=compileAdsbConditionalOriginalRosterV39(scope,original(),[member],now);
 assert.equal(x.privateRoster.length,1);assert.equal(x.privateRoster[0].flightInstanceId,id);assert.equal(x.privateRoster[0].independentOperatingLegAndAircraftLink,false);
 assert.equal(x.privateRoster[0].assignmentEvidenceTier,"CONDITIONAL_QUERY_FILTERED_SERVICE");assert.equal(x.privateRoster[0].icao24Hex,"abc123");
 assert.equal(JSON.stringify(x).includes("abc123"),false);assert.equal(JSON.stringify(x).includes(id),false);
 const plan=planAdsbStudyAreaPollV39(scope,x.privateRoster,"HUB",now);assert.equal(plan.targets.length,1);
 assert.equal(planAdsbStudyAreaPollV39({...scope,allowConditionalServiceCandidateTracking:false},x.privateRoster,"HUB",now).targets.length,0);
 const rows=matchAdsbStudyPositionsV39(plan,{points:[{identity:"UNLINKED_AIRCRAFT_CANDIDATE",originalAeroDataBoxFlightMatched:false,runwayEventActualVerified:false,timing:"PROVIDER_NOW_MINUS_SEEN_POS_APPROXIMATE",icao24Hex:"abc123",callsign:"SIA78",receivedAtUtc:now,approximatePositionUtc:"2026-12-10T11:19:55.000Z"}]},now);
 assert.equal(rows.length,1);assert.equal(rows[0].conditionalServiceOnly,true);assert.equal(rows[0].independentOperatingLegAndAircraftLink,false);assert.equal(rows[0].actualMovementOrEtaCertified,false);
});
test("no identity inflation, missing ModeS/callsign, ambiguous raw operator, exact custody and expiry",()=>{
 const make=(rows,ms=[member],over={})=>compileAdsbConditionalOriginalRosterV39(scope,original(rows,over),ms,now);
 assert.equal(make([{...f,aircraft:{}}]).privateRoster.length,0);
 assert.equal(make([f],[{...member,call_sign:"WRONG"}]).privateRoster.length,0);
 assert.equal(make([f,{...f,departure:{scheduledTime:{utc:t("15:00")}}}]).privateRoster.length,0);
 assert.equal(make([{...f,codeshareStatus:"IsCodeshared"}]).privateRoster.length,0);
 assert.equal(make([{...f,id:"native-id"}]).privateRoster.length,0);
 assert.equal(make([f],[{...member,canonical_flight_instance_id:"leg:g5a:"+h("f")}]).privateRoster.length,0);
 // More than two stored rows with the same identity stay ambiguous; no
 // third or later row can restore a unique candidate.
 const repeated=[member,{...member,population_member_id:"member-124"},{...member,population_member_id:"member-125"}];
 assert.equal(make([f],repeated,{normalized_members_count:3}).privateRoster.length,0);
 assert.throws(()=>make([f],[member,member],{normalized_members_count:2}));
 assert.throws(()=>make([f],[member],{source_expires_at_utc:now}));
 assert.throws(()=>make([f],[member],{bound_rights:h("f")}));
 assert.throws(()=>make([f],[member],{attempt_run_id:"67890"}));
 assert.throws(()=>make([f],[]));
 const o=original();o.raw_payload.departures[0]={...f,callSign:"CHANGED"};
 assert.throws(()=>compileAdsbConditionalOriginalRosterV39(scope,o,[member],now));
});

test("I244 one bounded original/member read, real DB clock and read-only disposal",async()=>{
 const queries=[],scopeIdentity={login:"phase5_p5_source_login_20261108",actor:"phase5_fids_source_prod_20261107",db:"neondb",version:160006,ro:"on",primary:true,at:now};
 function fake(over={},options={}){
  let released=0,reads=0;
  const c={async query(sql,args){
   queries.push([sql,args]);
   if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return {rows:[]};
   if(sql.startsWith("SELECT session_user"))return {rows:[scopeIdentity]};
   if(sql.startsWith("SELECT q.query_digest")){
    assert.ok(sql.includes("q.service_window_start_utc <= $5::timestamptz + interval '45 minutes'"));
    assert.deepEqual(args,[scope.manifestSha256,scope.fidsRightsReviewSha256,["WSSS"],scope.conditionalProtocolSha256,now]);
    return {rows:options.ids??[{query_digest:h("f"),population_query_id:pop}]};
   }
   if(sql.startsWith("WITH original AS MATERIALIZED")){
    assert.match(sql,/combined AS MATERIALIZED/);
    assert.match(sql,/clock_timestamp\(\) read_at FROM combined/);
    assert.match(sql,/WHERE population_query_id=\$3::uuid ORDER BY analytic_identity_id,available_at,id LIMIT 2501/);
    assert.deepEqual(args,[scope.manifestSha256,(options.ids??[{query_digest:h("f")}])[reads].query_digest,(options.ids??[{population_query_id:pop}])[reads].population_query_id,scope.fidsRightsReviewSha256]);
    const row={...original(),members:[member],read_at:now,...over,...(options.originals?.[reads]??{})};reads++;
    return {rows:[row]};
   }
   if(sql==="SELECT clock_timestamp() at")return {rows:[{at:options.final??now}]};
   throw Error("unexpected SQL");
  },release(destroy){assert.equal(destroy,true);released++;}};
  return {pool:{connect:async()=>c},released:()=>released};
 }
 const good=fake(),r=await readAdsbConditionalStudyRosterV39(good.pool,scope);
 assert.equal(r.privateRoster.length,1);assert.equal(good.released(),1);
 assert.equal(queries.filter(([s])=>s.startsWith("WITH original AS MATERIALIZED")).length,1);
 assert.equal(queries.filter(([s])=>s==="SELECT clock_timestamp() at").length,1);
 const beforeFuture=queries.filter(([q])=>q.startsWith("WITH original AS MATERIALIZED")).length;
 const empty=fake({}, {ids:[]}),none=await readAdsbConditionalStudyRosterV39(empty.pool,scope);
 assert.equal(none.privateRoster.length,0);assert.equal(empty.released(),1);
 assert.equal(queries.filter(([q])=>q.startsWith("WITH original AS MATERIALIZED")).length,beforeFuture);
 const expired=fake({source_expires_at_utc:now}),x=await readAdsbConditionalStudyRosterV39(expired.pool,scope);
 assert.equal(x.counts.expiredDuringRead,1);assert.equal(x.privateRoster.length,0);
 for(const invalid of [{members:null},{read_at:"invalid"},{read_at:t("11:19")},{members:[]},{bound_rights:h("f")},{population_query_id:"c23e4567-e89b-42d3-a456-426614174014"}]) {
  const bad=fake(invalid);await assert.rejects(readAdsbConditionalStudyRosterV39(bad.pool,scope));assert.equal(bad.released(),1);
 }
 const other="c23e4567-e89b-42d3-a456-426614174014";
 const ids=[{query_digest:h("f"),population_query_id:pop},{query_digest:h("1"),population_query_id:other}];
 const next={population_query_id:other,members:[{...member,population_query_id:other}]};
 const goodTwo=fake({}, {ids,originals:[{read_at:t("11:21")},{...next,read_at:t("11:22")}],final:t("11:23")});
 const two=await readAdsbConditionalStudyRosterV39(goodTwo.pool,scope);assert.equal(two.privateRoster.length,2);assert.equal(goodTwo.released(),1);
 for(const options of [
  {ids,originals:[{read_at:t("11:22")},{...next,read_at:t("11:21")}],final:t("11:23")},
  {ids,originals:[{read_at:t("11:21")},{...next,read_at:t("11:22")}],final:t("11:21")},
  {ids:[{query_digest:"bad",population_query_id:pop}]},
  {ids:[{query_digest:h("f"),population_query_id:"bad"}]},
  {ids:[ids[0],{...ids[1],query_digest:ids[0].query_digest}]}
 ]){
  const bad=fake({},options);await assert.rejects(readAdsbConditionalStudyRosterV39(bad.pool,scope));assert.equal(bad.released(),1);
 }
 const finalExpired=fake({source_expires_at_utc:t("11:21")},{final:t("11:21")});
 const expiredAtFinal=await readAdsbConditionalStudyRosterV39(finalExpired.pool,scope);
 assert.equal(expiredAtFinal.privateRoster.length,0);
});
