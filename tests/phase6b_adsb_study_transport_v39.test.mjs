import test from "node:test";
import assert from "node:assert/strict";
import {adsbRetryNotBeforeV39,createAdsbStudyLedgerPortsV39,runAdsbStudyRuntimeAreaV39} from "../server/lib/disruption/phase6AdsbStudyTransport_v39.mjs";
const now="2026-12-10T06:35:00.000Z",sha=c=>c.repeat(64);
const scope={manifestSha256:sha("a"),reviewSha256:sha("b"),validFromUtc:"2026-12-10T00:00:00.000Z",validUntilUtc:"2026-12-11T00:00:00.000Z",dailyMax:384,areas:[{areaId:"HUB",lat:1.36,lon:103.99,radiusNm:60}],independentlyVerified:true,stopClear:true,odblAndFidsUseRightsVerified:true,liveSourceAccessVerified:true};
const row={manifestSha256:scope.manifestSha256,areaId:"HUB",flightInstanceId:"flight-123",populationQueryId:"query-123",originalResponseSha256:sha("c"),identityReviewSha256:sha("d"),independentOperatingLegAndAircraftLink:true,aircraftSwapOrConflict:false,icao24Hex:"abc123",callsign:"SIA123",assignmentAvailableAtUtc:"2026-12-10T05:30:00.000Z",observeFromUtc:"2026-12-10T06:00:00.000Z",observeUntilUtc:"2026-12-10T09:00:00.000Z",sourceExpiresAtUtc:"2026-12-10T10:00:00.000Z"};
function fixture(response=200,opts={}){
 const calls={get:0,reserve:0,commit:0,finish:[]};
 const custody={readAuthenticatedScope:async()=>scope,readScopedOriginalRoster:async()=>[row],clockUtc:async()=>now,verifyStillAdmitted:async()=>true,
  commitScopedCandidatesOnce:async(k,receipt,rows)=>{calls.commit++;assert.equal(rows.length,1);assert.equal(rows[0].flightInstanceId,row.flightInstanceId);assert.equal(rows[0].position.groundState,"NOT_GROUND_REPORTED");return {receiptSha256:sha("f"),count:1};},verifyScopedCommit:async()=>true,...opts.custody};
 const ledger={reserveOnce:async k=>{calls.reserve++;return {...k,status:"NEW_RESERVED",receiptSha256:sha("e"),dayAttemptNumber:1};},verifyStillAdmitted:async()=>true,finishOnce:async(k,receipt,status,retry)=>{calls.finish.push({status,retry});return true;},...opts.ledger};
 const fetchImpl=async(url,o)=>{calls.get++;assert.equal(url,"https://api.adsb.lol/v2/point/1.36/103.99/60");assert.deepEqual(o.headers,{accept:"application/json"});assert.equal(o.redirect,"error");assert.equal(o.method,"GET");if(response==="throw")throw Error("private");
  return new Response(response===200?JSON.stringify({now:Date.parse(now),ac:[{hex:"abc123",flight:"SIA123",lat:1.36,lon:103.99,seen_pos:5,gs:340,alt_baro:15000},{hex:"abc456",flight:"OTHER",lat:1.36,lon:103.99,seen_pos:5,alt_baro:17000}]}):"",{status:response,headers:response===429?{"Retry-After":"7200"}:{}});};
 return {custody,ledger,fetchImpl,calls};
}
test("I244 real existing normalizer and bounded transport produce only matching candidate, not certified ETA",async()=>{
 const f=fixture(),r=await runAdsbStudyRuntimeAreaV39(f,"HUB");
 assert.equal(r.status,"ADSB_CANDIDATE_COMMIT_READBACK_VERIFIED");assert.equal(r.candidateRowsVerified,1);assert.equal(r.actualEtaCertified,false);assert.equal(r.paidProviderCalls,0);assert.equal(r.requestLedgerReadbackVerified,true);assert.equal(f.calls.get,1);assert.equal(f.calls.commit,1);assert.deepEqual(f.calls.finish,[{status:"HTTP_RESPONSE",retry:null}]);
 assert.equal(JSON.stringify(r).includes("abc123"),false);
});
test("rate limits durably record exact Retry-After, unknown transport conservatively backs off",async()=>{
 for(const [status,outcome,retry] of [[429,"HTTP_BACKOFF","2026-12-10T08:35:00.000Z"],["throw","TRANSPORT_UNKNOWN","2026-12-11T06:35:00.000Z"]]){
  const f=fixture(status),r=await runAdsbStudyRuntimeAreaV39(f,"HUB");assert.equal(r.requestLedgerReadbackVerified,true);assert.equal(r.sharedBackoffCommitted,true);assert.equal(f.calls.get,1);assert.equal(f.calls.commit,0);assert.deepEqual(f.calls.finish,[{status:outcome,retry}]);
 }
 assert.equal(adsbRetryNotBeforeV39("Thu, 10 Dec 2026 09:35:00 GMT",now),"2026-12-10T09:35:00.000Z");
 assert.equal(adsbRetryNotBeforeV39("0",now),"2026-12-10T06:50:00.000Z");
 assert.equal(adsbRetryNotBeforeV39("invalid",now),"2026-12-11T06:35:00.000Z");
 assert.throws(()=>adsbRetryNotBeforeV39("999999999999999999999999",now));
});
test("uncommissioned/STOP, unacknowledged ledger, no GET or replay",async()=>{
 assert.equal((await runAdsbStudyRuntimeAreaV39({},"HUB")).status,"ADSB_RUNTIME_NOT_COMMISSIONED");
 const f=fixture(200,{custody:{readAuthenticatedScope:async()=>({...scope,stopClear:false})}});assert.equal((await runAdsbStudyRuntimeAreaV39(f,"HUB")).publicGetAttempts,0);assert.equal(f.calls.reserve,0);
 const g=fixture(200,{ledger:{verifyStillAdmitted:async()=>false}});const x=await runAdsbStudyRuntimeAreaV39(g,"HUB");assert.equal(x.publicGetAttempts,0);assert.deepEqual(g.calls.finish,[{status:"NO_GET",retry:null}]);
 const h=fixture(429,{ledger:{finishOnce:async()=>false}});const y=await runAdsbStudyRuntimeAreaV39(h,"HUB");assert.equal(y.status,"ADSB_REQUEST_LEDGER_FINISH_UNKNOWN_NO_REPLAY");assert.equal(y.requestLedgerReadbackVerified,false);assert.equal(h.calls.get,1);
});
test("SQL adapter requires independent readback and exact boolean receipt",async()=>{
 const calls=[];const writer={query:async(s,p)=>{calls.push(["write",s,p]);return {rows:[s.includes("reserve_v39")?{status:"NEW_RESERVED",receipt_sha256:sha("e"),day_attempt_number:1}:{ok:true}]};}},reader={query:async(s,p)=>{calls.push(["read",s,p]);return {rows:[{ok:true}]};}};
 const ledger=createAdsbStudyLedgerPortsV39(writer,reader);const k={manifestSha256:scope.manifestSha256,reviewSha256:scope.reviewSha256,areaId:"HUB",slotStartUtc:"2026-12-10T06:30:00.000Z",chargeDayUtc:"2026-12-10",dailyMax:384};
 const q=await ledger.reserveOnce(k);assert.equal(q.status,"NEW_RESERVED");assert.equal(await ledger.verifyStillAdmitted(k,q.receiptSha256),true);assert.equal(await ledger.finishOnce(k,q.receiptSha256,"NO_GET",null),true);
 assert.deepEqual(calls.map(x=>x[0]),["write","read","write","read"]);assert.throws(()=>createAdsbStudyLedgerPortsV39(writer,writer));
});

test("reviewed optional key goes only to exact provider, invalid key cannot reserve",async()=>{
 const f=fixture();const real=f.fetchImpl;let seen=0;
 const r=await runAdsbStudyRuntimeAreaV39({...f,apiKey:"test-key-123",fetchImpl:(u,o)=>{assert.equal(o.headers["x-api-key"],"test-key-123");seen++;return real(u,{...o,headers:{accept:"application/json"}});}},"HUB");assert.equal(seen,1);assert.equal(r.candidateRowsVerified,1);assert.ok(!JSON.stringify(r).includes("test-key-123"));
 const bad=fixture();const result=await runAdsbStudyRuntimeAreaV39({...bad,apiKey:"bad\nkey"},"HUB");assert.equal(result.publicGetAttempts,0);assert.equal(bad.calls.reserve,0);
});

test("C008/I244: actual normalizer and ledger retain one live peer from a two-match area response",async()=>{
 const late="2026-12-10T06:35:01.000Z";
 const peer={...row,flightInstanceId:"flight-456",populationQueryId:"query-456",
  icao24Hex:"abc456",callsign:"OTHER",sourceExpiresAtUtc:late};
 let clocks=0;
 const verified=[];
 const f=fixture(200,{custody:{
  readScopedOriginalRoster:async()=>[row,peer],
  clockUtc:async()=>++clocks<6?now:late,
  verifyScopedCommit:async(k,receipt,count)=>{verified.push(count);return true;}
 }});
 const r=await runAdsbStudyRuntimeAreaV39(f,"HUB");
 assert.equal(r.status,"ADSB_CANDIDATE_COMMIT_READBACK_VERIFIED");
 assert.equal(r.matched,2);assert.equal(r.expiredBeforeCommit,1);
 assert.equal(r.candidateRowsVerified,1);assert.deepEqual(verified,[1]);
 assert.equal(r.requestLedgerReadbackVerified,true);
 assert.equal(f.calls.reserve,1);assert.equal(f.calls.get,1);assert.equal(f.calls.commit,1);
 assert.deepEqual(f.calls.finish,[{status:"HTTP_RESPONSE",retry:null}]);
 assert.equal(r.actualEtaCertified,false);assert.equal(r.physicalOutcomeCertified,false);
});

// The reservation still consumes its original request slot; no replay or
// free extra quota. Another area can independently admit its own request.
test("C008: targets elapsed locally after positive admission, exact terminal ledger required",async()=>{
 const late="2026-12-10T06:35:01.000Z";
 for(const mode of ["before_get","after_get","stop","slot","unknown_finish"]){
  let clocks=0,checks=0;
  const target={...row,sourceExpiresAtUtc:late};
  const f=fixture(200,{custody:{readScopedOriginalRoster:async()=>[target],
   clockUtc:async()=>{const n=++clocks;
    if(mode==="slot"&&n>=3)return "2026-12-10T06:45:00.000Z";
    return n>=(mode==="after_get"?6:3)?late:now;},
   verifyStillAdmitted:async()=>{checks++;return mode!=="stop";}
  },ledger:{...(mode==="unknown_finish"?{finishOnce:async()=>false}:{})}});
  const r=await runAdsbStudyRuntimeAreaV39(f,"HUB");
  if(mode==="before_get")assert.equal(r.status,"ADSB_RESERVED_TARGETS_ELAPSED_NO_GET_NO_REPLAY");
  if(mode==="after_get")assert.equal(r.status,"ADSB_ALL_MATCHES_ELAPSED_NO_COMMIT_NO_REPLAY");
  if(mode==="slot"||mode==="stop")assert.equal(r.status,"ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY");
  if(mode==="unknown_finish")assert.equal(r.status,"ADSB_REQUEST_LEDGER_FINISH_UNKNOWN_NO_REPLAY");
  assert.equal(f.calls.reserve,1);assert.equal(f.calls.commit,0);
  assert.equal(f.calls.get,mode==="after_get"?1:0);
  if(mode!=="unknown_finish")assert.equal(r.requestLedgerReadbackVerified,true);
  if(mode==="before_get")assert.deepEqual(f.calls.finish,[{status:"NO_GET",retry:null}]);
  if(mode==="after_get"){assert.equal(r.matched,1);assert.equal(r.expiredBeforeCommit,1);assert.deepEqual(f.calls.finish,[{status:"HTTP_RESPONSE",retry:null}]);}
 }
});
