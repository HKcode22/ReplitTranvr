import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {Pool} from "pg";
import {describe,it,expect} from "vitest";
import {buildPhase7PairedDerivedCandidate} from "../server/lib/disruption/phase7PairedDerivedReleaseCandidate_v39";
import {preflightPhase7DurableBundleActors,validateDurableDerivedBundle,hashPhase7DurableCandidate,writeReviewedPhase7DurableBundle,reconcileReviewedPhase7DurableBundle,persistOrReconcileReviewedPhase7Bundle,type Phase7DurableDerivedBundle,type Phase7DurableBundleApproval} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import type {Phase7DerivedReleaseContract,Phase6ReleaseHorizon} from "../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ApprovedDerivedInput} from "../server/lib/disruption/phase7DerivedReleaseWriter_v39";
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
const contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",version:"v01",featureDictionarySha256:sha("dict"),termsReviewSha256:sha("terms"),derivedWorkReviewSha256:sha("derived"),sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2099-12-31T00:00:00.000Z",cohortBucketCount:4,features:[{name:"congestion_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:sha("feature"),nonReconstructable:true}],labels:[{name:"delay_bin",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:sha("label"),nonReconstructable:true}],allowedHorizons:["T-24h","T-6h","T-90m"]};
const row=(horizon:Phase6ReleaseHorizon):Phase7ApprovedDerivedInput=>({horizon,cohortBucket:1,split:"train",featureBuckets:{congestion_bin:1},labelBuckets:{delay_bin:2},missingness:{congestion_bin:false,delay_bin:false},qualityFlags:0,censoring:"observed"});
function fixture(c=contract){
 const paired=buildPhase7PairedDerivedCandidate(c,[[row("T-24h"),row("T-6h"),row("T-90m")]],sha("synthetic association review"));
 // Synthetic test decision only; no operational approval is manufactured.
 const bundle:Phase7DurableDerivedBundle={schema:"v39.phase7.durable-derived-bundle.v1",packet:paired.packet,paired:{...paired.association,schema:"v39.phase7.paired-derived-association-reviewed.v1",approvedForUse:true},continuous:{schema:"v39.phase7.continuous-gate-out-target-packet.v1",packetId:"3f2504e0-4f89-41d3-9a0c-0305e82c3303",derivedPacketSha256:paired.association.packetSha256,targetName:"gate_out_delay_minutes",unit:"minutes",primaryHorizon:"T-6h",rows:[{releaseRowId:paired.packet.rows[1].releaseRowId,value:-3.75,censoring:"observed"}]}};
 const approval:Phase7DurableBundleApproval={schema:"v39.phase7.durable-derived-bundle-independent-review.v1",contractSha256:hashPhase7DurableCandidate(c),bundleSha256:hashPhase7DurableCandidate(bundle),sourceParityReviewSha256:sha("synthetic parity"),reconstructionReviewSha256:sha("synthetic reconstruction"),fieldReviewSha256:sha("synthetic fields"),associationReviewSha256:paired.association.reviewEvidenceSha256,continuousTargetReviewSha256:sha("synthetic target"),approvedForDurableStorage:true,sourceMappingPersisted:false,minTargetMinutes:-60,maxTargetMinutes:1440};
 return {bundle,approval};
}
const now=new Date("2026-11-20T04:00:00Z");
describe("durable bundle exact scientific boundary (synthetic only)",()=>{
 it("includes continuous negative minutes, exactly paired rows and no source mapping",()=>{
  const {bundle,approval}=fixture(),v=validateDurableDerivedBundle(contract,bundle,approval,now);
  expect(v.rowCount).toBe(3);expect(v.bytes).toContain("-3.75");expect(v.bundleSha256).toBe(approval.bundleSha256);
 });
 it("rejects missing pair or target denominator, raw/ephemeral fields and approval drift",()=>{
  const {bundle,approval}=fixture();
  for(const bad of [{...bundle,continuous:{...bundle.continuous,rows:[]}},{...bundle,paired:{...bundle.paired,groups:[]}},{...bundle,ephemeralReceipts:[]},{...bundle,continuous:{...bundle.continuous,rows:[{...bundle.continuous.rows[0],sourceTimestamp:"2026-11-20"}]}}]){
   const x=bad as Phase7DurableDerivedBundle;
   expect(()=>validateDurableDerivedBundle(contract,x,{...approval,bundleSha256:hashPhase7DurableCandidate(x)},now)).toThrow();
  }
  expect(()=>validateDurableDerivedBundle(contract,bundle,{...approval,bundleSha256:sha("wrong")},now)).toThrow(/exact-reviewed-bundle/);
  expect(()=>validateDurableDerivedBundle(contract,bundle,approval,new Date("2100-01-01T00:00:00Z"))).toThrow(/research-expired/);
 });
});
const db=process.env.P7_DURABLE_DISPOSABLE_URL;
describe.skipIf(db!=="postgresql://postgres:postgres@127.0.0.1:5432/neondb?sslmode=disable"||process.env.GITHUB_ACTIONS!=="true")("real disposable PostgreSQL16 durable bundle",()=>{
 it("atomic insert with restricted actors, independently verified bytes and no overwrite/replay",async()=>{
  const admin=new Pool({connectionString:db,max:1});
  const actors={writerRole:"phase7_test_writer",readerRole:"phase7_test_reader"};
  const writer=new Pool({connectionString:"postgresql://phase7_test_writer:p7test@127.0.0.1:5432/neondb?sslmode=disable",max:1});
  const reader=new Pool({connectionString:"postgresql://phase7_test_reader:p7test@127.0.0.1:5432/neondb?sslmode=disable",max:1});
  try{
   await admin.query(readFileSync("data-collection/phase5/review-tools/p7_derived_release_storage_candidate_NOT_FOR_INSTALL.sql","utf8"));
   await admin.query("CREATE ROLE phase7_test_writer LOGIN PASSWORD 'p7test' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT; CREATE ROLE phase7_test_reader LOGIN PASSWORD 'p7test' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT; GRANT USAGE ON SCHEMA phase7_private TO phase7_test_writer,phase7_test_reader; GRANT INSERT ON phase7_private.derived_release_bundle_v39 TO phase7_test_writer; GRANT SELECT ON phase7_private.derived_release_bundle_v39 TO phase7_test_reader;");
   const {bundle,approval}=fixture();
   // Actual role privileges, including column-level privileges, not just role names.
   await admin.query("GRANT SELECT (packet_id) ON phase7_private.derived_release_bundle_v39 TO phase7_test_writer");
   await expect(writeReviewedPhase7DurableBundle(writer,reader,contract,bundle,approval,actors,now)).rejects.toThrow(/restricted-actor/);
   await admin.query("REVOKE SELECT (packet_id) ON phase7_private.derived_release_bundle_v39 FROM phase7_test_writer");
   const dbClock=(await admin.query("SELECT clock_timestamp() AS at")).rows[0].at as Date;
   const expired={...contract,researchExpiryUtc:new Date(dbClock.getTime()-1000).toISOString()};
   const old=fixture(expired);
   await expect(writeReviewedPhase7DurableBundle(writer,reader,expired,old.bundle,old.approval,actors,new Date(dbClock.getTime()-2000))).rejects.toThrow(/database-research-expired/);
   expect((await reader.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n).toBe(0);
   const receipt=await writeReviewedPhase7DurableBundle(writer,reader,contract,bundle,approval,actors,now);
   expect(receipt.status).toBe("DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK");
   expect((await reconcileReviewedPhase7DurableBundle(reader,contract,bundle,approval,actors,now)).databaseWrites).toBe(0);
   // The already committed exact row is independently read back, not inserted again.
   expect(await persistOrReconcileReviewedPhase7Bundle(writer,reader,contract,bundle,approval,actors,now)).toMatchObject({status:"DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:0,providerCalls:0});
   const conflict={...approval,sourceParityReviewSha256:sha("different exact approval")};
   await expect(persistOrReconcileReviewedPhase7Bundle(writer,reader,contract,bundle,conflict,actors,now)).rejects.toThrow(/independent-exact-readback/);
   await admin.query("GRANT UPDATE (row_count) ON phase7_private.derived_release_bundle_v39 TO phase7_test_reader");
   await expect(reconcileReviewedPhase7DurableBundle(reader,contract,bundle,approval,actors,now)).rejects.toThrow(/restricted-actor/);
   await expect(persistOrReconcileReviewedPhase7Bundle(writer,reader,contract,bundle,approval,actors,now)).rejects.toThrow(/restricted-actor/);
   await admin.query("REVOKE UPDATE (row_count) ON phase7_private.derived_release_bundle_v39 FROM phase7_test_reader");
   await expect(writeReviewedPhase7DurableBundle(writer,reader,contract,bundle,approval,actors,now)).rejects.toThrow();
   await expect(writer.query("SELECT count(*) FROM phase7_private.derived_release_bundle_v39")).rejects.toThrow();
   await expect(reader.query("DELETE FROM phase7_private.derived_release_bundle_v39")).rejects.toThrow();
   expect((await reader.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n).toBe(1);
   // Real due-only research expiry, separate from original source custody.
   await admin.query(readFileSync("data-collection/phase5/review-tools/p7_pre_fragment_storage_candidate_NOT_FOR_INSTALL.sql","utf8"));
   await admin.query(readFileSync("data-collection/phase5/review-tools/p7_research_expiry_candidate_NOT_FOR_INSTALL.sql","utf8"));
   const another=fixture();
   expect((await persistOrReconcileReviewedPhase7Bundle(writer,reader,contract,another.bundle,another.approval,actors,now)).status).toBe("DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK");
   await admin.query("UPDATE phase7_private.derived_release_bundle_v39 SET created_at_utc=clock_timestamp()-interval '2 days',research_expiry_utc=clock_timestamp()-interval '1 day' WHERE packet_id=$1",[bundle.packet.packetId]);
   expect((await admin.query("SELECT phase7_private.research_expiry_status_v39() AS s")).rows[0].s).toMatchObject({dueBundles:1,dueFragments:0,dueLinks:0});
   await expect(reader.query("SELECT phase7_private.sweep_due_research_outputs_v39(1)")).rejects.toThrow();
   await expect(admin.query("SELECT phase7_private.sweep_due_research_outputs_v39(0)")).rejects.toThrow("P7_RESEARCH_SWEEP_LIMIT");
   expect((await admin.query("SELECT * FROM phase7_private.sweep_due_research_outputs_v39(1)")).rows[0]).toEqual({bundle_rows:1,fragment_rows:0});
   expect((await reader.query("SELECT packet_id::text FROM phase7_private.derived_release_bundle_v39")).rows).toEqual([{packet_id:another.bundle.packet.packetId}]);
   expect((await admin.query("SELECT phase7_private.research_expiry_status_v39() AS s")).rows[0].s).toMatchObject({dueBundles:0,dueFragments:0,dueLinks:0});
  }finally{await Promise.all([writer.end(),reader.end(),admin.end()])}
 },30000);
});

// F048/S008: deterministic local fault ports, not production DB evidence.
describe("durable bundle transaction cleanup and round trips",()=>{
 const actors={writerRole:"phase7_test_writer",readerRole:"phase7_test_reader"};
 function port(role:string,ro:boolean,rows:unknown[]=[],faults:string[]=[],onQuery?:(key:string,args:unknown[])=>void){
  const queries:string[]=[],released:(boolean|Error|undefined)[]=[];
  const actor={actor:role,login:role,ro:ro?"on":"off",db:"neondb",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:ro,can_read_any:ro,can_write:!ro,can_write_any:!ro,can_update:false,can_reference:false,can_mutate:false,db_clock:now};
  const pool={connect:async()=>({query:async(sql:string,...args:unknown[])=>{
   const key=sql.startsWith("BEGIN")?"BEGIN":sql.startsWith("SET LOCAL")?"SET":sql.startsWith("SELECT clock_timestamp()")?"ACTOR":sql.startsWith("SELECT bundle_sha256")?"READ":sql.startsWith("INSERT")?"INSERT":sql;
   queries.push(key);onQuery?.(key,args);if(faults.includes(key))throw Error("synthetic "+key);
   return {rows:key==="ACTOR"?[actor]:key==="READ"?rows:[],rowCount:key==="INSERT"?1:0};
  },release:(err?:boolean|Error)=>released.push(err)})} as unknown as Pool;
  return {pool,queries,released};
 }
 const exact=()=>{const {bundle,approval}=fixture(),v=validateDurableDerivedBundle(contract,bundle,approval,now);return {bundle,approval,rows:[{bundle_sha256:v.bundleSha256,approval_sha256:v.approvalSha256,row_count:v.rowCount,research_expiry_utc:v.researchExpiryUtc,payload_bytes:Buffer.from(v.bytes)}]};};
 it("one rollback per exact read and successful preflight; no duplicate transaction cleanup",async()=>{
  const {bundle,approval,rows}=exact(),w=port(actors.writerRole,false),r=port(actors.readerRole,true,rows);
  await preflightPhase7DurableBundleActors(w.pool,r.pool,contract,actors);
  expect(w.queries).toEqual(["BEGIN","SET","ACTOR","ROLLBACK"]);expect(r.queries).toEqual(["BEGIN","SET","ACTOR","ROLLBACK"]);
  await reconcileReviewedPhase7DurableBundle(r.pool,contract,bundle,approval,actors,now);
  expect(r.queries.slice(4)).toEqual(["BEGIN","SET","ACTOR","READ","ACTOR","ROLLBACK"]);expect(r.released).toEqual([false,false]);expect(w.released).toEqual([false]);
 });
 it("refuses exact or absent read receipt on unacknowledged rollback; no new INSERT",async()=>{
  const {bundle,approval,rows}=exact();
  for(const found of [rows,[]]){
   const r=port(actors.readerRole,true,found,["ROLLBACK"]),w=port(actors.writerRole,false);
   await expect(persistOrReconcileReviewedPhase7Bundle(w.pool,r.pool,contract,bundle,approval,actors,now)).rejects.toThrow(/rollback-unacknowledged/);
   expect(r.queries.filter(x=>x==="ROLLBACK")).toHaveLength(1);expect(r.released).toEqual([true]);expect(w.queries).toEqual([]);
  }
 });
 it("preflight reconciles lost BEGIN once; rejects and discards if rollback also lost",async()=>{
  for(const failRollback of [false,true]){
   const w=port(actors.writerRole,false,[],failRollback?["BEGIN","ROLLBACK"]:["BEGIN"]),r=port(actors.readerRole,true);
   await expect(preflightPhase7DurableBundleActors(w.pool,r.pool,contract,actors)).rejects.toThrow(failRollback?/rollback-unacknowledged/:/synthetic BEGIN/);
   expect(w.queries).toEqual(["BEGIN","ROLLBACK"]);expect(w.released).toEqual([failRollback]);expect(r.queries).toEqual([]);
  }
 });

 it("Phase 7B: first validated snapshot supplies the exact bytes throughout absent-read and one insert",async()=>{
  const {bundle,approval}=fixture(),v=validateDurableDerivedBundle(contract,bundle,approval,now);
  // Caller changes the original approval after the first validation. The
  // already validated immutable snapshot, not a different approval, remains
  // the only candidate for this invocation and its independent readback.
  const rows:unknown[]=[],inserted:unknown[][]=[];
  const r=port(actors.readerRole,true,rows,[],key=>{
   if(key==="READ"&&rows.length===0)approval.sourceParityReviewSha256=sha("different caller-owned approval");
  });
  const w=port(actors.writerRole,false,[],[],(key,args)=>{
   if(key!=="INSERT")return;
   const values=args[0] as unknown[];inserted.push(values);
   const [packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes]=values;
   expect(packet_id).toBe(v.packetId);
   expect(approval_sha256).toBe(v.approvalSha256);
   expect(payload_bytes).toEqual(Buffer.from(v.bytes));
   rows.push({bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes});
  });
  const result=await persistOrReconcileReviewedPhase7Bundle(w.pool,r.pool,contract,bundle,approval,actors,now);
  expect(result).toMatchObject({status:"DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK",bundleSha256:v.bundleSha256});
  expect(inserted).toHaveLength(1);
  expect(r.queries.filter(x=>x==="READ")).toHaveLength(2);
  expect(w.queries.filter(x=>x==="INSERT")).toHaveLength(1);
  // Fresh invocation cannot use the previous approval snapshot.
  const w2=port(actors.writerRole,false);
  await expect(persistOrReconcileReviewedPhase7Bundle(w2.pool,r.pool,contract,bundle,approval,actors,now)).rejects.toThrow(/independent-exact-readback/);
  expect(w2.queries).toEqual([]);
 });
 it("write rejects lost rollback and never rolls back or repeats an ambiguous COMMIT",async()=>{
  const {bundle,approval,rows}=exact();
  for(const [faults,expected,cleanup] of [[["INSERT","ROLLBACK"],/rollback-unacknowledged/,true],[["COMMIT"],/commit-unknown-reconcile-no-replay/,false]] as const){
   const w=port(actors.writerRole,false,[],[...faults]),r=port(actors.readerRole,true,rows);
   await expect(writeReviewedPhase7DurableBundle(w.pool,r.pool,contract,bundle,approval,actors,now)).rejects.toThrow(expected);
   expect(w.queries.filter(x=>x==="INSERT")).toHaveLength(1);expect(w.queries.includes("ROLLBACK")).toBe(cleanup);
   expect(w.released).toEqual([true]);expect(r.queries).toEqual([]);
  }
 });
});
