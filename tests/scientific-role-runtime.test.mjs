import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {executeUv022ScientificRoleStep} from "../scripts/uv022-scientific-role-runtime.mjs";
import {bindUv022ScientificOwnerAdmission} from "../scripts/uv022-one-wake-runtime.mjs";
import {buildCanonicalPreFragment,buildStandaloneConditionalBundle,previewOfflineConditionalResearchCandidate,researchDigest} from "../server/collection/packet.mjs";
import {policy,scope,evidence,stored,h,iso,native} from "./packet-fixture.mjs";
const candidateTarget=h("protected candidate target");
function candidateFixture(days){
 const entries=days.map((day,i)=>{
  const s=scope("T-6h",day),f=stored(buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")]),randomUUID());
  const bundle=buildStandaloneConditionalBundle(policy,f,{policySha256:candidateTarget,reviewEvidenceSha256:h("review"),preReceiptSha256:h("pre"),postReceiptSha256:h("post"),preCommitReceiptSha256:h("commit"),committedPostScopeSha256:h("scope"),sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing"),originalPacketSha256:f.packetSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:i%2}).bundle;
  return {bundle,approvalSha256:h("approval "+i)};
 });
 const preview=previewOfflineConditionalResearchCandidate({policy,entries,conditionalPolicySha256:candidateTarget,observedAtUtc:iso(native)});
 const {offlineOnly,...publicFields}=preview;
 const base={...publicFields,status:"P7_CONDITIONAL_CANDIDATE_PREPARED_NO_RELEASE",storageReadbackVerified:true};
 const payload=preview.privateDevelopment,manifest=preview.privateReviewManifest;
 const report=(change={},development=payload,review=manifest)=>Object.defineProperties({...base,...change},{
  privateDevelopment:{value:development,enumerable:false},privateReviewManifest:{value:review,enumerable:false}});
 return {entries,base,payload,manifest,report};
}
const sig=()=>new AbortController().signal;
const wire=(n,pre=false)=>({reference:{runDayIndex:14,reference:{id:"opaque-"+n}},wire:{payloadBase64:"wire-"+n,signatureBase64:"signed-"+n},...(pre?{member:{id:"opaque-member-"+n}}:{})});
const issued=(kind,items)=>Object.defineProperty({
 status:kind==="PRE_ATTESTATION"?"DETACHED_PRE_ATTESTATION_BATCH_NO_GO":"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",
 selected:items.length,issued:items.length,unverified:0,providerCalls:0,databaseWrites:0,
 ...(kind==="PRE_ATTESTATION"?{coverageComplete:true,heldShards:0}:{})
},"privateWires",{value:items,enumerable:false});
const proof=(items,status="PRE_REVIEW_SWEEP_COMPLETE")=>Object.defineProperty({
 status,selected:items.length,issued:items.length,unverified:0,rejected:0,providerCalls:0,databaseWrites:0
},"privateProofs",{value:items,enumerable:false});
const makePort=run=>{let closed=0,calls=0;return {
 port:{run:async(...args)=>{calls++;return run(...args)},close:async()=>{closed++}},
 counts:()=>({closed,calls})
}};
test("F026/F048 W064/W065 C009: PRE proof issuer keeps field-proof handoff private and role-local",async()=>{
 const item={kind:"PRE_PROOF",permit:{flightInstanceId:"opaque-flight"},wire:{payloadBase64:"proof-wire",signatureBase64:"proof-signature"}};
 const x=proof([item]),{port,counts}=makePort(()=>x);
 const r=await executeUv022ScientificRoleStep({mode:"ISSUE_PRE_PROOF",port,limit:2,signal:sig()});
 assert.equal(r.issued,1);assert.deepEqual(r.privateProofs,[item]);
 assert.equal(JSON.stringify(r).includes("proof-wire"),false);
 assert.deepEqual(counts(),{closed:1,calls:1});
});
test("F026/F048 W064/W065 S019 C009: PRE proof publisher uses one bounded exact batch and emits no proof bytes",async()=>{
 const items=[
  {kind:"PRE_PROOF",permit:{flightInstanceId:"opaque-1"},wire:{payloadBase64:"proof-1",signatureBase64:"sig-1"}},
  {kind:"PRE_PROOF",permit:{flightInstanceId:"opaque-2"},wire:{payloadBase64:"proof-2",signatureBase64:"sig-2"}}
 ],seen=[];
 const {port,counts}=makePort(entries=>{seen.push(entries);return {status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",verified:2,insertAttempts:2,unverified:0,rejected:0}});
 const r=await executeUv022ScientificRoleStep({mode:"PUBLISH_PRE_PROOF",port,issuerReceipt:proof(items),limit:3,signal:sig()});
 assert.equal(r.status,"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED");assert.equal(r.published,2);assert.equal(r.insertAttempts,2);
 assert.equal(JSON.stringify(r).includes("proof-1"),false);assert.equal(seen.length,1);assert.equal(seen[0].length,2);
 assert.deepEqual(seen[0].map(x=>x.mode),["PUBLISH","PUBLISH"]);
 assert.deepEqual(counts(),{closed:1,calls:1});
});
test("F026/F048 W064/W065: PRE proof malformed or partial issuer state cannot reach immutable publication",async()=>{
 const {port,counts}=makePort(()=>{throw Error("publisher must not run")});
 const held=await executeUv022ScientificRoleStep({mode:"PUBLISH_PRE_PROOF",port,
  issuerReceipt:proof([],"PRE_REVIEW_SWEEP_PARTIAL"),limit:2,signal:sig()});
 assert.equal(held.status,"PRE_REVIEW_ISSUER_HOLD");assert.deepEqual(counts(),{closed:1,calls:0});
 const honestHold=proof([],"PRE_REVIEW_HOLD"),issuer=makePort(()=>honestHold);
 const heldIssuer=await executeUv022ScientificRoleStep({mode:"ISSUE_PRE_PROOF",port:issuer.port,limit:2,signal:sig()});
 assert.equal(heldIssuer.status,"PRE_REVIEW_HOLD");assert.deepEqual(issuer.counts(),{closed:1,calls:1});
 const bad=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1,unverified:0,rejected:0,providerCalls:0,databaseWrites:0},
  "privateProofs",{value:[],enumerable:false});
 const other=makePort(()=>bad);
 await assert.rejects(executeUv022ScientificRoleStep({mode:"ISSUE_PRE_PROOF",port:other.port,limit:2,signal:sig()}),/UV022_SCIENTIFIC_ROLE_ISSUER_RESULT/);
 assert.deepEqual(other.counts(),{closed:1,calls:1});
});

test("W068/S039: independent issuer exposes only an opaque, non-enumerable private handoff",async()=>{
 const item=wire(1,true),x=issued("PRE_ATTESTATION",[item]),{port,counts}=makePort(()=>x);
 const r=await executeUv022ScientificRoleStep({mode:"ISSUE_DETACHED_PRE_ATTESTATION",port,limit:2,signal:sig()});
 assert.equal(r.issued,1);
 assert.deepEqual(r.privateWires,[item]);
 assert.equal(JSON.stringify(r).includes("opaque-member"),false);
 assert.deepEqual(counts(),{closed:1,calls:1});
});
test("W075/F048: separate publisher accepts exact readback; output has no signed bytes",async()=>{
 const items=[wire(1),wire(2)],privateReceipt=issued("POST_REVIEW",items),seen=[];
 const {port,counts}=makePort(x=>{seen.push(x);return {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",
  verified:true,insertAttempted:true,commitAcknowledged:true}});
 const r=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",port,
  issuerReceipt:privateReceipt,limit:3,signal:sig()});
 assert.equal(r.status,"POST_REVIEW_PUBLISHED_VERIFIED");
 assert.equal(r.published,2);
 assert.equal(r.verifiedInserts,2);
 assert.equal(JSON.stringify(r).includes("signed-"),false);
 assert.deepEqual(seen,items);
 assert.deepEqual(counts(),{closed:1,calls:2});
});
test("W075/F048: unknown publication never replays, while independently valid peers finish",async()=>{
 let attempts=0;
 const {port,counts}=makePort(()=>{attempts++;if(attempts===1)throw Error("lost COMMIT acknowledgement");
  return {status:"DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED",verified:true,insertAttempted:false,commitAcknowledged:false}});
 const r=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_PRE_ATTESTATION",port,
  issuerReceipt:issued("PRE_ATTESTATION",[wire(1,true),wire(2,true)]),limit:3,signal:sig()});
 assert.equal(r.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 assert.equal(r.published,1);
 assert.equal(r.unverified,1);
 assert.deepEqual(counts(),{closed:1,calls:2});
});
test("W075/F048: missing issuer wires and conflicting identities refuse unsafe publication",async()=>{
 const bad={status:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:1,issued:1,
  unverified:0,providerCalls:0,databaseWrites:0};
 const {port:p,counts:a}=makePort(()=>{throw Error("publisher should not run")});
 const missing=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",port:p,
  issuerReceipt:bad,limit:2,signal:sig()});
 assert.equal(missing.status,"SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY");
 assert.deepEqual(a(),{closed:1,calls:0});
 const x=wire(1),y={...wire(1),wire:{payloadBase64:"different",signatureBase64:"different"}};
 const {port:q,counts:b}=makePort(()=>{throw Error("duplicate must not publish")});
 const conflict=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",port:q,
  issuerReceipt:issued("POST_REVIEW",[x,y]),limit:2,signal:sig()});
 assert.equal(conflict.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 assert.equal(conflict.rejected,2);
 assert.deepEqual(b(),{closed:1,calls:0});
});

test("W068/S039: detached POST route publisher performs one protected attempt and never leaks its signed handoff",async()=>{
 const route={runDayIndex:14,requestSha256:"a".repeat(64),githubRunId:"49763710508"};
 const input={githubRunId:route.githubRunId,route:{requestSha256:route.requestSha256,airportIcao:"WSSS"},
  wire:{review:{schema:"v39.phase6.detached-physical-post-review.v1",manifestSha256:"b".repeat(64)},signatureBase64:"s".repeat(88)}};
 const routePublication={reference:route,input},seen=[];
 const {port,counts}=makePort(x=>{seen.push(x);return {status:"POST_ROUTE_COMMITTED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true}});
 const r=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_POST_ROUTE",port,routePublication,limit:1,signal:sig()});
 assert.equal(r.status,"POST_ROUTE_COMMITTED_VERIFIED");assert.equal(r.verified,true);assert.equal(r.insertAttempted,true);
 assert.equal(r.providerCalls,0);assert.equal(r.scientificPreVerified,false);assert.deepEqual(seen,[routePublication]);
 assert.equal(JSON.stringify(r).includes("signatureBase64"),false);assert.equal(JSON.stringify(r).includes("s".repeat(88)),false);
 assert.deepEqual(counts(),{closed:1,calls:1});
});
test("W068/S039/T252: contradictory route publication status and receipt flags remain unresolved",async()=>{
 const route={runDayIndex:14,requestSha256:"a".repeat(64),githubRunId:"49763710518"};
 const input={githubRunId:route.githubRunId,route:{requestSha256:route.requestSha256},
  wire:{review:{schema:"v39.phase6.detached-physical-post-review.v1"},signatureBase64:"s".repeat(88)}};
 for(const receipt of [
  {status:"POST_ROUTE_COMMITTED_VERIFIED",verified:false,insertAttempted:true,commitAcknowledged:true},
  {status:"POST_ROUTE_COMMITTED_VERIFIED",verified:true,insertAttempted:false,commitAcknowledged:true},
  {status:"POST_ROUTE_ALREADY_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:false},
  {status:"POST_ROUTE_RECONCILED_VERIFIED",verified:true,insertAttempted:true,commitAcknowledged:true},
  {status:"POST_ROUTE_PUBLISH_HOLD",verified:true,insertAttempted:false,commitAcknowledged:false},
 ]){
  const {port,counts}=makePort(()=>receipt);
  const out=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_POST_ROUTE",port,
   routePublication:{reference:route,input},limit:1,signal:sig()});
  assert.equal(out.status,"POST_ROUTE_PUBLISH_UNVERIFIED_NO_REPLAY");
  assert.equal(out.providerCalls,0);assert.equal(out.scientificPreVerified,false);
  assert.deepEqual(counts(),{closed:1,calls:1});
 }
});
test("W068/S039: detached POST route unknown commit is one-shot and malformed handoff closes without writing",async()=>{
 let attempts=0;const {port,counts}=makePort(()=>{attempts++;throw Error("lost publication acknowledgement")});
 const route={runDayIndex:14,requestSha256:"a".repeat(64),githubRunId:"49763710509"};
 const input={githubRunId:route.githubRunId,route:{requestSha256:route.requestSha256},wire:{review:{schema:"v39.phase6.detached-physical-post-review.v1"},signatureBase64:"s".repeat(88)}};
 const unknown=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_POST_ROUTE",port,
  routePublication:{reference:route,input},limit:1,signal:sig()});
 assert.equal(unknown.status,"POST_ROUTE_PUBLISH_UNKNOWN_NO_REPLAY");assert.equal(attempts,1);
 assert.deepEqual(counts(),{closed:1,calls:1});
 const bad=makePort(()=>{throw Error("malformed route must not reach publisher")});
 await assert.rejects(executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_POST_ROUTE",port:bad.port,
  routePublication:{reference:route,input:{...input,githubRunId:"49763710510"}},limit:1,signal:sig()}),
  /UV022_SCIENTIFIC_ROLE_HANDOFF_SCOPE/);
 assert.deepEqual(bad.counts(),{closed:1,calls:0});
});

test("C009: role errors close the one scoped process; direct invocation cannot launch a signer",async()=>{
 const {port,counts}=makePort(()=>({status:"INVALID",issued:1,privateWires:[wire(1)],providerCalls:0,databaseWrites:0}));
 await assert.rejects(executeUv022ScientificRoleStep({mode:"ISSUE_DETACHED_SETTLEMENT_SWEEP",port,limit:2,signal:sig()}),
  /UV022_SCIENTIFIC_ROLE_ISSUER_RESULT/);
 assert.deepEqual(counts(),{closed:1,calls:1});
 const c=spawnSync(process.execPath,["scripts/uv022-scientific-role-runtime.mjs"],{encoding:"utf8",
  env:{...process.env,DATABASE_URL:"",AERODATABOX_API_KEY:""}});
 assert.equal(c.status,2);
 assert.match(c.stderr,/UV022_SCIENTIFIC_ROLE_PROTECTED_OWNER_REQUIRED/);
});

test("C009/F048: scientific role step validates bounds and private handoff before protected checkout",async()=>{
 const {runUv022ProtectedScientificRoleStep}=await import("../scripts/uv022-scientific-role-runtime.mjs");
 const params={env:{},actualCodeSha:"a".repeat(40),mode:"PUBLISH_DETACHED_SETTLEMENT",
  input:{},signal:sig(),ownerAdmission:async()=>{throw Error("must not open protected role")}};
 await assert.rejects(runUv022ProtectedScientificRoleStep({...params,limit:97,issuerReceipt:issued("POST_REVIEW",[])}),
  /UV022_SCIENTIFIC_ROLE_CONFIG/);
 await assert.rejects(runUv022ProtectedScientificRoleStep({...params,limit:1}),
  /UV022_SCIENTIFIC_ROLE_HANDOFF_SCOPE/);
 let opened=false;
 await assert.rejects(runUv022ProtectedScientificRoleStep({...params,mode:"PUBLISH_PRE_PROOF",limit:1,
  issuerReceipt:{status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1,unverified:0,rejected:0,providerCalls:0,databaseWrites:0},
  ownerAdmission:async()=>{opened=true;throw Error("must not open protected role")}}),
  /UV022_SCIENTIFIC_ROLE_HANDOFF_RESULT/);
 assert.equal(opened,false);
 const noWork=proof([],"PRE_REVIEW_HOLD");
 const noWorkResult=await runUv022ProtectedScientificRoleStep({...params,mode:"PUBLISH_PRE_PROOF",limit:1,
  issuerReceipt:noWork,ownerAdmission:async()=>{opened=true;throw Error("zero-work must not open protected role")}});
 assert.equal(noWorkResult.status,"PRE_REVIEW_ISSUER_HOLD");
 assert.equal(opened,false);
 const postHold=Object.defineProperty({status:"DETACHED_POST_SWEEP_HOLD",selected:0,issued:0,unverified:0,alreadyVerified:0,notDue:0,providerCalls:0,databaseWrites:0},
  "privateWires",{value:[],enumerable:false});
 const postResult=await runUv022ProtectedScientificRoleStep({...params,mode:"PUBLISH_DETACHED_SETTLEMENT",limit:1,
  issuerReceipt:postHold,ownerAdmission:async()=>{opened=true;throw Error("held POST must not open publisher")}});
 assert.equal(postResult.status,"SIGNED_REVIEW_ISSUER_UNVERIFIED");
 assert.equal(opened,false);
 await assert.rejects(runUv022ProtectedScientificRoleStep({...params,mode:"PUBLISH_DETACHED_POST_ROUTE",limit:1,
  routePublication:{reference:{runDayIndex:1,requestSha256:"a".repeat(64),githubRunId:"49763710512"},input:{}},
  ownerAdmission:async()=>{opened=true;throw Error("malformed route must not open publisher")}}),
  /UV022_SCIENTIFIC_ROLE_HANDOFF_SCOPE/);
 assert.equal(opened,false);
});

test("F048: role-local POST publisher shutdown preserves partial immutable publication evidence",async()=>{
 const stop=new AbortController();
 let calls=0;
 const {port,counts}=makePort(()=>{calls++;stop.abort();return {
  status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",
  verified:true,insertAttempted:true,commitAcknowledged:true
 }});
 const r=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",
  port,issuerReceipt:issued("POST_REVIEW",[wire(1),wire(2)]),limit:3,signal:stop.signal});
 assert.equal(r.status,"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 assert.equal(r.published,1);
 assert.equal(r.insertAttempts,1);
 assert.deepEqual(counts(),{closed:1,calls:1});
});

test("F048/S019: malformed signed POST handoff is refused before any publisher role opens",async()=>{
 const {runUv022ProtectedScientificRoleStep}=await import("../scripts/uv022-scientific-role-runtime.mjs");
 let opened=0,accessors=0;
 const base={env:{},actualCodeSha:"a".repeat(40),mode:"PUBLISH_DETACHED_SETTLEMENT",input:{},
  limit:3,signal:sig(),ownerAdmission:async()=>{opened++;throw Error("forbidden protected checkout")}};
 const badWire={reference:{runDayIndex:14,reference:{id:"opaque"}},wire:{}};
 Object.defineProperty(badWire.wire,"payloadBase64",{enumerable:true,get(){accessors++;return "malicious"}});
 badWire.wire.signatureBase64="sig";
 await assert.rejects(runUv022ProtectedScientificRoleStep({...base,issuerReceipt:issued("POST_REVIEW",[badWire])}),/HANDOFF_RESULT/);
 assert.equal(accessors,0);assert.equal(opened,0);
 const nested={reference:{runDayIndex:14,reference:{}},wire:{payloadBase64:"w",signatureBase64:"sig"}};
 Object.defineProperty(nested.reference.reference,"rowId",{enumerable:true,get(){accessors++;return "leaked"}});
 await assert.rejects(runUv022ProtectedScientificRoleStep({...base,issuerReceipt:issued("POST_REVIEW",[nested])}),/HANDOFF_RESULT/);
 assert.equal(accessors,0);assert.equal(opened,0);
 const valid=issued("POST_REVIEW",[wire(1)]);
 const edited=Object.defineProperty({...valid},"privateWires",{enumerable:false,get(){accessors++;return [wire(1)]}});
 await assert.rejects(runUv022ProtectedScientificRoleStep({...base,issuerReceipt:edited}),/HANDOFF_RESULT/);
 assert.equal(accessors,0);assert.equal(opened,0);
 const extra={...wire(1),internalCredentials:"must-not-leak"};
 await assert.rejects(runUv022ProtectedScientificRoleStep({...base,issuerReceipt:issued("POST_REVIEW",[extra])}),/HANDOFF_RESULT/);
 assert.equal(opened,0);
});
test("F026/F048: malformed PRE proof handoff cannot open a restricted publisher",async()=>{
 const {runUv022ProtectedScientificRoleStep}=await import("../scripts/uv022-scientific-role-runtime.mjs");
 let opened=0;const fake={kind:"PRE_PROOF",permit:{flightInstanceId:"opaque"},wire:{payloadBase64:"test",signatureBase64:"test"}};
 const altered={...fake,wire:{...fake.wire,extra:"foreign"}};
 const receipts=Object.defineProperty({status:"PRE_REVIEW_SWEEP_COMPLETE",selected:1,issued:1,
  unverified:0,rejected:0,providerCalls:0,databaseWrites:0},"privateProofs",{value:[altered]});
 await assert.rejects(runUv022ProtectedScientificRoleStep({env:{},actualCodeSha:"a".repeat(40),mode:"PUBLISH_PRE_PROOF",
  input:{},issuerReceipt:receipts,limit:2,signal:sig(),ownerAdmission:async()=>{opened++;throw Error("must not open")}}),/HANDOFF_RESULT/);
 assert.equal(opened,0);
});

test("F048/C009: symbol-keyed scientific handoff cannot reach a publisher role",async()=>{
 const {runUv022ProtectedScientificRoleStep}=await import("../scripts/uv022-scientific-role-runtime.mjs");
 const item=wire(9),symbol=Symbol("hidden credentials");
 item.reference[symbol]="forbidden";
 let opened=0;
 await assert.rejects(runUv022ProtectedScientificRoleStep({env:{},actualCodeSha:"a".repeat(40),mode:"PUBLISH_DETACHED_SETTLEMENT",
  input:{},issuerReceipt:issued("POST_REVIEW",[item]),limit:2,signal:sig(),
  ownerAdmission:async()=>{opened++;throw Error("publisher must not open")}}),/HANDOFF_RESULT/);
 assert.equal(opened,0);
});

test("F042/F048/S039: detached POST route publisher rejects accessor ACK without a second write",async()=>{
 let attempts=0,getters=0;
 const route={runDayIndex:14,requestSha256:"a".repeat(64),githubRunId:"49763710520"};
 const input={githubRunId:route.githubRunId,route:{requestSha256:route.requestSha256},
  wire:{review:{schema:"v39.phase6.detached-physical-post-review.v1"},
   signatureBase64:"s".repeat(88)}};
 const {port,counts}=makePort(()=>{
  attempts++;
  const ack={verified:true,insertAttempted:true,commitAcknowledged:true};
  Object.defineProperty(ack,"status",{enumerable:true,get(){
   getters++;throw Error("unsafe status getter after possible COMMIT");
  }});
  return ack;
 });
 const result=await executeUv022ScientificRoleStep({
  mode:"PUBLISH_DETACHED_POST_ROUTE",port,routePublication:{reference:route,input},
  limit:1,signal:sig()
 });
 assert.equal(result.status,"POST_ROUTE_PUBLISH_UNVERIFIED_NO_REPLAY");
 assert.equal(attempts,1);assert.equal(getters,0);
 assert.deepEqual(counts(),{closed:1,calls:1});
});

test("F042/F048/S039: detached POST route is pinned before asynchronous restricted publication",async()=>{
 const reference={runDayIndex:14,requestSha256:"a".repeat(64),githubRunId:"49763710521"};
 const input={githubRunId:reference.githubRunId,
  route:{requestSha256:reference.requestSha256,airportIcao:"WSSS"},
  wire:{review:{schema:"v39.phase6.detached-physical-post-review.v1",manifestSha256:"b".repeat(64)},
   signatureBase64:"s".repeat(88)}};
 const candidate={reference,input};let observed;
 const {port,counts}=makePort(async value=>{
  observed=value;
  candidate.reference.githubRunId="99999999999";
  candidate.input.route.airportIcao="YSSY";
  candidate.input.wire.review.manifestSha256="c".repeat(64);
  assert.equal(Object.isFrozen(value),true);
  assert.equal(Object.isFrozen(value.reference),true);
  assert.equal(Object.isFrozen(value.input.route),true);
  return {status:"POST_ROUTE_COMMITTED_VERIFIED",verified:true,
   insertAttempted:true,commitAcknowledged:true};
 });
 const result=await executeUv022ScientificRoleStep({
  mode:"PUBLISH_DETACHED_POST_ROUTE",port,routePublication:candidate,
  limit:1,signal:sig()
 });
 assert.equal(result.status,"POST_ROUTE_COMMITTED_VERIFIED");
 assert.equal(observed.reference.githubRunId,"49763710521");
 assert.equal(observed.input.route.airportIcao,"WSSS");
 assert.equal(observed.input.wire.review.manifestSha256,"b".repeat(64));
 assert.deepEqual(counts(),{closed:1,calls:1});
});

test("F026/F042/F048 I268/T265: signed POST private array getter cannot run at publisher boundary",async()=>{
 let getterCalls=0;
 const source=issued("POST_REVIEW",[wire(1)]);
 Object.defineProperty(source.privateWires,"0",{enumerable:true,configurable:true,get(){
  getterCalls++;throw Error("untrusted private iterator");
 }});
 const {port,counts}=makePort(()=>{throw Error("publisher must not run")});
 const out=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",
  port,issuerReceipt:source,limit:2,signal:sig()});
 assert.equal(out.status,"SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY");
 assert.equal(getterCalls,0);assert.deepEqual(counts(),{closed:1,calls:0});
});

test("F026/F042/F048 I268/T265: signed POST wire and scope remain pinned after asynchronous admission",async()=>{
 const rows=[wire(1),wire(2)],source=issued("POST_REVIEW",rows),received=[];
 const {port,counts}=makePort(async item=>{
  received.push(item);
  return {status:"DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED",
   verified:true,insertAttempted:true,commitAcknowledged:true};
 });
 const pending=executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",
  port,issuerReceipt:source,limit:3,signal:sig()});
 rows[1].wire.payloadBase64="tampered-wire-2";
 rows[1].reference.runDayIndex=17;
 const result=await pending;
 assert.equal(result.status,"POST_REVIEW_PUBLISHED_VERIFIED");
 assert.equal(result.published,2);
 assert.equal(received[1].wire.payloadBase64,"wire-2");
 assert.equal(received[1].reference.runDayIndex,14);
 assert.deepEqual(counts(),{closed:1,calls:2});
});

test("F026/F048 I268/T265: PRE proof issuer returns frozen nonenumerable private wires",async()=>{
 const item={kind:"PRE_PROOF",permit:{flightInstanceId:"pinned-flight"},
  wire:{payloadBase64:"proof-wire",signatureBase64:"signed-proof"}};
 const {port}=makePort(()=>proof([item]));
 const out=await executeUv022ScientificRoleStep({mode:"ISSUE_PRE_PROOF",
  port,limit:2,signal:sig()});
 assert.equal(Object.isFrozen(out),true);
 assert.equal(Object.isFrozen(out.privateProofs),true);
 assert.equal(Object.isFrozen(out.privateProofs[0].wire),true);
 assert.equal(Object.getOwnPropertyDescriptor(out,"privateProofs").enumerable,false);
 item.wire.payloadBase64="replaced";
 assert.equal(out.privateProofs[0].wire.payloadBase64,"proof-wire");
 assert.equal(JSON.stringify(out).includes("proof-wire"),false);
});
test("F026/F042/F048 I270/T267: detached settlement never falls back to malformed original wire",async()=>{
 let observedGetter=0,publishes=0;
 const source=issued("POST_REVIEW",[wire(1)]);
 Object.defineProperty(source.privateWires,"0",{enumerable:true,get(){
  observedGetter++;return wire(2);
 }});
 const {port,counts}=makePort(()=>{publishes++;throw Error("no write on missing snapshot")});
 const result=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",
  port,issuerReceipt:source,limit:2,signal:sig()});
 assert.equal(result.status,"SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY");
 assert.equal(result.providerCalls,0);
 assert.equal(result.physicalGateOutVerified,false);
 assert.equal(observedGetter,0);assert.equal(publishes,0);
 assert.deepEqual(counts(),{closed:1,calls:0});
});

test("F026/F029 P7-0 I279/T276: protected read-only research step keeps selected PRE and Packet B actors independent",async()=>{
 const receipts=[];
 const input={references:[{rowId:"reviewed-opaque-fragment",groupId:"opaque-group"}],entries:[]};
 const result={status:"P7_QA_SELECTED_RETAINED_READBACK_NO_GO",selectedFragments:1,
  readbackFragments:1,missingFragments:0,rejectedFragments:0,unverifiedFragmentPins:0,fragmentReadbackUnverified:false,selectedBundles:0,readbackBundles:0,missingBundles:0,unverifiedBundlePins:0,bundleReadbackUnverified:false,storageReadbackVerified:true,crossRoleAtomicSnapshot:false,groups:1,providerCalls:0,databaseWrites:0,
  trainingAuthorized:false,datasetReleaseAuthorized:false,
  independentScientificAcceptance:false,physicalGateOutLabels:0};
 const {port,counts}=makePort(async selected=>{receipts.push(selected);return Object.freeze(result)});
 const r=await executeUv022ScientificRoleStep({mode:"AUDIT_RETAINED_RESEARCH",port,
  researchSelection:input,limit:2,signal:sig()});
 assert.equal(r.status,"P7_QA_SELECTED_RETAINED_READBACK_NO_GO");
 assert.equal(r.datasetReleaseAuthorized,false);
 assert.equal(receipts.length,1);
 assert.deepEqual(receipts[0].references,input.references);
 assert.equal(Object.isFrozen(receipts[0].references[0]),true);
 assert.notStrictEqual(receipts[0].references[0],input.references[0]);
 assert.deepEqual(counts(),{closed:1,calls:1});
});
test("F026/F029 P7-1 I279/T276: candidate retains private development only as nonenumerable, never training permission",async()=>{
 const f=candidateFixture([20]),selection={entries:f.entries};
 const {port,counts}=makePort(()=>f.report());
 const execute=port=>executeUv022ScientificRoleStep({mode:"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",port,researchSelection:selection,limit:1,signal:sig()});
 const r=await execute(port);
 assert.strictEqual(r.privateDevelopment,f.payload);
 assert.equal(JSON.stringify(r).includes(f.payload.train[0].groupId),false);
 assert.equal(r.trainingAuthorized,false);assert.deepEqual(counts(),{closed:1,calls:1});
 const leaked={...f.base,privateDevelopment:f.payload,privateReviewManifest:f.manifest};
 const bad=makePort(()=>leaked);
 await assert.rejects(execute(bad.port),/RESEARCH_ROLE_RESULT/);
 assert.deepEqual(bad.counts(),{closed:1,calls:1});
 const t6=f.entries[0].bundle.packet.rows.find(x=>x.horizon==="T-6h");
 const exactRef={rowId:t6.releaseRowId,groupId:f.entries[0].bundle.packet.packetId,
  packetSha256:h("reviewed original PRE"),horizon:"T-6h"};
 const optionalUnlabeled={rowId:randomUUID(),groupId:randomUUID(),
  packetSha256:h("another lawful original PRE"),horizon:"T-6h"};
 const jointSelection={entries:f.entries,references:[exactRef,optionalUnlabeled]};
 const jointReport={selectedFragments:2,readbackFragments:2,retainedT6Rows:2,retainedT6WithoutConditionalEnvelope:1,prospectiveMemberDenominatorKnown:false,crossRoleAtomicSnapshot:false};
 const makeReview=refs=>{
  const m={...f.manifest.manifest,selectedPrePins:refs.slice().sort((a,b)=>a.rowId.localeCompare(b.rowId)),prospectiveMemberDenominatorKnown:false,
   selectedInventoryCoverage:{train:{retainedT6Rows:2,retainedT6WithoutEnvelope:1},validation:{retainedT6Rows:0,retainedT6WithoutEnvelope:0},test:{retainedT6Rows:0,retainedT6WithoutEnvelope:0}}};
  return {manifest:m,manifestSha256:researchDigest(m)};
 };
 const review=makeReview(jointSelection.references);
 const joint=makePort(()=>f.report(jointReport,f.payload,review));
 const executeJoint=(port,selection=jointSelection)=>executeUv022ScientificRoleStep({mode:"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",port,researchSelection:selection,limit:3,signal:sig()});
 assert.equal((await executeJoint(joint.port)).retainedT6WithoutConditionalEnvelope,1);
 const wrong=makePort(()=>f.report({...jointReport,retainedT6WithoutConditionalEnvelope:0},f.payload,review));
 await assert.rejects(executeJoint(wrong.port),/RESEARCH_ROLE_RESULT/);
 const unrelated=[{...exactRef,rowId:randomUUID()},optionalUnlabeled];
 const foreign=makePort(()=>f.report(jointReport,f.payload,makeReview(unrelated)));
 await assert.rejects(executeJoint(foreign.port,{...jointSelection,references:unrelated}),/RESEARCH_ROLE_RESULT/);
});
test("F026/F029 I279/T276: protected research selection refuses getters, empty scope and mixed roles before opening",async()=>{
 let getterCalls=0,ownerCalls=0;
 const hostile={entries:[]};
 Object.defineProperty(hostile,"references",{enumerable:true,get(){
  getterCalls++;throw Error("unreviewed inventory accessor");
 }});
 const invalid=makePort(()=>{throw Error("never use unreviewed research controls")});
 await assert.rejects(executeUv022ScientificRoleStep({
  mode:"AUDIT_RETAINED_RESEARCH",port:invalid.port,researchSelection:hostile,limit:1,signal:sig()
 }),/HANDOFF_SCOPE/);
 assert.equal(getterCalls,0);
 assert.deepEqual(invalid.counts(),{closed:1,calls:0});
 const {runUv022ProtectedScientificRoleStep}=await import("../scripts/uv022-scientific-role-runtime.mjs");
 await assert.rejects(runUv022ProtectedScientificRoleStep({
  env:{},actualCodeSha:"a".repeat(40),mode:"AUDIT_RETAINED_RESEARCH",
  input:{inventoryScope:"JOINT"},researchSelection:{references:[{rowId:"opaque"}],entries:[]},
  limit:1,signal:sig(),ownerAdmission:async()=>{ownerCalls++}
 }),/RESEARCH_SCOPE/);
 assert.equal(ownerCalls,0,"inconsistent selected inventory must hold before any protected admission");
});
test("F026/F029 I279/T276: research source reader and bundle reader are selected per role, never share signer or paid credentials",async()=>{
 const {protectedReviewEnvironmentApproved}=await import("../scripts/uv022-one-wake-runtime.mjs");
 const code="a".repeat(40),roles={
  FRAGMENT_READER:{databaseUrlEnv:"P7_FRAGMENT_READER_ROLE"},
  BUNDLE_READER:{databaseUrlEnv:"P7_BUNDLE_READER_ROLE"}
 };
 const base={
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_RUN_ATTEMPT:"1",
  GITHUB_RUN_ID:"50010194969",GITHUB_SHA:code,
  GITHUB_EVENT_NAME:"workflow_run",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-stored-post-recovery-no-provider.yml@refs/heads/main",
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
  P7_FRAGMENT_READER_ROLE:"postgres://read-only-fixture"
 };
 const approved=(env,inventoryScope)=>protectedReviewEnvironmentApproved({
  env,code,mode:"AUDIT_RETAINED_RESEARCH",roles,input:{inventoryScope}
 });
 assert.equal(approved(base,"FRAGMENTS_ONLY"),true);
 assert.equal(approved(base,"JOINT"),false,"separate optional bundle role must be commissioned");
 assert.equal(approved({...base,P7_BUNDLE_READER_ROLE:"postgres://other-reader"},"JOINT"),true);
 assert.equal(approved({...base,P7_BUNDLE_READER_ROLE:"postgres://other-reader"},"FRAGMENTS_ONLY"),false,"non-selected reader credential cannot bleed into a partial scope");
 assert.equal(approved({...base,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"secret"},"FRAGMENTS_ONLY"),false);
 assert.equal(approved({...base,AERODATABOX_API_KEY:"secret"},"FRAGMENTS_ONLY"),false);
 assert.equal(protectedReviewEnvironmentApproved({
  env:{...base,P7_FRAGMENT_READER_ROLE:"",P7_BUNDLE_READER_ROLE:"postgres://only-bundle"},
  code,mode:"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",roles
 }),true);
});

test("I279/T276: joint P7 QA cannot exceed the selected bounded review limit or execute an accessor-backed role selector",async()=>{
 const {runUv022ProtectedScientificRoleStep}=await import("../scripts/uv022-scientific-role-runtime.mjs");
 const {protectedReviewEnvironmentApproved}=await import("../scripts/uv022-one-wake-runtime.mjs");
 let opened=0,called=0,getter=0;
 const {port,counts}=makePort(()=>{called++;throw Error("oversize inventory must not touch retained database")});
 await assert.rejects(executeUv022ScientificRoleStep({
  mode:"AUDIT_RETAINED_RESEARCH",port,limit:1,signal:sig(),
  researchSelection:{references:[{rowId:"pinned-a"}],entries:[{packetId:"pinned-b"}]}
 }),/RESEARCH_LIMIT/);
 assert.equal(called,0);
 assert.deepEqual(counts(),{closed:1,calls:0});
 await assert.rejects(runUv022ProtectedScientificRoleStep({
  env:{},actualCodeSha:"a".repeat(40),mode:"AUDIT_RETAINED_RESEARCH",
  input:{inventoryScope:"JOINT"},
  researchSelection:{references:[{rowId:"pinned-a"}],entries:[{packetId:"pinned-b"}]},
  limit:1,signal:sig(),ownerAdmission:async()=>{opened++}
 }),/RESEARCH_LIMIT/);
 assert.equal(opened,0);
 const scope={};Object.defineProperty(scope,"inventoryScope",{enumerable:true,get(){
  getter++;throw Error("no dynamic research role accessors");
 }});
 assert.equal(protectedReviewEnvironmentApproved({
  env:{},code:"a".repeat(40),mode:"AUDIT_RETAINED_RESEARCH",
  roles:{FRAGMENT_READER:{databaseUrlEnv:"F"},BUNDLE_READER:{databaseUrlEnv:"B"}},input:scope
 }),false);
 assert.equal(getter,0);
 await assert.rejects(runUv022ProtectedScientificRoleStep({
  env:{},actualCodeSha:"a".repeat(40),mode:"AUDIT_RETAINED_RESEARCH",
  input:scope,researchSelection:{references:[{rowId:"pinned-a"}],entries:[]},
  limit:1,signal:sig(),ownerAdmission:async()=>{opened++}
 }),/RESEARCH_SCOPE/);
 assert.equal(getter,0);
 assert.equal(opened,0);
 const huge=makePort(()=>{called++;throw Error("oversized unreviewed selector")});
 await assert.rejects(executeUv022ScientificRoleStep({
  mode:"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",port:huge.port,
  researchSelection:{entries:[{digest:"x".repeat(262150)}]},limit:1,signal:sig()
 }),/HANDOFF_SCOPE/);
 assert.deepEqual(huge.counts(),{closed:1,calls:0});
});

test("I280/T277 P7 selected/readback count mismatch cannot impersonate complete QA",async()=>{
 const selection={references:[{rowId:"a"},{rowId:"b"}],entries:[{packetId:"c"}]};
 const r={status:"P7_QA_PARTIAL_RETAINED_READBACK_NO_GO",selectedFragments:2,readbackFragments:1,
 missingFragments:1,rejectedFragments:0,unverifiedFragmentPins:0,fragmentReadbackUnverified:false,
 selectedBundles:1,readbackBundles:1,missingBundles:0,unverifiedBundlePins:0,bundleReadbackUnverified:false,
 storageReadbackVerified:false,crossRoleAtomicSnapshot:false,providerCalls:0,databaseWrites:0,
 trainingAuthorized:false,datasetReleaseAuthorized:false,independentScientificAcceptance:false,physicalGateOutLabels:0};
 const good=makePort(()=>r);
 assert.equal((await executeUv022ScientificRoleStep({mode:"AUDIT_RETAINED_RESEARCH",port:good.port,
 researchSelection:selection,limit:3,signal:sig()})).status,r.status);
 for(const defect of [{status:"P7_QA_SELECTED_RETAINED_READBACK_NO_GO"},{storageReadbackVerified:true},
 {readbackFragments:2},{selectedBundles:0},{unverifiedFragmentPins:2},{missingBundles:1}]){
  const bad=makePort(()=>({...r,...defect}));
  await assert.rejects(executeUv022ScientificRoleStep({mode:"AUDIT_RETAINED_RESEARCH",
   port:bad.port,researchSelection:selection,limit:3,signal:sig()}),/RESEARCH_ROLE_RESULT/);
  assert.deepEqual(bad.counts(),{closed:1,calls:1});
 }
});
test("I280/T277 P7 development/test counts must agree with original Packet B split",async()=>{
 const f=candidateFixture([20,26]),selection={entries:f.entries};
 const execute=port=>executeUv022ScientificRoleStep({mode:"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",port,researchSelection:selection,limit:2,signal:sig()});
 const good=makePort(()=>f.report());
 assert.equal((await execute(good.port)).heldOutTestRows,1);
 for(const badFields of [{developmentRows:2},{heldOutTestRows:0},{testPayloadReturned:true},
 {storageReadbackVerified:false},{conditionalCandidateRows:1},{scopeComplete:true},{splitCounts:{train:2,validation:0,test:1}}]){
  const bad=makePort(()=>f.report(badFields));
  await assert.rejects(execute(bad.port),/RESEARCH_ROLE_RESULT/);
  assert.deepEqual(bad.counts(),{closed:1,calls:1});
 }
 // Rehash altered private content as an attacker/bug would. Matching hashes
 // alone cannot replace the exact selected Packet B membership or values.
 const rehash=d=>{const m={...f.manifest.manifest,developmentSha256:researchDigest(d)};return {manifest:m,manifestSha256:researchDigest(m)}};
 for(const d of [{...f.payload,train:[]},{...f.payload,test:[]},{...f.payload,train:[{...f.payload.train[0],target:1-f.payload.train[0].target}]}]){
  const bad=makePort(()=>f.report({},d,rehash(d)));
  await assert.rejects(execute(bad.port),/RESEARCH_ROLE_RESULT/);
 }
 const m={...f.manifest.manifest,selectedPins:{...f.manifest.manifest.selectedPins,test:[{...f.manifest.manifest.selectedPins.test[0],approvalSha256:h("wrong approval")}]}};
 const bad=makePort(()=>f.report({},f.payload,{manifest:m,manifestSha256:researchDigest(m)}));
 await assert.rejects(execute(bad.port),/RESEARCH_ROLE_RESULT/);
});

test("F026/F042/F048 I286/T283: live scientific role retains original owner admission and exact scope",async()=>{
 const stop=new AbortController();let allowed=true,pinned=true,local=true,ownerCalls=0,localCalls=0;
 const policy=Object.freeze({identity:"existing branded policy"});
 const input={policy,assertCommissioned:async arg=>{localCalls++;assert.equal(arg,"scope");return local}};
 const bound=bindUv022ScientificOwnerAdmission(input,{signal:stop.signal,scopeStillPinned:()=>pinned,ownerAdmission:async()=>{ownerCalls++;return allowed}});
 assert.equal(bound.policy,policy);assert.equal(Object.isFrozen(bound),true);
 assert.equal(await bound.assertCommissioned("scope"),true);
 allowed=false;assert.equal(await bound.assertCommissioned("scope"),false);assert.equal(localCalls,1);
 allowed=true;local=false;assert.equal(await bound.assertCommissioned("scope"),false);
 pinned=false;assert.equal(await bound.assertCommissioned("scope"),false);assert.equal(ownerCalls,3);
 pinned=true;local=true;stop.abort();assert.equal(await bound.assertCommissioned("scope"),false);assert.equal(ownerCalls,3);
});
test("F048 I286/T283: live scientific scope drift and admission outage cannot commission a signer or publisher",async()=>{
 const signal=sig();let pinned=true,reads=0,getters=0;
 const input={assertCommissioned:async()=>{reads++;pinned=false;return true}};
 const bound=bindUv022ScientificOwnerAdmission(input,{signal,scopeStillPinned:()=>pinned,ownerAdmission:async()=>true});
 assert.equal(await bound.assertCommissioned(),false);assert.equal(reads,1);
 const down=bindUv022ScientificOwnerAdmission(input,{signal,scopeStillPinned:()=>true,ownerAdmission:async()=>{throw Error("owner offline")}});
 assert.equal(await down.assertCommissioned(),false);assert.equal(reads,1);
 const hostile={get assertCommissioned(){getters++;throw Error("unexpected getter")}};
 assert.throws(()=>bindUv022ScientificOwnerAdmission(hostile,{signal,scopeStillPinned:()=>true,ownerAdmission:async()=>true}),/REVIEW_LIVE_ADMISSION_SCOPE/);
 assert.equal(getters,0);
});


test("I290/T287: protected held POST issuer preserves outstanding private work with no publisher checkout",async()=>{
 const {runUv022ProtectedScientificRoleStep}=await import("../scripts/uv022-scientific-role-runtime.mjs");
 const items=[wire(1)];const receipt=Object.defineProperty({...issued("POST_REVIEW",items),status:"DETACHED_POST_SWEEP_HOLD",selected:3,unverified:1,alreadyVerified:1},"privateWires",{value:items,enumerable:false});
 let opened=0;
 const out=await runUv022ProtectedScientificRoleStep({env:{},actualCodeSha:"a".repeat(40),mode:"PUBLISH_DETACHED_SETTLEMENT",input:{},signal:sig(),limit:3,issuerReceipt:receipt,ownerAdmission:async()=>{opened++;throw Error("held issuer must not commission")}});
 assert.equal(out.status,"SIGNED_REVIEW_ISSUER_UNVERIFIED");assert.equal(out.selected,3);assert.equal(out.unstartedPublications,1);assert.equal(out.unverified,1);assert.equal(out.alreadyVerified,1);assert.equal(opened,0);
 assert.equal(Object.hasOwn(out,"privateWires"),false);
});
