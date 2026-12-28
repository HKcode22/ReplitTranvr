import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {loadFidsFrame,compileFidsSource} from "../server/collection/fids.mjs";

const bytes=Buffer.from(JSON.stringify({opportunityId:"q1",manifestSha256:"a".repeat(64),contractSha256:"b".repeat(64),airportIcao:"WSSS",
 fromLocal:"2026-10-31T08:00",toLocal:"2026-10-31T12:00",direction:"Departure",
 filters:{withCancelled:false,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},maxRows:100,maxBodyBytes:8192,
 dispatchStartMs:100,dispatchEndMs:200,timeoutMs:2000}));
const binding={kind:"SOURCE",frame:loadFidsFrame(bytes,createHash("sha256").update(bytes).digest("hex")),
 from:Date.parse("2026-10-31T00:00Z"),to:Date.parse("2026-10-31T04:00Z"),airportIanaTimezone:"Asia/Singapore",providerContractSha256:"c".repeat(64),
 sourceCustody:{providerApiVersion:"v1",fidsProtocolVersion:"v1",conditionalService:{cohortStartUtc:"2026-10-31T00:00:00.000Z",protocolSha256:"d".repeat(64)}}};
const departure=(number,extra={})=>({number,codeshareStatus:"IsOperator",departure:{airport:{icao:"WSSS"},scheduledTime:{utc:"2026-10-31T01:00Z"}},
 arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:"2026-10-31T08:00Z"}},...extra});
const rows=list=>compileFidsSource(Buffer.from(JSON.stringify({departures:list})),binding,"00000000-0000-4000-8000-000000000000",150).rows;

test("a flight without a leg ID keeps the labellable identity when the provider marks it not private and not charter",()=>{
 const unmarked=rows([departure("SQ 1")])[0];
 const marked=rows([departure("SQ 1",{isCargo:false,isPrivate:false,isCharter:false})])[0];
 for(const row of [unmarked,marked]){
  assert.equal(row.codeshare_resolution_status,"g5a_conditional_operator_composite_no_native_id");
  assert.equal(row.scope_classification,"unknown");
 }
 assert.equal(marked.canonical_flight_instance_id,unmarked.canonical_flight_instance_id);
 assert.notEqual(rows([departure("SQ 1",{isCharter:true})])[0].codeshare_resolution_status,"g5a_conditional_operator_composite_no_native_id");
});
