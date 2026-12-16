import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {executeUv022ScientificRoleStep} from "../scripts/uv022-scientific-role-runtime.mjs";
const sig=()=>new AbortController().signal;
const wire=(n,pre=false)=>({reference:{runDayIndex:14,reference:{id:"opaque-"+n}},wire:{payloadBase64:"wire-"+n,signatureBase64:"signed-"+n},...(pre?{member:{id:"opaque-member-"+n}}:{})});
const issued=(kind,items)=>Object.defineProperty({
 status:kind==="PRE_ATTESTATION"?"DETACHED_PRE_ATTESTATION_BATCH_NO_GO":"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",
 selected:items.length,issued:items.length,unverified:0,providerCalls:0,databaseWrites:0
},"privateWires",{value:items,enumerable:false});
const makePort=run=>{let closed=0,calls=0;return {
 port:{run:async(...args)=>{calls++;return run(...args)},close:async()=>{closed++}},
 counts:()=>({closed,calls})
}};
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
