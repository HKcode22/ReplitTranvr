import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {readProductionSignedDay} from "../server/collection/signed-day.mjs";
const H=x=>x.repeat(64),hash=x=>createHash("sha256").update(x).digest("hex"),T=Date.parse("2026-12-15T06:00:00.000Z"),iso=x=>new Date(x).toISOString();
const {publicKey,privateKey}=generateKeyPairSync("ed25519"),pem=publicKey.export({type:"spki",format:"pem"}).toString();
const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_fixture",reviewedCodeSha:"a".repeat(40),manifestSha256:H("b"),calendarSha256:H("c"),releaseSha256:H("d"),rightsSha256:H("e"),dayReviewerFingerprintSha256:hash(publicKey.export({type:"spki",format:"der"})),dayReviewerPublicKeyPem:pem};
const entry=(i,lane="SOURCE")=>({lane,runDayIndex:18,shardIndex:i,filePath:"data-collection/phase5/frozen/fixture_"+i+"_registry.json",fileSha256:H("1"),publishedAtUtc:iso(T-2000),notBeforeUtc:iso(T+1000),hardLatestUtc:iso(T+60000),reviewEvidenceSha256:H("2"),sourceRegistryFilePath:lane==="SOURCE"?null:entry(1).filePath,sourceRegistrySha256:lane==="SOURCE"?null:H("1")});
function row(revision,previous,entries,{valid=T+120000,expiry=T+3600000}={}){
 const index={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:18,revision,previousIndexSha256:previous,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,reviewedCodeSha:trust.reviewedCodeSha,reviewedReleaseSha256:trust.releaseSha256,reviewedRightsSha256:trust.rightsSha256,entries};
 const payload_bytes=Buffer.from(JSON.stringify(index)),content_sha256=hash(payload_bytes);
 const review={schema:"v39.phase6.day-epoch-index-external-review-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW",runDayIndex:18,indexRevision:revision,indexSha256:content_sha256,previousIndexSha256:previous,reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,releaseSha256:trust.releaseSha256,rightsSha256:trust.rightsSha256,externalReviewEvidenceSha256:H("3"),reviewedAtUtc:iso(T-1000),validUntilUtc:iso(valid),retentionNotAfterUtc:iso(expiry),reviewerPublicKeyFingerprintSha256:trust.dayReviewerFingerprintSha256};
 const signatureBase64=sign(null,Buffer.from(review.audience+":v1\n"+JSON.stringify(review)),privateKey).toString("base64");
 return {run_day_index:18,revision,previous_index_sha256:previous,content_sha256,reviewed_code_sha:trust.reviewedCodeSha,manifest_sha256:trust.manifestSha256,calendar_sha256:trust.calendarSha256,release_sha256:trust.releaseSha256,rights_sha256:trust.rightsSha256,external_review_sha256:H("3"),externally_reviewed_at_utc:new Date(T-1000),retention_not_after_utc:new Date(expiry),committed_at_utc:new Date(T-500),payload_bytes,review_wire_bytes:Buffer.from(JSON.stringify({review,signatureBase64}))};
}
function fixture({head,prior,claim=false,badRole=false,badAcl=false,final=T+5,rollbackFail=false}={}){
 const calls=[];let releases=0;
 const id={db:"neondb",ver:160016,ro:"on",replica:false,actor:"phase6_private_frozen_reader_v39",login:trust.expectedReaderSessionLogin,now:new Date(T),login_enabled:true,login_super:false,login_createrole:false,login_createdb:false,login_bypass:false,group_login:false,group_super:false,group_bypass:false};
 for(let i=0;i<3;i++){id["acl_"+i+"_select"]=true;for(const p of ["insert","update","delete","truncate"])id["acl_"+i+"_"+p]=false;}
 if(badRole)id.actor="neondb_owner";if(badAcl)id.acl_1_insert=true;
 const res=(v)=>({rowCount:v?1:0,rows:v?[v]:[]});
 const pool={connect:async()=>({release:discard=>{assert.equal(discard,true);releases++},query:async(sql,args=[])=>{
  calls.push(sql);
  if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL"))return res({});
  if(sql==="ROLLBACK"){if(rollbackFail)throw Error("lost rollback");return res({})}
  if(sql.startsWith("SELECT current_database"))return res(id);
  if(sql.includes("signed_run_day_epoch_claim"))return res(claim?{run_day_index:18,first_committed_at_utc:new Date(T-10000)}:null);
  if(sql.includes("ORDER BY revision DESC")){assert.deepEqual(args,[18]);return res(head)}
  if(sql.includes("AND revision=$2")){assert.deepEqual(args,[18,1]);return res(prior)}
  if(sql==="SELECT clock_timestamp() AS now")return res({now:new Date(final)});
  throw Error("unexpected SQL");
 }})};return {pool,calls,releases:()=>releases};
}
const read=f=>readProductionSignedDay({pool:f.pool,trust,runDayIndex:18});
test("W074/F034/F048: restricted current append-only index uses actual Ed25519, exact private bytes, one read-only snapshot",async()=>{
 const prior=row(1,null,[entry(1)]),head=row(2,prior.content_sha256,[entry(1),entry(2,"LATER_PRE")]),f=fixture({head,prior}),r=await read(f);
 assert.equal(r.status,"SIGNED_DAY_INDEX_VERIFIED_NO_GO");assert.equal(r.entryCount,2);assert.equal(r.paidGo,false);
 assert.equal(r.privateIndex.entries[1].lane,"LATER_PRE");r.privateIndex.entries.pop();assert.equal(r.privateIndex.entries.length,2);
 assert.ok(!JSON.stringify(r).includes("fixture_1"));assert.equal(f.calls.filter(x=>x.startsWith("BEGIN")).length,1);assert.equal(f.releases(),1);
});
test("F048: wrong signature, changed payload, non-append-only and unrelated role refuse",async()=>{
 const prior=row(1,null,[entry(1)]),head=row(2,prior.content_sha256,[entry(1),entry(2)]);
 const bad={...head,review_wire_bytes:Buffer.from(JSON.stringify({...JSON.parse(head.review_wire_bytes),signatureBase64:Buffer.alloc(64).toString("base64")}))};
 for(const cfg of [{head:bad,prior},{head:{...head,payload_bytes:Buffer.concat([head.payload_bytes,Buffer.from(" ")])},prior},{head:row(2,prior.content_sha256,[entry(3),entry(2)]),prior},{head,prior,badRole:true},{head,prior,badAcl:true},{head,prior,final:T+120000},{head,prior,rollbackFail:true}]){
  const f=fixture(cfg);await assert.rejects(read(f));assert.equal(f.releases(),1);
 }
});
test("F015/F042/F048: missing claimed day never falls back, unclaimed missing distinct, expired review is not current authority",async()=>{
 assert.equal((await read(fixture({claim:true}))).status,"CLAIMED_SIGNED_DAY_INDEX_UNAVAILABLE_NO_REPLAY");
 assert.equal((await read(fixture())).status,"SIGNED_DAY_NOT_PUBLISHED");
 const expired=row(1,null,[entry(1)],{valid:T-600,expiry:T-1});
 assert.equal((await read(fixture({head:expired}))).status,"SIGNED_DAY_INDEX_EXPIRED_NO_REPLAY");
 const stale=row(1,null,[entry(1)],{valid:T-1});
 assert.equal((await read(fixture({head:stale}))).status,"SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY");
});
