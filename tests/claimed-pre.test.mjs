import {test} from "node:test";
import assert from "node:assert/strict";
import {writeClaimedCanonicalPreInTransaction,validateSelectedPreVector,verifyNativeFidsOriginalSelection} from "../server/collection/packet.mjs";
import {policy,scope,h} from "./packet-fixture.mjs";
import {FEATURE_NAMES,selectedPreFeatureDigest} from "../server/collection/pre.mjs";
import {createHash} from "node:crypto";
const base=scope("T-6h");
const claim={taskId:"1",owner:"fixture-worker",generation:"1",packetSha256:h("packet")};
function mock({isolation="serializable",ro="off",late=false,existing=false}={}){
 const calls=[],issued=Date.parse(base.issuedAtUtc);
 const at=new Date(late?Date.parse(base.cutoffUtc):issued+1);
 const client={query:async sql=>{
  calls.push(sql);
  if(sql.startsWith("SELECT current_setting"))return {rowCount:1,rows:[{isolation,ro,at,tx:new Date(issued-1)}]};
  if(sql.startsWith("SELECT pg_advisory"))return {rowCount:1,rows:[{}]};
  if(sql.startsWith("WITH admitted"))return {rowCount:1,rows:[{ok:true,at}]};
  if(sql.startsWith("SELECT id FROM"))return {rowCount:existing?1:0,rows:existing?[{id:1}]:[]};
  throw Error("UNEXPECTED_MUTATION");
 }};
 return {calls,client};
}
const vector=()=>FEATURE_NAMES.map(featureName=>({featureName,value:null,source:null,sourceVersion:null,informationAvailableAt:null}));
const execute=(f,features=vector())=>writeClaimedCanonicalPreInTransaction(f.client,{claim,scope:{...base,flightInstanceId:"leg:fixture",sourceResponseSha256:h("fixture original")},policy,features});
test("F026/F048: incorrect transaction, read-only checkout or elapsed cutoff cannot create an admission receipt",async()=>{
 for(const x of [{isolation:"read committed"},{ro:"on"},{late:true}]){
  const f=mock(x);await assert.rejects(execute(f),/SAME_LIVE_TRANSACTION/);assert.equal(f.calls.length,1);
 }
});
test("F026/F048: existing immutable flight/horizon refuses a second PRE even if retimed",async()=>{
 const f=mock({existing:true});await assert.rejects(execute(f),/EXISTING_PRE_NO_OVERWRITE/);assert.equal(f.calls.length,4);assert.ok(!f.calls.some(q=>q.startsWith("INSERT")));
});

 test("I304/T301: invalid or accessor-backed vector is refused before any transaction operation",async()=>{
 const f=mock();
 const short=vector().slice(1),sparse=vector();delete sparse[1];
 let getterCalls=0;const getter=vector();Object.defineProperty(getter[0],"value",{enumerable:true,get(){getterCalls++;return "WSSS"}});
 for(const malformed of [short,sparse,getter])await assert.rejects(execute(f,malformed),/SNAPSHOT_VECTOR_SHAPE/);
 assert.equal(getterCalls,0);
 const late=vector();late[0]={featureName:FEATURE_NAMES[0],value:"WSSS",source:"AERODATABOX_FIDS",sourceVersion:h("fixture original"),informationAvailableAt:new Date(Date.parse(base.issuedAtUtc)+1)};
 await assert.rejects(execute(f,late),/SNAPSHOT_VECTOR_PROVENANCE/);
 const wrongOriginal=vector();wrongOriginal[0]={...late[0],sourceVersion:h("different original"),informationAvailableAt:new Date(base.issuedAtUtc)};
 await assert.rejects(execute(f,wrongOriginal),/SNAPSHOT_VECTOR_PROVENANCE/);
 assert.equal(f.calls.length,0);
 });


test("I305/T302: queue preflight reuses exact writer vector validation without I/O",()=>{
 const v=vector(),sourceHash=h("fixture original"),scoped={...base,sourceResponseSha256:sourceHash};
 const at=new Date(base.issuedAtUtc);
 v[0]={featureName:FEATURE_NAMES[0],value:"WSSS",source:"AERODATABOX_FIDS",sourceVersion:sourceHash,informationAvailableAt:at};
 const selected=validateSelectedPreVector(scoped,v);
 assert.equal(selected.snapshotFeatures.length,16);
 assert.equal(selected.missingness.origin_icao,null);
 assert.equal(Object.values(selected.missingness).filter(x=>x==="missing").length,15);
 const originalAt=at.getTime();at.setTime(originalAt+1000);v[0].value="OMAA";
 assert.equal(selected.features[0].informationAvailableAt.getTime(),originalAt);
 assert.equal(selected.snapshotFeatures[0].value,"WSSS");
 assert.throws(()=>validateSelectedPreVector(scoped,v),/SNAPSHOT_VECTOR_PROVENANCE/);
 const duplicate=vector();duplicate[1]=duplicate[0];
 assert.throws(()=>validateSelectedPreVector(scoped,duplicate),/SNAPSHOT_VECTOR_SHAPE/);
 const bad=vector();bad[0]={...bad[0],source:"AERODATABOX_FIDS"};
 assert.throws(()=>validateSelectedPreVector(scoped,bad),/SNAPSHOT_VECTOR_PROVENANCE/);
});

test("F026/Packet A: six FIDS original-source selection fingerprints are verified from independently read-back values",()=>{
 const responseSha=h("fixture original"),at=new Date(base.issuedAtUtc);
 const f={name:"origin_icao",value:"WSSS"};
 const original={featureName:f.name,value:f.value,source:"AERODATABOX_FIDS",
  sourceVersion:responseSha,informationAvailableAt:at};
 const metadata={source:"AERODATABOX_FIDS",
  sourceVersionSha256:createHash("sha256").update(responseSha).digest("hex"),
  availableAtUtc:at.toISOString(),selectionSha256:selectedPreFeatureDigest(original)};
 const fieldMap=Object.fromEntries(FEATURE_NAMES.map((name,i)=>[name,i===0?metadata:null]));
 const evidence={fidsResponseHash:responseSha,selectedFieldProvenance:fieldMap};
 const fields=FEATURE_NAMES.map((name,i)=>({name,value:i===0?"WSSS":null}));
 assert.equal(verifyNativeFidsOriginalSelection(fields,evidence,responseSha).verifiedFidsSourceFields,1);
 assert.equal(verifyNativeFidsOriginalSelection(fields,evidence,responseSha).all16SourceParityVerifiedHere,false);
 assert.throws(()=>verifyNativeFidsOriginalSelection(fields,{...evidence,fidsResponseHash:h("other")},responseSha),
  /SNAPSHOT_FIDS_ORIGINAL_BINDING/);
 assert.throws(()=>verifyNativeFidsOriginalSelection(fields,{...evidence,selectedFieldProvenance:
  {...fieldMap,origin_icao:{...metadata,sourceVersionSha256:h("other")}}},responseSha),
  /SNAPSHOT_FIDS_ORIGINAL_BINDING/);
 assert.throws(()=>verifyNativeFidsOriginalSelection([{name:"origin_icao",value:"OMAA"},...fields.slice(1)],evidence,responseSha),
  /SNAPSHOT_FIDS_SELECTION_BINDING/);
 assert.throws(()=>verifyNativeFidsOriginalSelection(fields,{...evidence,selectedFieldProvenance:
  {...fieldMap,origin_icao:{...metadata,availableAtUtc:new Date(at.getTime()+1000).toISOString()}}},responseSha),
  /SNAPSHOT_FIDS_SELECTION_BINDING/);
});
