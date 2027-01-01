import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {FEATURE_NAMES,loadFeaturePolicy,buildPrePacket,preserveReviewedPreOnce,reconcileReviewedPreOnce} from "../server/collection/pre.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const manifest="a".repeat(64);
function profile(extra={}){
 const fieldRules=Object.fromEntries(FEATURE_NAMES.map(n=>[n,{mode:"not_released"}]));
 fieldRules.origin_metar_wind_kt={mode:"integer",min:0,max:100};
 const bytes=Buffer.from(JSON.stringify({manifestSha256:manifest,dictionarySha256:"b".repeat(64),termsSha256:"c".repeat(64),derivedReviewSha256:"d".repeat(64),fieldRules,...extra}));
 return {bytes,p:loadFeaturePolicy(bytes,hash(bytes))};
}
const scope={manifestSha256:manifest,horizon:"T-6h",cohortBucket:1,split:"train",asOfMs:1000,qualityMask:0};
test("F026 S005 S014: all 16 canonical dispositions; approved observed integer, no raw or invented label",()=>{
 const {p}=profile();
 const {packet}=buildPrePacket(scope,{origin_metar_wind_kt:{state:"observed",value:12,availableMs:1000},scheduled_arrival_utc:{state:"observed",value:999,availableMs:1000},raw:"private"},p);
 assert.equal(FEATURE_NAMES.length,16);assert.equal(Object.keys(packet.fieldDispositions).length,16);assert.equal(Object.keys(packet.missingness).length,16);
 assert.deepEqual(packet.featureValues,{origin_metar_wind_kt:12});
 assert.equal(packet.fieldDispositions.scheduled_arrival_utc,"LONG_TERM_RIGHTS_REQUIRED");
 assert.equal(packet.missingness.origin_metar_wind_kt,false);assert.equal(packet.missingness.scheduled_arrival_utc,true);
 assert.equal(packet.labelState,"not_due");assert.equal("labels" in packet,false);assert.equal("raw" in packet,false);
});
test("F026 S005 S014: separately reviewed Packet B types preserve exact approved values without weakening fail-closed rights",()=>{
 const fieldRules=Object.fromEntries(FEATURE_NAMES.map(n=>[n,{mode:"not_released"}]));
 Object.assign(fieldRules,{
  origin_icao:{mode:"reference"},destination_icao:{mode:"reference"},operating_carrier:{mode:"reference"},
  scheduled_arrival_utc:{mode:"utc"},reported_pre_departure_status:{mode:"enum",values:["scheduled","delayed"]},
  prior_aircraft_adsb_not_ground_reported:{mode:"boolean"},origin_metar_visibility_m:{mode:"integer",min:0,max:100000},
  origin_metar_wind_kt:{mode:"number",min:0,max:250},prior_route_departure_delay_median_minutes:{mode:"number",min:-1440,max:2880},
  origin_taf_flight_category:{mode:"enum",values:["VFR","MVFR","IFR","LIFR"]}
 });
 const bytes=Buffer.from(JSON.stringify({manifestSha256:manifest,dictionarySha256:"b".repeat(64),termsSha256:"c".repeat(64),derivedReviewSha256:"d".repeat(64),fieldRules}));
 const p=loadFeaturePolicy(bytes,hash(bytes));
 const {packet,diagnostics}=buildPrePacket(scope,{
  origin_icao:{state:"observed",value:"KSFO",availableMs:900},
  destination_icao:{state:"observed",value:"WSSS",availableMs:900},
  operating_carrier:{state:"observed",value:"UA",availableMs:900},
  scheduled_arrival_utc:{state:"observed",value:"2026-12-17T04:00:00.000Z",availableMs:900},
  reported_pre_departure_status:{state:"observed",value:"delayed",availableMs:900},
  prior_aircraft_adsb_not_ground_reported:{state:"observed",value:false,availableMs:900},
  origin_metar_visibility_m:{state:"observed",value:16000,availableMs:900},
  origin_metar_wind_kt:{state:"observed",value:12.5,availableMs:900},
  prior_route_departure_delay_median_minutes:{state:"observed",value:-17.25,availableMs:900},
  origin_taf_flight_category:{state:"observed",value:"MVFR",availableMs:900},
  destination_taf_flight_category:{state:"observed",value:"VFR",availableMs:900}
 },p);
 assert.deepEqual(packet.featureValues,{
  origin_icao:"KSFO",destination_icao:"WSSS",operating_carrier:"UA",
  scheduled_arrival_utc:"2026-12-17T04:00:00.000Z",reported_pre_departure_status:"delayed",
  origin_metar_visibility_m:16000,origin_metar_wind_kt:12.5,origin_taf_flight_category:"MVFR",
  prior_aircraft_adsb_not_ground_reported:false,prior_route_departure_delay_median_minutes:-17.25
 });
 assert.equal(packet.fieldDispositions.destination_taf_flight_category,"LONG_TERM_RIGHTS_REQUIRED");
 assert.equal(diagnostics.destination_taf_flight_category,undefined);
});
test("F026 S004 S014: typed Packet B policy is exact and cannot smuggle arbitrary source strings",()=>{
 const base=Object.fromEntries(FEATURE_NAMES.map(n=>[n,{mode:"not_released"}]));
 const make=rules=>Buffer.from(JSON.stringify({manifestSha256:manifest,dictionarySha256:"b".repeat(64),termsSha256:"c".repeat(64),derivedReviewSha256:"d".repeat(64),fieldRules:{...base,...rules}}));
 for(const rules of [
  {origin_metar_wind_kt:{mode:"reference"}},
  {origin_icao:{mode:"reference",max:4}},
  {scheduled_arrival_utc:{mode:"utc",format:"iso"}},
  {reported_pre_departure_status:{mode:"enum",values:["delayed","delayed"]}},
  {reported_pre_departure_status:{mode:"enum",values:["ok","bad\nvalue"]}},
  {origin_icao:{mode:"enum",values:["KSFO"]}},
  {scheduled_arrival_utc:{mode:"boolean"}},
  {origin_metar_wind_kt:{mode:"number",min:-1,max:250}},
  {prior_aircraft_adsb_position_age_seconds:{mode:"number",min:0,max:901}},
  {origin_taf_flight_category:{mode:"enum",values:["VFR","UNKNOWN"]}}
 ]){
  const bytes=make(rules);assert.throws(()=>loadFeaturePolicy(bytes,hash(bytes)),/INVALID_FEATURE_RULE/);
 }
 const rules={...base,origin_icao:{mode:"reference"},scheduled_arrival_utc:{mode:"utc"},reported_pre_departure_status:{mode:"enum",values:["scheduled"]}};
 const bytes=Buffer.from(JSON.stringify({manifestSha256:manifest,dictionarySha256:"b".repeat(64),termsSha256:"c".repeat(64),derivedReviewSha256:"d".repeat(64),fieldRules:rules})),p=loadFeaturePolicy(bytes,hash(bytes));
 const {packet}=buildPrePacket(scope,{
  origin_icao:{state:"observed",value:"not-an-icao",availableMs:900},
  scheduled_arrival_utc:{state:"observed",value:"2026-12-17 04:00:00Z",availableMs:900},
  reported_pre_departure_status:{state:"observed",value:"delayed",availableMs:900}
 },p);
 assert.deepEqual(packet.featureValues,{});
 assert.equal(packet.fieldDispositions.origin_icao,"missing");
 assert.equal(packet.fieldDispositions.scheduled_arrival_utc,"missing");
 assert.equal(packet.fieldDispositions.reported_pre_departure_status,"missing");
});
test("F026 S005 S029: unavailable, censored, future or malformed optional evidence never fabricates a value",()=>{
 const {p}=profile();
 for(const value of [{state:"observed",value:12,availableMs:1001},{state:"observed",value:"12",availableMs:999},{state:"observed",value:101,availableMs:999},{state:"censored"},undefined]){
  const {packet}=buildPrePacket(scope,{origin_metar_wind_kt:value},p);
  assert.deepEqual(packet.featureValues,{});assert.equal(packet.missingness.origin_metar_wind_kt,true);
  assert.equal(packet.fieldDispositions.origin_metar_wind_kt,value?.state==="censored"?"censored":"missing");
 }
});
test("F026 S004 S014: malformed, unpinned or foreign field profile cannot authorize preservation",()=>{
 const {p,bytes}=profile();assert.throws(()=>loadFeaturePolicy(bytes,"0".repeat(64)),/PIN_MISMATCH/);
 assert.throws(()=>buildPrePacket({...scope,manifestSha256:"e".repeat(64)},{},p),/INVALID_PRE_SCOPE/);
 assert.throws(()=>buildPrePacket(scope,{}, {...p}),/INVALID_PRE_SCOPE/);
 assert.throws(()=>profile({fieldRules:{}}),/INVALID_FEATURE_POLICY/);
});
const ref={studyId:"test",opportunityId:"q",memberKey:"m"};
const id="12345678-1234-4234-9234-123456789abc";
function ports(overrides={}){
 const {packet}=buildPrePacket(scope,{},profile().p);
 return {packet,port:{readReviewedPre:async()=>packet,commitReviewedPreOnce:async()=>({status:"COMMITTED",packetId:id}),readIndependentPre:async()=>({status:"VERIFIED_COMMIT",packetId:id,packet}),...overrides}};
}
test("F026/F048: verified partial PRE is not a qualified training row",async()=>{
 const {port}=ports();assert.deepEqual(await preserveReviewedPreOnce(ref,port),{status:"PRE_FRAGMENT_VERIFIED",verified:true,packetId:id,labelQualified:false});
});
test("F026/F048: no review, late cutoff, uncertain write, wrong readback do not replay or certify",async()=>{
 for(const [method,reply,status] of [
  ["readReviewedPre",null,"NO_REVIEW"],
  ["commitReviewedPreOnce",{status:"HOLD_CUTOFF_OR_CUSTODY"},"HOLD_CUTOFF_OR_CUSTODY"],
  ["commitReviewedPreOnce",Error("uncertain"),"PRE_COMMIT_UNKNOWN_NO_REPLAY"],
  ["readIndependentPre",{status:"VERIFIED_COMMIT",packetId:id,packet:{labelState:"observed"}},"PRE_READBACK_UNVERIFIED_NO_REPLAY"]
 ]){
  let calls=0;const {port}=ports({[method]:async()=>{calls++;if(reply instanceof Error)throw reply;return reply}});
  const x=await preserveReviewedPreOnce(ref,port);assert.equal(x.status,status);assert.equal(x.verified,false);assert.equal(calls,1);
 }
});

test("F026/F048 W065 H065: committed pending PRE recovers through independent readback without a writer replay",async()=>{
 let writes=0,reads=0;const f=ports();f.port.commitReviewedPreOnce=async()=>{writes++;throw Error("must not write")};
 f.port.readIndependentPre=async(_,packetId)=>{reads++;return {status:"VERIFIED_COMMIT",packetId,packet:f.packet}};
 assert.equal((await reconcileReviewedPreOnce(ref,f.port,id)).verified,true);
 assert.equal(writes,0);assert.equal(reads,1);
 assert.equal((await reconcileReviewedPreOnce(ref,f.port,"invalid")).verified,false);
 f.port.readIndependentPre=async()=>({status:"MISSING",packetId:id,packet:null});
 assert.equal((await reconcileReviewedPreOnce(ref,f.port,id)).verified,false);assert.equal(writes,0);
});

test("F026/F048: malformed acknowledged PRE readback preserves packet identity without throwing or replay",async()=>{
 const f=ports();let writes=0;
 const originalWriter=f.port.commitReviewedPreOnce;
 f.port.commitReviewedPreOnce=async (...args)=>{writes++;return originalWriter(...args)};
 const cyclic={};cyclic.circular=cyclic;
 f.port.readIndependentPre=async()=>({status:"VERIFIED_COMMIT",packetId:id,packet:cyclic});
 assert.deepEqual(await preserveReviewedPreOnce(ref,f.port),{status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId:id,reason:"PACKET_UNREADABLE"});
 assert.equal(writes,1);
 const recovered=await reconcileReviewedPreOnce(ref,{...f.port,readIndependentPre:async()=>({status:"VERIFIED_COMMIT",packetId:id,packet:f.packet})},id);
 assert.equal(recovered.verified,true);
 assert.equal(writes,1);
});

test("F026/F048: non-JSON packet values cannot be independently verified as identical custody",async()=>{
 const f=ports();let writes=0;
 const sourceWrite=f.port.commitReviewedPreOnce;
 f.port.commitReviewedPreOnce=async(...args)=>{writes++;return sourceWrite(...args)};
 const cases=[
  [{...f.packet,qualityMask:NaN},{...f.packet,qualityMask:null}],
  [{...f.packet,fieldDispositions:new Date("2026-12-15T00:00:00.000Z")},{...f.packet,fieldDispositions:{}}],
  [{...f.packet,featureValues:[,1]},{...f.packet,featureValues:[,1]}]
 ];
 for(const [expected,observed] of cases){
  const p={...f.port,readReviewedPre:async()=>expected,readIndependentPre:async()=>({status:"VERIFIED_COMMIT",packetId:id,packet:observed})};
  const outcome=await preserveReviewedPreOnce(ref,p);
  assert.equal(outcome.status,"PRE_REVIEW_INVALID");
  assert.equal(outcome.verified,false);
  assert.equal(outcome.packetId,undefined);
 }
 assert.equal(writes,0,"malformed reviewed packets are refused before an irreversible commit");
 // Reconciliation remains read-only for any previously acknowledged packet.
 const recovered=await reconcileReviewedPreOnce(ref,{...f.port,readReviewedPre:async()=>({...f.packet,qualityMask:NaN}),readIndependentPre:async()=>({status:"VERIFIED_COMMIT",packetId:id,packet:{...f.packet,qualityMask:null}})},id);
 assert.equal(recovered.verified,false);assert.equal(writes,0);
});


test("F026/F048/S014: PRE committed readback refuses JSON-aliased negative zero, accessors, hidden properties and array extras",async()=>{
 const fixture=ports();let writes=0;
 const writer=async()=>{writes++;return {status:"COMMITTED",packetId:id}};
 const hidden={...fixture.packet};Object.defineProperty(hidden,"privateExtra",{value:"different",enumerable:false});
 const getter={...fixture.packet};Object.defineProperty(getter,"qualityMask",{enumerable:true,get:()=>0});
 const arrayExtra=[0];arrayExtra.privateExtra="different";
 const cases=[
  [{...fixture.packet,qualityMask:-0},{...fixture.packet,qualityMask:0}],
  [hidden,{...fixture.packet}],
  [getter,{...fixture.packet}],
  [{...fixture.packet,featureValues:arrayExtra},{...fixture.packet,featureValues:[0]}],
  [{...fixture.packet,qualityMask:0},{...fixture.packet,qualityMask:-0}]
 ];
 for(const [expected,observed] of cases){
  const port={...fixture.port,commitReviewedPreOnce:writer,
   readReviewedPre:async()=>expected,
   readIndependentPre:async()=>({status:"VERIFIED_COMMIT",packetId:id,packet:observed})};
  const result=await preserveReviewedPreOnce(ref,port);
  const validReview=expected===cases[cases.length-1][0];
  assert.deepEqual(result,validReview
   ?{status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId:id,reason:"PACKET_UNREADABLE"}
   :{status:"PRE_REVIEW_INVALID",verified:false});
  const reconciliation=await reconcileReviewedPreOnce(ref,port,id);
  assert.equal(reconciliation.verified,false);
 }
 assert.equal(writes,1,"only a valid reviewed packet can reach the writer");
 const valid=await preserveReviewedPreOnce(ref,fixture.port);
 assert.equal(valid.status,"PRE_FRAGMENT_VERIFIED","ordinary reviewed packet remains verifiable");
});


test("F026/F048/S014: reviewer rejects invalid numbers before mutation and preserves a valid zero observation",async()=>{
 const f=ports();let writes=0,reads=0;
 const write=async()=>{writes++;return {status:"COMMITTED",packetId:id}};
 const invalids=[null,NaN,-0,Infinity].slice(1);
 for(const invalid of invalids){
  const result=await preserveReviewedPreOnce(ref,{...f.port,
   readReviewedPre:async()=>({...f.packet,qualityMask:invalid}),
   commitReviewedPreOnce:write,
   readIndependentPre:async()=>{reads++;return {status:"VERIFIED_COMMIT",packetId:id,packet:f.packet}}});
  assert.equal(result.status,"PRE_REVIEW_INVALID");
 }
 assert.equal(writes,0);assert.equal(reads,0,"invalid reviewed data never reaches writer or readback");
 const {p}=profile();
 assert.throws(()=>buildPrePacket({...scope,qualityMask:-0},{},p),/INVALID_PRE_SCOPE/);
 const missing=buildPrePacket(scope,{origin_metar_wind_kt:{state:"observed",value:-0,availableMs:999}},p);
 assert.equal(missing.packet.fieldDispositions.origin_metar_wind_kt,"missing");
 assert.equal(missing.diagnostics.origin_metar_wind_kt,"INVALID_OR_NOT_AS_OF");
 const valid=buildPrePacket(scope,{origin_metar_wind_kt:{state:"observed",value:0,availableMs:999}},p);
 assert.equal(valid.packet.featureValues.origin_metar_wind_kt,0);
 assert.equal((await preserveReviewedPreOnce(ref,f.port)).status,"PRE_FRAGMENT_VERIFIED");
});


test("F026/F048/S014: independent PRE readback is compared with a precommit immutable snapshot",async()=>{
 for(const stage of ["commit","readback"]){
  const f=ports(),reviewed=structuredClone(f.packet),changed=structuredClone(f.packet);
  changed.qualityMask=17;let writes=0,reads=0;
  const p={...f.port,readReviewedPre:async()=>reviewed,
   commitReviewedPreOnce:async()=>{writes++;if(stage==="commit")reviewed.qualityMask=17;return {status:"COMMITTED",packetId:id}},
   readIndependentPre:async()=>{reads++;if(stage==="readback")reviewed.qualityMask=17;return {status:"VERIFIED_COMMIT",packetId:id,packet:changed}}};
  const out=await preserveReviewedPreOnce(ref,p);
  assert.deepEqual(out,{status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId:id,reason:"PACKET_DIFFERS"});
  assert.equal(writes,1);assert.equal(reads,1);
 }
 // On existing uncertain custody, an in-flight read cannot rewrite the
 // already captured reviewed expectation; reconciliation never calls writer.
 const f=ports(),reviewed=structuredClone(f.packet);
 const changed={...reviewed,qualityMask:23};let writes=0;
 const r=await reconcileReviewedPreOnce(ref,{
  ...f.port,readReviewedPre:async()=>reviewed,
  commitReviewedPreOnce:async()=>{writes++;throw Error("must not write")},
  readIndependentPre:async()=>{reviewed.qualityMask=23;return {status:"VERIFIED_COMMIT",packetId:id,packet:changed}}
 },id);
 assert.equal(r.status,"PRE_READBACK_UNVERIFIED_NO_REPLAY");
 assert.equal(writes,0);
 const healthy=await reconcileReviewedPreOnce(ref,f.port,id);
 assert.equal(healthy.status,"PRE_FRAGMENT_VERIFIED");
});

test("F026/Amendment E: 72-hour same-tail feature requires an independently pinned approved policy",()=>{
 const rules=Object.fromEntries(FEATURE_NAMES.map(n=>[n,{mode:"not_released"}]));
 rules.prior_aircraft_turnaround_minutes={mode:"integer",min:0,max:4320};
 const bytes=Buffer.from(JSON.stringify({manifestSha256:manifest,dictionarySha256:"b".repeat(64),
  termsSha256:"c".repeat(64),derivedReviewSha256:"d".repeat(64),fieldRules:rules}));
 const approved=loadFeaturePolicy(bytes,hash(bytes));
 const legitimate=buildPrePacket(scope,{prior_aircraft_turnaround_minutes:{state:"observed",value:3000,availableMs:900}},approved).packet;
 assert.equal(legitimate.featureValues.prior_aircraft_turnaround_minutes,3000);
 const outside=buildPrePacket(scope,{prior_aircraft_turnaround_minutes:{state:"observed",value:4380,availableMs:900}},approved).packet;
 assert.equal(outside.featureValues.prior_aircraft_turnaround_minutes,undefined);
 const restricted={...rules,prior_aircraft_turnaround_minutes:{mode:"integer",min:0,max:2880}};
 const restrictedBytes=Buffer.from(JSON.stringify({manifestSha256:manifest,dictionarySha256:"b".repeat(64),
  termsSha256:"c".repeat(64),derivedReviewSha256:"d".repeat(64),fieldRules:restricted}));
 const separatelyPinned=loadFeaturePolicy(restrictedBytes,hash(restrictedBytes));
 assert.equal(buildPrePacket(scope,{prior_aircraft_turnaround_minutes:{state:"observed",value:3000,availableMs:900}},separatelyPinned).packet.missingness.prior_aircraft_turnaround_minutes,true);
});

test("F026/F048/S014: Packet B rejects optional accessors or inherited evidence without losing a valid peer",()=>{
 const rules=Object.fromEntries(FEATURE_NAMES.map(n=>[n,{mode:"not_released"}]));
 rules.origin_metar_visibility_m={mode:"integer",min:0,max:100000};
 rules.origin_metar_wind_kt={mode:"integer",min:0,max:250};
 const bytes=Buffer.from(JSON.stringify({manifestSha256:manifest,
  dictionarySha256:"b".repeat(64),termsSha256:"c".repeat(64),
  derivedReviewSha256:"d".repeat(64),fieldRules:rules}));
 const policy=loadFeaturePolicy(bytes,hash(bytes));
 let calls=0;
 const top={origin_metar_visibility_m:{state:"observed",value:16000,availableMs:900}};
 Object.defineProperty(top,"origin_metar_wind_kt",{enumerable:true,
  get(){calls++;throw Error("must not read a feature getter")}});
 const a=buildPrePacket(scope,top,policy);
 assert.equal(calls,0);
 assert.deepEqual(a.packet.featureValues,{origin_metar_visibility_m:16000});
 assert.equal(a.packet.fieldDispositions.origin_metar_wind_kt,"missing");
 assert.equal(a.diagnostics.origin_metar_wind_kt,"UNKNOWN_FEATURE_STATE");
 const entry={state:"observed",availableMs:900};
 Object.defineProperty(entry,"value",{enumerable:true,get(){calls++;return 80}});
 const b=buildPrePacket(scope,{origin_metar_visibility_m:top.origin_metar_visibility_m,
  origin_metar_wind_kt:entry},policy);
 assert.equal(calls,0);
 assert.deepEqual(b.packet.featureValues,{origin_metar_visibility_m:16000});
 assert.equal(b.packet.missingness.origin_metar_wind_kt,true);
 const inherited=Object.create({origin_metar_wind_kt:{state:"observed",value:80,availableMs:900}});
 inherited.origin_metar_visibility_m={state:"observed",value:16000,availableMs:900};
 const c=buildPrePacket(scope,inherited,policy);
 assert.deepEqual(c.packet.featureValues,{});
 const valid=buildPrePacket(scope,{origin_metar_visibility_m:{state:"observed",value:16000,availableMs:900},
  origin_metar_wind_kt:{state:"observed",value:0,availableMs:1000}},policy);
 assert.deepEqual(valid.packet.featureValues,{origin_metar_visibility_m:16000,origin_metar_wind_kt:0});
 assert.equal(valid.packet.labelState,"not_due");
});

test("F026/F048/W065: unsafe PRE acknowledgement never invokes getters or repeats an attempted write",async()=>{
 let getters=0,writes=0,readbacks=0;
 for(const key of ["status","packetId"]){
  const ack={status:"COMMITTED",packetId:id};
  Object.defineProperty(ack,key,{enumerable:true,get(){getters++;throw Error("unsafe postcommit getter")}});
  const {port}=ports({
   commitReviewedPreOnce:async()=>{writes++;return ack},
   readIndependentPre:async()=>{readbacks++;throw Error("must not run")}
  });
  const result=await preserveReviewedPreOnce(ref,port);
  assert.equal(result.status,"PRE_COMMIT_UNKNOWN_NO_REPLAY");
  assert.equal(result.verified,false);
 }
 assert.equal(getters,0);assert.equal(writes,2);assert.equal(readbacks,0);
});

test("F026/F048/W065: immutable PRE member reference survives an asynchronous review and readback",async()=>{
 const f=ports(),mutable={...ref,packetId:null};
 const seen=[];
 const port={
  readReviewedPre:async frozen=>{seen.push(frozen);mutable.memberKey="changed-after-review";return f.packet},
  commitReviewedPreOnce:async frozen=>{seen.push(frozen);return {status:"COMMITTED",packetId:id}},
  readIndependentPre:async frozen=>{seen.push(frozen);return {status:"VERIFIED_COMMIT",packetId:id,packet:f.packet}}
 };
 const result=await preserveReviewedPreOnce(mutable,port);
 assert.equal(result.status,"PRE_FRAGMENT_VERIFIED");
 assert.equal(seen.length,3);
 assert.ok(seen.every(x=>Object.isFrozen(x)&&x.memberKey===ref.memberKey));
 assert.equal(seen[0],seen[1]);assert.equal(seen[1],seen[2]);
 let calls=0;
 const inherited=Object.assign(Object.create({studyId:ref.studyId}),{
  opportunityId:ref.opportunityId,memberKey:ref.memberKey
 });
 const invalid=await preserveReviewedPreOnce(inherited,{
  readReviewedPre:async()=>{calls++;return f.packet},
  commitReviewedPreOnce:async()=>{calls++;return {status:"COMMITTED",packetId:id}}
 });
 assert.equal(invalid.status,"HOLD_REVIEW_SCOPE");assert.equal(calls,0);
});

test("F026/F048/W065: unsafe independent PRE readback cannot invoke a getter after a committed write",async()=>{
 const f=ports();let writes=0,getters=0,reads=0;
 for(const field of ["status","packetId","packet"]){
  const reply={status:"VERIFIED_COMMIT",packetId:id,packet:f.packet};
  Object.defineProperty(reply,field,{enumerable:true,get(){getters++;throw Error("unsafe readback getter")}});
  const result=await preserveReviewedPreOnce(ref,{
   ...f.port,
   commitReviewedPreOnce:async()=>{writes++;return {status:"COMMITTED",packetId:id}},
   readIndependentPre:async()=>{reads++;return reply}
  });
  assert.deepEqual(result,{status:"PRE_READBACK_UNVERIFIED_NO_REPLAY",verified:false,packetId:id,reason:"READ_NOT_VERIFIED_COMMIT"});
 }
 assert.equal(getters,0);assert.equal(reads,3);assert.equal(writes,3);
});

test("F026/F048: immutable PRE reference excludes nested source metadata before signing or write",async()=>{
 const f=ports();let reviews=0,writes=0;
 const safe={...ref,reviewId:"approved-v1",attempt:0};
 const accepted=await preserveReviewedPreOnce(safe,{
  ...f.port,
  readReviewedPre:async r=>{reviews++;assert.equal(r.reviewId,"approved-v1");
   assert.equal(r.attempt,0);assert.equal(Object.getPrototypeOf(r),null);
   assert.equal(Object.isFrozen(r),true);return f.packet},
  commitReviewedPreOnce:async()=>{writes++;return {status:"COMMITTED",packetId:id}}
 });
 assert.equal(accepted.status,"PRE_FRAGMENT_VERIFIED");
 for(const bad of [
  {...ref,metadata:{source:"mutable",nested:{flight:"other"}}},
  {...ref,metadata:["wrong scope"]},
  {...ref,metadata:()=>true},
  {...ref,metadata:undefined},
  {...ref,metadata:-0},
  {...ref,metadata:Infinity}
 ]){
  const result=await preserveReviewedPreOnce(bad,{
   ...f.port,readReviewedPre:async()=>{reviews++;return f.packet},
   commitReviewedPreOnce:async()=>{writes++;throw Error("forbidden")}
  });
  assert.equal(result.status,"HOLD_REVIEW_SCOPE");
  assert.equal(result.verified,false);
 }
 assert.equal(reviews,1);assert.equal(writes,1);
});

test("F026/F048/W065: lost PRE commit ACK can verify only prebound exact packet, without another write",async()=>{
 const f=ports(),prebound={...ref,packetId:id};let writes=0,reads=0;
 const recovered=await preserveReviewedPreOnce(prebound,{
  ...f.port,
  commitReviewedPreOnce:async()=>{writes++;throw Error("lost acknowledgement")},
  readIndependentPre:async(_scope,packetId)=>{reads++;assert.equal(packetId,id);
   return {status:"VERIFIED_COMMIT",packetId,packet:f.packet}}
 });
 assert.equal(recovered.status,"PRE_FRAGMENT_VERIFIED");
 assert.equal(recovered.verified,true);
 assert.equal(recovered.commitAcknowledged,false);
 assert.equal(recovered.recoveredAfterUnknownCommit,true);
 assert.equal(recovered.labelQualified,false);
 assert.deepEqual([writes,reads],[1,1]);
 for(const reply of [null,{status:"VERIFIED_COMMIT",packetId:id,
  packet:{...f.packet,qualityMask:77}}]){
  const out=await preserveReviewedPreOnce(prebound,{
   ...f.port,
   commitReviewedPreOnce:async()=>{writes++;throw Error("lost acknowledgement")},
   readIndependentPre:async()=>{reads++;return reply}
  });
  assert.equal(out.status,"PRE_COMMIT_UNKNOWN_NO_REPLAY");
  assert.equal(out.verified,false);
 }
 const unknownIdentity=await preserveReviewedPreOnce(ref,{
  ...f.port,
  commitReviewedPreOnce:async()=>{writes++;throw Error("lost acknowledgement")},
  readIndependentPre:async()=>{reads++;return {status:"VERIFIED_COMMIT",packetId:id,packet:f.packet}}
 });
 assert.equal(unknownIdentity.status,"PRE_COMMIT_UNKNOWN_NO_REPLAY");
 assert.deepEqual([writes,reads],[4,3]);
 const mismatchedAck=await preserveReviewedPreOnce(prebound,{
  ...f.port,commitReviewedPreOnce:async()=>({status:"COMMITTED",
   packetId:"22345678-1234-4234-9234-123456789abc"}),
  readIndependentPre:async()=>{throw Error("mismatched ACK cannot verify")}
 });
 assert.equal(mismatchedAck.status,"PRE_COMMIT_UNKNOWN_NO_REPLAY");
});

test("F048: PRE reference enumerates its own descriptors only once",async()=>{
 let enumerations=0;
 const candidate=new Proxy({...ref},{ownKeys(target){
  if(++enumerations>1)throw Error("reference changed");
  return Reflect.ownKeys(target);
 }});
 const out=await preserveReviewedPreOnce(candidate,ports().port);
 assert.equal(out.status,"PRE_FRAGMENT_VERIFIED");assert.equal(enumerations,1);
});

test("Feature policy decodes private bytes despite overridden Buffer methods",()=>{
 const {bytes,p}=profile(),pin=hash(bytes);
 bytes.toString=()=>{throw Error("CALLER_DECODE")};bytes.valueOf=()=>{throw Error("CALLER_COPY")};
 assert.deepEqual(loadFeaturePolicy(bytes,pin),p);
});
