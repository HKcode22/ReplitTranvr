import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {auditCanonicalResearch,auditRetainedConditionalResearch,auditRetainedResearch,prepareRetainedConditionalResearchCandidate,previewOfflineConditionalResearchCandidate,validateCanonicalConditionalBundle,buildCanonicalPreFragment,buildWitnessedConditionalBundle,buildStandaloneConditionalBundle,researchDigest,verifyRetainedP7JointPreBundleParity} from "../server/collection/packet.mjs";
import {cfg,policy,scope,evidence,stored,h,iso,native} from "./packet-fixture.mjs";
import {bindProtectedConditionalBundleRole} from "../server/collection/protected-runtime.mjs";
const target=h("qa conditional policy");
const frag=(day,horizon="T-6h",group=randomUUID())=>{const s=scope(horizon,day);return stored(buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",iso(native),"AERODATABOX_FIDS")]),group)};
const solo=(f,value=0,targetSha=target)=>buildStandaloneConditionalBundle(policy,f,{policySha256:targetSha,reviewEvidenceSha256:h("review"),preReceiptSha256:h("pre"),postReceiptSha256:h("post"),preCommitReceiptSha256:h("commit"),committedPostScopeSha256:h("scope"),sourceFreezeReviewSha256:h("freeze"),missingT24ReviewSha256:h("missing"),originalPacketSha256:f.packetSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value}).bundle;
const audit=(fragments=[],bundles=[],other={})=>auditCanonicalResearch({policy,fragments,bundles,conditionalPolicySha256:target,observedAtUtc:iso(native),...other});
test("P7-0: partial rows, conditional zero, chronological groups and duplicate overlap remain distinct from physical labels",()=>{
 const g=randomUUID(),t24=frag(20,"T-24h",g),t6=frag(20,"T-6h",g),val=frag(21),testRow=frag(26);
 const paired=buildWitnessedConditionalBundle(policy,[t24,t6],{policySha256:target,associationReviewSha256:h("paired"),value:1}).bundle,s=solo(val,0);
 const out=audit([t24,t6,val,testRow,t6],[paired,s,s]);
 assert.equal(out.groups,3);assert.equal(out.uniquePreRows,4);assert.equal(out.conditionalEnvelopeRows,2);assert.equal(out.withoutConditionalEnvelope,2);
 assert.equal(out.duplicateFragments,1);assert.equal(out.duplicateBundles,1);assert.equal(out.splits.train.rows,2);
 assert.equal(out.splits.validation.conditionalEnvelopeRows,1);assert.equal(out.splits.test.withoutConditionalEnvelope,1);
 assert.deepEqual(["train","validation","test"].map(s=>[out.splits[s].expectedStudyDayBuckets,out.splits[s].distinctRetainedDayBuckets,out.splits[s].unrepresentedStudyDayBuckets]),[[20,1,19],[5,1,4],[6,1,5]]);
 assert.equal(out.developmentFeatureMissingness.wind_band.missing,3);assert.equal(out.physicalGateOutLabels,0);assert.equal(out.trainingAuthorized,false);assert.equal(out.fullFeatureParityVerified,false);
 assert.equal(out.testTargetDistributionExposed,false);assert.equal(out.testFeatureDistributionExposed,false);
 assert.ok(!JSON.stringify(out).includes(g));assert.ok(!JSON.stringify(out).includes(t6.packet.rows[0].releaseRowId));
});
test("P7-0: refuse cross-split groups, conflicting horizons, reused rows, changed targets, expiry and sparse input",()=>{
 const g=randomUUID(),a=frag(20,"T-6h",g),b=frag(21,"T-24h",g);
 assert.throws(()=>audit([a,b]),/RESEARCH_QA_CROSS_SPLIT_GROUP/);
 assert.throws(()=>audit([a,frag(20,"T-6h",g)]),/RESEARCH_QA_GROUP_HORIZON_CONFLICT/);
 assert.throws(()=>audit([a,{...a,groupId:randomUUID()}]),/RESEARCH_QA_FRAGMENT_PACKET_CONFLICT/);
 assert.throws(()=>audit([a],[solo(a,1,h("wrong policy"))]),/RESEARCH_QA_TARGET_POLICY/);
 assert.throws(()=>audit([a],[solo(a,0),solo(a,1)]),/RESEARCH_QA_BUNDLE_CONFLICT/);
 assert.throws(()=>audit([],[],{observedAtUtc:cfg.contract.researchExpiryUtc}),/RESEARCH_QA_EXPIRED/);
 assert.throws(()=>audit(Array(1),[]),/NON_JSON_ARRAY/);
 assert.equal(audit().status,"P7_QA_EMPTY_NO_GO");
});
test("P7-0: restricted batch rejects duplicate pins, wrong target and uncommissioned actor before opening database",async()=>{
 const entry={bundle:solo(frag(20)),approvalSha256:h("approval")};let opens=0;
 const args={reader:{connect:async()=>{opens++;throw Error("must not open")}},policy,entries:[entry],conditionalPolicySha256:target,assertCommissioned:async()=>false,signal:new AbortController().signal};
 await assert.rejects(auditRetainedConditionalResearch(args),/RESEARCH_READBACK_ADMISSION/);
 await assert.rejects(auditRetainedConditionalResearch({...args,entries:[entry,entry]}),/RESEARCH_READBACK_DUPLICATE_PACKET/);
 await assert.rejects(auditRetainedConditionalResearch({...args,conditionalPolicySha256:h("wrong")}),/RESEARCH_QA_TARGET_POLICY/);
 assert.equal(opens,0);
});
test("P7-0 executable verifies exact input and refuses drift or provider credentials",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-qa-"));
 try{
  const f=frag(20),input=JSON.stringify({schema:"v39.uv022.p7-offline-qa-input.v1",policy:cfg,fragments:[f],bundles:[solo(f)]}),path=join(dir,"fixture.json");
  writeFileSync(path,input,{mode:0o600});
  const env={PATH:process.env.PATH??"",HOME:process.env.HOME??"",LANG:"C",TZ:"UTC"}; // Synthetic CLI child: do not inherit Replit/protected secrets.
  const args=["scripts/uv022-research-qa.mjs","--offline",path,h(input),researchDigest(cfg.review),target];
  const ok=spawnSync(process.execPath,args,{encoding:"utf8",env});
  assert.equal(ok.status,0,ok.stderr);const out=JSON.parse(ok.stdout);assert.equal(out.conditionalEnvelopeRows,1);assert.equal(out.trainingAuthorized,false);assert.equal(out.offlineOnly,true);assert.equal(out.storageReadbackVerified,false);
  assert.ok(!ok.stdout.includes(f.groupId));
  const wrong=spawnSync(process.execPath,[...args.slice(0,3),h("wrong"),...args.slice(4)],{encoding:"utf8",env});
  assert.equal(wrong.status,2);assert.equal(wrong.stdout,"");
  const paid=spawnSync(process.execPath,args,{encoding:"utf8",env:{...env,AERODATABOX_API_KEY:"do-not-echo"}});
  assert.equal(paid.status,2);assert.ok(!paid.stderr.includes("do-not-echo"));
  for(const key of ["UV022_PROTECTED_ROLE_PLAN_BASE64","P6_PHASE7_BUNDLE_READER_DSN","P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64"]){
   const protectedRun=spawnSync(process.execPath,args,{encoding:"utf8",env:{...env,[key]:"private-fixture"}});
   assert.equal(protectedRun.status,2);assert.equal(protectedRun.stdout,"");assert.ok(!protectedRun.stderr.includes("private-fixture"));
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("P7-0 structural fingerprint is reproducible across order and duplicate inputs, without opening test labels",()=>{
 const group=randomUUID(),train=frag(20,"T-6h",group),sealed=frag(26);
 const first=audit([train,sealed],[solo(train,0)]);
 const reordered=audit([sealed,train,train],[solo(train,0),solo(train,0)]);
 const changedTarget=audit([train,sealed],[solo(train,1)]);
 const changedMembership=audit([train],[solo(train,0)]);
 assert.match(first.structuralFingerprintSha256,/^[a-f0-9]{64}$/);
 assert.equal(first.structuralFingerprintSha256,reordered.structuralFingerprintSha256);
 // The structural audit binds target *presence*, never target values:
 // changing an unapproved conditional label does not expose it via hash.
 assert.equal(first.structuralFingerprintSha256,changedTarget.structuralFingerprintSha256);
 assert.notEqual(first.structuralFingerprintSha256,changedMembership.structuralFingerprintSha256);
 assert.equal(first.testTargetDistributionExposed,false);
 assert.equal(first.datasetReleaseAuthorized,false);
 assert.ok(!JSON.stringify(first).includes(group));
 assert.ok(!JSON.stringify(first).includes(sealed.groupId));
});

test("P7-0: joint retained QA validates exact pins and cancellation before either actor opens",async()=>{
 const f=frag(20),row=f.packet.rows[0],reference={rowId:row.releaseRowId,groupId:f.groupId,packetSha256:f.packetSha256,horizon:row.horizon},entry={bundle:solo(f),approvalSha256:h("qa approval")};
 let opens=0;const pool=()=>({connect:async()=>{opens++;throw Error("must not open")}});
 const args={fragmentReader:pool(),bundleReader:pool(),expectedLogin:"phase7_fixture_pre_reader",policy,references:[reference],entries:[entry],conditionalPolicySha256:target,assertCommissioned:async()=>false,signal:new AbortController().signal};
 await assert.rejects(auditRetainedResearch(args),/RESEARCH_INVENTORY_ADMISSION/);
 await assert.rejects(auditRetainedResearch({...args,references:[reference,reference]}),/RESEARCH_INVENTORY_FRAGMENT_PINS/);
 await assert.rejects(auditRetainedResearch({...args,entries:[entry,entry]}),/RESEARCH_READBACK_DUPLICATE_PACKET/);
 await assert.rejects(auditRetainedResearch({...args,bundleReader:args.fragmentReader}),/RESEARCH_INVENTORY_ACTORS/);
 await assert.rejects(auditRetainedResearch({...args,references:[],entries:[]}),/RESEARCH_INVENTORY_SCOPE/);
 const c=new AbortController();c.abort();
 await assert.rejects(auditRetainedResearch({...args,signal:c.signal,assertCommissioned:async()=>true}),/RESEARCH_INVENTORY_ADMISSION/);
 assert.equal(opens,0);
});

test("P7-1 candidate: exact pinned retained inputs, independent conditional target, deterministic development and reviewer-only test pins",async()=>{
 const train=frag(20),val=frag(21),held=frag(26),extra=frag(20,"T-24h",train.groupId);
 const paired=buildWitnessedConditionalBundle(policy,[extra,train],{policySha256:target,associationReviewSha256:h("pair review"),value:1}).bundle;
 const entries=[paired,solo(val,0),solo(held,1)].map((bundle,i)=>({bundle,approvalSha256:h("approval "+i)}));
 const rows=entries.map(e=>{const v=validateCanonicalConditionalBundle(policy,e.bundle);return {packet_id:v.packetId,bundle_sha256:v.bundleSha256,approval_sha256:e.approvalSha256,row_count:v.rowCount,research_expiry_utc:new Date(v.researchExpiryUtc),payload_bytes:Buffer.from(v.bytes)}});
 let opens=0,missing=false;
 const reader={connect:async()=>{opens++;return {release:x=>assert.equal(x,true),query:async(sql)=>{
  if(sql.includes("clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date(),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false}]};
  if(sql.includes("JOIN unnest")){const r=missing?rows.slice(0,2):rows;return {rowCount:r.length,rows:r}}
  return {rowCount:0,rows:[]};
 }}}};
 const args={reader,policy,entries,conditionalPolicySha256:target,assertCommissioned:async()=>true,signal:new AbortController().signal};
 const a=await prepareRetainedConditionalResearchCandidate(args);
 assert.deepEqual(a.splitCounts,{train:1,validation:1,test:1});assert.equal(a.developmentRows,2);assert.equal(a.physicalGateOutLabels,0);
 assert.equal(a.privateDevelopment.train[0].target,1);assert.equal(a.privateDevelopment.validation[0].target,0);
 assert.equal(Object.hasOwn(a.privateDevelopment,"test"),false);assert.equal(a.privateReviewManifest.manifest.selectedPins.test.length,1);
 assert.equal(a.trainingAuthorized,false);assert.equal(a.datasetReleaseAuthorized,false);assert.equal(a.fullFeatureParityVerified,false);
 assert.equal(Object.isFrozen(a.privateDevelopment.train[0].featureBuckets),true);
 assert.ok(!JSON.stringify(a).includes(held.groupId));assert.ok(!JSON.stringify(a.privateDevelopment).includes(held.groupId));
 assert.ok(!JSON.stringify(a).includes(a.privateReviewManifest.manifestSha256));
 const b=await prepareRetainedConditionalResearchCandidate({...args,entries:[...entries].reverse()});
 assert.equal(a.privateReviewManifest.manifestSha256,b.privateReviewManifest.manifestSha256);
 assert.equal(a.privateReviewManifest.manifest.developmentSha256,b.privateReviewManifest.manifest.developmentSha256);
 missing=true;await assert.rejects(prepareRetainedConditionalResearchCandidate(args),/RESEARCH_CANDIDATE_INCOMPLETE/);
 const before=opens;await assert.rejects(prepareRetainedConditionalResearchCandidate({...args,assertCommissioned:async()=>false}),/RESEARCH_READBACK_ADMISSION/);
 await assert.rejects(prepareRetainedConditionalResearchCandidate({...args,conditionalPolicySha256:h("different")}),/RESEARCH_QA_TARGET_POLICY/);
 assert.equal(opens,before);
});

test("P7-1 offline candidate preview preserves split, deterministic pins and sealed test payload without release",()=>{
 const f=frag(20),v=frag(21),held=frag(26);
 const entries=[f,v,held].map((row,i)=>({bundle:solo(row,i%2),approvalSha256:h("offline candidate approval "+i)}));
 const input={policy,entries,conditionalPolicySha256:target,observedAtUtc:iso(native)};
 const a=previewOfflineConditionalResearchCandidate(input);
 const b=previewOfflineConditionalResearchCandidate({...input,entries:[...entries].reverse()});
 assert.equal(a.status,"P7_CONDITIONAL_OFFLINE_PREVIEW_NO_RELEASE");
 assert.equal(a.offlineOnly,true);assert.equal(a.storageReadbackVerified,false);
 assert.deepEqual(a.splitCounts,{train:1,validation:1,test:1});
 assert.equal(a.trainingAuthorized,false);assert.equal(a.datasetReleaseAuthorized,false);
 assert.equal(a.privateReviewManifest.manifestSha256,b.privateReviewManifest.manifestSha256);
 assert.equal(a.privateDevelopment.train.length,1);assert.equal(a.privateDevelopment.validation.length,1);
 assert.equal(Object.hasOwn(a.privateDevelopment,"test"),false);
 assert.equal(Object.hasOwn(a,"privateDevelopment"),true);
 assert.equal(JSON.stringify(a).includes(f.groupId),false);
 assert.equal(JSON.stringify(a).includes(held.groupId),false);
 assert.throws(()=>previewOfflineConditionalResearchCandidate({...input,entries:[entries[0],entries[0]]}),/RESEARCH_READBACK_DUPLICATE_PACKET/);
});
test("P7-1 offline candidate executable verifies exact file and never prints source or held-out features",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-preview-"));
 try{
  const train=frag(20),testRow=frag(26),input=JSON.stringify({schema:"v39.uv022.p7-offline-candidate-input.v1",policy:cfg,
   entries:[{bundle:solo(train,0),approvalSha256:h("preview train")},{bundle:solo(testRow,1),approvalSha256:h("preview test")}]});
  const file=join(dir,"eligible.json");writeFileSync(file,input,{mode:0o600});
  const env={PATH:process.env.PATH??"",HOME:process.env.HOME??"",LANG:"C",TZ:"UTC"}; // Synthetic CLI child: do not inherit Replit/protected secrets.
  const args=["scripts/uv022-research-qa.mjs","--candidate-preview",file,h(input),researchDigest(cfg.review),target];
  const result=spawnSync(process.execPath,args,{encoding:"utf8",env});
  assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(result.stdout);
  assert.equal(report.status,"P7_CONDITIONAL_OFFLINE_PREVIEW_NO_RELEASE");assert.equal(report.storageReadbackVerified,false);
  assert.equal(report.heldOutTestRows,1);assert.equal(report.testPayloadReturned,false);
  assert.equal(result.stdout.includes(testRow.groupId),false);
  assert.equal(result.stdout.includes(train.packet.rows[0].releaseRowId),false);
  const bad=spawnSync(process.execPath,[...args.slice(0,3),h("altered"),...args.slice(4)],{encoding:"utf8",env});
  assert.equal(bad.status,2);assert.equal(bad.stdout,"");
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("P7-0 F042/S014 I283/T280: independent outcome read starts during blocked PRE and survives outage",{timeout:5000},async()=>{
 const f=frag(20),row=f.packet.rows[0],reference={rowId:row.releaseRowId,groupId:f.groupId,packetSha256:f.packetSha256,horizon:row.horizon};
 const entry={bundle:solo(f,1),approvalSha256:h("independent retained bundle approval")};
 const v=validateCanonicalConditionalBundle(policy,entry.bundle);
 const storedRow={packet_id:v.packetId,bundle_sha256:v.bundleSha256,approval_sha256:entry.approvalSha256,row_count:v.rowCount,research_expiry_utc:new Date(v.researchExpiryUtc),payload_bytes:Buffer.from(v.bytes)};
 let preOpens=0,bundleOpens=0,missing=false;
 let releasePre,notifyBundle;
 const preGate=new Promise(resolve=>{releasePre=resolve}),bundleStarted=new Promise(resolve=>{notifyBundle=resolve});
 const fragmentReader={connect:async()=>{preOpens++;if(preOpens===1)await preGate;throw Error("fixture PRE reader unavailable")}};
 const bundleReader={connect:async()=>{bundleOpens++;notifyBundle();return {release:x=>assert.equal(x,true),query:async(sql)=>{
  if(sql.includes("clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date(),actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false}]};
  if(sql.includes("JOIN unnest"))return missing?{rowCount:0,rows:[]}:{rowCount:1,rows:[storedRow]};
  return {rowCount:0,rows:[]};
 }}}};
 const args={fragmentReader,expectedLogin:"phase7_fixture_pre_reader",bundleReader,policy,references:[reference],entries:[entry],conditionalPolicySha256:target,assertCommissioned:async()=>true,signal:new AbortController().signal};
 const pending=auditRetainedResearch(args);
 try{await bundleStarted;assert.equal(preOpens,1);assert.equal(bundleOpens,1)}finally{releasePre()}
 const report=await pending;
 assert.equal(preOpens,1);assert.equal(bundleOpens,1);
 assert.equal(report.status,"P7_QA_PARTIAL_RETAINED_READBACK_NO_GO");
 assert.equal(report.fragmentReadbackUnverified,true);assert.equal(report.unverifiedFragmentPins,1);assert.equal(report.missingFragments,0);
 assert.equal(report.readbackBundles,1);assert.equal(report.conditionalEnvelopeRows,1);assert.equal(report.storageReadbackVerified,false);
 assert.equal(report.datasetReleaseAuthorized,false);assert.equal(report.trainingAuthorized,false);assert.equal(report.physicalGateOutLabels,0);
 const commissions=[];
 const protectedRead=bindProtectedConditionalBundleRole({
  get:n=>n==="FRAGMENT_READER"?fragmentReader:bundleReader,
  expectedLogin:()=>args.expectedLogin,
  commission:async names=>{commissions.push([...names]);return names.length===1&&names[0]==="BUNDLE_READER"}
 },"AUDIT_RETAINED_RESEARCH",{policy,conditionalPolicySha256:target,inventoryScope:"JOINT",assertCommissioned:async()=>true},args.signal);
 const partial=await protectedRead({references:[reference],entries:[entry]});
 assert.equal(partial.readbackBundles,1);assert.equal(partial.unverifiedFragmentPins,1);
 assert.equal(preOpens,1);assert.equal(bundleOpens,2);
 assert.ok(commissions.every(x=>x.length===1));assert.ok(commissions.some(x=>x[0]==="FRAGMENT_READER"));assert.ok(commissions.some(x=>x[0]==="BUNDLE_READER"));
 missing=true;
 await assert.rejects(auditRetainedResearch(args),/fixture PRE reader unavailable/);
});

test("P7-0: unavailable bundle catalog remains unverified rather than falsely missing; shared owner revocation still denies",async()=>{
 const f=frag(20),row=f.packet.rows[0],reference={rowId:row.releaseRowId,groupId:f.groupId,packetSha256:f.packetSha256,horizon:row.horizon};
 const entry={bundle:solo(f,1),approvalSha256:h("bundle approval")};
 const retained={row_id:row.releaseRowId,group_id:f.groupId,horizon:row.horizon,cohort_bucket:row.cohortBucket,split:row.split,contract_sha256:f.contractSha256,profile_sha256:f.profileSha256,research_expiry_utc:new Date(cfg.contract.researchExpiryUtc),packet_sha256:f.packetSha256,packet_bytes:Buffer.from(JSON.stringify(f.packet))};
 // The canonical bytes, not ordinary property ordering, are stored.
 const {canonicalResearchBytes}=await import("../server/collection/packet.mjs");
 retained.packet_bytes=Buffer.from(canonicalResearchBytes(f.packet));
 let retainedRows=[retained];
 const expectedLogin="phase7_fixture_pre_reader";
 const fragmentReader={connect:async()=>({release:x=>assert.equal(x,true),query:async sql=>{
  if(sql.includes("current_database() AS db"))return {rowCount:1,rows:[{db:"neondb",actor:"phase7_pre_reader_prod20261120",login:expectedLogin,ro:"on",ver:160000,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,rolinherit:false,can_read:true,can_mutate:false,at:new Date()}]};
  if(sql.includes("JOIN unnest"))return {rowCount:retainedRows.length,rows:retainedRows};
  if(sql.includes("clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date()}]};
  return {rowCount:0,rows:[]};
 }})};
 let bundleOpens=0,allowed=true;
 const args={fragmentReader,expectedLogin,bundleReader:{connect:async()=>{bundleOpens++;throw Error("must not open")}},policy,references:[reference],entries:[entry],conditionalPolicySha256:target,assertCommissioned:async()=>allowed,assertBundleCommissioned:async()=>false,signal:new AbortController().signal};
 const report=await auditRetainedResearch(args);
 assert.equal(report.readbackFragments,1);assert.equal(report.missingBundles,0);
 assert.equal(report.unverifiedBundlePins,1);assert.equal(report.bundleReadbackUnverified,true);
 assert.equal(report.storageReadbackVerified,false);assert.equal(bundleOpens,0);
 // Both independent catalogs may complete in reverse timestamp order.
 const v=validateCanonicalConditionalBundle(policy,entry.bundle);
 const storedRow={packet_id:v.packetId,bundle_sha256:v.bundleSha256,approval_sha256:entry.approvalSha256,row_count:v.rowCount,research_expiry_utc:new Date(v.researchExpiryUtc),payload_bytes:Buffer.from(v.bytes)};
 let earlier=new Date(Date.now()-1000);
 const goodBundle={connect:async()=>({release:x=>assert.equal(x,true),query:async sql=>{
  if(sql.includes("clock_timestamp() AS at"))return {rowCount:1,rows:[{at:earlier,actor:"phase7_bundle_reader_prod20261120",login:"phase7_bundle_reader_prod20261120",db:"neondb",ro:"on",can_use:true,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_create:false,can_update:false,can_reference:false,can_mutate:false,can_read:true,can_read_any:true,can_write:false,can_write_any:false}]};
  if(sql.includes("JOIN unnest"))return {rowCount:1,rows:[storedRow]};
  return {rowCount:0,rows:[]};
 }})};
 const joint={...args,bundleReader:goodBundle,assertBundleCommissioned:async()=>true};
 const both=await auditRetainedResearch(joint);
 assert.equal(both.storageReadbackVerified,true);
 assert.equal(both.crossRoleAtomicSnapshot,false);
 assert.equal(both.readbackFragments,1);assert.equal(both.readbackBundles,1);
 assert.ok(Date.parse(both.observedAtUtc)>earlier.getTime());
 // I301/T298: the protected candidate preserves exact selected unlabeled
 // PRE inventory without including it in the supervised development rows.
 const extra=frag(19),er=extra.packet.rows[0],extraRef={rowId:er.releaseRowId,groupId:extra.groupId,packetSha256:extra.packetSha256,horizon:er.horizon};
 const extraStored={...retained,row_id:er.releaseRowId,group_id:extra.groupId,horizon:er.horizon,cohort_bucket:er.cohortBucket,split:er.split,packet_sha256:extra.packetSha256,packet_bytes:Buffer.from(canonicalResearchBytes(extra.packet))};
 retainedRows=[retained,extraStored];
 const calls=[];
 const candidatePort=bindProtectedConditionalBundleRole({
  get:n=>n==="FRAGMENT_READER"?fragmentReader:goodBundle,expectedLogin:()=>expectedLogin,
  commission:async names=>{calls.push(...names);return names.length===1}
 },"PREPARE_RETAINED_CONDITIONAL_CANDIDATE",{policy,conditionalPolicySha256:target,inventoryScope:"JOINT",assertCommissioned:async()=>true},args.signal);
 const candidate=await candidatePort({references:[reference,extraRef],entries:[entry]});
 assert.equal(candidate.selectedFragments,2);assert.equal(candidate.readbackFragments,2);
 assert.equal(candidate.retainedT6Rows,2);assert.equal(candidate.retainedT6WithoutConditionalEnvelope,1);
 assert.equal(candidate.privateDevelopment.train.length,1);
 assert.equal(candidate.privateReviewManifest.manifest.selectedPrePins.length,2);
 assert.equal(candidate.prospectiveMemberDenominatorKnown,false);
 assert.ok(!JSON.stringify(candidate).includes(extraRef.rowId));
 assert.equal(candidate.trainingAuthorized,false);
 assert.ok(calls.includes("FRAGMENT_READER")&&calls.includes("BUNDLE_READER"));
 const reordered=await candidatePort({references:[extraRef,reference],entries:[entry]});
 assert.equal(reordered.privateReviewManifest.manifestSha256,candidate.privateReviewManifest.manifestSha256);
 retainedRows=[retained];
 await assert.rejects(candidatePort({references:[reference,extraRef],entries:[entry]}),/RESEARCH_CANDIDATE_INCOMPLETE/);
 earlier=new Date(Date.now()-121000);
 await assert.rejects(auditRetainedResearch(joint),/RESEARCH_INVENTORY_CLOCK/);
 allowed=false;await assert.rejects(auditRetainedResearch(args),/RESEARCH_INVENTORY_ADMISSION/);
});

test("P7-0/F029: conditional development balance counts only approved train/validation envelopes, never physical or held-out test outcomes",()=>{
 const train=frag(20),val=frag(21),heldOut=frag(26);
 const input=[solo(train,0),solo(val,1),solo(heldOut,0)];
 const out=audit([train,val,heldOut],input);
 assert.deepEqual(out.developmentConditionalTargetBalance,{
  train:{observedZero:1,observedOne:0},
  validation:{observedZero:0,observedOne:1}
 });
 assert.equal(out.physicalGateOutLabels,0);
 assert.equal(out.trainingAuthorized,false);
 assert.equal(out.testTargetDistributionExposed,false);
 assert.equal(out.testFeatureDistributionExposed,false);
 const testLabelChanged=audit([train,val,heldOut],[solo(train,0),solo(val,1),solo(heldOut,1)]);
 assert.deepEqual(out.developmentConditionalTargetBalance,testLabelChanged.developmentConditionalTargetBalance);
 assert.equal(out.structuralFingerprintSha256,testLabelChanged.structuralFingerprintSha256);
 const developmentChanged=audit([train,val,heldOut],[solo(train,1),solo(val,1),solo(heldOut,0)]);
 assert.equal(developmentChanged.developmentConditionalTargetBalance.train.observedOne,1);
 assert.equal(out.structuralFingerprintSha256,developmentChanged.structuralFingerprintSha256);
});


test("F010/F026/F029 P7-0: T6 retained feature and conditional target denominators are explicit, held-out labels stay sealed",()=>{
 const group=randomUUID(),train=frag(20,"T-6h",group),t24=frag(20,"T-24h",group),val=frag(21),held=frag(26);
 const witnessed=buildWitnessedConditionalBundle(policy,[t24,train],{policySha256:target,associationReviewSha256:h("coverage witness"),value:1}).bundle;
 const q=audit([t24,train,val,held],[witnessed,solo(val,0)]);
 const expected={retainedT6Rows:1,settledConditionalEnvelopes:1,retainedT6WithoutEnvelope:0,
  fractionOfRetainedT6:1,prospectiveMemberDenominatorKnown:false};
 assert.deepEqual(q.retainedT6ConditionalCoverage.train,expected);
 assert.deepEqual(q.retainedT6ConditionalCoverage.validation,expected);
 assert.equal(q.retainedT6ConditionalCoverage.test.retainedT6Rows,1);
 assert.equal(q.retainedT6ConditionalCoverage.test.settledConditionalEnvelopes,0);
 assert.equal(q.developmentT6FeatureAvailability.wind_band.missing,2);
 assert.equal(q.developmentT6FeatureAvailability.wind_band.observedFractionOfRetainedT6,0);
 assert.equal(q.developmentObservedTargetWilson95.train.observedFraction,1);
 assert.ok(q.developmentObservedTargetWilson95.train.lower>0.2);
 assert.equal(q.developmentObservedTargetWilson95.train.upper,1);
 assert.equal(q.developmentObservedTargetWilson95.validation.observedFraction,0);
 assert.equal(q.developmentObservedTargetWilson95.validation.lower,0);
 assert.ok(q.developmentObservedTargetWilson95.validation.upper<0.8);
 assert.equal(q.wilson95IsClusterAware,false);
 assert.equal(q.prospectiveMemberDenominatorKnown,false);
 assert.equal(q.conditionallyLabeledIsNotPhysicalGateOut,true);
 assert.equal(q.physicalGateOutLabels,0);
 assert.equal(q.testTargetDistributionExposed,false);
 assert.ok(!JSON.stringify(q).includes(held.groupId));
 const empty=audit();
 assert.equal(empty.retainedT6ConditionalCoverage.train.fractionOfRetainedT6,null);
 assert.equal(empty.developmentObservedTargetWilson95.train.observedFraction,null);
 assert.equal(empty.developmentT6FeatureAvailability.wind_band.observedFractionOfRetainedT6,null);
});

test("F010/F026/F029 P7-0: T6 day concentration exposes cluster imbalance without test labels or prospective denominators",()=>{
 const g=randomUUID(),trainA=frag(20,"T-6h",g),trainB=frag(20),
  trainOther=frag(19),trainT24=frag(20,"T-24h",g),
  val=frag(21),held=frag(26);
 const paired=buildWitnessedConditionalBundle(policy,[trainT24,trainA],{
  policySha256:target,associationReviewSha256:h("development paired"),value:1
 }).bundle;
 const fragments=[trainA,trainB,trainOther,trainT24,val,held];
 const development=[paired,solo(trainOther,0),solo(val,1)];
 const out=audit(fragments,development);
 assert.deepEqual(out.developmentT6DayConcentration.train,{
  expectedStudyDayBuckets:20,retainedStudyDayBuckets:2,
  daysWithRetainedT6:2,daysWithConditionalT6:2,
  daysWithT6ButNoConditionalEnvelope:0,
  maxSingleDayFractionOfRetainedT6:2/3,
  medianT6RowsPerRepresentedT6Day:1.5,
  clusterAdjustedIntervalComputed:false,prospectiveMemberDenominatorKnown:false
 });
 assert.equal(out.developmentT6DayConcentration.validation.daysWithRetainedT6,1);
 assert.equal(out.developmentT6DayConcentration.validation.daysWithConditionalT6,1);
 assert.equal(out.developmentT6DayConcentration.validation.maxSingleDayFractionOfRetainedT6,1);
 assert.equal(out.retainedT6ConditionalCoverage.train.retainedT6Rows,3);
 assert.equal(out.retainedT6ConditionalCoverage.train.settledConditionalEnvelopes,2);
 assert.equal(out.developmentObservedTargetWilson95.train.observations,2);
 assert.equal(out.wilson95IsClusterAware,false);
 const other=audit(fragments,[...development,solo(held,0)]);
 assert.deepEqual(out.developmentT6DayConcentration,other.developmentT6DayConcentration);
 assert.deepEqual(out.developmentObservedTargetWilson95,other.developmentObservedTargetWilson95);
 assert.equal(out.testTargetDistributionExposed,false);
 assert.equal(out.testFeatureDistributionExposed,false);
 assert.ok(!JSON.stringify(out).includes(held.groupId));
 const noData=audit();
 assert.equal(noData.developmentT6DayConcentration.train.daysWithRetainedT6,0);
 assert.equal(noData.developmentT6DayConcentration.train.maxSingleDayFractionOfRetainedT6,null);
 assert.equal(noData.developmentT6DayConcentration.train.medianT6RowsPerRepresentedT6Day,null);
});

test("F010/F026/F029 P7-0: feature missingness differs for retained labeled versus unlabeled T6 without leaking test",()=>{
 const observed=frag(20),unlabeled=stored(buildCanonicalPreFragment(
  policy,scope("T-6h",19),[]),randomUUID());
 const validation=frag(21),sealed=frag(26);
 const fragments=[observed,unlabeled,validation,sealed];
 const q=audit(fragments,[solo(observed,1),solo(validation,0)]);
 const train=q.developmentT6MissingnessByConditionalAvailability.train;
 assert.equal(train.withConditionalEnvelope,1);
 assert.equal(train.withoutConditionalEnvelope,1);
 assert.deepEqual(train.features.dep_delta,{
  observedWithEnvelope:1,missingWithEnvelope:0,
  observedWithoutEnvelope:0,missingWithoutEnvelope:1,
  observedFractionWithEnvelope:1,observedFractionWithoutEnvelope:0
 });
 assert.equal(train.features.wind_band.observedFractionWithEnvelope,0);
 assert.equal(train.features.wind_band.observedFractionWithoutEnvelope,0);
 assert.equal(train.selectionBiasCausalityEstablished,false);
 assert.equal(train.prospectiveMemberDenominatorKnown,false);
 assert.equal(train.conditionalEnvelopeIsNotPhysicalGateOut,true);
 assert.equal(train.dayClusterAdjusted,false);
 const alteredHeldOut=audit(fragments,[solo(observed,1),solo(validation,0),solo(sealed,1)]);
 assert.deepEqual(q.developmentT6MissingnessByConditionalAvailability,
  alteredHeldOut.developmentT6MissingnessByConditionalAvailability);
 assert.equal(q.testTargetDistributionExposed,false);
 assert.equal(q.testFeatureDistributionExposed,false);
 assert.ok(!JSON.stringify(q).includes(sealed.groupId));
 const empty=audit();
 assert.equal(empty.developmentT6MissingnessByConditionalAvailability.train.
  features.dep_delta.observedFractionWithEnvelope,null);
 assert.equal(empty.developmentT6MissingnessByConditionalAvailability.train.
  features.dep_delta.observedFractionWithoutEnvelope,null);
});

test("F010/F026/F029 Phase 7B: conditional T6 leave-one-day-out sensitivity is development-only",()=>{
 const trainHigh=frag(19),trainLow=frag(20),validation=frag(21),heldOut=frag(26);
 const fragments=[trainHigh,trainLow,validation,heldOut];
 const bundles=[solo(trainHigh,1),solo(trainLow,0),solo(validation,1),solo(heldOut,1)];
 const q=audit(fragments,bundles);
 assert.deepEqual(q.developmentT6LeaveOneDayOutSensitivity.train,{
  retainedConditionalTargets:2,labeledRetainedDayClusters:2,
  observedConditionalOneFraction:0.5,
  minLeaveOneDayOutFraction:0,maxLeaveOneDayOutFraction:1,
  maxAbsoluteOneDayInfluence:0.5,
  allLabeledDaysIndividuallyRemovable:true,
  conditionalAvailabilitySelectionBiasUnresolved:true,
  prospectiveEligibleDenominatorKnown:false,
  formalClusterAdjustedConfidenceInterval:false,
  heldOutTestTargetsUsed:false,
  physicalGateOutLabelUsed:false,
  trainingAuthorized:false
 });
 const oneDay=q.developmentT6LeaveOneDayOutSensitivity.validation;
 assert.equal(oneDay.retainedConditionalTargets,1);
 assert.equal(oneDay.labeledRetainedDayClusters,1);
 assert.equal(oneDay.minLeaveOneDayOutFraction,null);
 assert.equal(oneDay.maxLeaveOneDayOutFraction,null);
 assert.equal(oneDay.allLabeledDaysIndividuallyRemovable,false);
 assert.equal(q.wilson95IsClusterAware,false);
 assert.equal(q.physicalGateOutLabels,0);
 assert.equal(q.datasetReleaseAuthorized,false);
 const reordered=audit([...fragments].reverse(),[...bundles].reverse());
 assert.deepEqual(reordered.developmentT6LeaveOneDayOutSensitivity,
  q.developmentT6LeaveOneDayOutSensitivity);
 const differentHeld=audit(fragments,[...bundles.slice(0,3),solo(heldOut,0)]);
 assert.deepEqual(differentHeld.developmentT6LeaveOneDayOutSensitivity,
  q.developmentT6LeaveOneDayOutSensitivity);
 assert.equal(differentHeld.testTargetDistributionExposed,false);
 assert.ok(!JSON.stringify(q).includes(heldOut.groupId));
 const empty=audit();
 assert.equal(empty.developmentT6LeaveOneDayOutSensitivity.train.observedConditionalOneFraction,null);
 assert.equal(empty.developmentT6LeaveOneDayOutSensitivity.train.minLeaveOneDayOutFraction,null);
 assert.equal(empty.developmentT6LeaveOneDayOutSensitivity.train.maxLeaveOneDayOutFraction,null);
 assert.equal(empty.developmentT6LeaveOneDayOutSensitivity.train.maxAbsoluteOneDayInfluence,null);
 assert.equal(empty.developmentT6LeaveOneDayOutSensitivity.train.allLabeledDaysIndividuallyRemovable,false);
 assert.equal(oneDay.maxAbsoluteOneDayInfluence,null);
});

test("F010/F029 Phase 7B: one dominating retained day is visible without treating repeated T6 as independent days",()=>{
 const a=frag(20),b=frag(20),c=frag(19),held=frag(26);
 const q=audit([a,b,c,held],[solo(a,1),solo(b,1),solo(c,0),solo(held,0)]);
 const x=q.developmentT6LeaveOneDayOutSensitivity.train;
 assert.equal(x.labeledRetainedDayClusters,2);
 assert.equal(x.retainedConditionalTargets,3);
 assert.equal(x.observedConditionalOneFraction,2/3);
 assert.equal(x.minLeaveOneDayOutFraction,0);
 assert.equal(x.maxLeaveOneDayOutFraction,1);
 assert.ok(Math.abs(x.maxAbsoluteOneDayInfluence-2/3)<1e-10);
 assert.equal(x.formalClusterAdjustedConfidenceInterval,false);
 assert.equal(x.trainingAuthorized,false);
});


test("F042/F029 I287/T284: conflicting POST drafts quarantine one group and preserve independent retained PRE peers",async()=>{
 const {canonicalResearchBytes,readDetachedAssociationEvidence}=await import("../server/collection/packet.mjs");
 const fragments=[frag(20),frag(20)],frame=h("POST route"),manifest=cfg.review.manifestSha256;
 const entries=fragments.map(f=>({reference:{rowId:f.packet.rows[0].releaseRowId,groupId:f.groupId,packetSha256:f.packetSha256,horizon:"T-6h"},member:{packetId:f.groupId,horizon:"T-6h",postFrameSha256:frame,manifestSha256:manifest}}));
 const retained=fragments.map(f=>{const r=f.packet.rows[0];return {row_id:r.releaseRowId,group_id:f.groupId,horizon:r.horizon,cohort_bucket:r.cohortBucket,split:r.split,contract_sha256:f.contractSha256,profile_sha256:f.profileSha256,research_expiry_utc:new Date(cfg.contract.researchExpiryUtc),packet_sha256:f.packetSha256,packet_bytes:Buffer.from(canonicalResearchBytes(f.packet))}});
 const expectedLogin="phase7_fixture_pre_reader",now=Date.now(),reader={connect:async()=>({release:x=>assert.equal(x,true),query:async sql=>{
  if(sql.includes("current_database() AS db"))return {rowCount:1,rows:[{db:"neondb",actor:"phase7_pre_reader_prod20261120",login:expectedLogin,ro:"on",ver:160000,replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,rolinherit:false,can_read:true,can_mutate:false,at:new Date(now)}]};
  if(sql.includes("JOIN unnest"))return {rowCount:retained.length,rows:retained};
  if(sql.includes("clock_timestamp() AS at"))return {rowCount:1,rows:[{at:new Date(now)}]};
  return {rowCount:0,rows:[]};
 }})};
 const draft=(packetId,value)=>({packetId,status:"OBSERVED_CONDITIONAL_TARGET_DRAFT",physicalGateOutVerified:false,outcomeDraft:{packetId,value}});
 const a=fragments[0].groupId,b=fragments[1].groupId;
 const run=privateDrafts=>readDetachedAssociationEvidence({reader,expectedLogin,policy,entries,assertCommissioned:async()=>true,signal:new AbortController().signal,readPostDrafts:async()=>({status:"DETACHED_POST_PRIVATE_COMPARISON_DRAFTS_NO_GO",observedAtUtc:iso(now),privateOriginal:{frameSha256:frame,manifestSha256:manifest,sourceExpiresAtUtc:iso(now+60000)},privateDrafts})});
 const clean=await run([draft(a,0),draft(b,1)]);assert.equal(clean.evidenceReady,2);assert.equal(clean.conflicts,0);
 for(const drafts of [[draft(a,0),draft(b,1),draft(a,1)],[draft(a,1),draft(a,1),draft(b,1)]]){
  const report=await run(drafts);assert.equal(report.status,"ASSOCIATION_EVIDENCE_PARTIAL_NO_GO");assert.equal(report.evidenceReady,1);assert.equal(report.missing,1);assert.equal(report.conflicts,1);assert.equal(report.privateEvidence[0].reference.groupId,b);assert.equal(report.labelQualified,false);assert.equal(report.providerCalls,0);
 }
 await assert.rejects(run([draft(a,0),draft(randomUUID(),1)]),/ASSOCIATION_EVIDENCE_POST_SCOPE/);
});
 

test("F026/F042 P7-1: selected conditional T6 must equal independently retained original PRE fragment, not an unrelated valid packet",()=>{
 const train=frag(20),peer=frag(20),other=frag(21);
 const selected=[{bundle:solo(train,1),approvalSha256:h("approved train")}];
 const positive=verifyRetainedP7JointPreBundleParity(policy,[peer,train,other],selected);
 assert.equal(positive.exactIndependentlyRetainedT6Fragments,1);
 assert.equal(positive.optionalComparisonHorizonsRequired,false);
 assert.equal(positive.trainingAuthorized,false);
 assert.throws(()=>verifyRetainedP7JointPreBundleParity(policy,[peer,other],selected),
  /RESEARCH_CANDIDATE_T6_PRE_NOT_RETAINED/);
 const wrong={...train,groupId:peer.groupId};
 assert.throws(()=>verifyRetainedP7JointPreBundleParity(policy,[wrong],selected),
  /RESEARCH_CANDIDATE_T6_PRE_NOT_RETAINED/);
 const altered=JSON.parse(JSON.stringify(selected[0].bundle));
 altered.packet.rows[0].qualityFlags^=0x01000000; // A fresh valid numeric flag bit, not an existing missingness bit.
 altered.paired.packetSha256=researchDigest(altered.packet);
 altered.conditional.derivedPacketSha256=researchDigest(altered.packet);
 assert.throws(()=>verifyRetainedP7JointPreBundleParity(policy,[train],[{bundle:altered,approvalSha256:h("approved train") }]),
  /RESEARCH_CANDIDATE_T6_PRE_BUNDLE_DRIFT/);
});

test("G17 executable development fit consumes actual candidate development projection, refuses test or mismatched review, reports only aggregates",()=>{
 const entries=[{bundle:solo(frag(1),0),approvalSha256:h("a1")},{bundle:solo(frag(20),1),approvalSha256:h("a2")},{bundle:solo(frag(21),0),approvalSha256:h("a3")},{bundle:solo(frag(25),1),approvalSha256:h("a4")}];
 const c=previewOfflineConditionalResearchCandidate({policy,entries,conditionalPolicySha256:target,observedAtUtc:iso(native)});
 const d=c.privateDevelopment,dir=mkdtempSync(join(tmpdir(),"uv022-dev-fit-"));
 try{
  const file=join(dir,"development.json"),env={PATH:process.env.PATH??"",HOME:process.env.HOME??"",LANG:"C",TZ:"UTC"};
  const invoke=(development=d,devSha=researchDigest(development),reviewSha=researchDigest(cfg.review),extraEnv={})=>{
   const input=JSON.stringify({schema:"v39.uv022.p7-offline-development-fit-input.v1",policy:cfg,development});
   writeFileSync(file,input,{mode:0o600});
   return spawnSync(process.execPath,["scripts/uv022-research-qa.mjs","--development-fit",file,h(input),reviewSha,target,devSha],{encoding:"utf8",env:{...env,...extraEnv}});
  };
  const ok=invoke();assert.equal(ok.status,0,ok.stderr);const r=JSON.parse(ok.stdout);
  assert.equal(r.train.rows,2);assert.equal(r.validation.rows,2);assert.equal(r.validation.rocAuc,0.5);assert.equal(r.testEvaluated,false);assert.equal(r.trainingAuthorized,false);assert.equal(r.modelReleaseAuthorized,false);assert.equal(r.storageReadbackVerified,false);
  assert(!ok.stdout.includes(d.train[0].groupId));assert(!ok.stdout.includes("privateModel"));assert(!ok.stdout.includes("weights"));
  for(const v of [{...d,test:[]},{...d,contractSha256:h("other")},{...d,features:[{name:"other_bucket",bucketCount:2}]}])assert.equal(invoke(v).status,2);
  assert.equal(invoke(d,h("wrong pin")).status,2);assert.equal(invoke(d,researchDigest(d),h("wrong review")).status,2);
  assert.equal(invoke(d,researchDigest(d),researchDigest(cfg.review),{P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"synthetic-do-not-echo"}).status,2);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
