// Clean reader for the installed V0097/V0098 day-epoch index contract.
// No new signing schema, role, DDL, network provider or paid authorization.
// One restricted repeatable-read snapshot for the current and prior index.
import {createHash,createPublicKey,verify} from "node:crypto";
import {copyBoundedSourceBytes,mergeRosterReconciliationCodes} from "./receipt.mjs";
import {productionActors,restrictedSessionDatabaseMatches} from "./roles.mjs";
import {isDeepStrictEqual} from "node:util";
import {translateSignedSourceChild} from "./signed-source.mjs";
import {runProductionSourceChild,createProductionEnrollmentTick,readProductionDueSourceCandidates,planProductionSourceWake,detachedPostReviewPreimage,inspectDetachedPostReviewForCustody,reconcileProductionDetachedPostCapture} from "./production.mjs";
import {collectionTick} from "./worker.mjs";
import {createProductionPreQueue,createProductionPreTick,verifyT24WitnessReview} from "./pre-queue.mjs";
import {bindReviewedPreSupplementalConnection} from "./adsb-pre.mjs";
import {researchDigest,loadPacketBPolicy,readRetainedCanonicalPreBatch,readDetachedAssociationEvidence} from "./packet.mjs";
import {createDetachedSettlementAuthority} from "./association.mjs";
import {createProductionDetachedPreEvidenceReader} from "./pre-attestation.mjs";
import {detachedPreUnverifiedReasons,reconcileDetachedPreUnverifiedStages} from "./pre-attestation-reasons.mjs";
import {createPreFieldProofVerifier} from "./pre.mjs";
import {bindProspectiveExecutionProfile,preExecutionWindowMs,bindConditionalReviewTiming,conditionalReviewFloorMs} from "./policy.mjs";
import {authenticatePreLaneReceipt,createProductionPreReviewer,issueReviewedPreProofBatch} from "./review.mjs";
import {createP6EpochRetirementRuntime} from "./epoch-retirement-runtime.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const path=x=>typeof x==="string"&&/^data-collection\/phase5\/frozen\/[A-Za-z0-9_.-]{8,125}\.json$/.test(x);
const exact=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
import {createDetachedPreSweepFence,DETACHED_PRE_WALK,DETACHED_PRE_ATTESTATION_HORIZONS,walkLaterPreInputPages} from "./detached-pre-walk.mjs";
const need=(ok,why)=>{if(!ok)throw Error("UV022_SIGNED_DAY_"+why)};
// A held shard is counted, never explained, unless its fixed code is kept.
// Only this module's own codes pass; other error text is never carried.
const heldShardCode=e=>/^UV022_SIGNED_DAY_([A-Z0-9_]{1,40})$/.exec(e?.message??"")?.[1]??"UNEXPECTED";
const heldCodes=set=>set.size?{heldShardCodes:Object.freeze([...set].sort())}:{};
const utc=x=>{const n=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(n)&&new Date(n).toISOString()===x,"UTC");return n};
const db=x=>{need(x instanceof Date&&Number.isFinite(x.getTime()),"DB_CLOCK");return x.getTime()};
const one=x=>{need(x?.rowCount===1&&x.rows?.length===1,"ROW_COUNT");return x.rows[0]};
const json=(b,min,max)=>{need(Buffer.isBuffer(b)&&b.length>=min&&b.length<=max,"BYTE_BOUND");try{return JSON.parse(b.toString("utf8"))}catch{throw Error("UV022_SIGNED_DAY_JSON")}};
const INDEX="phase6_private.signed_run_day_index_revision_v39",PACKET="phase6_private.frozen_native_packet_v39",CLAIM="phase6_private.signed_run_day_epoch_claim_v39";
const ROLE="phase6_private_frozen_reader_v39",MAX7=604800000;
const REVIEW="v39.phase6.day-epoch-index-external-review-ed25519.v1",AUDIENCE="HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW",DOMAIN=AUDIENCE+":v1\n";
const reviewKeys=["schema","audience","runDayIndex","indexRevision","indexSha256","previousIndexSha256","reviewedCodeSha","manifestSha256","calendarSha256","releaseSha256","rightsSha256","externalReviewEvidenceSha256","reviewedAtUtc","validUntilUtc","retentionNotAfterUtc","reviewerPublicKeyFingerprintSha256"];
const indexKeys=["schema","runDayIndex","revision","previousIndexSha256","manifestSha256","calendarSha256","reviewedCodeSha","reviewedReleaseSha256","reviewedRightsSha256","entries"];
const entryKeys=["lane","runDayIndex","shardIndex","filePath","fileSha256","publishedAtUtc","notBeforeUtc","hardLatestUtc","reviewEvidenceSha256","sourceRegistryFilePath","sourceRegistrySha256"];
const scopes=(x,t)=>x.reviewed_code_sha===t.reviewedCodeSha&&x.manifest_sha256===t.manifestSha256&&x.calendar_sha256===t.calendarSha256&&x.release_sha256===t.releaseSha256&&x.rights_sha256===t.rightsSha256;
function publicDayKey(t){
 need(t?.independentStudyTrustPinsApproved===true&&/^[a-f0-9]{40}$/.test(t.reviewedCodeSha??"")&&/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(t.expectedReaderSessionLogin??"")&&[t.manifestSha256,t.calendarSha256,t.releaseSha256,t.rightsSha256,t.dayReviewerFingerprintSha256].every(sha)&&typeof t.dayReviewerPublicKeyPem==="string"&&t.dayReviewerPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")&&t.dayReviewerPublicKeyPem.length<=4096,"TRUST");
 let key;try{key=createPublicKey(t.dayReviewerPublicKeyPem)}catch{throw Error("UV022_SIGNED_DAY_KEY")}
 need(key.asymmetricKeyType==="ed25519"&&hash(key.export({type:"spki",format:"der"}))===t.dayReviewerFingerprintSha256,"KEY");return key;
}
function checkMetadata(row,t,day,now){
 need(row&&row.run_day_index===day&&int(row.revision,1,1024)&&scopes(row,t)&&sha(row.content_sha256)&&sha(row.external_review_sha256)&&(row.revision===1?row.previous_index_sha256===null:sha(row.previous_index_sha256)),"METADATA");
 const reviewed=db(row.externally_reviewed_at_utc),committed=db(row.committed_at_utc),expiry=db(row.retention_not_after_utc);
 need(reviewed<=committed&&committed<=now&&expiry>committed&&expiry-reviewed<=MAX7,"METADATA_CLOCK");return {reviewed,committed,expiry};
}
function authenticate(row,t,key,day,now,meta){
 const w=json(row.review_wire_bytes,100,4096);
 need(Buffer.from(JSON.stringify(w)).equals(row.review_wire_bytes)&&exact(w,["review","signatureBase64"])&&exact(w.review,reviewKeys),"WIRE");
 const r=w.review;
 need(r.schema===REVIEW&&r.audience===AUDIENCE&&r.runDayIndex===day&&r.indexRevision===row.revision&&r.indexSha256===row.content_sha256&&r.previousIndexSha256===row.previous_index_sha256&&r.reviewedCodeSha===t.reviewedCodeSha&&r.manifestSha256===t.manifestSha256&&r.calendarSha256===t.calendarSha256&&r.releaseSha256===t.releaseSha256&&r.rightsSha256===t.rightsSha256&&r.externalReviewEvidenceSha256===row.external_review_sha256&&r.reviewerPublicKeyFingerprintSha256===t.dayReviewerFingerprintSha256,"REVIEW_PIN");
 const reviewed=utc(r.reviewedAtUtc),valid=utc(r.validUntilUtc),expiry=utc(r.retentionNotAfterUtc);
 need(reviewed===meta.reviewed&&expiry===meta.expiry&&reviewed<=now&&valid>reviewed&&valid<=expiry&&expiry-reviewed<=MAX7,"REVIEW_CLOCK");
 need(typeof w.signatureBase64==="string"&&/^[A-Za-z0-9+/]{86}==$/.test(w.signatureBase64),"SIGNATURE");
 const sig=Buffer.from(w.signatureBase64,"base64");
 need(sig.length===64&&sig.toString("base64")===w.signatureBase64&&verify(null,Buffer.from(DOMAIN+JSON.stringify(r)),key,sig),"SIGNATURE");
 return {r,valid,expiry};
}
function parseIndex(row,t,day){
 const index=json(row.payload_bytes,100,1048576);
 need(hash(row.payload_bytes)===row.content_sha256&&exact(index,indexKeys)&&index.schema==="v39.phase6.run-day-scoped-append-only-index.v1"&&index.runDayIndex===day&&index.revision===row.revision&&index.previousIndexSha256===row.previous_index_sha256&&index.reviewedCodeSha===t.reviewedCodeSha&&index.manifestSha256===t.manifestSha256&&index.calendarSha256===t.calendarSha256&&index.reviewedReleaseSha256===t.releaseSha256&&index.reviewedRightsSha256===t.rightsSha256&&Array.isArray(index.entries)&&int(index.entries.length,1,1024),"INDEX_PIN");return index;
}
function validateEntries(index,reviewed){
 let last=-Infinity;const paths=new Map(),shards=new Set();
 for(const e of index.entries){
  need(exact(e,entryKeys)&&["SOURCE","LATER_PRE","POST"].includes(e.lane)&&e.runDayIndex===index.runDayIndex&&int(e.shardIndex,1,100000)&&path(e.filePath)&&sha(e.fileSha256)&&sha(e.reviewEvidenceSha256)&&!paths.has(e.filePath)&&!shards.has(e.lane+":"+e.shardIndex),"INDEX_ENTRY");
  const pub=utc(e.publishedAtUtc),start=utc(e.notBeforeUtc),end=utc(e.hardLatestUtc);
  need(pub>=last&&pub<=reviewed&&pub<=start&&start<end&&end-start<=(e.lane==="POST"?60:180)*60000,"INDEX_ENTRY_CLOCK");last=pub;
  need(e.lane==="SOURCE"?e.sourceRegistryFilePath===null&&e.sourceRegistrySha256===null:path(e.sourceRegistryFilePath)&&sha(e.sourceRegistrySha256),"INDEX_SOURCE_LINK");
  paths.set(e.filePath,e);shards.add(e.lane+":"+e.shardIndex);
 }
 for(const e of index.entries)if(e.lane!=="SOURCE"){
  const s=paths.get(e.sourceRegistryFilePath);
  need(s?.lane==="SOURCE"&&s.fileSha256===e.sourceRegistrySha256&&utc(s.publishedAtUtc)<=utc(e.publishedAtUtc),"INDEX_SOURCE_LINK");
 }
}
const identitySql="SELECT current_database() AS db,current_setting('server_version_num')::int AS ver,current_setting('transaction_read_only') AS ro,pg_is_in_recovery() AS replica,current_user AS actor,session_user AS login,clock_timestamp() AS now,login.rolcanlogin AS login_enabled,login.rolsuper AS login_super,login.rolcreaterole AS login_createrole,login.rolcreatedb AS login_createdb,login.rolbypassrls AS login_bypass,grp.rolcanlogin AS group_login,grp.rolsuper AS group_super,grp.rolbypassrls AS group_bypass,"+
 [INDEX,PACKET,CLAIM].map((name,i)=>["SELECT","INSERT","UPDATE","DELETE","TRUNCATE"].map(priv=>"has_table_privilege(current_user,'"+name+"','"+priv+"') AS acl_"+i+"_"+priv.toLowerCase()).join(",")).join(",")+" FROM pg_roles login,pg_roles grp WHERE login.rolname=session_user AND grp.rolname=current_user";
async function readerClock(c,t,publisher=false){
 const a=one(await c.query(identitySql)),label=publisher?"PUBLISHER":"READER";
 need(restrictedSessionDatabaseMatches(c,a.db)&&int(a.ver,160000,169999)&&a.ro===(publisher?"off":"on")&&a.replica===false&&a.actor===(publisher?"phase6_private_frozen_publisher_v39":ROLE)&&a.login===(publisher?t.expectedPublisherSessionLogin:t.expectedReaderSessionLogin)&&a.login_enabled===true&&[a.login_super,a.login_createrole,a.login_createdb,a.login_bypass,a.group_login,a.group_super,a.group_bypass].every(v=>v===false),label+"_ROLE");
 for(let i=0;i<3;i++)need(a["acl_"+i+"_select"]===true&&a["acl_"+i+"_insert"]===(publisher&&i<2)&&["update","delete","truncate"].every(k=>a["acl_"+i+"_"+k]===false),label+"_ACL");return db(a.now);
}
const metadata="run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc";
const headSql="SELECT "+metadata+",CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(review_wire_bytes) BETWEEN 100 AND 4096 THEN review_wire_bytes END AS review_wire_bytes,CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(payload_bytes) BETWEEN 100 AND 1048576 THEN payload_bytes END AS payload_bytes FROM "+INDEX+" WHERE run_day_index=$1 ORDER BY revision DESC LIMIT 1";
const priorSql="SELECT "+metadata+",CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(payload_bytes) BETWEEN 100 AND 1048576 THEN payload_bytes END AS payload_bytes FROM "+INDEX+" WHERE run_day_index=$1 AND revision=$2";
// Legacy C1 keeps its original query shape until the reviewed namespace
// migration. Explicit independently pinned namespace never falls back to
// a legacy query on SQL error; that would mix cycles.
export function scopeSignedDayEpochQuery(sql,params,trust,{claim=false}={}){
 if(trust?.cycleNamespace===undefined)return {sql,params};
 need([1,2].includes(trust.cycleNamespace)&&sha(trust.manifestSha256)&&Array.isArray(params)&&params.length>=1&&params.length<=2&&sql.includes(" WHERE run_day_index=$1"),"CYCLE_NAMESPACE");
 const n=params.length+1;
 const predicate=" WHERE run_day_index=$1 AND cycle_namespace=$"+n+(claim?"":" AND manifest_sha256=$"+(n+1));
 return {sql:sql.replace(" WHERE run_day_index=$1",predicate),params:[...params,trust.cycleNamespace,...(claim?[]:[trust.manifestSha256])]};
}
async function scopedEpochQuery(c,sql,params,t,opts){const q=scopeSignedDayEpochQuery(sql,params,t,opts);return c.query(q.sql,q.params)}
const noGo=(status,day)=>Object.freeze({status,runDayIndex:day,providerCalls:0,databaseWrites:0,paidGo:false,physicalDeletionAuthorizedHere:false});
export function readProductionSignedDay(config){return readSignedDay(config,null);}
async function readSignedDay({pool,trust,runDayIndex},source,later=null,sourceBatch=null,t24=null){
 const t=structuredClone(trust),key=publicDayKey(t);
 need(typeof pool?.connect==="function"&&int(runDayIndex,1,31),"READ_SCOPE");
 if(source)need(int(source.indexRevision,1,1024)&&sha(source.indexSha256)&&sha(source.routingIntentSha256)&&sha(source.queryDigestSha256),"SOURCE_SELECTOR");
 const c=await pool.connect();let begun=false,rollbackAttempted=false;
 try{
  begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
  const now=await readerClock(c,t);
  const got=source?await scopedEpochQuery(c,headSql.replace(" ORDER BY revision DESC LIMIT 1"," AND revision=$2"),[runDayIndex,source.indexRevision],t):await scopedEpochQuery(c,headSql,[runDayIndex],t);
  let result;
  if(got?.rowCount===0&&got.rows?.length===0){
   if(source)need(false,"EXACT_SOURCE_DAY_UNAVAILABLE");
   const claim=await scopedEpochQuery(c,"SELECT run_day_index,first_committed_at_utc FROM "+CLAIM+" WHERE run_day_index=$1",[runDayIndex],t,{claim:true});
   need(claim?.rowCount===0&&claim.rows?.length===0||claim?.rowCount===1&&claim.rows?.length===1&&claim.rows[0].run_day_index===runDayIndex&&db(claim.rows[0].first_committed_at_utc)<=now,"CLAIM");
   result=noGo(claim.rowCount?"CLAIMED_SIGNED_DAY_INDEX_UNAVAILABLE_NO_REPLAY":"SIGNED_DAY_NOT_PUBLISHED",runDayIndex);
  }else{
   const row=one(got),meta=checkMetadata(row,t,runDayIndex,now);
   if(source)need(row.revision===source.indexRevision&&row.content_sha256===source.indexSha256,"EXACT_SOURCE_DAY_PIN");
   if(meta.expiry<=now)result=noGo("SIGNED_DAY_INDEX_EXPIRED_NO_REPLAY",runDayIndex);
   else{
    const signed=authenticate(row,t,key,runDayIndex,now,meta);
    if(signed.valid<=now)result=noGo("SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY",runDayIndex);
    else{
     const current=parseIndex(row,t,runDayIndex);validateEntries(current,meta.reviewed);
     if(row.revision>1){
      const prior=one(await scopedEpochQuery(c,priorSql,[runDayIndex,row.revision-1],t)),m=checkMetadata(prior,t,runDayIndex,now);
      need(prior.revision===row.revision-1&&prior.content_sha256===row.previous_index_sha256&&m.expiry>=meta.expiry&&m.committed<=meta.committed,"PRIOR_PIN");
      const previous=parseIndex(prior,t,runDayIndex);
      need(previous.entries.length<current.entries.length&&previous.entries.every((e,i)=>JSON.stringify(e)===JSON.stringify(current.entries[i])),"APPEND_ONLY");
     }
     let selected=source?await readSourcePair(c,t,current,signed,source,now):later?(later.shardIndex===undefined?await readAutomaticLaterRoster(c,t,current,signed,later,now):await readLaterRoster(c,t,current,signed,later,now)):sourceBatch?await readSourceBatch(c,t,current,signed,sourceBatch,now):t24?await readT24Roster(c,t,current,signed,t24,now):null;
     const at=db(one(await c.query("SELECT clock_timestamp() AS now")).now);
     need(at>=now&&at<signed.valid&&at<signed.expiry&&(!selected||sourceBatch||t24||at<selected.validUntil&&at<selected.expiry&&at<selected.hardLatest),"FINAL_CLOCK");
     if(sourceBatch&&selected){
      const live=selected.candidates.filter(x=>at<Math.min(x.validUntil,x.expiry,x.hardLatest,x.translated.binding.end));
      selected=Object.freeze({...selected,candidates:live,rejected:selected.rejected+selected.candidates.length-live.length});
     }
     result={status:"SIGNED_DAY_INDEX_VERIFIED_NO_GO",runDayIndex,revision:row.revision,entryCount:current.entries.length,observedDbClockUtc:new Date(at).toISOString(),providerCalls:0,databaseWrites:0,paidGo:false};
     // Exact signed bytes stay in process; never serialize private identities
     // or confuse index integrity with actual SOURCE/PRE/POST admission.
     Object.defineProperties(result,{privateIndex:{get:()=>structuredClone(current),enumerable:false},privateIndexBytes:{get:()=>Buffer.from(row.payload_bytes),enumerable:false},privateIndexSha256:{value:row.content_sha256,enumerable:false},...(selected?{[later?"privateLater":sourceBatch?"privateSourceBatch":t24?"privateT24":"privateSource"]:{value:selected,enumerable:false}}:{})});Object.freeze(result);
    }
   }
  }
  rollbackAttempted=true;await c.query("ROLLBACK");begun=false;return result;
 }finally{try{if(begun&&!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
}

const sourceReg=/^data-collection\/phase5\/frozen\/source_[A-Za-z0-9_.-]{8,125}\.json$/;
const sourcePacket=/^data-collection\/phase5\/frozen\/sourceq_[A-Za-z0-9_.-]{8,110}\.json$/;
const packetAudience="HKcode22/ReplitTranvr:PHASE6_PRIVATE_SOURCE_POST_REVIEW";
const packetReviewKeys=["schema","audience","kind","logicalPath","contentSha256","reviewedCodeSha","manifestSha256","rightsSha256","runDayIndex","shardIndex","externalReviewEvidenceSha256","reviewedAtUtc","retentionNotAfterUtc","validUntilUtc","reviewerPublicKeyFingerprintSha256"];
const routingDigest=e=>hash(JSON.stringify(["phase6-reviewed-shard-handoff-v39",e.lane,e.runDayIndex,e.shardIndex,e.filePath,e.fileSha256,e.sourceRegistryFilePath,e.sourceRegistrySha256,e.notBeforeUtc,e.hardLatestUtc]));
// Exactly the selected signed registry/query, not every other lane's
// private payload. SQL never returns expired or oversized bytes.
const packetSql="SELECT logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc,CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(payload_bytes) BETWEEN 100 AND $3::integer THEN payload_bytes END AS payload_bytes,CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(review_wire_bytes) BETWEEN 100 AND 4096 THEN review_wire_bytes END AS review_wire_bytes FROM "+PACKET+" WHERE logical_path=$1 AND kind=$2";
function packetMeta(row,t,route,kind,logicalPath,pin,max,now){
 need(row&&row.logical_path===logicalPath&&row.kind===kind&&row.run_day_index===route.runDayIndex&&row.shard_index===route.shardIndex&&row.content_sha256===pin&&row.reviewed_code_sha===t.reviewedCodeSha&&row.manifest_sha256===t.manifestSha256&&row.rights_sha256===t.rightsSha256&&sha(row.external_review_sha256),"SOURCE_PACKET_SCOPE");
 need(Buffer.isBuffer(row.payload_bytes)&&int(row.payload_bytes.length,100,max)&&hash(row.payload_bytes)===pin,"SOURCE_PACKET_BYTES");
 const reviewed=db(row.externally_reviewed_at_utc),committed=db(row.committed_at_utc),expiry=db(row.retention_not_after_utc);
 need(reviewed<=committed&&committed<=now&&expiry>now&&expiry-reviewed<=MAX7,"SOURCE_PACKET_CLOCK");
 return {reviewed,committed,expiry};
}
function authenticateSourcePacket(row,t,route,meta,now){
 need(sha(t.queryReviewerFingerprintSha256)&&typeof t.queryReviewerPublicKeyPem==="string"&&t.queryReviewerPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")&&t.queryReviewerPublicKeyPem.length<=4096,"SOURCE_QUERY_KEY");
 const key=createPublicKey(t.queryReviewerPublicKeyPem);
 need(key.asymmetricKeyType==="ed25519"&&hash(key.export({type:"spki",format:"der"}))===t.queryReviewerFingerprintSha256,"SOURCE_QUERY_KEY");
 const w=json(row.review_wire_bytes,100,4096);
 need(Buffer.from(JSON.stringify(w)).equals(row.review_wire_bytes)&&exact(w,["review","signatureBase64"])&&exact(w.review,packetReviewKeys),"SOURCE_QUERY_WIRE");
 const r=w.review;
 need(r.schema==="v39.phase6.external-source-post-review-ed25519.v1"&&r.audience===packetAudience&&r.kind==="SOURCE_QUERY_PACKET"&&r.logicalPath===row.logical_path&&r.contentSha256===row.content_sha256&&r.reviewedCodeSha===t.reviewedCodeSha&&r.manifestSha256===t.manifestSha256&&r.rightsSha256===t.rightsSha256&&r.runDayIndex===route.runDayIndex&&r.shardIndex===route.shardIndex&&r.externalReviewEvidenceSha256===row.external_review_sha256&&r.reviewerPublicKeyFingerprintSha256===t.queryReviewerFingerprintSha256,"SOURCE_QUERY_REVIEW_PIN");
 const reviewed=utc(r.reviewedAtUtc),valid=utc(r.validUntilUtc),expiry=utc(r.retentionNotAfterUtc);
 need(reviewed===meta.reviewed&&expiry===meta.expiry&&reviewed<=now&&now<valid&&valid<=expiry,"SOURCE_QUERY_REVIEW_CLOCK");
 need(typeof w.signatureBase64==="string"&&/^[A-Za-z0-9+/]{86}==$/.test(w.signatureBase64),"SOURCE_QUERY_SIGNATURE");
 const sig=Buffer.from(w.signatureBase64,"base64");
 need(sig.length===64&&sig.toString("base64")===w.signatureBase64&&verify(null,Buffer.from(packetAudience+":v1\n"+JSON.stringify(r)),key,sig),"SOURCE_QUERY_SIGNATURE");
 return {valid,expiry};
}
// Shared registry parse for an exact child or a bounded automatic wake.
async function readSourceRegistry(c,t,signed,route,now,provenanceOnly=false){
 need(sourceReg.test(route.filePath)&&(provenanceOnly||utc(route.notBeforeUtc)<=now&&now<utc(route.hardLatestUtc)),"SOURCE_ROUTE_WINDOW");
 const registry=one(await c.query(packetSql,[route.filePath,"SOURCE_DAY_REGISTRY",100000]));
 const rm=packetMeta(registry,t,route,"SOURCE_DAY_REGISTRY",route.filePath,route.fileSha256,100000,now);
 need(registry.external_review_sha256===route.reviewEvidenceSha256&&rm.committed<=utc(route.publishedAtUtc)&&(provenanceOnly||rm.expiry>=signed.expiry),"SOURCE_REGISTRY_CUSTODY");
 const reg=json(registry.payload_bytes,100,100000);
 need(exact(reg,["schema","manifestSha256","runDayIndex","entries"])&&reg.schema==="v39.phase5.signed-per-day-source-batch-readonly.v1"&&reg.manifestSha256===t.manifestSha256&&reg.runDayIndex===route.runDayIndex&&Array.isArray(reg.entries)&&int(reg.entries.length,1,96),"SOURCE_REGISTRY");
 const paths=new Set(),byQuery=new Map();
 for(const e of reg.entries){
  need(e&&sourcePacket.test(e.filePath??"")&&sha(e.expectedPacketSha256)&&sha(e.expectedQueryDigestSha256)&&!paths.has(e.filePath)&&!byQuery.has(e.expectedQueryDigestSha256),"SOURCE_REGISTRY_MEMBER");
  paths.add(e.filePath);byQuery.set(e.expectedQueryDigestSha256,e);
 }
 return {registry,rm,byQuery};
}
async function readSourceEntry(c,t,signed,route,registryData,found,scope,now){
 const {registry,rm}=registryData,hardLatest=utc(route.hardLatestUtc);
 const q=one(await c.query(packetSql,[found.filePath,"SOURCE_QUERY_PACKET",200000]));
 const qm=packetMeta(q,t,route,"SOURCE_QUERY_PACKET",found.filePath,found.expectedPacketSha256,200000,now);
 need(qm.committed<=rm.committed&&qm.expiry>=rm.expiry,"SOURCE_QUERY_CUSTODY");
 const authenticated=authenticateSourcePacket(q,t,route,qm,now);
 const translated=translateSignedSourceChild({registryBytes:registry.payload_bytes,packetBytes:q.payload_bytes,registryPath:route.filePath,packetPath:found.filePath,scope:{...scope,manifestSha256:t.manifestSha256,releaseSha256:t.releaseSha256,rightsSha256:t.rightsSha256,runDayIndex:route.runDayIndex,registrySha256:route.fileSha256,queryDigestSha256:found.expectedQueryDigestSha256}});
 need(translated.binding.start>=utc(route.notBeforeUtc)&&translated.binding.end<=hardLatest&&now<translated.binding.end,"SOURCE_QUERY_ROUTE_GEOMETRY");
 return Object.freeze({translated,validUntil:Math.min(signed.valid,authenticated.valid),expiry:Math.min(signed.expiry,rm.expiry,authenticated.expiry),hardLatest});
}
async function readSourcePair(c,t,index,signed,source,now){
 const routes=index.entries.filter(e=>e.lane==="SOURCE"&&routingDigest(e)===source.routingIntentSha256);
 need(routes.length===1,"SOURCE_ROUTE");
 const route=routes[0],reg=await readSourceRegistry(c,t,signed,route,now),found=reg.byQuery.get(source.queryDigestSha256);
 need(found,"SOURCE_QUERY_NOT_IN_REGISTRY");
 return readSourceEntry(c,t,signed,route,reg,found,source.scope,now);
}
// Read each active registry once. An absent or invalid registry is a
// reported hold, not permission to infer its members or block unrelated
// available candidates. Conflicting available routes refuse that digest.
async function readSourceBatch(c,t,index,signed,source,now){
 const wanted=new Map(source.candidates.map(x=>[x.queryDigestSha256,x])),matches=new Map();let heldShards=0;
 for(const route of index.entries.filter(e=>e.lane==="SOURCE"&&utc(e.notBeforeUtc)<=now&&now<utc(e.hardLatestUtc))){
  let reg;try{reg=await readSourceRegistry(c,t,signed,route,now)}catch{heldShards++;continue;}
  for(const [id,found] of reg.byQuery)if(wanted.has(id)){
   if(!matches.has(id))matches.set(id,[]);
   matches.get(id).push({route,reg,found});
  }
 }
 const candidates=[];let rejected=0,conflicts=0;
 for(const x of source.candidates){
  const m=matches.get(x.queryDigestSha256);
  if(!m||m.length!==1){rejected++;if(m?.length>1)conflicts++;continue;}
  const {route,reg,found}=m[0];
  try{
   const child=await readSourceEntry(c,t,signed,route,reg,found,source.scope,now);
   need(child.translated.binding.start===x.plannedStartMs&&child.translated.binding.end===x.hardLatestMs,"SOURCE_DUE_GEOMETRY");
   candidates.push(child);
  }catch{rejected++;}
 }
 return Object.freeze({candidates,rejected,conflicts,heldShards});
}
export async function readProductionSignedSourceBatch({pool,trust,runDayIndex,scope,candidates}){
 need(int(runDayIndex,1,31)&&Array.isArray(candidates)&&int(candidates.length,1,96)&&candidates.every(x=>x&&x.runDayIndex===runDayIndex&&sha(x.queryDigestSha256)&&Number.isSafeInteger(x.plannedStartMs)&&Number.isSafeInteger(x.hardLatestMs)&&x.plannedStartMs<x.hardLatestMs)&&new Set(candidates.map(x=>x.queryDigestSha256)).size===candidates.length,"SOURCE_BATCH_SCOPE");
 const result=await readSignedDay({pool,trust,runDayIndex},null,null,{scope:structuredClone(scope),candidates:structuredClone(candidates)});
 if(result.status!=="SIGNED_DAY_INDEX_VERIFIED_NO_GO")return result;
 const s=result.privateSourceBatch,entries=s.candidates.map(x=>Object.freeze({opportunityId:x.translated.binding.physicalRequestSha256,binding:x.translated.binding,maxResponseAndPersistSeconds:x.translated.maxResponseAndPersistSeconds,reviewNotAfterMs:Math.min(x.validUntil,x.expiry)}));
 const out={status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",runDayIndex,revision:result.revision,selected:entries.length,rejected:s.rejected,conflictingMembers:s.conflicts,heldShards:s.heldShards,observedDbClockUtc:result.observedDbClockUtc,providerCalls:0,databaseWrites:0,paidGo:false};
 Object.defineProperty(out,"privateEntries",{value:Object.freeze(entries),enumerable:false});return Object.freeze(out);
}
// The protected caller provides the original run/routing inputs and reviewed
// runtime limits. Read the exact admitted revision (not a newer append-only
// head) so an unrelated publication cannot strand a valid in-flight child.
// Returned binding is non-enumerable and not a paid admission or signer.
export async function readProductionSignedSourceChild({pool,trust,runDayIndex,indexRevision,indexSha256,routingIntentSha256,queryDigestSha256,scope}){
 const result=await readSignedDay({pool,trust,runDayIndex},{indexRevision,indexSha256,routingIntentSha256,queryDigestSha256,scope:structuredClone(scope)});
 if(result.status!=="SIGNED_DAY_INDEX_VERIFIED_NO_GO")return result;
 const s=result.privateSource;
 const out={status:"SIGNED_SOURCE_CHILD_BOUND_NO_GO",runDayIndex,revision:result.revision,observedDbClockUtc:result.observedDbClockUtc,providerCalls:0,databaseWrites:0,paidGo:false};
 Object.defineProperties(out,{privateBinding:{value:s.translated.binding,enumerable:false},privateMaxResponseAndPersistSeconds:{value:s.translated.maxResponseAndPersistSeconds,enumerable:false},privateReviewValidUntilMs:{value:s.validUntil,enumerable:false},privateReviewExpiryMs:{value:s.expiry,enumerable:false}});
 return Object.freeze(out);
}

 // Complete stored-child composition. This function does not acquire any
 // authority from a workflow input: the protected runtime must already
 // supply independently authenticated trust, actual role pools, approved
 // operation, STOP and commissioning callbacks. It binds the reader's
 // verified review lifetime into all actual DB-clock paid boundaries.
 export async function runStoredProductionSourceChild({reader,runtime}){
  need(runtime&&typeof runtime.signal?.aborted==="boolean","SOURCE_RUNTIME");
  if(runtime.signal.aborted)return {status:"SOURCE_CHILD_STOPPED",originalVerified:false,scientificPreVerified:false};
  let verified;
  try{verified=await readProductionSignedSourceChild(reader)}catch{return {status:"SIGNED_SOURCE_CHILD_UNVERIFIED_NO_REPLAY",originalVerified:false,scientificPreVerified:false}}
  if(verified.status!=="SIGNED_SOURCE_CHILD_BOUND_NO_GO")return {status:verified.status,originalVerified:false,scientificPreVerified:false};
  return runProductionSourceChild({...runtime,binding:verified.privateBinding,maxResponseAndPersistSeconds:verified.privateMaxResponseAndPersistSeconds,reviewNotAfterMs:Math.min(verified.privateReviewValidUntilMs,verified.privateReviewExpiryMs)});
 }

 // Existing LATER_PRE registry is authenticated by the independent day
 // signature and exact immutable private rows. V0098 does not install
 // a separate packet signature for these kinds; do not invent one.
 const laterPath=x=>typeof x==="string"&&/^data-collection\/phase5\/frozen\/[A-Za-z0-9_-]{8,100}\.json$/.test(x);
 const laterOffsets={"T-6h":21600000,"T-90m":5400000};
 const rosterSql=packetSql.replace("logical_path=$1 AND kind=$2","logical_path=ANY($1::text[]) AND kind=$2");
 function inspectLaterRegistry(lr,t,route,source,now){
  const lm=packetMeta(lr,t,route,"LATER_PRE_DAY_REGISTRY",route.filePath,route.fileSha256,250000,now);
  need(lr.external_review_sha256===route.reviewEvidenceSha256&&lm.committed<=utc(route.publishedAtUtc),"LATER_REGISTRY_CUSTODY");
  const reg=json(lr.payload_bytes,100,250000);
  need(exact(reg,["schema","manifestSha256","reviewedCodeSha","sourceDayRegistrySha256","sourceDayRegistryFilePath","runDayIndex","shardIndex","entries"])&&reg.schema==="v39.phase5.signed-later-pre-day-registry.v1"&&reg.manifestSha256===t.manifestSha256&&reg.reviewedCodeSha===t.reviewedCodeSha&&reg.sourceDayRegistrySha256===source.fileSha256&&reg.sourceDayRegistryFilePath===source.filePath&&reg.runDayIndex===route.runDayIndex&&reg.shardIndex===route.shardIndex&&Array.isArray(reg.entries)&&int(reg.entries.length,1,96),"LATER_REGISTRY");
  const paths=new Set(),keys=new Set(),members=[];
  for(const e of reg.entries){
   need(e&&laterPath(e.filePath)&&e.filePath!==route.filePath&&e.filePath!==source.filePath&&sha(e.expectedPacketSha256)&&sha(e.expectedQueryDigestSha256)&&typeof e.expectedFlightInstanceId==="string"&&/^[A-Za-z0-9_.:|-]{5,200}$/.test(e.expectedFlightInstanceId)&&Object.hasOwn(laterOffsets,e.expectedHorizon)&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(e.expectedSourcePopulationQueryId??"")&&(e.expectedT24ReceiptSha256===undefined||sha(e.expectedT24ReceiptSha256)),"LATER_REGISTRY_MEMBER");
   const key=e.expectedFlightInstanceId+"|"+e.expectedHorizon;
   need(!paths.has(e.filePath)&&!keys.has(key),"LATER_REGISTRY_MEMBER");
   paths.add(e.filePath);keys.add(key);
   members.push({entry:e,key,cutoff:utc(e.expectedSelectedTNativeUtc)-laterOffsets[e.expectedHorizon]});
  }
  return {lm,reg,members};
 }
 // Read only active LATER_PRE registry metadata to plan the next wake.
 // Do not hydrate individual packets from unrelated shards, SOURCE query
 // bodies or POST. Detect conflicting member pins before choosing a shard.
// Private read-only cursor notification. It carries no packet or authority.
const selectedShardHint=Symbol("selected signed shard");
// S203 (P0-C): a fresh process has no rotation memory (S199, by design:
// attestation state lives only in the database). Every prior wake therefore
// passed afterShardIndex=undefined, which findIndex resolved to -1, which
// always chose eligible[0] - the same shard, forever, if its members are
// already attested. This is the durable cross-wake starvation defect.
//
// The fix needs no stored cursor and no schema change: it derives a start
// index from the authenticated DB clock alone. A plain linear counter
// (floor(now/period) % length) would resonate with a REGULAR external wake
// cadence - if the cadence happens to be an exact multiple of the period
// times a common factor of length, only a subset of residues is ever
// visited, which could starve shards forever just as badly as today's bug.
// A cheap 32-bit integer mix (Math.imul, the standard splitmix-style
// finalizer) breaks that resonance: nearby period-counter values scatter to
// unrelated residues, so any monotonically increasing `now`, at any
// cadence, eventually visits every current residue class. This is a
// deterministic function of the signed, authenticated DB clock only - no
// in-process memory, no stored state, no new table, no owner installation.
export const LATER_PRE_SHARD_ROTATION_PERIOD_MS=90000;
export function rotationMix(periodIndex){
 let n=periodIndex>>>0;
 n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;
 n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;
 return (n^(n>>>16))>>>0;
}
// S209 (G15/G16): `eligible` is sorted by deadline (earliest first) before
// this function sees it. The S203 fresh-process seed picked uniformly among
// all residues, so it was as likely to start at the most urgent item as the
// least - an accepted, documented gap (see the S206 correction). This gives
// index 0 (the earliest deadline) double the uniform weight; every other
// index keeps its original uniform share relative to each other, unchanged.
// A steeper weighting (e.g. triangular, n:1) was tried and rejected here:
// it makes the least-urgent item's expected wait grow roughly with n^2
// instead of n*log(n), which is a real, uncalibrated behavior change this
// checkpoint is not confident enough to ship without more time than a live
// release cycle should get. 2x is a small, easily-reasoned-about nudge
// toward urgency that keeps the existing coverage-time analysis valid in
// every bucket except index 0's own share, which only grows. The explicit-
// afterShardIndex branch is untouched.
function weightedFreshStart(eligible,now){
 const n=eligible.length,total=n+1;
 const r=rotationMix(Math.floor(now/LATER_PRE_SHARD_ROTATION_PERIOD_MS))%total;
 return r<2?0:r-1;
}
export function selectNextEligibleShard(eligible,afterShardIndex,now){
 need(Array.isArray(eligible)&&eligible.length>=1&&Number.isSafeInteger(now)&&now>=0,"SHARD_ROTATION_SCOPE");
 if(afterShardIndex===undefined)return eligible[weightedFreshStart(eligible,now)];
 const previous=eligible.findIndex(x=>x.route.shardIndex===afterShardIndex);
 return eligible[(previous+1)%eligible.length];
}
// S203 (G15): the analogous fix for the POST/detached-settlement keyset scan
// cursor in createDetachedSettlementReviewPage. That cursor is SQL keyset
// pagination (ORDER BY retention_not_after_utc,logical_path), not a small
// in-memory array of shards, so there is no "next index" to seed - instead
// this seeds the keyset LOWER BOUND itself to a point inside the actual
// matching range, using the same rotationMix. Returns null (meaning: start
// at the true beginning, exactly as before) whenever seeding cannot help:
// the whole matching set already fits in one page, or the range is
// degenerate (a single instant, or no rows at all). lo/hi are milliseconds
// (or null); n is the row count of the matching set; limit is the page
// size; now is the authenticated DB clock in milliseconds.
export function seedDetachedSettlementCursorBound(lo,hi,n,limit,now){
 if(!(n>limit)||!Number.isFinite(lo)||!Number.isFinite(hi)||!(hi>lo))return null;
 const frac=rotationMix(Math.floor(now/LATER_PRE_SHARD_ROTATION_PERIOD_MS))/0x100000000;
 return {expiry:new Date(lo+Math.floor(frac*(hi-lo))).toISOString(),path:""};
}
// Same-expiry archives have no useful timestamp lower bound. Select a
// real predecessor rank (metadata only), then use the existing exact keyset.
// Weight the earliest page twice; no cursor is persisted and no row is
// assumed settled merely because it was visited. Capacity remains bounded.
export function detachedSettlementTieSeedOffset(n,limit,now){
 need(Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(limit)&&limit>=1&&limit<=96&&Number.isSafeInteger(now)&&now>=0,"DETACHED_SETTLEMENT_SEED_SCOPE");
 const pages=Math.ceil(n/limit);
 if(pages<=1)return null;
 const pick=rotationMix(Math.floor(now/LATER_PRE_SHARD_ROTATION_PERIOD_MS))%(pages+1);
 return pick<2?null:(pick-1)*limit-1;
}
export async function readDetachedSettlementTieSeed(c,{packetTable,prefix,trust,days,n,limit,now}){
 const offset=detachedSettlementTieSeedOffset(n,limit,now);
 if(offset===null)return null;
 // Callers supply the existing static PACKET constant, never runtime SQL.
 need(packetTable===PACKET&&typeof prefix==="string"&&prefix.endsWith("%"),"DETACHED_SETTLEMENT_SEED_TABLE");
 const sql="SELECT to_char(retention_not_after_utc AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') AS cursor_expiry_utc,logical_path,retention_not_after_utc FROM "+PACKET+
  " WHERE logical_path LIKE $1 AND kind=$2 AND manifest_sha256=$3 AND rights_sha256=$4 AND reviewed_code_sha=$5 AND retention_not_after_utc>clock_timestamp()"+
  (days!==null?" AND run_day_index=ANY($7::integer[])":"")+
  " ORDER BY retention_not_after_utc,logical_path LIMIT 1 OFFSET $6";
 const args=[prefix,"PHASE7_SIGNED_REVIEW",trust.manifestSha256,trust.rightsSha256,trust.reviewedCodeSha,offset,...(days===null?[]:[days])];
 const q=await c.query(sql,args);
 need(Array.isArray(q.rows)&&q.rowCount===q.rows.length&&q.rows.length<=1,"DETACHED_SETTLEMENT_SEED_COUNT");
 if(!q.rows.length)return null; // the matching live set shrank; restart earliest.
 const row=q.rows[0];
 need(typeof row.logical_path==="string"&&row.logical_path.startsWith(prefix.slice(0,-1))&&typeof row.cursor_expiry_utc==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(row.cursor_expiry_utc)&&utc(row.cursor_expiry_utc.slice(0,23)+"Z")===db(row.retention_not_after_utc),"DETACHED_SETTLEMENT_SEED_KEY");
 return {expiry:row.cursor_expiry_utc,path:row.logical_path};
}
// Rotate complete eligible shards so a held or already claimed peer
 // does not continually occupy the first deadline position.
 async function readAutomaticLaterRoster(c,t,index,signed,selector,now){
  const routes=index.entries.filter(e=>e.lane==="LATER_PRE"&&now<utc(e.hardLatestUtc));
  const empty=(extra={})=>({candidates:[],elapsed:0,rejected:0,total:0,validUntil:signed.valid,expiry:signed.expiry,hardLatest:signed.valid,shardIndex:null,heldShards:0,deferredShards:0,conflictingMembers:0,...extra});
  if(!routes.length)return empty();
  const rows=await c.query(rosterSql,[routes.map(e=>e.filePath),"LATER_PRE_DAY_REGISTRY",250000]);
  need(Array.isArray(rows.rows)&&rows.rowCount===rows.rows.length&&rows.rows.length<=routes.length,"LATER_REGISTRY_COUNT");
  const byPath=new Map(),routePaths=new Set(routes.map(e=>e.filePath));
  for(const r of rows.rows){need(routePaths.has(r.logical_path)&&!byPath.has(r.logical_path),"LATER_FOREIGN_ROW");byPath.set(r.logical_path,r);}
  const inspected=[],seen=new Map(),conflicts=new Set(),codes=new Set();let heldShards=0;
  const sourceRoutes=new Map(index.entries.filter(e=>e.lane==="SOURCE").map(e=>[e.filePath,e]));
  for(const route of routes){
   const linked=sourceRoutes.get(route.sourceRegistryFilePath),source=linked?.fileSha256===route.sourceRegistrySha256?linked:undefined;
   let registry;
   try{need(source&&sourceReg.test(source.filePath)&&laterPath(route.filePath),"LATER_SOURCE_LINK");registry=inspectLaterRegistry(byPath.get(route.filePath),t,route,source,now);}catch(e){heldShards++;codes.add(heldShardCode(e));continue;}
   for(const m of registry.members){
    if(seen.has(m.key)&&seen.get(m.key)!==m.entry.expectedPacketSha256)conflicts.add(m.key);
    else seen.set(m.key,m.entry.expectedPacketSha256);
   }
   inspected.push({route,registry});
  }
  const eligible=[];
  for(const item of inspected){
   const cutoffs=item.registry.members.filter(m=>!conflicts.has(m.key)&&(!selector.attestHorizons||selector.attestHorizons.includes(m.entry.expectedHorizon))&&now+2000<Math.min(m.cutoff,signed.valid,item.registry.lm.expiry,utc(item.route.hardLatestUtc))&&(selector.selectionPurpose!=="PRE_EXECUTION"||(now>=utc(item.route.notBeforeUtc)&&m.cutoff-preExecutionWindowMs(m.entry.expectedHorizon,selector.executionProfile)<=now))).map(m=>m.cutoff);
   if(cutoffs.length)eligible.push({...item,deadline:Math.min(...cutoffs)});
  }
  eligible.sort((a,b)=>a.deadline-b.deadline||a.route.shardIndex-b.route.shardIndex);
  if(!eligible.length)return empty({heldShards,conflictingMembers:conflicts.size,...heldCodes(codes)});
  const chosen=selectNextEligibleShard(eligible,selector.afterShardIndex,now);
  selector.onSelectedShard?.(index.runDayIndex,chosen.route.shardIndex);
  const extra={shardIndex:chosen.route.shardIndex,heldShards,deferredShards:eligible.length-1,conflictingMembers:conflicts.size,...heldCodes(codes)};
  try{
   const selected=await readLaterRoster(c,t,index,signed,{...selector,shardIndex:chosen.route.shardIndex,registry:chosen.registry,conflicts},now);
   return {...selected,...extra};
  }catch(e){
   // Only known semantic/custody refusals advance the nonpaid scan.
   // A SQL/connection error remains an unknown read, not empty work.
   if(typeof e?.message!=="string"||!e.message.startsWith("UV022_SIGNED_DAY_"))throw e;
   return empty({...extra,heldShards:heldShards+1,...heldCodes(codes.add(heldShardCode(e)))});
  }
 }
 async function readLaterRoster(c,t,index,signed,selector,now){
  const routes=index.entries.filter(e=>e.lane==="LATER_PRE"&&e.shardIndex===selector.shardIndex);
  need(routes.length===1,"LATER_ROUTE");
  const route=routes[0],hardLatest=utc(route.hardLatestUtc);
  need(laterPath(route.filePath)&&now<hardLatest,"LATER_ROUTE_WINDOW");
  const source=index.entries.find(e=>e.lane==="SOURCE"&&e.filePath===route.sourceRegistryFilePath&&e.fileSha256===route.sourceRegistrySha256);
  need(source&&sourceReg.test(source.filePath),"LATER_SOURCE_LINK");
  const {lm,reg,members:registryMembers}=selector.registry??inspectLaterRegistry(one(await c.query(packetSql,[route.filePath,"LATER_PRE_DAY_REGISTRY",250000])),t,route,source,now);
  // Reuse SOURCE registry metadata only; its dispatch window and
  // original transport review need not be current for nonpaid PRE.
  const {rm:sm,byQuery}=await readSourceRegistry(c,t,signed,source,now,true);
  const sourcePaths=new Set([...byQuery.values()].map(e=>e.filePath)),sourceQueries=new Set(byQuery.keys()),wanted=new Map();
  let elapsed=0,rejected=0;
  for(const m of registryMembers){
   const {entry:e,cutoff,key}=m;
   if(sourcePaths.has(e.filePath)||!sourceQueries.has(e.expectedQueryDigestSha256)||selector.conflicts?.has(key)){rejected++;continue;}
   if(now+2000>=cutoff){elapsed++;continue;}
   if(selector.attestHorizons&&!selector.attestHorizons.includes(e.expectedHorizon))continue;
   if(selector.selectionPurpose==="PRE_EXECUTION"&&(now<utc(route.notBeforeUtc)||cutoff-preExecutionWindowMs(e.expectedHorizon,selector.executionProfile)>now))continue;
   wanted.set(e.filePath,{entry:e,cutoff});
  }
  const expiry=Math.min(signed.expiry,lm.expiry,sm.expiry),validUntil=signed.valid;
  const candidates=[];
  if(wanted.size){
   const rows=await c.query(rosterSql,[[...wanted.keys()],"LATER_PRE_PACKET",200000]);
   need(Array.isArray(rows.rows)&&rows.rowCount===rows.rows.length&&rows.rows.length<=wanted.size,"LATER_PACKET_COUNT");
   const seen=new Set();
   for(const row of rows.rows){
    need(wanted.has(row.logical_path)&&!seen.has(row.logical_path),"LATER_FOREIGN_ROW");seen.add(row.logical_path);
    const {entry:e,cutoff}=wanted.get(row.logical_path);
    try{
     const pm=packetMeta(row,t,route,"LATER_PRE_PACKET",e.filePath,e.expectedPacketSha256,200000,now);
     need(row.external_review_sha256===route.reviewEvidenceSha256&&pm.committed<=lm.committed,"LATER_PACKET_CUSTODY");
     const packet=json(row.payload_bytes,100,200000),v=packet?.prePermit;
     need(v&&packet.reviewedCodeSha===t.reviewedCodeSha&&v.manifestSha256===t.manifestSha256&&v.expectedReviewedSourceRightsSha256===t.rightsSha256&&v.expectedReviewedReleaseSha256===t.releaseSha256&&v.runDayIndex===route.runDayIndex&&v.queryDigestSha256===e.expectedQueryDigestSha256&&v.flightInstanceId===e.expectedFlightInstanceId&&v.horizon===e.expectedHorizon&&v.selectedTNativeUtc===e.expectedSelectedTNativeUtc&&v.expectedSourcePopulationQueryId===e.expectedSourcePopulationQueryId&&v.reviewedT24WitnessReceipt?.receiptSha256===e.expectedT24ReceiptSha256,"LATER_PACKET_MEMBER");
     // The signed registry authorizes exact bytes, not inferred scientific
     // scope. Require existing native/conditional review attestation.
     const conditional=v.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE",standalone=!!v.reviewedStandaloneLaterNoT24;
     if(conditional){
      need(packet.schema===(standalone?"v39.phase5.github-conditional-standalone-later-pre-asof-reviewed.v1":"v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1")&&packet.independentlyReviewedConditionalScheduleServiceAndSourceAttested===true&&v.externalConditionalScheduleSourceAndUseReviewed===true&&v.requireProspectiveConditionalSourceMarker===true&&v.externalNativeTPhysicalLegAndSourceUseReviewed===undefined&&sha(selector.scope.conditionalPreScope?.externalContentUseReviewSha256)&&v.reviewedSupplementalFeatureBundle?.externalSourceAndContentsReviewReceiptSha256===selector.scope.conditionalPreScope.externalContentUseReviewSha256,"LATER_CONDITIONAL_REVIEW");
     }else{
      need((v.identityEvidenceTier===undefined||v.identityEvidenceTier==="PROVIDER_NATIVE_OPERATING_LEG")&&v.externalNativeTPhysicalLegAndSourceUseReviewed===true&&packet.schema===(standalone?"v39.phase5.github-standalone-later-pre-asof-reviewed.v2":"v39.phase5.github-witnessed-later-pre-reviewed.v1")&&(standalone?packet.independentlyReviewedLaterWithoutT24AsOfAttested===true:packet.independentLaterHorizonAndT24ReviewAttested===true),"LATER_NATIVE_REVIEW");
     }
     // Remaining detailed standalone/witness/permit and signed field
     // verification is the same existing enrollment and PRE path.
     // The registry authenticates the original permit, not the later
     // independently issued field proof. The queue still verifies a
     // present inline proof or the exact independently stored proof.
     need(sha(packet.reviewArtifactSha256),"LATER_PROOF_METADATA");
     candidates.push({bytes:Buffer.from(row.payload_bytes),packetSha256:e.expectedPacketSha256,cutoff,notAfter:Math.min(expiry,validUntil,hardLatest,pm.expiry)});
    }catch{rejected++;}
   }
   rejected+=wanted.size-seen.size;
  }
  return {candidates,elapsed,rejected,total:reg.entries.length,validUntil,expiry,hardLatest};
 }
 export async function readProductionSignedLaterPreRoster({pool,trust,runDayIndex,shardIndex,scope,selectionPurpose,afterShardIndex,prospectiveTiming,attestHorizons,[selectedShardHint]:onSelectedShard}){
  need(attestHorizons===undefined||(Array.isArray(attestHorizons)&&attestHorizons.length>0&&attestHorizons.length<=2&&attestHorizons.every(h=>h==="T-6h"||h==="T-90m")),"LATER_HORIZON_SCOPE");
  const automatic=shardIndex===undefined;
  need((automatic?["ENROLLMENT","PRE_EXECUTION"].includes(selectionPurpose)&&(afterShardIndex===undefined||int(afterShardIndex,1,100000)):int(shardIndex,1,100000))&&scope?.approvedCodeSha===trust?.reviewedCodeSha&&scope.manifestSha256===trust.manifestSha256&&scope.rightsSha256===trust.rightsSha256,"LATER_SELECTOR_SCOPE");
  const result=await readSignedDay({pool,trust,runDayIndex},null,{shardIndex,selectionPurpose,afterShardIndex,attestHorizons,onSelectedShard,scope:structuredClone(scope),executionProfile:bindProspectiveExecutionProfile(prospectiveTiming,scope)});
  if(result.status!=="SIGNED_DAY_INDEX_VERIFIED_NO_GO")return result;
  const roster=result.privateLater,at=utc(result.observedDbClockUtc);
  const ready=roster.candidates.filter(x=>at+2000<Math.min(x.cutoff,x.notAfter)).sort((a,b)=>a.cutoff-b.cutoff||a.packetSha256.localeCompare(b.packetSha256));
  const out={status:"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO",runDayIndex,shardIndex:automatic?roster.shardIndex:shardIndex,revision:result.revision,selected:ready.length,reviewed:roster.total,rejected:roster.rejected,heldShards:roster.heldShards??0,deferredShards:roster.deferredShards??0,conflictingMembers:roster.conflictingMembers??0,...(roster.heldShardCodes?{heldShardCodes:roster.heldShardCodes}:{}),elapsedOrExpired:roster.elapsed+roster.candidates.length-ready.length,observedDbClockUtc:result.observedDbClockUtc,providerCalls:0,databaseWrites:0,paidGo:false};
  // Private bytes stay only in the bounded selected roster. The authority
  // lifetime is passed to the existing SQL claim and execution fences.
  Object.defineProperty(out,"privateEntries",{get:()=>ready.map(e=>({bytes:Buffer.from(e.bytes),packetSha256:e.packetSha256,notAfter:e.notAfter})),enumerable:false});
  return Object.freeze(out);
 }

// Existing V0101 T24 registry contract, not a new day-index lane. The
// same current signed SOURCE provenance, reader role, packet table and
// queue are used. T24 registry signatures are distinct from SOURCE/day.
const t24RegPath=/^data-collection\/phase5\/frozen\/t24r_[A-Za-z0-9_-]{8,100}\.json$/;
const t24PacketPath=/^data-collection\/phase5\/frozen\/t24p_[A-Za-z0-9_-]{8,100}\.json$/;
const t24ScopeKeys=["protocolSha256","externalContentUseReviewSha256"];
const validT24Scope=x=>exact(x,t24ScopeKeys)&&t24ScopeKeys.every(k=>sha(x[k]));
function compileT24Policy({policyBytes,policySha256,reviewerPublicKeyPem,prospectiveConditionalReview},t){
 policyBytes=copyBoundedSourceBytes(policyBytes,35000);
 need(Buffer.isBuffer(policyBytes)&&sha(policySha256)&&hash(policyBytes)===policySha256,"T24_POLICY_PIN");
 const p=json(policyBytes,100,35000),v=p.nativeLaterReview,sc=v?.selectedTConfig,f=p.nativePreFeatureReview;
 need(p.schema==="v39.phase6.delegated-daily-source-review-policy.v1"&&p.delegatedDailyPacketProductionApproved===true&&p.approvedCodeSha===t.reviewedCodeSha&&["manifestSha256","calendarSha256","releaseSha256","rightsSha256"].every(k=>p[k]===t[k])&&v?.approved===true&&v.nativeT24ReviewApproved===true&&v.independentT24WitnessProtocolReviewed===true&&v.reviewedWitnessOnlyRole===productionActors.WITNESS.group&&[v.frameSha256,v.configSha256,v.laterReviewerFingerprintSha256,sc?.artifactHash,sc?.semanticsEvidenceSha256].every(sha)&&v.frameSha256===p.frameSha256&&v.configSha256===p.configSha256&&sc?.verifiedProviderNativeSchedule===true&&sc.milestone==="departure.scheduledTime.utc"&&typeof sc.version==="string"&&sc.version.length>0&&int(v.maximumPrivateRetentionHours,1,168)&&![t.dayReviewerFingerprintSha256,t.queryReviewerFingerprintSha256].includes(v.laterReviewerFingerprintSha256)&&f?.approved===true&&f.rightsSha256===t.rightsSha256&&sha(f.externalContentUseReviewSha256),"T24_POLICY_SCOPE");
 const from=utc(v.validFromUtc),until=utc(v.validUntilUtc);need(from<until,"T24_POLICY_CLOCK");
 need(typeof reviewerPublicKeyPem==="string"&&reviewerPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")&&reviewerPublicKeyPem.length<=4096,"T24_POLICY_KEY");
 const key=createPublicKey(reviewerPublicKeyPem);need(key.asymmetricKeyType==="ed25519"&&hash(key.export({type:"spki",format:"der"}))===v.laterReviewerFingerprintSha256,"T24_POLICY_KEY");
 const conditional=v.conditionalT24Scope;
 if(conditional!==undefined){
  const c=p.conditionalPreFeatureReview;
  need(validT24Scope(conditional)&&c?.schema==="v39.phase5.conditional-pre-feature-review-policy.v1"&&c.approved===true&&c.rightsSha256===t.rightsSha256&&t24ScopeKeys.every(k=>c[k]===conditional[k]),"T24_CONDITIONAL_POLICY");
 }
 // Retain an exact authenticated additive predecessor only for the
 // originally reviewed day range; do not reinterpret earlier signatures.
 let transition=null,standalone=null;
 const tr=v.nativeT24PolicyTransition;
 if(tr!==undefined){
  need(exact(tr,["schema","previousDailyPolicySha256","firstConditionalRunDayIndex","conditionalEffectiveUtc"])&&tr.schema==="v39.phase5b.native-t24-policy-transition.v1"&&sha(tr.previousDailyPolicySha256)&&int(tr.firstConditionalRunDayIndex,5,31)&&conditional&&p.conditionalT24PermitReview&&p.conditionalLaterPermitReview&&v.conditionalLaterDayAppendPolicy&&tr.conditionalEffectiveUtc===p.conditionalT24PermitReview.validFromUtc&&tr.conditionalEffectiveUtc===p.conditionalLaterPermitReview.validFromUtc&&tr.conditionalEffectiveUtc===v.conditionalLaterDayAppendPolicy.validFromUtc,"T24_PREDECESSOR_SCOPE");
  utc(tr.conditionalEffectiveUtc);
  const prior=structuredClone(p);
  delete prior.conditionalPreFeatureReview;delete prior.conditionalT24PermitReview;delete prior.conditionalLaterPermitReview;
  delete prior.nativeLaterReview.conditionalT24Scope;delete prior.nativeLaterReview.conditionalLaterDayAppendPolicy;delete prior.nativeLaterReview.nativeT24PolicyTransition;
  need(hash(JSON.stringify(prior))===tr.previousDailyPolicySha256,"T24_PREDECESSOR_PIN");transition=tr;
 }
 const d=p.conditionalLaterPermitReview,a=d?.standaloneActivation,s=v.conditionalLaterDayAppendPolicy?.conditionalLaterPreScope;
 if(a!==undefined){
  need(transition&&exact(a,["firstRunDayIndex","effectiveUtc","previousPairedDailyPolicySha256"])&&int(a.firstRunDayIndex,transition.firstConditionalRunDayIndex+1,31)&&sha(a.previousPairedDailyPolicySha256)&&sha(d.standaloneNoT24ProtocolSha256)&&d.standaloneNoT24ProtocolSha256!==d.protocolSha256&&utc(a.effectiveUtc)>utc(d.validFromUtc)&&utc(a.effectiveUtc)<utc(d.validUntilUtc)&&s?.independentlyApprovedStandaloneProtocolSha256===d.standaloneNoT24ProtocolSha256&&t24ScopeKeys.every(k=>s[k]===d[k]),"T24_STANDALONE_PREDECESSOR");
  const prior=structuredClone(p);delete prior.conditionalLaterPermitReview.standaloneActivation;prior.conditionalLaterPermitReview.standaloneNoT24ProtocolSha256=null;delete prior.nativeLaterReview.conditionalLaterDayAppendPolicy.conditionalLaterPreScope.independentlyApprovedStandaloneProtocolSha256;
  need(hash(JSON.stringify(prior))===a.previousPairedDailyPolicySha256,"T24_STANDALONE_PREDECESSOR_PIN");standalone=a;
 }
 let conditionalTiming=null,conditionalTimingInvalid=false;
 try{conditionalTiming=bindConditionalReviewTiming(prospectiveConditionalReview,{manifestSha256:t.manifestSha256,rightsSha256:t.rightsSha256,protocolSha256:conditional?.protocolSha256,activePolicyCommitmentSha256:policySha256})}catch{conditionalTimingInvalid=true;}
 return {key,policySha256,conditional,transition,standalone,conditionalTiming,conditionalTimingInvalid,from,until,maxRetentionMs:v.maximumPrivateRetentionHours*3600000,frame:v.frameSha256,config:v.configSha256,version:sc.milestone+":"+sc.version+":"+sc.artifactHash,reviewer:v.laterReviewerFingerprintSha256,nativeContentReview:f.externalContentUseReviewSha256};
}
function matchesT24Policy(q,r,conditional){
 if(r.policySha256===q.policySha256)return true;
 if(q.standalone&&r.policySha256===q.standalone.previousPairedDailyPolicySha256&&(!conditional||r.runDayIndex>=q.transition.firstConditionalRunDayIndex)&&r.runDayIndex<q.standalone.firstRunDayIndex)return true;
 return !conditional&&q.transition&&r.policySha256===q.transition.previousDailyPolicySha256&&r.runDayIndex<q.transition.firstConditionalRunDayIndex;
}
async function inspectT24Registry(c,t,index,signed,q,row,now,sourceCache){
 const reg=json(row.payload_bytes,100,250000),wire=json(row.review_wire_bytes,100,4096),r=wire?.review,conditional=reg.schema==="v39.phase6.conditional-t24-private-registry.v1";
 const schema=conditional?"v39.phase6.conditional-t24-private-registry.v1":"v39.phase6.native-t24-private-registry.v1";
 const reviewSchema=conditional?"v39.phase6.conditional-t24-registry-ed25519.v1":"v39.phase6.native-t24-registry-ed25519.v1";
 const domain=conditional?"HKcode22/ReplitTranvr:PHASE6_T24_CONDITIONAL_PRE_REGISTRY":"HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY";
 need(Buffer.from(JSON.stringify(reg)).equals(row.payload_bytes)&&Buffer.from(JSON.stringify(wire)).equals(row.review_wire_bytes)&&exact(wire,["review","signatureBase64"])&&exact(r,["schema","audience","logicalPath","runDayIndex","shardIndex","registrySha256","reviewedCodeSha","manifestSha256","rightsSha256","releaseSha256","policySha256","reviewedAtUtc","validUntilUtc","retentionNotAfterUtc","reviewerFingerprintSha256",...(conditional?["conditionalT24Scope"]:[])])&&exact(reg,["schema","runDayIndex","shardIndex","reviewedCodeSha","manifestSha256","rightsSha256","releaseSha256","sourceRegistryPath","sourceRegistrySha256","sourceReviewEvidenceSha256","entries",...(conditional?["conditionalT24Scope","sourceExpiresAtUtc"]:[])]),"T24_REGISTRY_SHAPE");
 const route={runDayIndex:index.runDayIndex,shardIndex:r.shardIndex};
 const meta=packetMeta(row,t,route,"T24_PRE_DAY_REGISTRY",r.logicalPath,r.registrySha256,250000,now);
 need(t24RegPath.test(r.logicalPath)&&int(r.shardIndex,1,100000)&&r.runDayIndex===index.runDayIndex&&reg.runDayIndex===r.runDayIndex&&reg.shardIndex===r.shardIndex&&reg.schema===schema&&r.schema===reviewSchema&&r.audience===domain+"_ONLY"&&r.reviewerFingerprintSha256===q.reviewer&&matchesT24Policy(q,r,conditional)&&["reviewedCodeSha","manifestSha256","rightsSha256","releaseSha256"].every(k=>r[k]===reg[k]&&r[k]===t[k])&&row.external_review_sha256===hash(row.review_wire_bytes),"T24_REGISTRY_SCOPE");
 if(conditional)need(validT24Scope(q.conditional)&&isDeepStrictEqual(reg.conditionalT24Scope,q.conditional)&&isDeepStrictEqual(r.conditionalT24Scope,q.conditional),"T24_CONDITIONAL_SCOPE");
 const reviewAt=utc(r.reviewedAtUtc),valid=utc(r.validUntilUtc),expiry=utc(r.retentionNotAfterUtc);
 if(conditional)need(!q.conditionalTimingInvalid,"T24_CONDITIONAL_TIMING_PROFILE_INVALID");
 const reviewLead=conditional&&r.policySha256===q.policySha256?conditionalReviewFloorMs(q.conditionalTiming,{manifestSha256:t.manifestSha256,rightsSha256:t.rightsSha256,protocolSha256:q.conditional.protocolSha256,runDayIndex:r.runDayIndex,reviewedAtMs:reviewAt}):900000;
 need(reviewAt===meta.reviewed&&expiry===meta.expiry&&reviewAt>=q.from&&reviewAt<=now&&valid<=expiry&&expiry<=q.until&&expiry-reviewAt<=q.maxRetentionMs&&(!conditional||expiry<=utc(reg.sourceExpiresAtUtc)),"T24_REGISTRY_CLOCK");
 const sig=Buffer.from(wire.signatureBase64??"","base64");
 need(sig.length===64&&sig.toString("base64")===wire.signatureBase64&&verify(null,Buffer.from(domain+":v1\n"+JSON.stringify(r)),q.key,sig),"T24_REGISTRY_SIGNATURE");
 // A list is signed as valid until just after its last cutoff and stays stored much
 // longer. After that its work is finished, which is not a held list.
 if(now>=valid)return {finished:Array.isArray(reg.entries)?reg.entries.length:0};
 const source=index.entries.find(e=>e.lane==="SOURCE"&&e.filePath===reg.sourceRegistryPath&&e.fileSha256===reg.sourceRegistrySha256&&e.reviewEvidenceSha256===reg.sourceReviewEvidenceSha256);
 need(source&&sourceReg.test(source.filePath)&&Array.isArray(reg.entries)&&int(reg.entries.length,1,96),"T24_SOURCE_LINK");
 let src=sourceCache.get(source.filePath);
 if(!src){src=await readSourceRegistry(c,t,signed,source,now,true);sourceCache.set(source.filePath,src);}
 const ids=new Set(),paths=new Set(),digests=new Set(),members=[];
 for(const e of reg.entries){
  const cutoff=utc(e?.cutoffUtc);
  need(exact(e,["filePath","packetSha256","flightInstanceId","queryDigestSha256","selectedTNativeUtc","cutoffUtc"])&&t24PacketPath.test(e.filePath)&&sha(e.packetSha256)&&/^leg:[a-zA-Z0-9:|._-]{5,196}$/.test(e.flightInstanceId??"")&&(conditional?/^leg:g5a:[a-f0-9]{64}$/.test(e.flightInstanceId):!e.flightInstanceId.startsWith("leg:g5a:"))&&src.byQuery.has(e.queryDigestSha256)&&!ids.has(e.flightInstanceId)&&!paths.has(e.filePath)&&!digests.has(e.packetSha256)&&utc(e.selectedTNativeUtc)-cutoff===86400000&&cutoff>reviewAt+reviewLead&&cutoff<valid,"T24_REGISTRY_MEMBER");
  ids.add(e.flightInstanceId);paths.add(e.filePath);digests.add(e.packetSha256);
  members.push({entry:e,cutoff});
 }
 return {reg,r,route,meta,conditional,members,notAfter:Math.min(valid,expiry,signed.valid,signed.expiry,src.rm.expiry),wireDigest:row.external_review_sha256};
}
function verifyT24Packet(packet,e,q,t,conditional,scope){
 const p=packet?.prePermit,w=packet?.witnessReview;
 verifyT24WitnessReview(p,w);
 need(p&&w&&packet.reviewedCodeSha===t.reviewedCodeSha&&p.manifestSha256===t.manifestSha256&&p.expectedReviewedSourceRightsSha256===t.rightsSha256&&p.expectedReviewedReleaseSha256===t.releaseSha256&&p.horizon==="T-24h"&&p.flightInstanceId===e.flightInstanceId&&p.queryDigestSha256===e.queryDigestSha256&&p.selectedTNativeUtc===e.selectedTNativeUtc&&p.reviewedFrameSha256===q.frame&&p.reviewedConfigSha256===q.config&&p.selectedTConfig?.verifiedProviderNativeSchedule===true&&p.selectedTConfig.milestone+":"+p.selectedTConfig.version+":"+p.selectedTConfig.artifactHash===q.version&&w.expectedT24CutoffUtc===e.cutoffUtc&&sha(packet.reviewArtifactSha256)&&!p.reviewedStandaloneLaterNoT24&&!p.reviewedT24WitnessReceipt,"T24_PACKET_WITNESS_SCOPE");
 if(conditional){
  need(packet.schema==="v39.phase5.github-conditional-t24-pre-witness-reviewed.v1"&&packet.independentlyReviewedConditionalScheduleServiceAndSourceAttested===true&&p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"&&p.externalConditionalScheduleSourceAndUseReviewed===true&&p.requireProspectiveConditionalSourceMarker===true&&p.externalNativeTPhysicalLegAndSourceUseReviewed===undefined&&p.flightInstanceId==="leg:g5a:"+p.reviewedStableServiceKeySha256&&p.reviewedProtocolAmendmentSha256===q.conditional.protocolSha256&&packet.reviewedConditionalProtocolSha256===q.conditional.protocolSha256&&w.reviewedConditionalProtocolSha256===q.conditional.protocolSha256&&t24ScopeKeys.every(k=>scope.conditionalPreScope?.[k]===q.conditional[k])&&p.reviewedSupplementalFeatureBundle?.externalSourceAndContentsReviewReceiptSha256===q.conditional.externalContentUseReviewSha256,"T24_PACKET_CONDITIONAL");
 }else{
  need(packet.schema==="v39.phase5.github-native-t24-pre-witness-reviewed.v1"&&packet.independentNativeT24AndSourceReviewAttested===true&&(p.identityEvidenceTier===undefined||p.identityEvidenceTier==="PROVIDER_NATIVE_OPERATING_LEG")&&p.externalNativeTPhysicalLegAndSourceUseReviewed===true&&w.reviewedConditionalProtocolSha256===undefined&&p.reviewedSupplementalFeatureBundle?.externalSourceAndContentsReviewReceiptSha256===q.nativeContentReview,"T24_PACKET_NATIVE");
 }
}
async function readT24Roster(c,t,index,signed,selector,now){
 const q=selector.policy;
 need(now>=q.from&&now<q.until,"T24_POLICY_NOT_LIVE");
 await checkPreReviewTransport(c);
 const params=[index.runDayIndex,t.manifestSha256,new Date(now).toISOString()];
 const budget=one(await c.query("SELECT count(*)::int AS n,coalesce(sum(octet_length(payload_bytes)+octet_length(review_wire_bytes)),0)::bigint AS bytes FROM "+PACKET+" WHERE kind='T24_PRE_DAY_REGISTRY' AND run_day_index=$1 AND manifest_sha256=$2 AND retention_not_after_utc>$3::timestamptz",params));
 need(int(budget.n,0,1024)&&Number.isSafeInteger(Number(budget.bytes))&&Number(budget.bytes)>=0&&Number(budget.bytes)<=33554432,"T24_REGISTRY_BYTE_BOUND");
 const rows=await c.query(packetSql.replace("logical_path=$1 AND kind=$2","kind='T24_PRE_DAY_REGISTRY' AND run_day_index=$1 AND manifest_sha256=$2 AND retention_not_after_utc>$4::timestamptz ORDER BY shard_index LIMIT 1025"),[params[0],params[1],250000,params[2]]);
 need(Array.isArray(rows.rows)&&rows.rowCount===budget.n&&rows.rows.length===budget.n,"T24_REGISTRY_COUNT");
 const inspected=[],seen=new Set(),conflicts=new Set(),shards=new Set(),cache=new Map(),codes=new Set();let heldShards=0,elapsed=0;
 const empty=(extra={})=>({candidates:[],shardIndex:null,total:0,rejected:0,heldShards,conflictingMembers:conflicts.size,deferredShards:0,elapsed,...heldCodes(codes),...extra});
 for(const row of rows.rows){
  let item;
  try{item=await inspectT24Registry(c,t,index,signed,q,row,now,cache)}catch(e){if(typeof e?.message!=="string"||!e.message.startsWith("UV022_SIGNED_DAY_"))throw e;heldShards++;codes.add(heldShardCode(e));continue;}
  if(item.finished!==undefined){elapsed+=item.finished;continue;}
  need(!shards.has(item.route.shardIndex),"T24_DUPLICATE_SHARD");shards.add(item.route.shardIndex);
  for(const m of item.members){const id=m.entry.flightInstanceId;if(seen.has(id))conflicts.add(id);seen.add(id);}
  inspected.push(item);
 }
 const eligible=[];
 for(const item of inspected){
  const live=item.members.filter(m=>{
   if(now+2000>=Math.min(m.cutoff,item.notAfter)){elapsed++;return false;}
   return !conflicts.has(m.entry.flightInstanceId)&&(selector.selectionPurpose!=="PRE_EXECUTION"||m.cutoff-preExecutionWindowMs("T-24h",selector.executionProfile)<=now);
  });
  if(live.length&&(selector.shardIndex===undefined||item.route.shardIndex===selector.shardIndex))eligible.push({...item,live,deadline:Math.min(...live.map(m=>m.cutoff))});
 }
 eligible.sort((a,b)=>a.deadline-b.deadline||a.route.shardIndex-b.route.shardIndex);
 if(!eligible.length)return empty();
 // S205: the identical cross-wake starvation shape as the later-PRE shard
 // rotation (G14 P0-C, S203) - a fresh process always passed
 // afterShardIndex=undefined here too, which always resolved to eligible[0].
 // Reuse the same fix unchanged: it needs no T24-specific knowledge beyond
 // route.shardIndex, which this eligible array already carries.
 const item=selectNextEligibleShard(eligible,selector.afterShardIndex,now);
 selector.onSelectedShard?.(index.runDayIndex,item.route.shardIndex);
 const wanted=new Map(item.live.map(m=>[m.entry.filePath,m])),got=await c.query(rosterSql,[[...wanted.keys()],"T24_PRE_PACKET",200000]);
 need(Array.isArray(got.rows)&&got.rowCount===got.rows.length&&got.rows.length<=wanted.size,"T24_PACKET_COUNT");
 const candidates=[],hydrated=new Set();let rejected=0;
 for(const row of got.rows){
  need(wanted.has(row.logical_path)&&!hydrated.has(row.logical_path),"T24_FOREIGN_PACKET");hydrated.add(row.logical_path);
  const {entry:e,cutoff}=wanted.get(row.logical_path);
  try{
   const meta=packetMeta(row,t,item.route,"T24_PRE_PACKET",e.filePath,e.packetSha256,200000,now);
   need(row.external_review_sha256===item.wireDigest&&row.review_wire_bytes===null&&meta.reviewed===item.meta.reviewed&&meta.expiry===item.meta.expiry&&meta.committed<=item.meta.committed,"T24_PACKET_CUSTODY");
   const packet=json(row.payload_bytes,100,200000);verifyT24Packet(packet,e,q,t,item.conditional,selector.scope);need(packet.prePermit.runDayIndex===index.runDayIndex,"T24_PACKET_DAY");
   candidates.push({bytes:Buffer.from(row.payload_bytes),packetSha256:e.packetSha256,cutoff,notAfter:Math.min(item.notAfter,meta.expiry)});
  }catch{rejected++;}
 }
 rejected+=wanted.size-hydrated.size;
 return {...empty(),candidates,shardIndex:item.route.shardIndex,total:item.members.length,rejected,deferredShards:eligible.length-1};
}
export async function readProductionSignedT24Roster({t24Policy,...args}){
 return readT24WithCompiledPolicy(args,compileT24Policy(t24Policy,args.trust));
}
async function readT24WithCompiledPolicy({pool,trust,runDayIndex,scope,selectionPurpose="ENROLLMENT",shardIndex,afterShardIndex,prospectiveTiming,[selectedShardHint]:onSelectedShard},policy){
 need(["ENROLLMENT","PRE_EXECUTION"].includes(selectionPurpose)&&(shardIndex===undefined||int(shardIndex,1,100000))&&(afterShardIndex===undefined||int(afterShardIndex,1,100000))&&scope?.approvedCodeSha===trust?.reviewedCodeSha&&scope.manifestSha256===trust.manifestSha256&&scope.rightsSha256===trust.rightsSha256,"T24_SELECTOR_SCOPE");
 const result=await readSignedDay({pool,trust,runDayIndex},null,null,null,{policy,selectionPurpose,shardIndex,afterShardIndex,onSelectedShard,scope:structuredClone(scope),executionProfile:bindProspectiveExecutionProfile(prospectiveTiming,scope)});
 if(result.status!=="SIGNED_DAY_INDEX_VERIFIED_NO_GO")return result;
 const z=result.privateT24,at=utc(result.observedDbClockUtc),ready=z.candidates.filter(x=>at+2000<Math.min(x.cutoff,x.notAfter)).sort((a,b)=>a.cutoff-b.cutoff||a.packetSha256.localeCompare(b.packetSha256));
 const out={status:"SIGNED_T24_PRE_ROSTER_VERIFIED_NO_GO",runDayIndex,shardIndex:z.shardIndex,revision:result.revision,selected:ready.length,reviewed:z.total,rejected:z.rejected,heldShards:z.heldShards,deferredShards:z.deferredShards,conflictingMembers:z.conflictingMembers,...(z.heldShardCodes?{heldShardCodes:z.heldShardCodes}:{}),elapsedOrExpired:z.elapsed+z.candidates.length-ready.length,observedDbClockUtc:result.observedDbClockUtc,providerCalls:0,databaseWrites:0,paidGo:false};
 Object.defineProperty(out,"privateEntries",{get:()=>ready.map(e=>({bytes:Buffer.from(e.bytes),packetSha256:e.packetSha256,notAfter:e.notAfter})),enumerable:false});return Object.freeze(out);
}

 // One instance per independently scheduled lane. Only current digests
 // are retained across the read/consume handoff, never raw private bytes.
 // An exact explicit shard remains available for protected diagnostics.
 // The scheduled path uses the original reviewed 31-day policy and plans,
 // one real restricted clock, then one current signed day snapshot per wake.
 function compileLaterCalendar({policyBytes,policySha256,dayPlans},trust,offsets=laterOffsets){
  policyBytes=copyBoundedSourceBytes(policyBytes,35000);
  need(sha(policySha256)&&Buffer.isBuffer(policyBytes)&&hash(policyBytes)===policySha256,"CALENDAR_POLICY_PIN");
  const p=json(policyBytes,100,35000);
  need(p.schema==="v39.phase6.delegated-daily-source-review-policy.v1"&&p.delegatedDailyPacketProductionApproved===true&&p.approvedCodeSha===trust.reviewedCodeSha&&["manifestSha256","calendarSha256","releaseSha256","rightsSha256"].every(k=>p[k]===trust[k])&&Array.isArray(p.dayPlanSha256s)&&p.dayPlanSha256s.length===31&&new Set(p.dayPlanSha256s.map(d=>d?.sha256)).size===31&&Array.isArray(dayPlans)&&dayPlans.length===31,"CALENDAR_POLICY_SCOPE");
  const validFrom=utc(p.validFromUtc),validUntil=utc(p.validUntilUtc);need(validFrom<validUntil,"CALENDAR_POLICY_WINDOW");
  // A reviewed calendar binds each exact day plan. Do not execute an
  // accessor-backed array slot or decode caller-controlled Buffer methods
  // after checking the pin. Each plan is copied before both hash and parse.
  need(Object.getPrototypeOf(dayPlans)===Array.prototype&&Reflect.ownKeys(dayPlans).length===32,"CALENDAR_DAY_PIN");
  const windows=p.dayPlanSha256s.map((d,i)=>{
   const slot=Object.getOwnPropertyDescriptor(dayPlans,String(i));
   const day=i+1,bytes=slot?.enumerable&&Object.hasOwn(slot,"value")?copyBoundedSourceBytes(slot.value,500000):null;
   need(d?.runDayIndex===day&&sha(d.sha256)&&Buffer.isBuffer(bytes)&&hash(bytes)===d.sha256,"CALENDAR_DAY_PIN");
   const plan=json(bytes,100,500000);
   need(plan.schema==="v39.phase6.reviewed-future-day-source-plan.v1"&&plan.runDayIndex===day&&Array.isArray(plan.templates)&&int(plan.templates.length,12,384)&&plan.templates.every(t=>t?.runDayIndex===day&&["T-24h","T-6h","T-90m"].includes(t.horizon)),"CALENDAR_DAY_SCOPE");
   const children=plan.templates.filter(t=>Object.hasOwn(offsets,t.horizon)).map(t=>{
    const start=utc(t.scheduledRequestUtc),cutoff=utc(t.earliestPlannedCutoffUtc),end=utc(t.serviceWindowEndUtc)-offsets[t.horizon];
    need(start<cutoff&&cutoff<end,"CALENDAR_DAY_GEOMETRY");return {start,end};
   });
   need(children.length>0,"CALENDAR_DAY_EMPTY");return {day,children};
  });
  return {validFrom,validUntil,windows};
 }
 function activeLaterDays(calendar,now){
  need(now>=calendar.validFrom&&now<calendar.validUntil,"CALENDAR_NOT_LIVE");
  return calendar.windows.map(x=>({day:x.day,deadline:Math.min(...x.children.filter(w=>w.start<=now&&now<w.end).map(w=>w.end))})).filter(x=>Number.isFinite(x.deadline)).sort((a,b)=>a.deadline-b.deadline||a.day-b.day);
 }
 async function laterCalendarClock(pool,trust){
  const c=await pool.connect();let begun=false,rollback=false;
  try{
   begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
   const now=await readerClock(c,trust);rollback=true;await c.query("ROLLBACK");begun=false;return now;
  }finally{try{if(begun&&!rollback)await c.query("ROLLBACK")}finally{c.release(true)}}
 }
 export function createStoredProductionLaterPreInput(config){
  const {calendar,...rest}=config;
  return makeLaterPreInput(rest,calendar===undefined?null:compileLaterCalendar(calendar,rest.trust));
 }
 function makeLaterPreInput(config,calendar,readRoster=readProductionSignedLaterPreRoster,successStatus="SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO"){
  const {pool,maxActiveDays=31,isolateEnrollmentReadFailure=false,...plain}=config,stable=structuredClone(plain),automatic=calendar!==null;
  need(int(maxActiveDays,1,31),"LATER_ACTIVE_DAY_BOUND");
  need(!automatic||(stable.runDayIndex===undefined&&stable.shardIndex===undefined&&["ENROLLMENT","PRE_EXECUTION"].includes(stable.selectionPurpose)),"CALENDAR_INPUT_SCOPE");
  let allowed=new Map(),running=false,previousDay,lastSelection=null;const previousShards=new Map(),memberCursors=new Map();
  return Object.freeze({
   async readReviewedEntries({limit,signal,exhaustedDays=[]}){
    need(int(limit,1,384)&&typeof signal?.aborted==="boolean"&&!running&&Array.isArray(exhaustedDays)&&exhaustedDays.length<=2&&exhaustedDays.every(d=>int(d,1,31))&&(!exhaustedDays.length||automatic&&stable.selectionPurpose==="ENROLLMENT"),"LATER_INPUT_SCOPE");
    allowed.clear();lastSelection=null;if(signal.aborted)return [];
    running=true;
    try{
     let r,calendarDeadline=Infinity,activeDays=0,deferredDays=0;
     if(automatic){
      const now=await laterCalendarClock(pool,stable.trust),allDays=activeLaterDays(calendar,now),days=allDays.slice(0,maxActiveDays);
      activeDays=days.length;deferredDays=allDays.length-days.length;
      if(!days.length||signal.aborted){lastSelection=Object.freeze({status:signal.aborted?"LATER_SELECTION_STOPPED":"NO_ACTIVE_LATER_CALENDAR_DAY",activeDays:days.length});return [];}
      // A bounded enrollment wake can finish one day's available shards
      // before the other. Do not spend another of its four reads revisiting
      // that positively observed empty/held/exhausted day.
      const remaining=days.filter(x=>!exhaustedDays.includes(x.day));
      if(!remaining.length){lastSelection=Object.freeze({status:"ENROLLMENT_SELECTED_DAYS_EXHAUSTED",activeDays:0,deferredDays});return [];}
      const prior=remaining.findIndex(x=>x.day===previousDay),day=remaining[(prior+1)%remaining.length].day;
      // A failed restricted roster read cannot certify this day. Rotate
      // read-only PRE execution separately from the enrollment policy,
      // which retries an unobserved day before advancing.
      let selectedShard=null;
      const onSelectedShard=(selectedDay,shard)=>{
       if(selectedDay===day&&int(shard,1,100000))selectedShard=shard;
      };
      try{r=await readRoster({pool,...stable,runDayIndex:day,afterShardIndex:previousShards.get(day),[selectedShardHint]:onSelectedShard});}
      catch(error){
       // PRE and the bounded multi-day PREPARE owner can preserve a
       // selected-day hold and continue independent work. The original
       // single-page enrollment reader retains its retry-before-rotation
       // contract. A shared clock failure before selection stays unscoped.
       if(!signal.aborted&&(stable.selectionPurpose==="PRE_EXECUTION"||isolateEnrollmentReadFailure)){
        previousDay=day;
        // A selected shard whose packet hydration failed must yield to
        // independently eligible shards on this same day. This is only a
        // read cursor: the failed shard is revisited after rotation and no
        // claim, publication or other mutation is retried.
        if(selectedShard!==null)previousShards.set(day,selectedShard);
        lastSelection=Object.freeze({status:"LATER_DAY_READ_UNAVAILABLE",runDayIndex:day,
         shardIndex:selectedShard,...(selectedShard===null?{}:{heldShards:1}),
         activeDays,deferredDays,unavailableDays:1,heldDomains:Object.freeze(["LATER_DAY"])});
       }
       throw error;
      }
      if(r.status===successStatus){
       const at=utc(r.observedDbClockUtc);
       need(at>=now&&activeLaterDays(calendar,at).some(x=>x.day===day),"CALENDAR_READ_CLOCK");
       calendarDeadline=calendar.validUntil;
      }
      if(signal.aborted)return [];
      previousDay=day;
      if(r.shardIndex!==null&&r.shardIndex!==undefined)previousShards.set(day,r.shardIndex);
     }else r=await readRoster({pool,...stable});
     // Never expose private paths or packet digests in worker reporting.
     lastSelection=Object.freeze({status:r.status,runDayIndex:r.runDayIndex,shardIndex:r.shardIndex??null,activeDays,deferredDays,selected:r.selected??0,rejected:r.rejected??0,heldShards:r.heldShards??0,deferredShards:r.deferredShards??0,conflictingMembers:r.conflictingMembers??0,...(r.heldShardCodes?{heldShardCodes:r.heldShardCodes}:{}),elapsedOrExpired:r.elapsedOrExpired??0});
     need(r.status===successStatus&&int(r.selected,0,96),"LATER_ROSTER_UNAVAILABLE_OR_TOO_LARGE");
     need(!automatic||r.selected>0||r.heldShards===0&&r.conflictingMembers===0,"LATER_ROSTER_HELD");
     if(signal.aborted)return [];
     const live=r.privateEntries.filter(e=>utc(r.observedDbClockUtc)+2000<Math.min(e.notAfter,calendarDeadline));
     // A smaller operational limit is a bounded page, not a veto on a
     // valid signed shard. Rotate only within the exact hydrated roster;
     // remember a digest cursor, never its private packet bytes.
     const key=String(r.runDayIndex)+":"+String(r.shardIndex),prior=live.findIndex(e=>e.packetSha256===memberCursors.get(key));
     const start=live.length>limit?(prior+1)%live.length:0;
     const entries=live.length>limit?Array.from({length:limit},(_,i)=>live[(start+i)%live.length]):live;
     if(entries.length&&live.length>limit){
      memberCursors.delete(key);memberCursors.set(key,entries.at(-1).packetSha256);
      if(memberCursors.size>128)memberCursors.delete(memberCursors.keys().next().value);
     }else memberCursors.delete(key);
     lastSelection=Object.freeze({...lastSelection,selected:entries.length,deferredMembers:live.length-entries.length});
     allowed=new Map(entries.map(e=>[e.packetSha256,Math.min(e.notAfter,calendarDeadline)]));
     return entries.map(({bytes,packetSha256})=>({bytes,packetSha256}));
    }finally{running=false;}
   },
   selectionSummary(){return lastSelection;},
   async authenticatePacket({bytes,packetSha256,scope}){
    const until=allowed.get(packetSha256);
    return !running&&Number.isSafeInteger(until)&&isDeepStrictEqual(scope,stable.scope)&&Buffer.isBuffer(bytes)&&hash(bytes)===packetSha256?{authenticated:true,validUntilMs:until}:false;
   }
  });
 }

 // Native current enrollment has the existing two-day, four-shard,
 // 384-member bound. A short-lived scheduled process must not reset to
 // the same first 96 members on every invocation. Each page uses the
 // existing signed reader and stores only its exact ephemeral authority.
 export function createStoredProductionEnrollmentInput(config){
  const {calendar,...rest}=config;
  return makeEnrollmentInput(rest,compileLaterCalendar(calendar,rest.trust));
 }
 // Verification seam (S197): the exact later-PRE reader with an injected roster,
// so page-coverage behavior is tested without a database.
export {makeLaterPreInput as createLaterPreInputForVerification};
function makeEnrollmentInput({scope,...rest},compiled){
  const stableScope=structuredClone(scope);
  const reader=makeLaterPreInput({...rest,scope:stableScope,selectionPurpose:"ENROLLMENT",maxActiveDays:2,isolateEnrollmentReadFailure:true},compiled);
  let allowed=new Map(),running=false,last=null;
  return Object.freeze({
   async readReviewedEntries({limit,signal}){
    need(int(limit,1,384)&&typeof signal?.aborted==="boolean"&&!running,"ENROLLMENT_INPUT_SCOPE");
    allowed.clear();last=null;if(signal.aborted)return [];
    running=true;
    try{
     const entries=new Map(),pages=new Set(),shards=new Set(),days=new Set(),heldDays=new Set(),dayCounts=new Map(),exhausted=new Set();
     let successful=0,rejected=0,elapsedOrExpired=0,deferredDays=0,lastPage=null,readFailed=false,rosterReconciliationCodes="";
     for(let i=0;i<4&&entries.size<limit&&!signal.aborted;i++){
      let selected,failed=false;
      try{selected=await reader.readReviewedEntries({limit:Math.min(96,limit-entries.size),signal,exhaustedDays:[...exhausted]});}
      catch{failed=true;selected=[];}
      if(signal.aborted)break;
      const page=reader.selectionSummary();
      // A checkout failure has no observed page and must not be mistaken
      // for a signed empty roster. Leave it for the next ordinary wake.
      if(!page){readFailed=true;rosterReconciliationCodes=mergeRosterReconciliationCodes(rosterReconciliationCodes,{status:"LATER_DAY_READ_UNAVAILABLE"});break;}
      rosterReconciliationCodes=mergeRosterReconciliationCodes(rosterReconciliationCodes,page);
      lastPage=page;
      if(page.activeDays===0){if(!failed)successful++;else readFailed=true;break;}
      const key=String(page.runDayIndex)+":"+String(page.shardIndex);
      deferredDays=Math.max(deferredDays,page.deferredDays??0);
      // A repeated unavailable/empty day is not a reason to skip the next
      // independent shard on the other day. Spend no more than four reads.
      if(pages.has(key)){exhausted.add(page.runDayIndex);if(exhausted.size>=page.activeDays)break;continue;}
      pages.add(key);days.add(page.runDayIndex);
      if(page.shardIndex!==null)shards.add(key);
      if(failed)heldDays.add(page.runDayIndex);else successful++;
      rejected+=page.rejected??0;elapsedOrExpired+=page.elapsedOrExpired??0;
      // Whole-day registry conflict/hold counts are not additive across
      // repeated shard reads. Keep the highest observed count per day.
      const prior=dayCounts.get(page.runDayIndex)??{heldShards:0,conflictingMembers:0,eligibleShards:0,observedShards:0};
      dayCounts.set(page.runDayIndex,{heldShards:Math.max(prior.heldShards,page.heldShards??0),conflictingMembers:Math.max(prior.conflictingMembers,page.conflictingMembers??0),eligibleShards:Math.max(prior.eligibleShards,(page.deferredShards??0)+Number(page.shardIndex!==null)),observedShards:prior.observedShards+Number(page.shardIndex!==null)});
      for(const e of selected){
       const a=await reader.authenticatePacket({...e,scope:stableScope});
       need(a?.authenticated===true&&Number.isSafeInteger(a.validUntilMs),"ENROLLMENT_PAGE_AUTHORITY");
       const previous=allowed.get(e.packetSha256);
       if(previous===undefined)entries.set(e.packetSha256,e);
       allowed.set(e.packetSha256,previous===undefined?a.validUntilMs:Math.min(previous,a.validUntilMs));
      }
      const count=dayCounts.get(page.runDayIndex);
      // A known missing/held day or all its distinct signed shards have
      // been observed. Preserve its hold counters; spend remaining reads
      // on the independent active day. Next wake starts a fresh census.
      if(failed||count.observedShards>=count.eligibleShards)exhausted.add(page.runDayIndex);
      if(exhausted.size>=page.activeDays)break;
     }
     if(signal.aborted){allowed.clear();return [];}
     const counts=[...dayCounts.values()];
     last=Object.freeze({...lastPage,status:successful?"BOUNDED_SIGNED_ENROLLMENT_SELECTION":"BOUNDED_SIGNED_ENROLLMENT_HELD",rosterReconciliationCodes,selected:entries.size,selectedDays:days.size,selectedShards:shards.size,unavailableDays:heldDays.size,deferredDays,rejected,elapsedOrExpired,heldShards:counts.reduce((n,v)=>n+v.heldShards,0),conflictingMembers:counts.reduce((n,v)=>n+v.conflictingMembers,0),deferredShards:counts.reduce((n,v)=>n+Math.max(0,v.eligibleShards-v.observedShards),0),heldDomains:Object.freeze([...(heldDays.size?["LATER_DAY"]:[]),...(readFailed?["LATER_READ"]:[])])});
     need(successful>0,"ENROLLMENT_PAGES_UNAVAILABLE");
     return [...entries.values()];
    }finally{running=false;}
   },
   selectionSummary(){return last;},
   async authenticatePacket({bytes,packetSha256,scope}){
    const until=allowed.get(packetSha256);
    return !running&&Number.isSafeInteger(until)&&isDeepStrictEqual(scope,stableScope)&&Buffer.isBuffer(bytes)&&hash(bytes)===packetSha256?{authenticated:true,validUntilMs:until}:false;
   }
  });
 }

 // The same current roster input can select native/conditional T24
 // registries under the exact original calendar and signed policy. This
 // provides authenticated input only; the distinct V0081 witness writer
 // is not yet commissioned by this function.
 export function createStoredProductionT24PreInput(config){
  const {calendar,t24Policy,...rest}=config;
  // Compile the immutable reviewed policy once, not on every wake.
  const policy=compileT24Policy(t24Policy,rest.trust);
  const compiled=calendar===undefined?null:compileLaterCalendar(calendar,rest.trust,{"T-24h":86400000});
  return makeLaterPreInput(rest,compiled,args=>readT24WithCompiledPolicy(args,policy),"SIGNED_T24_PRE_ROSTER_VERIFIED_NO_GO");
 }

 // Share the existing bounded PREPARE/PRE wakes across the two reviewed
 // domains. Rotate the first choice; an empty or held domain cannot veto
 // the other. Only the currently selected input authenticates that batch.
 function combinePreInputs(later,t24){
  if(!t24)return later;
  const inputs=[["LATER",later],["T24",t24]];
  let next=0,current=null,running=false,last=null;
  return Object.freeze({
   async readReviewedEntries(opts){
    need(!running,"PRE_DOMAIN_INPUT_OVERLAP");running=true;current=null;last=null;
    const first=next;next=(next+1)%inputs.length;const held=[];let available=0,rosterReconciliationCodes="";
    const counts={rejected:0,heldShards:0,conflictingMembers:0,elapsedOrExpired:0,deferredShards:0,deferredMembers:0,unavailableDays:0,deferredDays:0};
    const observe=reader=>{const v=reader.selectionSummary();rosterReconciliationCodes=mergeRosterReconciliationCodes(rosterReconciliationCodes,v??{status:"LATER_DAY_READ_UNAVAILABLE"});for(const k of Object.keys(counts))if(Number.isSafeInteger(v?.[k])&&v[k]>=0)counts[k]+=v[k]};
    try{
     for(let i=0;i<inputs.length&&!opts.signal.aborted;i++){
      const [domain,reader]=inputs[(first+i)%inputs.length];
      let entries;try{entries=await reader.readReviewedEntries(opts);available++;}catch{observe(reader);held.push(domain);continue;}
      observe(reader);
      if(reader.selectionSummary()?.heldDomains?.length)held.push(domain);
      if(entries.length){
       current=reader;last=Object.freeze({...reader.selectionSummary(),...counts,rosterReconciliationCodes,selectedDomain:domain,heldDomains:Object.freeze([...held])});return entries;
      }
     }
     last=Object.freeze({status:available?"NO_REVIEWED_PRE_DOMAIN_WORK":"PRE_DOMAINS_UNAVAILABLE",selectedDomain:null,heldDomains:Object.freeze([...held]),selected:0,...counts,rosterReconciliationCodes});
     need(available>0||opts.signal.aborted,"PRE_DOMAINS_UNAVAILABLE");return [];
    }finally{running=false;}
   },
   selectionSummary(){return last;},
   async authenticatePacket(packet){return !running&&current?current.authenticatePacket(packet):false;}
  });
 }

 // Actual PREPARE and PRE lane composition for the existing
 // independent collector supervisor. No caller-supplied list of scientific
 // packets, no duplicate worker loop and no paid/provider credential.
 // Protected startup must still supply the genuine restricted pools,
 // reviewed trust, signed calendar, field policy and current admission.
 export function createProductionLaterPreLanes({readerPool,preparePool,prePool,sourcePool,fragmentReader,fragmentReaderLogin,trust,scope,calendar,fieldProofTrust,sourceReadTrust,assertEnrollmentCommissioned,assertPreCommissioned,livePreAdmission,signal,prepareIntervalMs,preIntervalMs,owner,claimLimit,leaseSeconds,t24ReviewerPublicKeyPem,witnessPool,assertWitnessCommissioned,fieldProofArchive,readReviewedSupplemental,reviewedSupplementalSources,prospectiveTiming,prospectiveConditionalReview},selected=["PREPARE","PRE"]){
  need(Array.isArray(selected)&&selected.length>0&&selected.length<=2&&new Set(selected).size===selected.length&&selected.every(x=>["PREPARE","PRE"].includes(x)),"LATER_LANE_SELECTION");
  const enrollment=selected.includes("PREPARE"),preservation=selected.includes("PRE");
  const pools=[readerPool,...(enrollment?[preparePool]:[]),...(preservation?[prePool,sourcePool,fragmentReader]:[])];
  need(pools.every(p=>typeof p?.connect==="function")&&new Set(pools).size===pools.length&&typeof signal?.aborted==="boolean","LATER_LANE_SCOPE");
  if(enrollment)need(int(prepareIntervalMs,1,2147483647)&&typeof assertEnrollmentCommissioned==="function","LATER_LANE_SCOPE");
  if(preservation)need(int(preIntervalMs,1,2147483647)&&typeof owner==="string"&&/^[A-Za-z0-9_.:-]{5,96}$/.test(owner)&&int(claimLimit,1,2)&&int(leaseSeconds,30,120)&&typeof assertPreCommissioned==="function"&&typeof livePreAdmission==="function","LATER_LANE_SCOPE");
  need(scope?.approvedCodeSha===trust?.reviewedCodeSha&&scope.manifestSha256===trust.manifestSha256&&scope.rightsSha256===trust.rightsSha256,"LATER_LANE_TRUST");
  if(preservation)need(sourceReadTrust?.manifestSha256===scope.manifestSha256&&sourceReadTrust.rightsSha256===scope.rightsSha256&&fieldProofTrust?.policy?.review?.manifestSha256===scope.manifestSha256&&fieldProofTrust.policy.review.rightsSha256===scope.rightsSha256,"LATER_LANE_TRUST");
  publicDayKey(trust);
  const compiled=compileLaterCalendar(calendar,trust);
  // The optional T24 reader uses exactly the SAME pinned daily policy.
  // No new calendar, queue, independent scheduler or signing authority.
  let t24Compiled=null,t24Review=null,t24Configuration="T24_NOT_CONFIGURED";
  const witnessConfigured=typeof witnessPool?.connect==="function"&&!pools.includes(witnessPool)&&typeof assertWitnessCommissioned==="function";
  if(t24ReviewerPublicKeyPem!==undefined){
   t24Configuration="T24_CONFIGURATION_HELD";
   try{
    t24Review=compileT24Policy({policyBytes:calendar.policyBytes,policySha256:calendar.policySha256,reviewerPublicKeyPem:t24ReviewerPublicKeyPem,prospectiveConditionalReview},trust);
    t24Compiled=compileLaterCalendar(calendar,trust,{"T-24h":86400000});t24Configuration="T24_CONFIGURED";
   }catch{t24Review=null;t24Compiled=null;}
  }
  // Enrollment consumes immutable reviewed permits and does not write a
  // witness. Only T24 execution requires the distinct commissioned writer.
  // A missing witness actor must not strand the earlier READY task.
  const t24Execution=!!t24Review&&witnessConfigured;
  const input=purpose=>{
   const c={pool:readerPool,trust,scope,selectionPurpose:purpose,...(purpose==="PRE_EXECUTION"?{prospectiveTiming}: {})};
   const t24Enabled=!!t24Review&&(purpose==="ENROLLMENT"||t24Execution);
   const later=purpose==="ENROLLMENT"?makeEnrollmentInput(c,compiled):makeLaterPreInput(c,compiled),t24=t24Enabled?makeLaterPreInput(c,t24Compiled,args=>readT24WithCompiledPolicy(args,t24Review),"SIGNED_T24_PRE_ROSTER_VERIFIED_NO_GO"):null;
   return combinePreInputs(later,t24);
  };
  // Separate ephemeral roster authority and selection cursors for each
  // lane. Only immutable reviewed calendar metadata is shared.
  const lane=(tick,intervalMs,reader,execution=false)=>Object.freeze({intervalMs,tick:async()=>{
   const result=await tick();
   const selection=reader.selectionSummary();
   // The signed transport and the queue have different denominators.
   // Keep both; a rejected/held peer must not invalidate a valid commit,
   // but cannot disappear when the selected batch itself is clean.
   const counts={};
   for(const [key,name] of [["rejected","rosterRejected"],["heldShards","rosterHeldShards"],["conflictingMembers","rosterConflictingMembers"],["elapsedOrExpired","rosterElapsedOrExpired"],["deferredShards","rosterDeferredShards"],["deferredMembers","rosterDeferredMembers"],["unavailableDays","rosterUnavailableDays"],["deferredDays","rosterDeferredDays"],["selectedDays","rosterSelectedDays"],["selectedShards","rosterSelectedShards"]]){
    if(Number.isSafeInteger(selection?.[key])&&selection[key]>=0)counts[name]=selection[key];
   }
   if(Array.isArray(selection?.heldDomains))counts.rosterHeldDomains=selection.heldDomains.length;
   const held=counts.rosterRejected>0||counts.rosterHeldShards>0||counts.rosterConflictingMembers>0||counts.rosterHeldDomains>0||counts.rosterUnavailableDays>0;
   const status=held&&["NO_DUE_WORK","PRE_TICK_COMPLETE","ENROLLMENT_TICK_COMPLETE","PRE_STOPPED","ENROLLMENT_STOPPED"].includes(result.status)?
    (execution?"PRE_ROSTER_PARTIAL_RECONCILIATION_REQUIRED":"ENROLLMENT_ROSTER_PARTIAL_RECONCILIATION_REQUIRED"):result.status;
   const rosterReconciliationCodes=mergeRosterReconciliationCodes("",selection);
   return {...result,...counts,status,...(rosterReconciliationCodes?{rosterReconciliationCodes}:{}),t24Configuration:execution&&t24Review&&!t24Execution?"T24_WITNESS_CONFIGURATION_HELD":t24Configuration,selection:signal.aborted?null:selection};
  }});
  const lanes={};
  if(enrollment){
   const enroll=input("ENROLLMENT");
   const prepareTick=createProductionEnrollmentTick({pool:preparePool,readReviewedEntries:enroll.readReviewedEntries,authenticatePacket:enroll.authenticatePacket,scope,assertCommissioned:assertEnrollmentCommissioned,limit:384,signal});
   lanes.PREPARE=lane(prepareTick,prepareIntervalMs,enroll);
  }
  if(preservation){
   const pre=input("PRE_EXECUTION");
   let readFieldProofBatch,proofArchiveConfiguration="PRE_PROOF_ARCHIVE_NOT_CONFIGURED";
   if(fieldProofArchive!==undefined){
    try{
     readFieldProofBatch=createProductionPreProofBatchReader({...fieldProofArchive,pool:readerPool,trust,policy:fieldProofTrust.policy,policySha256:fieldProofTrust.policySha256,proofReviewerPublicKeyPem:fieldProofTrust.reviewerPublicKeyPem,proofReviewerFingerprintSha256:fieldProofTrust.reviewerFingerprintSha256});
     proofArchiveConfiguration="PRE_PROOF_ARCHIVE_CONFIGURED";
    }catch{proofArchiveConfiguration="PRE_PROOF_ARCHIVE_CONFIGURATION_HELD";}
   }
   let reviewedSupplemental;
   try{reviewedSupplemental=bindReviewedPreSupplementalConnection({readReviewedSupplemental,reviewedSupplementalSources})}catch{/* Optional reader configuration must not disable base PRE. */}
   const queue=createProductionPreQueue({pool:prePool,fragmentReader,fragmentReaderLogin,scope,authenticatePacket:pre.authenticatePacket,assertCommissioned:assertPreCommissioned,liveAdmission:livePreAdmission,signal,fieldProofTrust,sourcePool,sourceReadTrust,witnessPool:t24Execution?witnessPool:undefined,assertWitnessCommissioned:t24Execution?assertWitnessCommissioned:undefined,readFieldProofBatch,readReviewedSupplemental:reviewedSupplemental,prospectiveTiming});
   // One existing bounded wake now rotates through up to three authenticated
   // signed roster pages. This gives an independent T-6h, T-90m and,
   // when its separate witness is commissioned, T-24h a fair chance
   // without an extra GitHub job, PRE writer, scheduler or paid SOURCE.
   // Preserve evidence of a held roster domain from EACH scanned page.
   // Last-page-only reporting would hide an earlier T24/T6/T90 hold once
   // the next independent domain successfully emitted a signed packet.
   const summaries=[];
   const scanned=Object.freeze({
    readReviewedEntries:async options=>{
     try{return await pre.readReviewedEntries(options)}
     finally{
      const s=pre.selectionSummary();
      if(s)summaries.push(s);
     }
    },
    selectionSummary:()=>{
     const latest=summaries.at(-1);
     if(!latest)return null;
     const dimensions=["rejected","heldShards","conflictingMembers","elapsedOrExpired",
      "deferredShards","deferredMembers","unavailableDays","deferredDays",
      "selectedDays","selectedShards"];
     const merged={...latest,rosterReconciliationCodes:summaries.reduce(mergeRosterReconciliationCodes,"")};
     // Counts on a source shard can recur on successive pages. Report
     // the greatest observed bound, never a fake distinct-member sum.
     for(const k of dimensions)merged[k]=Math.max(0,...summaries.map(s=>
      Number.isSafeInteger(s[k])&&s[k]>=0?s[k]:0));
     merged.heldDomains=Object.freeze([...new Set(summaries.flatMap(s=>
      Array.isArray(s.heldDomains)?s.heldDomains:[]))]);
     return Object.freeze(merged);
    }
   });
   const preTick=createProductionPreTick({queue,readReviewedEntries:scanned.readReviewedEntries,owner,allowedHorizons:t24Execution?["T-24h","T-6h","T-90m"]:["T-6h","T-90m"],limit:claimLimit,leaseSeconds,signal,pagesPerWake:3});
   lanes.PRE=lane(async()=>{
    summaries.length=0;
    return {...await preTick(),proofArchiveConfiguration};
   },preIntervalMs,scanned,true);
  }
  return Object.freeze(lanes);
 }

// Backward-compatible existing entrypoint, with optional T24 support.
export const createProductionPreLanes=createProductionLaterPreLanes;

// One actual automatic SOURCE lane for the existing supervisor. The
// schedule is the installed allowed-query table, and the signed current
// day supplies exact child authority. No additional scheduling service.
// Protected runtime must supply the existing credentials, role admission,
// budget/STOP/retention checks and durable outcome writer.
// Bounded nonpaid selection cursor. A page containing only durably
// prearmed future originals must yield to independently due pages, without
// turning prearm into an observed paid GET or replaying an uncertain write.
export function advanceProductionSourceScanCursor({resultStatus,pageEnd,previousCursor,previousUnavailableRetry,unavailableDays}){
 const complete=["COLLECTION_TICK_COMPLETE","COLLECTION_TICK_PARTIAL_ADMISSION_HOLD","SOURCE_WAITING_FOR_PACING","NO_DUE_WORK"];
 if(!complete.includes(resultStatus))return Object.freeze({afterQueryDigest:previousCursor,unverifiedPageRetried:previousUnavailableRetry,advanced:false});
 if(unavailableDays>0&&pageEnd!==null&&previousUnavailableRetry!==pageEnd)
  return Object.freeze({afterQueryDigest:previousCursor,unverifiedPageRetried:pageEnd,advanced:false});
 return Object.freeze({afterQueryDigest:pageEnd,unverifiedPageRetried:null,advanced:true});
}

// A one-shot protected SOURCE owner loses its in-memory scan cursor
// between GitHub invocations. A single SOURCE.tick() can therefore scan
// up to three pages ONLY when each preceding full page has already
// completed independently verified V0080 prearms with no physical GET.
// A paid, held or unverified page always ends this wake. No extra paid
// page is admitted: at most the final page can dispatch originals.
export async function runBoundedProductionSourcePacingPages({pageTick,pagesPerWake,limit,signal}){
 need(typeof pageTick==="function"&&int(pagesPerWake,1,3)&&int(limit,1,96)&&
  typeof signal?.aborted==="boolean","SOURCE_PAGING_SCOPE");
 if(signal.aborted)return Object.freeze({status:"COLLECTION_STOPPED",selected:0,processed:0,outcomes:{}});
 if(pagesPerWake===1)return pageTick();
 const receipts=[];
 for(let i=0;i<pagesPerWake&&!signal.aborted;i++){
  const r=await pageTick();receipts.push(r);
  if(!(r?.status==="SOURCE_WAITING_FOR_PACING"&&r.sourcePageContinues===true&&
   r.selected===limit&&r.processed===limit&&r.pacingDeferred===limit&&
   r.waitingForPacing===limit&&
   r.outcomes?.SOURCE_PREARMED_WAITING_FOR_PACING===limit&&
   Object.keys(r.outcomes).length===1&&
   r.authenticated===limit&&r.dueCandidates===limit&&
   ["unverified","unavailableDays","heldShards","conflicts","rejectedMembers",
    "invalidPacing","readyToDispatch","unacknowledgedOutcomes"].every(k=>r[k]===0)&&
   !Object.keys(r.non200HttpStatusCounts??{}).length))break;
 }
 if(receipts.length===0)return Object.freeze({status:"COLLECTION_STOPPED",selected:0,processed:0,outcomes:{}});
 if(receipts.length===1)return receipts[0];
 const last=receipts.at(-1),summed={},outcomes=Object.create(null),
  non200HttpStatusCounts=Object.create(null);
 for(const k of ["selected","processed","dueCandidates","authenticated",
  "unverified","unavailableDays","heldShards","conflicts","rejectedMembers",
  "readyToDispatch","waitingForPacing","invalidPacing","pacingDeferred",
  "unacknowledgedOutcomes"])
  summed[k]=receipts.reduce((n,r)=>n+(Number.isSafeInteger(r[k])&&r[k]>=0?r[k]:0),0);
 for(const r of receipts){
  for(const [k,v] of Object.entries(r.outcomes??{}))
   if(/^[A-Z][A-Z0-9_]{0,95}$/.test(k)&&Number.isSafeInteger(v)&&v>=0)
    outcomes[k]=(outcomes[k]??0)+v;
  for(const [k,v] of Object.entries(r.non200HttpStatusCounts??{}))
   if(/^[1-5][0-9]{2}$/.test(k)&&k!=="200"&&Number.isSafeInteger(v)&&v>=0)
    non200HttpStatusCounts[k]=(non200HttpStatusCounts[k]??0)+v;
 }
 const hints=receipts.map(r=>r.nextWakeMs).filter(n=>Number.isSafeInteger(n)&&n>0);
 const status=last.status==="SOURCE_SCAN_PAGE_EXHAUSTED"&&
  receipts.slice(0,-1).every(r=>r.status==="SOURCE_WAITING_FOR_PACING")?
  "SOURCE_WAITING_FOR_PACING":last.status;
 return Object.freeze({...last,...summed,outcomes,non200HttpStatusCounts,
  status,pagesScanned:receipts.length,
  ...(hints.length?{nextWakeMs:Math.min(...hints)}:{})});
}

export function createProductionSourceLane({readerPool,sourcePool,trust,scope,runtime,signal,intervalMs,limit,parallelism,prearmLeadSeconds,pagesPerWake=1,pausedHorizons}){
 need(typeof readerPool?.connect==="function"&&typeof sourcePool?.connect==="function"&&readerPool!==sourcePool&&typeof signal?.aborted==="boolean"&&int(intervalMs,1,2147483647)&&int(limit,1,96)&&int(parallelism,1,limit)&&int(prearmLeadSeconds,0,7200)&&int(pagesPerWake,1,3)&&scope&&sha(scope.providerContractSha256)&&typeof scope.githubRunId==="string"&&/^[0-9]{5,25}$/.test(scope.githubRunId)&&scope.githubRunId!=="00000"&&runtime&&typeof runtime.credential==="string"&&runtime.credential.length>0&&[5,15].includes(runtime.pacingHeadroomSeconds)&&["assertCommissioned","prearmAdmission","liveAdmission","recordOutcomeOnce"].every(k=>typeof runtime[k]==="function"),"SOURCE_LANE_SCOPE");
 const t=structuredClone(trust),s=structuredClone(scope),config=Object.freeze({...runtime,pool:sourcePool,signal});publicDayKey(t);
 let active=false,afterQueryDigest=null,unverifiedPageRetried=null;
 const onePage=async()=>{
  need(!active,"SOURCE_TICK_OVERLAP");active=true;
  const scanningAfter=afterQueryDigest;
  let dueCandidates=0,unavailableDays=0,heldShards=0,conflicts=0,rejectedMembers=0,authenticated=0,waitingForPacing=0,invalidPacing=0,readyToDispatch=0,nextTargetMs=null,observedMs=null,observedMono=null,pageEnd=null;
  try{
   if(signal.aborted)return {status:"COLLECTION_STOPPED",selected:0,processed:0,outcomes:{},dueCandidates:0};
   const port={
    async readDueOriginals(bound){
     const due=await readProductionDueSourceCandidates({pausedHorizons,pool:sourcePool,manifestSha256:t.manifestSha256,rightsSha256:t.rightsSha256,releaseSha256:t.releaseSha256,providerContractSha256:s.providerContractSha256,githubRunId:s.githubRunId,prearmLeadSeconds,limit:bound,afterQueryDigest:scanningAfter});
     dueCandidates=due.selected;
     // The read-only selection may finish after shutdown. Do not fan out
     // new archive transactions for work that can no longer dispatch.
     if(signal.aborted)return [];
     const byDay=new Map();
     for(const x of due.privateCandidates){if(!byDay.has(x.runDayIndex))byDay.set(x.runDayIndex,[]);byDay.get(x.runDayIndex).push(x);}
     const all=await Promise.allSettled([...byDay].map(([runDayIndex,candidates])=>readProductionSignedSourceBatch({pool:readerPool,trust:t,runDayIndex,scope:s,candidates})));
     const pages=reconcileAuthenticatedSourcePages(all,due.observedDbClockUtc);
     const {verified}=pages;
     observedMs=pages.observedMs;unavailableDays=pages.unavailableDays;
     heldShards=pages.heldShards;conflicts=pages.conflicts;rejectedMembers=pages.rejectedMembers;
     const ordered=due.privateCandidates.flatMap(x=>{
      const child=verified.get(x.queryDigestSha256);return child?[{...child,state:x.state}]:[];
     });authenticated=ordered.length;
     observedMono=performance.now();
     const plan=planProductionSourceWake(ordered,observedMs,config.pacingHeadroomSeconds,pagesPerWake>1);
     waitingForPacing=plan.waiting;invalidPacing=plan.invalidPacing;readyToDispatch=plan.ready;nextTargetMs=plan.nextTargetMs;
     // Preserve the final key, including known held members. Advance only
     // after a completed scan, never on an uncertain paid outcome.
     pageEnd=dueCandidates===bound?due.privateCandidates.at(-1).queryDigestSha256:null;
     return plan.entries;
    },
    async runOriginalOnce(x){return runProductionSourceChild({...config,binding:x.binding,maxResponseAndPersistSeconds:x.maxResponseAndPersistSeconds,reviewNotAfterMs:x.reviewNotAfterMs,waitForDispatch:false});}
   };
   const result=await collectionTick(port,{limit,parallelism,signal});
   const cursor=advanceProductionSourceScanCursor({
    resultStatus:result.status,pageEnd,previousCursor:scanningAfter,
    previousUnavailableRetry:unverifiedPageRetried,unavailableDays
   });
   afterQueryDigest=cursor.afterQueryDigest;
   unverifiedPageRetried=cursor.unverifiedPageRetried;
   let status=result.status==="NO_DUE_WORK"?(dueCandidates>0?(waitingForPacing>0?"SOURCE_WAITING_FOR_PACING":"SOURCE_SIGNED_SELECTION_HELD"):scanningAfter!==null?"SOURCE_SCAN_PAGE_EXHAUSTED":result.status):result.status;
   // Independently good originals can still be dispatched, but a malformed
   // or withheld signed peer cannot be hidden behind a clean paid wake.
   if(status==="COLLECTION_TICK_COMPLETE"&&
     (unavailableDays||heldShards||conflicts||rejectedMembers))
    status="SOURCE_SIGNED_SELECTION_PARTIAL_RECONCILIATION_REQUIRED";
   // A local monotonic duration adjusts only the wake hint. Never use it
   // as a scientific/dispatch clock or alter the reviewed pacing target.
   const nextWakeMs=nextTargetMs===null?null:Math.max(1,Math.ceil(nextTargetMs-observedMs-(performance.now()-observedMono)));
   return {...result,status,dueCandidates,authenticated,unverified:dueCandidates-authenticated,unavailableDays,heldShards,conflicts,rejectedMembers,readyToDispatch,waitingForPacing,invalidPacing,
    sourcePageContinues:pageEnd!==null&&cursor.advanced,
    ...(nextWakeMs===null?{}:{nextWakeMs})};
  }finally{active=false}
 };
 return Object.freeze({intervalMs,tick:()=>runBoundedProductionSourcePacingPages({
  pageTick:onePage,pagesPerWake,limit,signal})});
}


// The signed-day batch and the due selector share the one physical request
// digest. Keep verified days independent: a failed or clock-regressed day
// cannot erase unrelated eligible peers, while a duplicate physical identity
// cannot silently select a first-match original. This is read-only.
// A malformed peer does not undo another authenticated original from the
// same signed day. Copy *own descriptor values*; an accessor cannot execute
// or retarget a paid one-use source binding after the independent day read.
const sourcePageChild=x=>{
 try{
  if(!x||typeof x!=="object"||Array.isArray(x)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(x)))return null;
  const names=["opportunityId","binding","maxResponseAndPersistSeconds","reviewNotAfterMs"];
  const d=Object.getOwnPropertyDescriptors(x);
  if(Reflect.ownKeys(d).length!==names.length||!names.every(k=>
   d[k]?.enumerable===true&&Object.hasOwn(d[k],"value")))return null;
  const id=d.opportunityId.value,b=d.binding.value;
  if(!sha(id)||!b||typeof b!=="object"||Array.isArray(b))return null;
  const pin=Object.getOwnPropertyDescriptor(b,"physicalRequestSha256");
  if(!pin||!Object.hasOwn(pin,"value")||pin.value!==id)return null;
  // The exact authenticated SOURCE packet and production pacing contract
  // both permit 1–3600 seconds. A local reconciliation-only 600-second cap
  // discarded otherwise lawful signed originals without checking them.
  if(!int(d.maxResponseAndPersistSeconds.value,1,3600)||
   !Number.isSafeInteger(d.reviewNotAfterMs.value))return null;
  return Object.freeze(Object.fromEntries(names.map(k=>[k,d[k].value])));
 }catch{return null}
};
export function reconcileAuthenticatedSourcePages(results,initialClockUtc){
 need(Array.isArray(results)&&results.length<=96&&typeof initialClockUtc==="string","SOURCE_PAGE_SCOPE");
 const earliest=utc(initialClockUtc),verified=new Map(),ambiguous=new Set();
 let observedMs=earliest,unavailableDays=0,heldShards=0,conflicts=0,rejectedMembers=0;
 for(const page of results){
  let v,at,entries;
  try{
   v=page?.status==="fulfilled"?page.value:null;
   if(v?.status!=="SIGNED_SOURCE_BATCH_VERIFIED_NO_GO"||
    !Array.isArray(v.privateEntries)||v.privateEntries.length>96||
    !int(v.heldShards,0,96)||!int(v.conflictingMembers,0,96)||
    !int(v.rejected??0,0,96))throw Error("SOURCE_PAGE_SHAPE");
   at=utc(v.observedDbClockUtc);
   if(at<earliest)throw Error("SOURCE_PAGE_CLOCK");
   // A signed-readback page must not be able to substitute its own
   // Symbol.iterator (or sparse/accessor slots) before an irreversible
   // SOURCE reservation. Inspect array slots as data descriptors only;
   // a bad sibling is held while independently valid originals survive.
   if(Object.getPrototypeOf(v.privateEntries)!==Array.prototype)
    throw Error("SOURCE_PAGE_ARRAY_PROTOTYPE");
   const d=Object.getOwnPropertyDescriptors(v.privateEntries);
   const n=d.length?.value;
   if(!int(n,0,96))throw Error("SOURCE_PAGE_ARRAY_LENGTH");
   const own=Reflect.ownKeys(d);
   const unexpected=own.filter(k=>k!=="length"&&
    !(typeof k==="string"&&/^(0|[1-9][0-9]*)$/.test(k)&&
      Number(k)<n&&String(Number(k))===k));
   if(unexpected.length)rejectedMembers++;
   entries=[];
   for(let i=0;i<n;i++){
    const slot=d[String(i)];
    entries.push(slot?.enumerable===true&&Object.hasOwn(slot,"value")?
     sourcePageChild(slot.value):null);
   }
  }catch{unavailableDays++;continue}
  observedMs=Math.max(observedMs,at);
  heldShards+=v.heldShards;
  conflicts+=v.conflictingMembers;
  rejectedMembers+=v.rejected??0;
  for(const x of entries){
   if(!x){rejectedMembers++;continue}
   const key=x.opportunityId;
   if(ambiguous.has(key))continue;
   if(verified.has(key)){verified.delete(key);ambiguous.add(key);conflicts++;continue}
   verified.set(key,x);
  }
 }
 return {verified,observedMs,unavailableDays,heldShards,conflicts,rejectedMembers};
}

// Existing V0106 immutable signed-review transport: common exact custody
// for lane receipts and field proofs. No separate archive or storage table.
const realReviewSha=x=>sha(x)&&!/^([a-f0-9])\1{63}$/.test(x);
async function checkPreReviewTransport(c){
 const installed=one(await c.query("SELECT count(*)::int AS n FROM pg_constraint WHERE conrelid=$1::regclass AND convalidated AND conname='p6_v0101_kind_allowed' AND pg_get_constraintdef(oid) LIKE '%PHASE7_SIGNED_REVIEW%' AND pg_get_constraintdef(oid) LIKE '%PHASE7_RECOVERY_FENCE%' AND pg_get_constraintdef(oid) LIKE '%PHASE7_RECOVERY_RECEIPT%'",[PACKET]));
 need(installed.n===1,"PRE_LANE_ARCHIVE_SCHEMA");
}
function preReviewPath(t,kind,p){
 need(["PRE_LANE_RECEIPT","PRE_PROOF"].includes(kind)&&p&&int(p.runDayIndex,1,31)&&p.manifestSha256===t.manifestSha256&&p.expectedReviewedSourceRightsSha256===t.rightsSha256,"PRE_LANE_ARCHIVE_SCOPE");
 return "data-collection/phase5/frozen/p7review_"+hash(JSON.stringify([kind,p.runDayIndex,researchDigest(p)]))+".json";
}
function compilePreReviewTransport(config){
 const {trust,policySha256,authorityPublicKeyPem,authorityFingerprintSha256,proofReviewerFingerprintSha256,forbiddenSignerFingerprints}=config;
 const t=structuredClone(trust);
 publicDayKey(t);
 need([policySha256,authorityFingerprintSha256,proofReviewerFingerprintSha256].every(realReviewSha)&&Array.isArray(forbiddenSignerFingerprints)&&forbiddenSignerFingerprints.length===4&&forbiddenSignerFingerprints.every(realReviewSha)&&forbiddenSignerFingerprints.includes(t.dayReviewerFingerprintSha256)&&forbiddenSignerFingerprints.includes(t.queryReviewerFingerprintSha256)&&new Set([...forbiddenSignerFingerprints,authorityFingerprintSha256,proofReviewerFingerprintSha256]).size===6&&typeof authorityPublicKeyPem==="string"&&authorityPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")&&authorityPublicKeyPem.length<=4096,"PRE_LANE_ARCHIVE_TRUST");
 const authority=createPublicKey(authorityPublicKeyPem);
 need(authority.asymmetricKeyType==="ed25519"&&hash(authority.export({type:"spki",format:"der"}))===authorityFingerprintSha256,"PRE_LANE_ARCHIVE_KEY");
 let verifyProof,policy;
 if(config.policy!==undefined||config.proofReviewerPublicKeyPem!==undefined){
  policy=loadPacketBPolicy(config.policy,policySha256);
  need(policy.review.manifestSha256===t.manifestSha256&&policy.review.rightsSha256===t.rightsSha256,"PRE_LANE_ARCHIVE_POLICY");
  verifyProof=createPreFieldProofVerifier({policySha256,reviewerPublicKeyPem:config.proofReviewerPublicKeyPem,reviewerFingerprintSha256:proofReviewerFingerprintSha256});
 }
 const authenticate=(kind,p,wire,now)=>{
  if(kind==="PRE_LANE_RECEIPT")return authenticatePreLaneReceipt({permit:p,policySha256,authorityWire:wire,authorityKey:authority,now});
  need(typeof verifyProof==="function","PRE_PROOF_TRANSPORT_NOT_CONFIGURED");
  const proof=verifyProof({permit:p,wire,policy});
  need(proof.validFromMs<=now&&now<proof.validUntilMs,"PRE_PROOF_TRANSPORT_CLOCK");
  return {bytes:Buffer.from(wire.payloadBase64,"base64"),reviewed:proof.validFromMs,valid:proof.validUntilMs};
 };
 return {t,authenticate};
}
function authenticateStoredReviewRow(row,compiled,kind,p,logicalPath,now){
 const {t,authenticate}=compiled;
 need(row.logical_path===logicalPath&&row.kind==="PHASE7_SIGNED_REVIEW"&&row.run_day_index===p.runDayIndex&&row.shard_index===1&&row.reviewed_code_sha===t.reviewedCodeSha&&row.manifest_sha256===t.manifestSha256&&row.rights_sha256===t.rightsSha256&&row.review_wire_bytes===null&&realReviewSha(row.content_sha256)&&realReviewSha(row.external_review_sha256),"PRE_LANE_ARCHIVE_ROW");
 const reviewed=db(row.externally_reviewed_at_utc),committed=db(row.committed_at_utc),expiry=db(row.retention_not_after_utc);
 need(reviewed<=committed&&committed<=now&&now<expiry&&expiry-reviewed<=86400000,"PRE_LANE_ARCHIVE_CLOCK");
 const wire=json(row.payload_bytes,100,65000);
 need(Buffer.from(JSON.stringify(wire)).equals(row.payload_bytes)&&hash(row.payload_bytes)===row.content_sha256,"PRE_LANE_ARCHIVE_BYTES");
 const checked=authenticate(kind,p,wire,now);
 need(checked.reviewed===reviewed&&checked.valid===expiry&&hash(checked.bytes)===row.external_review_sha256,"PRE_LANE_ARCHIVE_RECEIPT_DRIFT");
 return {wire,expiry};
}
async function readStoredPreWire(pool,compiled,kind,p,allowAbsent=false){
 const {t,authenticate}=compiled,logicalPath=(compiled.logicalPath??preReviewPath)(t,kind,p);
 const c=await pool.connect();let begun=false,rollbackAttempted=false;
 try{
  begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
  const now=await readerClock(c,t);
  await checkPreReviewTransport(c);
  // No expired or oversized custody leaves PostgreSQL. Missing is not
  // interchangeable with an invalid, expired, or unverified retained row.
  const got=await c.query(packetSql,[logicalPath,"PHASE7_SIGNED_REVIEW",65000]);
  if(allowAbsent&&got?.rowCount===0&&got.rows?.length===0){
   const end=await readerClock(c,t);need(end>=now&&end-now<=120000,"PRE_LANE_ARCHIVE_FINAL_CLOCK");
   rollbackAttempted=true;await c.query("ROLLBACK");begun=false;return null;
  }
  need(got?.rowCount===1&&got.rows?.length===1,"PRE_LANE_ARCHIVE_MISSING");
  const {wire,expiry}=authenticateStoredReviewRow(got.rows[0],compiled,kind,p,logicalPath,now);
  const end=await readerClock(c,t);
  need(end>=now&&end-now<=120000&&end<expiry,"PRE_LANE_ARCHIVE_FINAL_CLOCK");
  rollbackAttempted=true;await c.query("ROLLBACK");begun=false;
  return Object.freeze(wire);
 }finally{try{if(begun&&!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
}
export function createProductionPreLaneArchive(config){
 need(typeof config.pool?.connect==="function","PRE_LANE_ARCHIVE_TRUST");
 const compiled=compilePreReviewTransport(config),pool=config.pool;
 return permit=>readStoredPreWire(pool,compiled,"PRE_LANE_RECEIPT",structuredClone(permit));
}
// Read-only proof port for an independently authorized publication/registry
// actor. An absent proof is local missingness, not approval to issue or
// replace a proof; invalid, expired or conflicting custody remains a hold.
export function createProductionPreProofReader(config){
 need(typeof config.pool?.connect==="function"&&config.policy!==undefined&&typeof config.proofReviewerPublicKeyPem==="string","PRE_PROOF_READER_SCOPE");
 const compiled=compilePreReviewTransport(config),pool=config.pool;
 return permit=>readStoredPreWire(pool,compiled,"PRE_PROOF",structuredClone(permit),true);
}
// Shared bounded exact-path snapshot for PRE proof and detached POST
// review discovery. The installed V0106 role, schema and lifetime checks
// are executed once per batch; each signature remains independently checked.
async function readStoredReviewBatch(pool,compiled,kind,selected,signal,priorClock=null,inspectPresence=false){
 const {t}=compiled;
 need(selected instanceof Map&&selected.size<=96&&typeof signal?.aborted==="boolean","REVIEW_BATCH_SCOPE");
 if(!selected.size||signal.aborted)return [];
 const c=await pool.connect();let begun=false,rollbackAttempted=false;
 try{
  begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'");
  const now=await readerClock(c,t);
  need(priorClock===null||now>=priorClock,"REVIEW_BATCH_CLOCK_REGRESSION");
  await checkPreReviewTransport(c);
  // A reviewer checking whether a proof may be issued must distinguish
  // truly absent from existing but expired/invalid. For that view inspect
  // exact-path metadata even for an unexpected kind, withholding its bytes.
  // Consumers that only need valid wires retain the due-only query.
  const query=inspectPresence?packetSql.replaceAll("CASE WHEN retention_not_after_utc","CASE WHEN kind=$2 AND retention_not_after_utc").replace("logical_path=$1 AND kind=$2","logical_path=ANY($1::text[])"):packetSql.replace("logical_path=$1 AND kind=$2","logical_path=ANY($1::text[]) AND kind=$2 AND retention_not_after_utc>clock_timestamp()");
  const got=await c.query(query,[[...selected.keys()],"PHASE7_SIGNED_REVIEW",65000]);
  need(Array.isArray(got?.rows)&&got.rowCount===got.rows.length&&got.rowCount<=selected.size,"REVIEW_BATCH_COUNT");
  const found=new Set(),valid=[];
  for(const row of got.rows){
   need(selected.has(row.logical_path)&&!found.has(row.logical_path),"REVIEW_BATCH_IDENTITY");found.add(row.logical_path);
   const ref=selected.get(row.logical_path);
   try{valid.push({ref,...authenticateStoredReviewRow(row,compiled,kind,ref,row.logical_path,now)})}
   catch{/* Invalid or expired individual wire does not hold peers. */}
  }
  const at=await readerClock(c,t);
  need(at>=now&&at-now<=120000,"REVIEW_BATCH_FINAL_CLOCK");
  rollbackAttempted=true;await c.query("ROLLBACK");begun=false;
  if(signal.aborted)return [];
  const live=valid.filter(x=>at<x.expiry).map(x=>({...x,observedAtMs:at}));
  if(!inspectPresence)return live;
  const byPath=new Map(live.map(x=>[(compiled.logicalPath??preReviewPath)(t,kind,x.ref),x]));
  return [...selected].map(([path,ref])=>({ref,state:byPath.has(path)?"VERIFIED":found.has(path)?"UNVERIFIED":"ABSENT"}));
 }finally{try{if(begun&&!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
}
function createPreReviewBatchReader(config,kind,presence=false){
 need(typeof config.pool?.connect==="function"&&(kind==="PRE_LANE_RECEIPT"||config.policy!==undefined&&typeof config.proofReviewerPublicKeyPem==="string"),"PRE_PROOF_READER_SCOPE");
 const compiled=compilePreReviewTransport(config),pool=config.pool;
 return async(permits,signal)=>{
  need(Array.isArray(permits)&&permits.length<=96&&typeof signal?.aborted==="boolean","PRE_PROOF_BATCH_SCOPE");
  const paths=new Map();
  for(const permit of permits){
   const p=structuredClone(permit);
   try{paths.set(preReviewPath(compiled.t,kind,p),p)}catch{/* invalid scope is not absent */}
  }
  const rows=await readStoredReviewBatch(pool,compiled,kind,paths,signal,null,presence);
  return new Map(rows.map(x=>[researchDigest(x.ref),presence?x.state:Object.freeze(x.wire)]));
 };
}
export function createProductionPreProofBatchReader(config){return createPreReviewBatchReader(config,"PRE_PROOF");}
export function createProductionPreLaneBatchReader(config){return createPreReviewBatchReader(config,"PRE_LANE_RECEIPT");}
// A missing map key or unknown archive failure is never affirmative absence.
export function createProductionPreProofPresenceReader(config){return createPreReviewBatchReader(config,"PRE_PROOF",true);}
// W064/W065/S019: independent reviewer uses the same signed current-day
// roster (early enrollment view, not the late execution view) and existing
// exact proof/authority archive. No PRE writer, publisher, or paid role.
// The protected reviewer process passes the non-enumerable issued wires
// to the existing separate immutable publisher; no new storage or approval.
export function createStoredProductionPreReviewSweep({readerPool,sourcePool,trust,scope,calendar,t24ReviewerPublicKeyPem,archive,review,assertCommissioned,signal,limit}){
 need(typeof readerPool?.connect==="function"&&typeof sourcePool?.connect==="function"&&readerPool!==sourcePool&&typeof signal?.aborted==="boolean"&&typeof assertCommissioned==="function"&&int(limit,1,96)&&scope?.approvedCodeSha===trust?.reviewedCodeSha&&scope.manifestSha256===trust.manifestSha256&&scope.rightsSha256===trust.rightsSha256&&review?.sourceReadTrust?.manifestSha256===scope.manifestSha256&&review.sourceReadTrust.rightsSha256===scope.rightsSha256&&archive&&review,"PRE_REVIEW_SWEEP_SCOPE");
 const config={pool:readerPool,trust,scope,calendar,selectionPurpose:"ENROLLMENT"};
 const later=createStoredProductionLaterPreInput(config);
 let t24=null;
 if(t24ReviewerPublicKeyPem!==undefined){
  // T24 is an independent optional domain; its absent/unusable
  // review configuration must not prevent authorized later review.
  try{t24=createStoredProductionT24PreInput({...config,t24Policy:{policyBytes:calendar.policyBytes,policySha256:calendar.policySha256,reviewerPublicKeyPem:t24ReviewerPublicKeyPem,prospectiveConditionalReview:review.prospectiveConditionalReview}})}catch{/* held domain */}
 }
 const input=combinePreInputs(later,t24);
 const transport={...archive,pool:readerPool,trust};
 need(review.policySha256===transport.policySha256&&review.authorityFingerprintSha256===transport.authorityFingerprintSha256&&review.proofReviewerFingerprintSha256===transport.proofReviewerFingerprintSha256,"PRE_REVIEW_SWEEP_TRUST");
 const readPresence=createProductionPreProofPresenceReader(transport),readLaneBatch=createProductionPreLaneBatchReader(transport);
 // One presence snapshot and at most one authority snapshot per selected
 // page. Keep the actual independent archive authentication and recheck
 // each wire against the source reader's later real issue clock.
 let running=false,laneWires=new Map();
 const readExistingProofBatch=async(permits,stop)=>{
  const presence=await readPresence(permits,stop);
  const missing=permits.filter(p=>presence.get(researchDigest(p))==="ABSENT");
  laneWires=missing.length&&!stop.aborted?await readLaneBatch(missing,stop):new Map();
  return presence;
 };
 const reviewer=createProductionPreReviewer({...review,activeDailyPolicySha256:calendar.policySha256,sourcePool,signal,assertCommissioned,readExactSignedLaneReceipt:async p=>{
  const wire=laneWires.get(researchDigest(p));need(wire,"PRE_LANE_ARCHIVE_MISSING");return wire;
 }});
 return async()=>{
  need(!running,"PRE_REVIEW_SWEEP_OVERLAP");running=true;
  try{return await issueReviewedPreProofBatch({input,scope,readExistingProofBatch,reviewer,assertCommissioned,signal,limit})}
  finally{laneWires.clear();running=false}
 };
}

// The already-signed wire publisher holds NO signing or paid capability.
// Use the existing distinct immutable INSERT and independent SELECT roles.
// One insert attempt; after uncertain COMMIT use only exact readback.
export function createProductionPreReviewPublisher(config){
 const {writerPool,readerPool,assertCommissioned,signal}=config;
 need(typeof writerPool?.connect==="function"&&typeof readerPool?.connect==="function"&&writerPool!==readerPool&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&config.policy!==undefined&&typeof config.proofReviewerPublicKeyPem==="string","PRE_REVIEW_PUBLISHER_SCOPE");
 return createStoredReviewPublisher(config,compilePreReviewTransport(config),"PRE_REVIEW");
}
// Bounded handoff from the already independent signer to the existing
// immutable publisher. After an uncertain attempt the exact wire is
// readback-only for this process. Across restart the existing protected
// receiver must supply the durable disposition (no new attempt ledger).
// Reconcile-only actor never receives a writer. No signing key or new schema.
export function createProductionPreReviewPublicationBatch(config){
 const {mode,writerPool,readerPool,assertCommissioned,signal,limit}=config;
 need(["PUBLISH","RECONCILE_ONLY"].includes(mode)&&typeof readerPool?.connect==="function"&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&int(limit,1,96)&&config.policy!==undefined&&typeof config.proofReviewerPublicKeyPem==="string"&&(mode==="PUBLISH"?typeof writerPool?.connect==="function"&&writerPool!==readerPool:writerPool===undefined),"PRE_REVIEW_PUBLICATION_BATCH_SCOPE");
 const compiled=compilePreReviewTransport(config),publish=mode==="PUBLISH"?createStoredReviewPublisher(config,compiled,"PRE_REVIEW"):null;
 const pending=new Map();let running=false;
 return async entries=>{
  need(!running&&Array.isArray(entries)&&entries.length<=limit,"PRE_REVIEW_PUBLICATION_BATCH_COUNT");running=true;
  const out={status:"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE",selected:entries.length,processed:0,verified:0,reconciled:0,rejected:0,unverified:0,conflicts:0,providerCalls:0,insertAttempts:0,scientificPreVerified:false,outcomes:{}};
  const outcome=k=>{out.outcomes[k]=(out.outcomes[k]??0)+1};
  const finish=status=>Object.freeze({...out,status,outcomes:Object.freeze(out.outcomes)});
  const admitted=async()=>{try{return !signal.aborted&&await assertCommissioned()===true&&!signal.aborted}catch{return false}};
  try{
   if(!await admitted())return finish("PRE_REVIEW_PUBLICATION_BATCH_HOLD");
   const candidates=new Map(),conflicts=new Set();
   for(const raw of entries){
    try{
     const e=structuredClone(raw);
     need(exact(e,["mode","kind","permit","wire"])&&["PUBLISH","RECONCILE_ONLY"].includes(e.mode)&&(mode==="PUBLISH"||e.mode==="RECONCILE_ONLY")&&exact(e.wire,["payloadBase64","signatureBase64"])&&typeof e.wire.payloadBase64==="string"&&typeof e.wire.signatureBase64==="string"&&e.wire.payloadBase64.length<=65500&&e.wire.signatureBase64.length<=512,"PRE_REVIEW_PUBLICATION_ENTRY");
     // Signed wire identity is the two fields' JSON *values*, not the
     // insertion order of its object keys. A readback-only restart must
     // not misclassify a reordered but exact signed proof as a conflict.
     const path=preReviewPath(compiled.t,e.kind,e.permit),
      key=researchDigest(e.wire),known=pending.get(path);
     if(conflicts.has(path)){out.rejected++;continue}
     if(known!==undefined&&known!==key){conflicts.add(path);candidates.delete(path);out.rejected++;continue}
     const prior=candidates.get(path);
     if(prior){
      if(prior.key!==key){candidates.delete(path);conflicts.add(path);out.rejected+=2}
      else if(e.mode==="RECONCILE_ONLY")prior.entry=e;
      else out.rejected++;
      continue;
     }
     candidates.set(path,{entry:e,key});
    }catch{out.rejected++}
   }
   out.conflicts=conflicts.size;
   for(const [path,{entry:e,key}] of candidates){
    if(!await admitted())return finish("PRE_REVIEW_PUBLICATION_BATCH_HOLD");
    out.processed++;
    const reconcile=mode==="RECONCILE_ONLY"||e.mode==="RECONCILE_ONLY"||pending.has(path);
    try{
     if(reconcile){
      const observed=await readStoredPreWire(readerPool,compiled,e.kind,e.permit,true);
      if(!await admitted())return finish("PRE_REVIEW_PUBLICATION_BATCH_HOLD");
      // The same canonical digest indexes duplicates and readback-only proof.
      // Canonicalization never signs or invents a proof; the separately
      // restricted reader still checks the original stored SHA/signature.
      if(!sameCanonicalSignedReviewValue(observed,e.wire)){
       pending.set(path,key);out.unverified++;outcome("PRE_REVIEW_EXACT_READBACK_UNVERIFIED_NO_REPLAY");continue;
      }
      pending.delete(path);out.verified++;out.reconciled++;outcome("PRE_REVIEW_EXACT_READBACK_NO_REPLAY");continue;
     }
     const result=await publish({kind:e.kind,permit:e.permit,wire:e.wire});
     if(result.insertAttempted===true)out.insertAttempts++;
     if(result.verified===true){out.verified++;outcome(result.status);continue}
     if(result.status!=="PRE_REVIEW_PUBLISH_HOLD")pending.set(path,key);
     out.unverified++;outcome(result.status);
    }catch{
     // Cannot infer affirmative absence from a failed attempt/read.
     // Subsequent selections for this path are exact readback only.
     pending.set(path,key);out.unverified++;outcome("PRE_REVIEW_EXACT_READBACK_REQUIRED_NO_REPLAY");
    }
   }
   return finish(signal.aborted?"PRE_REVIEW_PUBLICATION_BATCH_HOLD":out.unverified||out.rejected?"PRE_REVIEW_PUBLICATION_BATCH_PARTIAL":entries.length?"PRE_REVIEW_PUBLICATION_BATCH_COMPLETE":"NO_DUE_WORK");
  }finally{running=false}
 };
}
// Pure scoped value comparison, NOT independent publication authority.
// The existing restricted reader authenticates stored original bytes,
// signatures, role and expiry before this routine can certify equivalence.
export function sameCanonicalSignedReviewValue(a,b){
 try{return researchDigest(a)===researchDigest(b)}catch{return false}
}
function createStoredReviewPublisher({writerPool,readerPool,assertCommissioned,signal},compiled,prefix){
 need(typeof writerPool?.connect==="function"&&typeof readerPool?.connect==="function"&&writerPool!==readerPool&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean","REVIEW_PUBLISHER_SCOPE");
 const {t,authenticate}=compiled;
 need(/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(t.expectedPublisherSessionLogin??"")&&t.expectedPublisherSessionLogin!==t.expectedReaderSessionLogin,"PRE_REVIEW_PUBLISHER_LOGIN");
 return async({kind,permit,wire})=>{
  const p=structuredClone(permit),w=structuredClone(wire),logicalPath=(compiled.logicalPath??preReviewPath)(t,kind,p);
  const hold=(status,extra={})=>Object.freeze({status,verified:false,providerCalls:0,scientificPreVerified:false,...extra});
  if(signal.aborted||await assertCommissioned()!==true||signal.aborted)return hold(prefix+"_PUBLISH_HOLD");
  const c=await writerPool.connect();let begun=false,insertAttempted=false,commitAttempted=false,rollbackAttempted=false,commitAck=false,existing=false,discard=true;
  try{
   begun=true;await c.query("BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE");
   await c.query("SET LOCAL statement_timeout='10000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
   const now=await readerClock(c,t,true);await checkPreReviewTransport(c);
   const checked=authenticate(kind,p,w,now),bytes=Buffer.from(JSON.stringify(w));
   need(bytes.length>=100&&bytes.length<=65000,"PRE_REVIEW_PUBLISH_BYTES");
   const prior=one(await c.query("SELECT count(*)::int AS n FROM "+PACKET+" WHERE logical_path=$1",[logicalPath]));
   need(prior.n===0||prior.n===1,"PRE_REVIEW_PUBLISH_COUNT");existing=prior.n===1;
   if(existing){
    // Never overwrite or issue a second INSERT for a retained exact path.
    rollbackAttempted=true;await c.query("ROLLBACK");begun=false;
   }else{
    if(signal.aborted||await assertCommissioned()!==true||signal.aborted){
     rollbackAttempted=true;await c.query("ROLLBACK");begun=false;return hold(prefix+"_PUBLISH_HOLD");
    }
    insertAttempted=true;
    const z=await c.query("INSERT INTO "+PACKET+" (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,'PHASE7_SIGNED_REVIEW',$2,1,$3,$4,$5,$6,$7,$8,$9,$10,NULL)",[logicalPath,p.runDayIndex,t.reviewedCodeSha,t.manifestSha256,t.rightsSha256,hash(bytes),hash(checked.bytes),new Date(checked.reviewed).toISOString(),new Date(checked.valid).toISOString(),bytes]);
    need(z.rowCount===1,"PRE_REVIEW_PUBLISH_INSERT");
    const end=await readerClock(c,t,true);
    need(end>=now&&end<checked.valid&&end-now<=120000,"PRE_REVIEW_PUBLISH_FINAL_CLOCK");
    need(!signal.aborted&&await assertCommissioned()===true&&!signal.aborted,"PRE_REVIEW_PUBLISH_STOP");
    // The independent signed validity is the stored expiry; never extend it.
    commitAttempted=true;await c.query("COMMIT");commitAck=true;begun=false;
   }
  }catch(e){
   // COMMIT may already have succeeded despite a lost acknowledgement.
   // A lost ROLLBACK ACK is equally terminal; never send another command.
   // Never issue ROLLBACK (or any other command) on that uncertain
   // connection; discard it and use the separate restricted readback.
   if(begun&&!commitAttempted&&!rollbackAttempted){try{await c.query("ROLLBACK")}catch{}begun=false;}
   if(!insertAttempted&&!existing)throw e;
   // Known or unknown write: do not execute another insert in this call.
  }finally{c.release(discard)}
  let observed;
  try{observed=await readStoredPreWire(readerPool,compiled,kind,p)}catch{return hold(prefix+"_PUBLISH_READBACK_UNKNOWN_NO_REPLAY",{insertAttempted,commitAcknowledged:commitAck})}
  // The independent reader already verified the exact retained bytes,
  // expiry, signed review and SHA. JSON object key insertion order is not
  // signed semantic identity: a canonicalized handoff may reorder keys
  // compared to the original valid wire. Compare parsed values, preserving
  // real conflicting fields, timestamps, digests and signatures as holds.
  // Signed payloads are pure JSON. Compare the exact canonical JSON
  // *values* after authenticated independent custody readback; preserve
  // the separate original byte hash and Ed25519 checks performed there.
  // Reject non-JSON, accessor-backed or altered evidence as a hold.
  if(!sameCanonicalSignedReviewValue(observed,w))
   return hold(prefix+"_PUBLISH_CONFLICT_NO_REPLAY",{insertAttempted,commitAcknowledged:commitAck});
  return Object.freeze({status:existing?prefix+"_ALREADY_VERIFIED":commitAck?prefix+"_COMMITTED_VERIFIED":prefix+"_RECONCILED_VERIFIED",verified:true,insertAttempted,commitAcknowledged:commitAck,providerCalls:0,scientificPreVerified:false});
 };
}


// W069/S039: same existing V0106 temporary signed-review transport.
// Store ONLY the existing detached route projection and original signed
// review wire, never a PRE payload, raw FIDS body, credential or signing key.
// A separately authenticated protected caller supplies the exact reviewed
// references and trust pins. The archive never chooses its own authority.
const detachedRouteKind="DETACHED_POST_ROUTE";
const postRun=x=>typeof x==="string"&&/^[0-9]{5,25}$/.test(x)&&x!=="00000";
function detachedRoutePath(t,kind,ref){
 need(kind===detachedRouteKind&&int(ref?.runDayIndex,1,31)&&realReviewSha(ref.requestSha256)&&postRun(ref.githubRunId),"POST_ROUTE_REF");
 return "data-collection/phase5/frozen/p7review_"+hash(JSON.stringify([kind,t.manifestSha256,ref.runDayIndex,ref.requestSha256,ref.githubRunId]))+".json";
}
function compileDetachedRouteArchive({trust,references}){
 const t=structuredClone(trust);publicDayKey(t);
 need(Array.isArray(references)&&int(references.length,1,384),"POST_ROUTE_REFS");
 const refs=new Map(),physical=new Set();
 for(const raw of references){
  need(exact(raw,["runDayIndex","requestSha256","githubRunId","trust"]),"POST_ROUTE_REF_FIELDS");
  const ref=structuredClone(raw),logicalPath=detachedRoutePath(t,detachedRouteKind,ref),pins=ref.trust?.pins;
  need(!refs.has(logicalPath)&&!physical.has(ref.requestSha256)&&pins?.expectedManifestSha256===t.manifestSha256&&pins.expectedReviewedCodeSha===t.reviewedCodeSha&&pins.expectedSourceRightsSha256===t.rightsSha256&&pins.independentDetachedGeometryReviewApproved===true,"POST_ROUTE_REF_SCOPE");
  // The independently pinned reviewer must not be the day/query signer.
  need(realReviewSha(pins.expectedReviewerFingerprintSha256)&&![t.dayReviewerFingerprintSha256,t.queryReviewerFingerprintSha256].includes(pins.expectedReviewerFingerprintSha256),"POST_ROUTE_SIGNER_SEPARATION");
  physical.add(ref.requestSha256);refs.set(logicalPath,ref);
 }
 const logicalPath=(_t,kind,ref)=>{
  const key=detachedRoutePath(t,kind,ref);
  need(refs.has(key),"POST_ROUTE_UNREVIEWED_REF");return key;
 };
 const authenticate=(kind,ref,input,now)=>{
  const stable=refs.get(logicalPath(t,kind,ref));
  need(input?.githubRunId===stable.githubRunId&&input?.route?.requestSha256===stable.requestSha256,"POST_ROUTE_IDENTITY");
  const proof=inspectDetachedPostReviewForCustody(input,stable.trust,new Date(now).toISOString());
  const reviewed=utc(proof.reviewedAtUtc),valid=utc(proof.validUntilUtc);
  need(reviewed<=now&&now<valid&&valid-reviewed<=86400000,"POST_ROUTE_CUSTODY_CLOCK");
  return {bytes:detachedPostReviewPreimage(input.wire.review),reviewed,valid,proof};
 };
 return {t,refs,logicalPath,authenticate};
}
export function createProductionDetachedPostRoutePublisher(config){
 const compiled=compileDetachedRouteArchive(config),publish=createStoredReviewPublisher(config,compiled,"POST_ROUTE");
 return ({reference,input})=>publish({kind:detachedRouteKind,permit:reference,wire:input});
}
// Bounded round-robin of exact reviewed reference keys, one SQL snapshot
// per wake. Missing, invalid or expired individual route is local. The
// private reader never opens expired payloads or enumerates other lanes.
// Pure projection of the already authenticated, restricted route batch.
// Preserve reviewed dispatch-expired routes for the acquisition worker's
// exact expired denominator and read-only recovery; never treat expiry
// as a new paid opportunity. Missing archive wires are counted separately.
export function projectAuthenticatedDetachedPostRouteRows(rows,selectedSize){
 need(Array.isArray(rows)&&int(selectedSize,0,96)&&rows.length<=selectedSize,
  "POST_ROUTE_SELECTED_READBACK_COUNT");
 const out=rows.map(x=>({input:x.wire,trust:structuredClone(x.ref.trust)}));
 Object.defineProperty(out,"unverifiedRoutes",{
  value:selectedSize-rows.length,enumerable:false
 });
 return out;
}

// G10: prospective supply is deliberately distinct from original-run
// acquisition custody. Reuse immutable V0106 temporary review transport.
// A separately approved draft digest is mandatory; this is not a signer,
// paid ledger, approval generator, or a new long-term retention class.
const supplyKind="DETACHED_POST_PROSPECTIVE_SUPPLY";
export function compileDetachedPostSupply({trust,draftBytes,expectedDraftSha256,postReviewerTrust,githubRunId,prospectiveOnly=false}){
 const t=structuredClone(trust);publicDayKey(t);
 need(Buffer.isBuffer(draftBytes)&&draftBytes.length>=128&&draftBytes.length<=80000&&realReviewSha(expectedDraftSha256)&&hash(draftBytes)===expectedDraftSha256&&postRun(githubRunId),"POST_SUPPLY_DRAFT");
 const d=json(draftBytes,128,80000),z=postReviewerTrust;
 need(exact(d,["schema","entries"])&&d.schema==="v39.uv022.detached-post-route-draft-inventory.v1"&&Array.isArray(d.entries)&&int(d.entries.length,1,20),"POST_SUPPLY_DRAFT_SCOPE");
 need(exact(z,["independentPostReviewerPinsApproved","postReviewerFingerprintSha256","postReviewerPublicKeyPem"])&&z.independentPostReviewerPinsApproved===true&&realReviewSha(z.postReviewerFingerprintSha256)&&![t.dayReviewerFingerprintSha256,t.queryReviewerFingerprintSha256].includes(z.postReviewerFingerprintSha256)&&typeof z.postReviewerPublicKeyPem==="string"&&z.postReviewerPublicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")&&z.postReviewerPublicKeyPem.length<=4096,"POST_SUPPLY_REVIEWER");
 const pub=createPublicKey(z.postReviewerPublicKeyPem);
 need(pub.asymmetricKeyType==="ed25519"&&hash(pub.export({format:"der",type:"spki"}))===z.postReviewerFingerprintSha256,"POST_SUPPLY_KEY");
 const refs=new Map(),seen=new Set(),entries=[];
 const logicalPath=(_t,kind,p)=>{
  need(kind===supplyKind&&int(p?.runDayIndex,1,31)&&realReviewSha(p.requestSha256),"POST_SUPPLY_REF");
  return "data-collection/phase5/frozen/p7review_"+hash(JSON.stringify([kind,t.manifestSha256,p.runDayIndex,p.requestSha256]))+".json";
 };
 for(const a of d.entries){
  need(exact(a,["schema","reviewedCodeSha","manifestSha256","rightsSha256","runDayIndex","route","wire","routeTrust","expectedPublisherSessionLogin"])&&a.schema==="v39.uv022.detached-post-current-run-review.v1"&&a.reviewedCodeSha===t.reviewedCodeSha&&a.manifestSha256===t.manifestSha256&&a.rightsSha256===t.rightsSha256&&a.expectedPublisherSessionLogin===t.expectedPublisherSessionLogin&&exact(a.wire,["review"])&&realReviewSha(a.route?.requestSha256)&&a.route.requestSha256===a.wire.review?.requestSha256&&a.routeTrust?.reviewerPublicKeyPem===z.postReviewerPublicKeyPem&&a.routeTrust?.pins?.expectedReviewerFingerprintSha256===z.postReviewerFingerprintSha256&&a.wire.review.reviewerFingerprintSha256===z.postReviewerFingerprintSha256&&!seen.has(a.route.requestSha256),"POST_SUPPLY_MEMBER");
  const ref={runDayIndex:a.runDayIndex,requestSha256:a.route.requestSha256};
  const k=logicalPath(t,supplyKind,ref);seen.add(ref.requestSha256);refs.set(k,structuredClone(a));entries.push(Object.freeze(ref));
 }
 const authenticate=(kind,p,wire,now)=>{
  const a=refs.get(logicalPath(t,kind,p));
  need(a&&exact(wire,Object.keys(a))&&exact(wire.wire,["review","signatureBase64"])&&sameCanonicalSignedReviewValue({...wire,wire:{review:wire.wire.review}},a),"POST_SUPPLY_APPROVED_BYTES");
  const checked=inspectDetachedPostReviewForCustody({route:wire.route,wire:wire.wire,githubRunId},a.routeTrust,new Date(now).toISOString());
  const reviewed=utc(checked.reviewedAtUtc),valid=utc(checked.validUntilUtc);
  need(reviewed<=now&&now<valid&&valid-reviewed<=86400000&&(!prospectiveOnly||!checked.withinSignedDispatchWindow&&!checked.dispatchWindowClosed),"POST_SUPPLY_CLOCK");
  return {bytes:detachedPostReviewPreimage(wire.wire.review),reviewed,valid,checked};
 };
 return {t,logicalPath,authenticate,entries:Object.freeze(entries)};
}
export function createProductionDetachedPostSupplyPublisher(config){
 const compiled=compileDetachedPostSupply({...config,prospectiveOnly:true});
 const publish=createStoredReviewPublisher(config,compiled,"POST_SUPPLY");
 return wire=>publish({kind:supplyKind,permit:{runDayIndex:wire?.runDayIndex,requestSha256:wire?.route?.requestSha256},wire});
}
export function createProductionDetachedPostSupplyReader(config){
 const compiled=compileDetachedPostSupply({...config,prospectiveOnly:false});
 need(typeof config.pool?.connect==="function"&&typeof config.signal?.aborted==="boolean","POST_SUPPLY_READ_SCOPE");
 return async()=>{
  const selected=new Map(compiled.entries.map(p=>[compiled.logicalPath(compiled.t,supplyKind,p),p]));
  const rows=await readStoredReviewBatch(config.pool,compiled,supplyKind,selected,config.signal);
  const byPath=new Map(rows.map(x=>[compiled.logicalPath(compiled.t,supplyKind,x.ref),x.wire]));
  const entries=compiled.entries.flatMap(p=>{const w=byPath.get(compiled.logicalPath(compiled.t,supplyKind,p));return w?[w]:[]});
  const out={status:entries.length===compiled.entries.length?"POST_SUPPLY_READBACK_VERIFIED_NO_GO":"POST_SUPPLY_READBACK_PARTIAL_HOLD",selected:compiled.entries.length,verified:entries.length,unverified:compiled.entries.length-entries.length,providerCalls:0,databaseWrites:0,paidGo:false};
  return Object.freeze(Object.defineProperty(out,"privateInventoryBytes",{value:Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-inventory.v1",entries})),enumerable:false}));
 };
}

export function createProductionDetachedPostRouteReader(config){
 const {pool,githubRunId,mode="ACQUIRE"}=config;
 need(typeof pool?.connect==="function"&&["ACQUIRE","RECOVER"].includes(mode)&&(mode==="RECOVER"||postRun(githubRunId)),"POST_ROUTE_READER_SCOPE");
 const compiled=compileDetachedRouteArchive(config),{t,refs}=compiled;
 const list=[...refs.entries()].filter(([,ref])=>mode==="RECOVER"||ref.githubRunId===githubRunId);
 let cursor=0,running=false;
 return async ({limit,observedAtUtc,excludeRequestSha256s=[],signal})=>{
  need(!running&&int(limit,1,96)&&typeof signal?.aborted==="boolean"&&Array.isArray(excludeRequestSha256s)&&excludeRequestSha256s.every(sha),"POST_ROUTE_SCAN_SCOPE");
  if(signal.aborted||!list.length)return [];
  const priorClock=utc(observedAtUtc),excluded=new Set(excludeRequestSha256s),selected=new Map();
  // A page is consumed only after its exact restricted snapshot succeeds.
  // A transient checkout/read/rollback failure cannot skip a due route.
  let nextCursor=cursor;
  for(let i=0;i<list.length&&selected.size<limit;i++){
   const [key,ref]=list[nextCursor];nextCursor=(nextCursor+1)%list.length;
   if(!excluded.has(ref.requestSha256))selected.set(key,ref);
  }
  if(!selected.size)return [];
  running=true;
  try{
   const rows=await readStoredReviewBatch(pool,compiled,detachedRouteKind,selected,signal,priorClock);
   if(signal.aborted)return [];
   need(rows.length<=selected.size,"POST_ROUTE_SELECTED_READBACK_COUNT");
   // Do not discard an authenticated archived route merely because its
   // original dispatch hard latest has elapsed. The SOURCE/POST worker is
   // responsible for counting it as expired with ZERO paid dispatch; the
   // read-only recovery worker can still inspect its prior reservation.
   // Earlier filtering here hid expired signed routes from both counters.
   const projected=projectAuthenticatedDetachedPostRouteRows(rows,selected.size);
   cursor=nextCursor;
   return projected;
  }finally{running=false}
 };
}

 // W075/S039: reuse V0106 exact immutable temporary review transport.
 // Approved review and one-shot attempt marker are distinct paths with the
 // same signed expiry. The marker never contains raw/member identity bytes.
 const settlementKind="DETACHED_CONDITIONAL_SETTLEMENT",attemptKind="DETACHED_CONDITIONAL_ATTEMPT",preAttestationKind="DETACHED_PRE_ASSOCIATION";
 // The installed V0106 path guard requires exactly 64 hex digits. Reserve
 // a domain-tagged 16-digit prefix and keep a 192-bit scoped digest suffix.
 // This candidate has not been activated. No historical path is rewritten.
 // Separate approval/attempt prefixes allow a live, indexed metadata scan,
 // without reading unrelated signed wires or scanning all retained PRE.
 const settlementPathPrefix=kind=>"data-collection/phase5/frozen/p7review_"+hash("HKcode22/ReplitTranvr:"+kind+":v1").slice(0,16);
 function compileDetachedSettlementArchive({trust,packetPolicy,associationTrust}){
  const t=structuredClone(trust);publicDayKey(t);
  const authority=createDetachedSettlementAuthority({...associationTrust,packetPolicy}),p=authority.scope;
  need(p.manifestSha256===t.manifestSha256&&p.rightsSha256===t.rightsSha256&&p.reviewedCodeSha===t.reviewedCodeSha&&[t.dayReviewerFingerprintSha256,t.queryReviewerFingerprintSha256].every(x=>associationTrust.forbiddenSignerFingerprints.includes(x)),"DETACHED_SETTLEMENT_ARCHIVE_TRUST");
  const logicalPath=(_t,kind,ref)=>{
   need([settlementKind,attemptKind,preAttestationKind].includes(kind)&&exact(ref,["reference","runDayIndex"])&&int(ref.runDayIndex,1,31)&&typeof ref.reference?.groupId==="string"&&/^[a-f0-9-]{36}$/.test(ref.reference.groupId)&&realReviewSha(ref.reference.packetSha256),"DETACHED_SETTLEMENT_REF");
   return settlementPathPrefix(kind)+hash(JSON.stringify([kind,t.manifestSha256,ref.runDayIndex,ref.reference.groupId])).slice(0,48)+".json";
  };
  const authenticate=(kind,ref,wire,now)=>{
   if(kind!==preAttestationKind)return authority.verifySettlement(ref,wire,now);
   need(exact(wire,["member","attestation"])&&!Object.hasOwn(wire.member??{},"postFrameSha256"),"DETACHED_PRE_ARCHIVE_PROJECTION");
   const checked=authority.verifyPre({member:wire.member,reference:ref.reference},wire.attestation,now);
   need(checked.receipt.runDayIndex===ref.runDayIndex,"DETACHED_PRE_ARCHIVE_DAY");
   return checked;
  };
  return {t,logicalPath,authenticate,authority};
 }
 export function createProductionDetachedSettlementPublisher(config){
  const compiled=compileDetachedSettlementArchive(config),publish=createStoredReviewPublisher(config,compiled,"DETACHED_SETTLEMENT_REVIEW");
  return ({reference,wire})=>publish({kind:settlementKind,permit:reference,wire});
 }
 // The publisher is not a signer. Store only the exact independently
 // reviewed purpose-bound projection and its signature, under its signed
 // access ceiling. Never store original PRE bytes or a permanent mapping.
 // Exact existing restricted read; absence and conflicts remain distinct.
 export function createProductionDetachedPreAttestationPresenceReader(config){
  const {pool,signal}=config,compiled=compileDetachedSettlementArchive(config);
  need(typeof pool?.connect==="function"&&typeof signal?.aborted==="boolean","DETACHED_PRE_PRESENCE_SCOPE");
  return async(ref,at)=>{
   need(Number.isSafeInteger(at)&&at>=0,"DETACHED_PRE_PRESENCE_CLOCK");
   const path=compiled.logicalPath(compiled.t,preAttestationKind,ref);
   const presence=await readStoredReviewBatch(pool,compiled,preAttestationKind,new Map([[path,ref]]),signal,at,true);
   return presence.length===1?presence[0].state:"UNVERIFIED";
  };
 }
// Bounded exact archived presence after native committed references have
// been independently authenticated. Conflicting same-path references are
// held, never first-wins; unrelated peers retain independent verification.
export function createProductionDetachedPreAttestationPresenceBatchReader(config){
 const {pool,signal}=config,compiled=compileDetachedSettlementArchive(config);
 need(typeof pool?.connect==="function"&&typeof signal?.aborted==="boolean","DETACHED_PRE_PRESENCE_SCOPE");
 return async items=>{
  need(Array.isArray(items)&&items.length>=1&&items.length<=4&&items.every(x=>Number.isSafeInteger(x?.scopedAt)&&x.scopedAt>=0),"DETACHED_PRE_PRESENCE_BATCH_SCOPE");
  const paths=new Map(),states=new Map(),conflictingPaths=new Set();
  for(const {ref} of items){
   const key=researchDigest(ref),path=compiled.logicalPath(compiled.t,preAttestationKind,ref);
   states.set(key,"UNVERIFIED");
   if(paths.has(path)&&researchDigest(paths.get(path))!==key)conflictingPaths.add(path);
   else paths.set(path,ref);
  }
  for(const path of conflictingPaths)paths.delete(path);
  if(signal.aborted||!paths.size)return states;
  const rows=await readStoredReviewBatch(pool,compiled,preAttestationKind,paths,signal,Math.max(...items.map(x=>x.scopedAt)),true);
  for(const x of rows)states.set(researchDigest(x.ref),x.state);
  return states;
 };
}

 export function createProductionDetachedPreAttestationPublisher(config){
  const compiled=compileDetachedSettlementArchive(config),publish=createStoredReviewPublisher(config,compiled,"DETACHED_PRE_ATTESTATION");
  return ({reference,member,wire})=>publish({kind:preAttestationKind,permit:reference,wire:{member,attestation:wire}});
 }
 // Separately count fully authenticated rows whose lawful source lifetime
// elapses between the initial read and the final restricted DB clock.
// They are missing observations, never inferred successful POST labels.
export function partitionDetachedReviewPageByReadbackClock(rows,observedAtMs){
 need(Array.isArray(rows)&&Number.isSafeInteger(observedAtMs)&&observedAtMs>=0,"DETACHED_REVIEW_FINAL_CLOCK");
 const live=[];let expiredRows=0;
 for(const row of rows){
  if(Number.isSafeInteger(row?.expiry)&&observedAtMs<row.expiry)live.push(row);
  else expiredRows++;
 }
 return Object.freeze({rows:live,expiredRows});
}

// Final protected settlement reserves its first page for the earliest
// signed authority expiry. After that, use an exact existing tuple rank
// for coverage only when there is headroom. A tight deadline means continue
// in expiry order rather than jump past the remaining urgent prefix.
// This is ordering, not a claim of deadline capacity or durable coverage.
export function prioritizeSettlementPage({pagesAdvanced,earliestExpiryMs,now,headroomMs}){
 need(int(pagesAdvanced,0,1000000)&&Number.isSafeInteger(now)&&now>=0&&int(headroomMs,1,180000)&&
 (earliestExpiryMs===null||Number.isSafeInteger(earliestExpiryMs)),"SETTLEMENT_PRIORITY_SCOPE");
 if(pagesAdvanced===0)return "EARLIEST";
 if(pagesAdvanced!==1||earliestExpiryMs===null||earliestExpiryMs-now<=headroomMs)return "CONTINUE";
 return "ROTATE_AFTER_EARLIEST";
}

function createDetachedSettlementReviewPage(pool,compiled,signal,kind=settlementKind,runDayIndexes=null,deadlineHeadroomMs=null){
  // A current-run POST issuer must not consume its bounded page on another
  // day outside the exact authenticated route reference set. The generic
  // retained settlement selector still scans its existing full scope.
  const days=runDayIndexes===null?null:[...new Set(runDayIndexes)].sort((a,b)=>a-b);
  need(days===null||(days.length>0&&days.length<=31&&days.every(d=>int(d,1,31))),"DETACHED_REVIEW_DAY_SCOPE");
  need(deadlineHeadroomMs===null||kind===settlementKind&&int(deadlineHeadroomMs,1,180000),"SETTLEMENT_PRIORITY_CONFIG");
  let cursor=null,pagesAdvanced=0;
  return async limit=>{
   const {t}=compiled,c=await pool.connect();let rollback=false;
   try{
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'");
    const now=await readerClock(c,t);await checkPreReviewTransport(c);
    // S203 (G15): same shape as the later-PRE shard rotation (G14 P0-C). A
    // fresh process has no scan-cursor memory, so every wake previously
    // began this keyset scan at NULL - the single earliest-expiry row of
    // the whole matching archive, every time. If that prefix no longer
    // needs this sweep, later rows can go unreached until it expires. Seed
    // a fresh cursor from a point inside the actual matching range, via one
    // extra read-only aggregate in this same snapshot, using the same
    // rotationMix (S203) keyed to the authenticated DB clock - no stored
    // cursor, no schema change, and no effect when one page already covers
    // everything (range.n<=limit) or mid-wake (cursor already set).
    let seed=null;
    if(deadlineHeadroomMs===null?cursor===null:pagesAdvanced===1&&cursor!==null){
     const rangeSql="SELECT MIN(retention_not_after_utc) lo,MAX(retention_not_after_utc) hi,COUNT(*)::int n FROM "+PACKET+
      " WHERE logical_path LIKE $1 AND kind=$2 AND manifest_sha256=$3 AND rights_sha256=$4 AND reviewed_code_sha=$5 AND retention_not_after_utc>clock_timestamp()"+
      (days!==null?" AND run_day_index=ANY($6::integer[])":"");
     const rangeArgs=[settlementPathPrefix(kind)+"%","PHASE7_SIGNED_REVIEW",t.manifestSha256,t.rightsSha256,t.reviewedCodeSha,...(days===null?[]:[days])];
     const range=one(await c.query(rangeSql,rangeArgs));
     const lo=range.lo instanceof Date?range.lo.getTime():null,hi=range.hi instanceof Date?range.hi.getTime():null;
     if(deadlineHeadroomMs!==null){
      const priority=prioritizeSettlementPage({pagesAdvanced,earliestExpiryMs:lo,now,headroomMs:deadlineHeadroomMs});
      // Exact tuple ranks avoid preferential sampling of a tiny group
      // separated by a large timestamp gap. Never synthesize a key.
      if(priority==="ROTATE_AFTER_EARLIEST"&&range.n>limit)
       seed=await readDetachedSettlementTieSeed(c,{packetTable:PACKET,prefix:rangeArgs[0],trust:t,days,n:range.n,limit,now});
     }else{
      seed=seedDetachedSettlementCursorBound(lo,hi,range.n,limit,now);
      // Existing non-final review/discovery path remains compatible.
      if(seed===null&&range.n>limit&&Number.isFinite(lo)&&hi===lo)
       seed=await readDetachedSettlementTieSeed(c,{packetTable:PACKET,prefix:rangeArgs[0],trust:t,days,n:range.n,limit,now});
     }
    }
    // PostgreSQL timestamps can retain microseconds. The pg driver's Date
    // truncates them, which would select the same tail row indefinitely.
    // Keep the exact database ordering key solely for read pagination.
    let sql=packetSql.replace("SELECT logical_path",
     `SELECT to_char(retention_not_after_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_expiry_utc,logical_path`)
     .replace("logical_path=$1 AND kind=$2","logical_path LIKE $1 AND kind=$2 AND manifest_sha256=$4 AND rights_sha256=$5 AND reviewed_code_sha=$6 AND retention_not_after_utc>clock_timestamp() AND ($7::timestamptz IS NULL OR (retention_not_after_utc,logical_path)>($7::timestamptz,$8::text)) ORDER BY retention_not_after_utc,logical_path LIMIT $9");
    if(days!==null)sql=sql.replace(" AND ($7::timestamptz IS NULL"," AND run_day_index=ANY($10::integer[]) AND ($7::timestamptz IS NULL");
    const args=[settlementPathPrefix(kind)+"%","PHASE7_SIGNED_REVIEW",65000,t.manifestSha256,t.rightsSha256,t.reviewedCodeSha,seed?.expiry??cursor?.expiry??null,seed?.path??cursor?.path??null,limit,...(days===null?[]:[days])];
    let q=await c.query(sql,args);
    // Reaching the end of the ordered inventory is not an empty study.
    // Wrap once in this same read-only snapshot instead of reporting an
    // idle wake before the next page. A failed query still leaves the
    // committed cursor untouched. A seeded (not stored) cursor that landed
    // past the last matching row also wraps to the true beginning.
    if((cursor||seed)&&q.rowCount===0&&q.rows?.length===0)
     q=await c.query(sql,[...args.slice(0,6),null,null,...args.slice(8)]);
    need(Array.isArray(q.rows)&&q.rowCount===q.rows.length&&q.rows.length<=limit&&new Set(q.rows.map(x=>x.logical_path)).size===q.rows.length,"DETACHED_SETTLEMENT_PAGE_COUNT");
    const rows=[];let invalidRows=0;
    for(const v of q.rows){
     try{
      need(v.logical_path.startsWith(settlementPathPrefix(kind))&&(days===null||days.includes(v.run_day_index)),"DETACHED_SETTLEMENT_PATH");
      const wire=json(v.payload_bytes,100,65000);
      const signed=kind===preAttestationKind?wire.attestation:wire;
      need(exact(signed,["payloadBase64","signatureBase64"])&&typeof signed.payloadBase64==="string"&&signed.payloadBase64.length<=22000,"DETACHED_SETTLEMENT_WIRE");
      // Unauthenticated parsing supplies only the locator. Authentication
      // rechecks the signature, complete bytes and exact path before use.
      const candidate=json(Buffer.from(signed.payloadBase64,"base64"),100,16000),ref={reference:candidate.reference,runDayIndex:candidate.runDayIndex};
      need(compiled.logicalPath(t,kind,ref)===v.logical_path,"DETACHED_SETTLEMENT_PATH_DRIFT");
      rows.push({ref,...authenticateStoredReviewRow(v,compiled,kind,ref,v.logical_path,now)});
     }catch{invalidRows++;/* Invalid signed peer is not an empty archive. */}
    }
    const final=await readerClock(c,t);need(final>=now&&final-now<=120000,"DETACHED_SETTLEMENT_PAGE_CLOCK");
    rollback=true;await c.query("ROLLBACK");
    if(signal.aborted)return {rows:[],invalidRows:0,expiredRows:0,observedAtMs:final,advance:()=>{}};
    const last=q.rows.at(-1);
    if(last)need(typeof last.cursor_expiry_utc==="string"&&
     /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(last.cursor_expiry_utc)&&
     utc(last.cursor_expiry_utc.slice(0,23)+"Z")===db(last.retention_not_after_utc),"DETACHED_SETTLEMENT_CURSOR_CLOCK");
    const next=last?{expiry:last.cursor_expiry_utc,path:last.logical_path}:null;
    // A successful archive snapshot is not a completed selection. Advance
    // only when its consumer finishes the subsequent read-only checks;
    // transient failures must not skip a short-lived approval.
    const visible=partitionDetachedReviewPageByReadbackClock(rows,final);
    return {rows:visible.rows,invalidRows,expiredRows:visible.expiredRows,observedAtMs:final,advance:()=>{if(!signal.aborted){cursor=next;pagesAdvanced++}}};
   }finally{try{if(!rollback)await c.query("ROLLBACK")}finally{c.release(true)}}
  };
 }
 // Discovery never consumes a write attempt. At the actual settlement
 // boundary, a new acknowledged marker permits one write; an existing or
 // unknown marker is readback-only. The same protected admission is checked
 // again by the writer. No raw/source/paid actor is needed for settlement.
 export function createProductionDetachedSettlementSelector(config){
  const {pool,fragmentReader,fragmentReaderLogin,packetPolicy,assertCommissioned,signal,mode,writerPool,authorizeAttempt}=config;
  need(typeof pool?.connect==="function"&&typeof fragmentReader?.connect==="function"&&pool!==fragmentReader&&["SETTLE","RECONCILE_ONLY"].includes(mode)&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&(mode==="SETTLE"?typeof writerPool?.connect==="function"&&writerPool!==pool&&writerPool!==fragmentReader&&typeof authorizeAttempt==="function":writerPool===undefined&&authorizeAttempt===undefined),"DETACHED_SETTLEMENT_SELECTOR_SCOPE");
  const compiled=compileDetachedSettlementArchive(config),scan=createDetachedSettlementReviewPage(pool,compiled,signal,settlementKind,null,config.deadlineHeadroomMs??null);
  const claim=mode==="SETTLE"?createStoredReviewPublisher({writerPool,readerPool:pool,assertCommissioned,signal},compiled,"DETACHED_SETTLEMENT_ATTEMPT"):null;
  let running=false,claiming=false;
  const selected=new Map();
  const admitted=async callerSignal=>!signal.aborted&&!callerSignal.aborted&&await assertCommissioned()===true&&!signal.aborted&&!callerSignal.aborted;
  const select=async({limit,excludePacketIds=[],signal:callerSignal})=>{
   need(!running&&!claiming&&int(limit,1,96)&&Array.isArray(excludePacketIds)&&typeof callerSignal?.aborted==="boolean","DETACHED_SETTLEMENT_SELECTOR_INPUT");running=true;selected.clear();
   try{
    need(await admitted(callerSignal),"DETACHED_SETTLEMENT_SELECTION_HELD");
    const page=await scan(limit),excluded=new Set(excludePacketIds),rows=page.rows.filter(v=>!excluded.has(v.ref.reference.groupId));
    const excludedFromPage=page.rows.length-rows.length;
    const pageResult=(out,unverified)=>Object.defineProperties(out,{unverified:{value:unverified,enumerable:false},excludedFromPage:{value:excludedFromPage,enumerable:false}});
    need(await admitted(callerSignal),"DETACHED_SETTLEMENT_SELECTION_HELD");
    if(!rows.length){
     // A malformed immutable peer is not an empty population. Advance
     // only the read cursor so independent approvals on later pages can
     // proceed; retain the unverified count and revisit on the next scan.
     // No marker or writer is invoked for the rejected page.
     page.advance();
     return pageResult([],page.invalidRows+page.expiredRows);
    }
    const batch=await readRetainedCanonicalPreBatch({reader:fragmentReader,expectedLogin:fragmentReaderLogin,policy:packetPolicy,references:rows.map(x=>x.ref.reference),assertCommissioned,signal});
    need(batch.status!=="RETAINED_FRAGMENT_HOLD"&&await admitted(callerSignal),"DETACHED_SETTLEMENT_SELECTION_HELD");
    // A successful restricted read can establish that this page's
    // independently retained fragments are missing or invalid. Yield
    // only the read cursor in that case, retaining the unverified count;
    // a transport/commissioning failure above still leaves it untouched.
    // Neither case authorizes a marker, write or paid POST.
    need(Array.isArray(batch.privateFragments)&&typeof batch.observedAtUtc==="string"&&
     utc(batch.observedAtUtc)>=page.observedAtMs,"DETACHED_SETTLEMENT_FRAGMENT_CLOCK");
    if(!batch.privateFragments.length){
     need(batch.status==="RETAINED_FRAGMENT_PARTIAL_READBACK"&&
      Number.isSafeInteger(batch.missing)&&Number.isSafeInteger(batch.rejected)&&
      batch.missing+batch.rejected===rows.length,"DETACHED_SETTLEMENT_FRAGMENT_UNAVAILABLE");
     page.advance();
     return pageResult([],page.invalidRows+page.expiredRows+rows.length);
    }
    const fragments=new Map(batch.privateFragments.map(f=>[f.packet.rows[0].releaseRowId,f])),out=[],conflicts=new Set();
    const now=utc(batch.observedAtUtc);need(now>=page.observedAtMs,"DETACHED_SETTLEMENT_CLOCK_REGRESSION");
    for(const row of rows){
     if(!await admitted(callerSignal)){selected.clear();need(false,"DETACHED_SETTLEMENT_SELECTION_HELD")}
     try{
      const fragment=fragments.get(row.ref.reference.rowId);if(!fragment)continue;
      const checked=compiled.authority.assemble(row.ref,row.wire,fragment,now),id=checked.bundle.packet.packetId;
      if(conflicts.has(id))continue;
      if(selected.has(id)){selected.delete(id);conflicts.add(id);continue}
      selected.set(id,{row,checked});
     }catch{/* Independent invalid or expired fragment is not a label. */}
    }
    if(!await admitted(callerSignal)){selected.clear();need(false,"DETACHED_SETTLEMENT_SELECTION_HELD")}
    page.advance();
    for(const {checked} of selected.values())out.push(mode==="SETTLE"?{mode:"SETTLE",...checked}:{mode:"RECONCILE_ONLY",bundle:checked.bundle,approvalSha256:checked.approvalSha256});
    // A valid peer can settle even if another signed approval is invalid,
    // conflicting or lacks its retained fragment. Carry only the aggregate
    // count across the existing bounded receiver; no source identity or
    // private member detail leaves the protected selector.
    return pageResult(out,page.invalidRows+page.expiredRows+rows.length-selected.size);
   }finally{running=false}
  };
  if(mode==="SETTLE")Object.defineProperty(select,"claimOnce",{value:async(entry,callerSignal)=>{
   need(!running&&!claiming&&typeof callerSignal?.aborted==="boolean","DETACHED_SETTLEMENT_ATTEMPT_SCOPE");claiming=true;
   try{
    const id=entry?.bundle?.packet?.packetId,chosen=selected.get(id);
    need(chosen&&entry.mode==="SETTLE"&&researchDigest(entry)===researchDigest({mode:"SETTLE",...chosen.checked}),"DETACHED_SETTLEMENT_UNSELECTED_ATTEMPT");
    const {row,checked}=chosen;
    const admission={packetId:id,bundleSha256:researchDigest(checked.bundle),approvalSha256:checked.approvalSha256,reviewedAtUtc:checked.reviewedAtUtc,authorityExpiresAtUtc:checked.authorityExpiresAtUtc,researchExpiryUtc:packetPolicy.contract.researchExpiryUtc};
    // No marker has been attempted yet. A transient read-only admission
    // failure must not force this exact bundle into readback-only forever.
    try{
     if(!await admitted(callerSignal)||await authorizeAttempt(Object.freeze(admission))!==true||!await admitted(callerSignal))return "HOLD";
    }catch{return "HOLD"}
    selected.delete(id);
    try{
     const marker=await claim({kind:attemptKind,permit:row.ref,wire:row.wire});
     return marker.status==="DETACHED_SETTLEMENT_ATTEMPT_COMMITTED_VERIFIED"&&marker.insertAttempted===true&&marker.commitAcknowledged===true&&marker.verified===true&&await admitted(callerSignal)?"FRESH":"RECONCILE_ONLY";
    }catch{return "RECONCILE_ONLY"}
   }finally{claiming=false}
  }});
  return select;
 }

 // Independent optional attestation sweep over the existing signed current
 // later roster. It never claims a task or holds base PRE while waiting
 // for a future POST route. Existing published proofs remain exact.
 // The original roster/field-proof trust is not the successor executable
 // approval. Only the reviewed code may differ in an explicitly supplied
 // archive projection; every other original study/actor/cycle pin is exact.
 export function bindDetachedPreAttestationArchiveTrust(original,archiveTrust=original){
  need(original&&archiveTrust&&/^[a-f0-9]{40}$/.test(original.reviewedCodeSha??"")&&/^[a-f0-9]{40}$/.test(archiveTrust.reviewedCodeSha??""),"DETACHED_PRE_ARCHIVE_CODE");
  const a=structuredClone(original),b=structuredClone(archiveTrust);
  need(isDeepStrictEqual(a,{...b,reviewedCodeSha:a.reviewedCodeSha}),"DETACHED_PRE_ARCHIVE_STUDY_DRIFT");
  return Object.freeze(b);
 }
 // S200: the attestation sweep's tally, page processor, accounting and walk
// settlement are module functions so the production sweep and the contract
// tests execute the same code. Issuance is checked before every read and before
// every wire, so no page can carry a batch past its issue budget.
export function makeDetachedPreTally(out,stages){
 return reason=>{const key=detachedPreUnverifiedReasons.includes(reason)?reason:"MEMBER_EXCEPTION";out.unverified++;stages[key]=(stages[key]??0)+1};
}
export async function processDetachedPreAttestationPage(entries,c){
 c.out.selected+=entries.length;
 let pageIssued=0,preparedReaders=[];
 for(let i=0;i<entries.length;i++){
  const entry=entries[i];
  // Issue budget spent: members not yet read in this page were never evaluated
  // in this wake. They leave selected and are read again by a later wake.
  if(c.out.issued>=c.limit){c.out.selected-=entries.length-i;return {issued:pageIssued,stop:false,issueBound:true}}
  // Clean stop, not a hold: the wires already issued remain a BATCH_NO_GO batch.
  if(Date.now()>=c.softDeadlineMs)return {issued:pageIssued,stop:true,softDeadline:true};
  if(c.signal.aborted){c.out.status="DETACHED_PRE_ATTESTATION_HOLD";return {issued:pageIssued,stop:true}}
  try{
   if(await c.assertCommissioned()!==true||c.signal.aborted){c.out.status="DETACHED_PRE_ATTESTATION_HOLD";return {issued:pageIssued,stop:true}}
  }catch{c.out.status="DETACHED_PRE_ATTESTATION_COMMISSIONING_UNAVAILABLE";return {issued:pageIssued,stop:true}}
  try{
   // Do not prepare beyond the remaining issue budget. Archive presence
   // is batched; signing and original reconstruction stay member-local.
   if(typeof c.read.prepareBatch==="function"&&!preparedReaders.length){
    const count=Math.min(4,entries.length-i,c.limit-c.out.issued);
    preparedReaders=await c.read.prepareBatch(entries.slice(i,i+count),c.softDeadlineMs);
    need(Array.isArray(preparedReaders)&&preparedReaders.length===count&&preparedReaders.every(x=>typeof x==="function"),"DETACHED_PRE_BATCH_READERS");
   }
   const e=await (preparedReaders.length?preparedReaders.shift()():c.read(entry));if(!e){c.tally("MEMBER_EXCEPTION");continue}
   if(e.status==="DETACHED_PRE_ATTESTATION_NOT_ISSUED"){c.tally(e.reason);continue}
   if(e.status==="DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED"){c.out.alreadyVerified++;continue}
   // A failed global admission after the scoped read is not a member
   // defect. Never issue a further wire or report a completed scan.
   try{if(await c.assertCommissioned()!==true||c.signal.aborted){c.out.status="DETACHED_PRE_ATTESTATION_HOLD";return {issued:pageIssued,stop:true}}}
   catch{c.out.status="DETACHED_PRE_ATTESTATION_COMMISSIONING_UNAVAILABLE";return {issued:pageIssued,stop:true}}
   const review=c.issue(e);
   if(review.issued!==1){c.tally("ISSUER_REJECTED");continue}
   const item=Object.freeze({reference:review.privateReference,member:review.privateMember,wire:review.privateWire});
   c.wires.push(item);c.out.issued++;pageIssued++;
  }catch{c.tally("MEMBER_EXCEPTION")}
 }
 return {issued:pageIssued,stop:false};
}
export function finishDetachedPreAttestationSweep({out,wires,stages,walk,limit}){
 const remaining=out.selected-out.issued-out.alreadyVerified-out.unverified;
 need(remaining>=0,"DETACHED_PRE_SWEEP_ACCOUNTING");
 // Fail closed: a batch above the issue bound cannot be serialized and must not reach the handoff.
 need(out.issued>=0&&out.issued<=limit,"DETACHED_PRE_SWEEP_ISSUE_BOUND");
 // S201: a sweep that never settled a walk (selection failure, early hold) has
 // no coverage evidence. It is never complete.
 if(typeof out.coverageComplete!=="boolean")out.coverageComplete=false;
 if(!Number.isSafeInteger(out.heldShards))out.heldShards=0;
 if(remaining){out.unverified+=remaining;stages.NOT_EVALUATED=(stages.NOT_EVALUATED??0)+remaining}
 const unverifiedStages=reconcileDetachedPreUnverifiedStages(stages,out.unverified);
 if(unverifiedStages&&Object.keys(unverifiedStages).length)out.unverifiedStages=unverifiedStages;
 if(walk)Object.defineProperty(out,"walk",{value:walk,enumerable:false});
 return Object.freeze(Object.defineProperty(out,"privateWires",{value:Object.freeze(wires),enumerable:false}));
}
// S200: a walk that ends before reading any page has no evidence for an empty
// batch. Without this, a soft deadline that passes during setup reads as NO_DUE_WORK.
export function settleDetachedPreAttestationWalk(out,walk){
 if(walk.stopped==="ABORTED")out.status="DETACHED_PRE_ATTESTATION_HOLD";
 else if(walk.stopped==="SOFT_DEADLINE"&&walk.pages===0)out.status="DETACHED_PRE_ATTESTATION_SELECTION_UNAVAILABLE";
 // S201: the receipt states whether every eligible shard was read. A held shard
 // or an early stop is partial coverage; the publisher must not call it complete.
 out.heldShards=walk.heldShards;out.coverageComplete=walk.coverageComplete===true;
 return out;
}
// The production sweep and the contract tests run this one sequence: the walk,
// then settlement, then accounting. A selection failure is a hold, not an empty batch.
export async function walkDetachedPreAttestationSweep({input,signal,limit,softDeadlineMs,ctx,out,wires,stages}){
 let walk;
 try{walk=await walkLaterPreInputPages({input,signal,issueLimit:limit,examineLimit:DETACHED_PRE_WALK.examineLimit,maxPages:DETACHED_PRE_WALK.pageLimit,processPage:entries=>processDetachedPreAttestationPage(entries,ctx),softDeadlineMs})}
 catch{out.status="DETACHED_PRE_ATTESTATION_SELECTION_UNAVAILABLE";return finishDetachedPreAttestationSweep({out,wires,stages,walk:null,limit})}
 settleDetachedPreAttestationWalk(out,walk);
 return finishDetachedPreAttestationSweep({out,wires,stages,walk,limit});
}
export function createStoredProductionDetachedPreAttestationSweep({readerPool,sourcePool,scopedPool,trust,archiveTrust,scope,calendar,prospectiveTiming,archive,sourceReadTrust,packetPolicy,associationTrust,preSigningKey,assertCommissioned,signal,limit,readReviewedSupplemental,reviewedSupplementalSources,softDeadlineMs=Infinity}){
  need([readerPool,sourcePool,scopedPool].every(x=>typeof x?.connect==="function")&&new Set([readerPool,sourcePool,scopedPool]).size===3&&int(limit,1,96)&&typeof signal?.aborted==="boolean"&&typeof assertCommissioned==="function"&&scope?.approvedCodeSha===trust?.reviewedCodeSha&&scope.manifestSha256===trust.manifestSha256&&scope.rightsSha256===trust.rightsSha256&&archive?.policySha256===packetPolicy?.reviewSha256&&associationTrust?.forbiddenSignerFingerprints?.includes(archive.proofReviewerFingerprintSha256),"DETACHED_PRE_SWEEP_SCOPE");
  // Reuse the same exact prospective execution-profile pins as PRE.
  // Otherwise a verified T6 committed under the earlier reviewed claim
  // window cannot be discovered by this attestation until C-180s.
  const executionProfile=bindProspectiveExecutionProfile(prospectiveTiming,scope);
  const input=createStoredProductionLaterPreInput({pool:readerPool,trust,scope,calendar,selectionPurpose:"PRE_EXECUTION",attestHorizons:DETACHED_PRE_ATTESTATION_HORIZONS,...(executionProfile?{prospectiveTiming:executionProfile}:{})});
  const attestationTrust=bindDetachedPreAttestationArchiveTrust(trust,archiveTrust);
  const proofReader=createProductionPreProofBatchReader({...archive,trust,pool:readerPool}),authority=createDetachedSettlementAuthority({...associationTrust,packetPolicy});
  need(authority.scope.reviewedCodeSha===attestationTrust.reviewedCodeSha&&[trust.dayReviewerFingerprintSha256,trust.queryReviewerFingerprintSha256].every(x=>associationTrust.forbiddenSignerFingerprints.includes(x)),"DETACHED_PRE_SWEEP_TRUST");
  const readArchivePresence=createProductionDetachedPreAttestationPresenceReader({pool:readerPool,trust:attestationTrust,packetPolicy,associationTrust,signal});
  const readArchivePresenceBatch=createProductionDetachedPreAttestationPresenceBatchReader({pool:readerPool,trust:attestationTrust,packetPolicy,associationTrust,signal});
  const read=createProductionDetachedPreEvidenceReader({sourcePool,scopedPool,scope,sourceReadTrust,packetPolicy,readArchivePresence,readArchivePresenceBatch,fieldProofTrust:{policySha256:archive.policySha256,reviewerPublicKeyPem:archive.proofReviewerPublicKeyPem,reviewerFingerprintSha256:archive.proofReviewerFingerprintSha256},authenticatePacket:input.authenticatePacket,readFieldProofBatch:proofReader,assertCommissioned,signal,readReviewedSupplemental,reviewedSupplementalSources});
  return createDetachedPreSweepFence(async()=>{
   const out={status:"DETACHED_PRE_ATTESTATION_BATCH_NO_GO",selected:0,issued:0,unverified:0,alreadyVerified:0,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false},wires=[],stages={};
   // Every unverified member is tallied under exactly one closed reason.
   const tally=makeDetachedPreTally(out,stages);
   const finish=()=>finishDetachedPreAttestationSweep({out,wires,stages,walk:null,limit});
   {
    // These are read-only preflight boundaries. A transient failure must
    // not terminate the independent review lane or imply no due work.
    try{if(signal.aborted||await assertCommissioned()!==true||signal.aborted){out.status="DETACHED_PRE_ATTESTATION_HOLD";return finish()}}
    catch{out.status="DETACHED_PRE_ATTESTATION_COMMISSIONING_UNAVAILABLE";return finish()}
    const ctx={out,wires,tally,limit,read,issue:e=>authority.issuePre({evidence:e,preSigningKey}),assertCommissioned,signal,softDeadlineMs};
    // S199: one wake walks the reader's (day, shard) pages, so already-attested
    // members never hold the first shard. Issuance stays capped at limit (96);
    // attested members consume only the examine budget. See
    // server/collection/detached-pre-walk.mjs for the bounds and their residual.
    return walkDetachedPreAttestationSweep({input,signal,limit,softDeadlineMs,ctx,out,wires,stages});
   }
  });
 }

// No new scheduler or authority. One protected independent POST-review
// tick over approved route references and live authenticated PRE projections.
// A bounded complete route scope avoids first-match selection of ambiguities.
// Read only after W, never dispatch a request or open expired PRE custody.
export function createStoredProductionDetachedSettlementSweep({readerPool,sourcePool,fragmentReader,fragmentReaderLogin,trust,packetPolicy,associationTrust,routeReferences,postSigningKey,assertCommissioned,signal,limit}){
 need([readerPool,sourcePool,fragmentReader].every(x=>typeof x?.connect==="function")&&new Set([readerPool,sourcePool,fragmentReader]).size===3&&int(limit,1,96)&&Array.isArray(routeReferences)&&int(routeReferences.length,1,96)&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean","DETACHED_POST_SWEEP_SCOPE");
 const compiled=compileDetachedSettlementArchive({trust,packetPolicy,associationTrust}),authority=compiled.authority;
 const routePins=structuredClone(routeReferences);
 need(routePins.every(x=>x.trust?.pins?.expectedConditionalPolicySha256===authority.scope.conditionalPolicySha256&&associationTrust.forbiddenSignerFingerprints.includes(x.trust.pins.expectedReviewerFingerprintSha256)),"DETACHED_POST_SWEEP_ROUTE_AUTHORITY");
 const readRoutes=createProductionDetachedPostRouteReader({pool:readerPool,trust,references:routePins,mode:"RECOVER"}),scan=createDetachedSettlementReviewPage(readerPool,compiled,signal,preAttestationKind,routePins.map(x=>x.runDayIndex));
 let running=false;
 const admitted=async()=>{try{return !signal.aborted&&await assertCommissioned()===true&&!signal.aborted}catch{return false}};
 return async()=>{
  need(!running,"DETACHED_POST_SWEEP_OVERLAP");running=true;
  const wires=[],out={status:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:0,issued:0,unverified:0,alreadyVerified:0,notDue:0,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false};
  // Keep only fixed, aggregate stage markers in the sanitized receipt. This
  // distinguishes a missing route/evidence peer from signer rejection after
  // a hold, without exposing a flight, path, wire, SQL detail or exception.
  const unverifiedStages={invalidStoredReview:0,expiredStoredReview:0,presenceConflict:0,routeSetIncomplete:0,routeMatchUnavailable:0,
   routeCustodyUnverified:0,associationEvidenceUnavailable:0,settlementSignatureUnavailable:0,notEvaluated:0};
  const markUnverified=stage=>{out.unverified++;unverifiedStages[stage]++};
  const finish=()=>{
   // A selected row which never reached its next read/sign boundary is
   // unresolved, not absent or verified. Preserve exact accounting even
   // when the archive fails or STOP arrives after the first page.
   const remaining=out.selected-out.issued-out.alreadyVerified-out.notDue-out.unverified;
   need(remaining>=0,"DETACHED_POST_SWEEP_ACCOUNTING");
   out.unverified+=remaining;unverifiedStages.notEvaluated+=remaining;
   return Object.freeze(Object.defineProperties(out,{
    privateWires:{value:Object.freeze(wires),enumerable:false},
    unverifiedStages:{value:Object.freeze({...unverifiedStages}),enumerable:true}
   }));
  };
  try{
   if(!await admitted()){out.status="DETACHED_POST_SWEEP_HOLD";return finish()}
   let page;
   try{page=await scan(limit)}
   catch{out.status="DETACHED_POST_SWEEP_SELECTION_UNAVAILABLE";return finish()}
   out.selected=page.rows.length+page.invalidRows+page.expiredRows;
   if(page.invalidRows)unverifiedStages.invalidStoredReview=page.invalidRows;
   if(page.expiredRows)unverifiedStages.expiredStoredReview=page.expiredRows;
   out.unverified=page.invalidRows+page.expiredRows;
   const due=page.rows.filter(x=>x.wire.member.firstScheduledDepartureMs+7200000<=page.observedAtMs);
   out.notDue=page.rows.length-due.length;
   if(!await admitted()){out.status="DETACHED_POST_SWEEP_HOLD";return finish()}
   if(!page.rows.length){page.advance();return finish()}
   if(!due.length){page.advance();return finish()}
   const selected=new Map(due.map(x=>[compiled.logicalPath(compiled.t,settlementKind,x.ref),x.ref]));
   let presence,routes;
   try{
    presence=await readStoredReviewBatch(readerPool,compiled,settlementKind,selected,signal,page.observedAtMs,true);
    if(!await admitted()){out.status="DETACHED_POST_SWEEP_HOLD";return finish()}
    need(presence.length===selected.size,"DETACHED_POST_SWEEP_PRESENCE_COUNT");
    out.alreadyVerified=presence.filter(x=>x.state==="VERIFIED").length;
    const presenceConflicts=presence.filter(x=>x.state==="UNVERIFIED").length;
    out.unverified+=presenceConflicts;unverifiedStages.presenceConflict=presenceConflicts;
    // Existing exact verified approvals and not-due peers need no original
    // POST read. A conflicting archive path is unverified, never absent.
    if(!presence.some(x=>x.state==="ABSENT")){page.advance();return finish()}
    routes=await readRoutes({limit:routePins.length,observedAtUtc:new Date(page.observedAtMs).toISOString(),signal});
   }catch{out.status="DETACHED_POST_SWEEP_SELECTION_UNAVAILABLE";return finish()}
   // Presence is tied to the exact study-day/archive path, not a bare group.
   const absent=new Set(presence.filter(x=>x.state==="ABSENT").map(x=>compiled.logicalPath(compiled.t,settlementKind,x.ref)));
   const dayByRequest=new Map(routePins.map(x=>[x.requestSha256,x.runDayIndex]));
   const groups=new Map();
   for(const row of due){
    if(!absent.has(compiled.logicalPath(compiled.t,settlementKind,row.ref)))continue;
    const m=row.wire.member,T=m.firstScheduledDepartureMs,W=T+7200000;
    const dayRoutes=routes.filter(r=>dayByRequest.get(r.input.route.requestSha256)===row.ref.runDayIndex);
    const expectedDayRoutes=routePins.filter(r=>r.runDayIndex===row.ref.runDayIndex).length;
    const candidates=dayRoutes.filter(r=>{const g=r.input.route;return g.airportIcao===m.originIcao&&utc(g.plannedSourceFromUtc)<=T&&T<utc(g.plannedSourceToUtc)&&utc(g.postDispatchEarliestUtc)>=T&&utc(g.postDispatchEarliestUtc)<=W;});
    // If the configured exact authority contains an overlapping route
    // whose archive is absent, do not pretend the surviving route is unique:
    // require the complete authenticated set for this study day only.
    // Missing/expired routes on a different day cannot veto this member.
    if(dayRoutes.length!==expectedDayRoutes){markUnverified("routeSetIncomplete");continue}
    if(candidates.length!==1){markUnverified("routeMatchUnavailable");continue}
    const r=candidates[0];
    let custody;try{custody=inspectDetachedPostReviewForCustody(r.input,r.trust,new Date(page.observedAtMs).toISOString())}catch{markUnverified("routeCustodyUnverified");continue}
    const k=r.input.route.requestSha256,deadline=Math.min(utc(custody.validUntilUtc),m.associationExpiryMs);
    if(!groups.has(k))groups.set(k,{route:r,deadline,entries:[]});
    const group=groups.get(k);group.deadline=Math.min(group.deadline,deadline);
    group.entries.push({row,deadline,member:{...m,postFrameSha256:custody.privateFrameSha256}});
   }
   // One read per existing route group; prioritize its earliest signed
   // route/member expiry. Never enlarge selection or extend source rights.
   const ordered=[...groups.values()].sort((a,b)=>a.deadline-b.deadline||a.route.input.route.requestSha256.localeCompare(b.route.input.route.requestSha256));
   for(const {route,entries} of ordered){
    if(!await admitted()){out.status="DETACHED_POST_SWEEP_HOLD";break}
    entries.sort((a,b)=>a.deadline-b.deadline||a.row.ref.reference.groupId.localeCompare(b.row.ref.reference.groupId));
    let evidence;
    try{
     evidence=await readDetachedAssociationEvidence({reader:fragmentReader,expectedLogin:fragmentReaderLogin,policy:packetPolicy,entries:entries.map(x=>({reference:x.row.ref.reference,member:x.member})),assertCommissioned,signal,readPostDrafts:members=>reconcileProductionDetachedPostCapture({...route,sourcePool,draftMembers:members,assertCommissioned,signal})});
    }catch{out.unverified+=entries.length;unverifiedStages.associationEvidenceUnavailable+=entries.length;continue}
    for(const x of entries){
     if(!await admitted()){out.status="DETACHED_POST_SWEEP_HOLD";break}
     try{const review=authority.issue({evidence,reference:x.row.ref.reference,preWire:x.row.wire.attestation,postSigningKey});wires.push({reference:review.privateReference,wire:review.privateWire});out.issued++}catch{markUnverified("settlementSignatureUnavailable")}
    }
    if(out.status==="DETACHED_POST_SWEEP_HOLD")break;
   }
   if(out.status!=="DETACHED_POST_SWEEP_HOLD")page.advance();
   return finish();
  }finally{running=false}
 };
}

// I254/T251 planning-only support for a separately reviewed closed index
// epoch. It reuses the installed signed-day contract and Ed25519 checks.
// It does not prove a locked dependency census or open a writer: actual expiry
// remains with the existing independently fenced retention path.
export const P6_EPOCH_RETIREMENT_REVIEW_SCHEMA="v39.phase6.closed-index-epoch-retirement-review.v1";
const RETIREMENT_DOMAIN="HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_EPOCH_RETIREMENT:v1\n";
const retirementKeys=["schema","manifestSha256","calendarSha256","rightsSha256","releaseSha256",
 "runDayIndex","headRevision","headSha256","epochInventorySha256","dependencyClosureEvidenceSha256",
 "reviewerPublicKeyFingerprintSha256","reviewedAtUtc","accessNotAfterUtc","physicalNotAfterUtc",
 "minimumCleanupMarginSeconds"];
const retirementMetadataKeys=["run_day_index","revision","previous_index_sha256","content_sha256","reviewed_code_sha",
 "manifest_sha256","calendar_sha256","release_sha256","rights_sha256","external_review_sha256",
 "externally_reviewed_at_utc","retention_not_after_utc","committed_at_utc","review_wire_sha256"];
const retirementFullRowKeys=retirementMetadataKeys.filter(k=>k!=="review_wire_sha256");

export function p6AdvanceEpochRetirementPreimage(review){
 need(exact(review,retirementKeys),"RETIREMENT_REVIEW_SHAPE");
 return Buffer.concat([Buffer.from(RETIREMENT_DOMAIN,"utf8"),Buffer.from(JSON.stringify(review),"utf8")]);
}
function retirementInventory(revisions){
 return hash(Buffer.from(JSON.stringify(revisions.map(x=>({revision:x.wire.review.indexRevision,
  indexSha256:x.wire.review.indexSha256,validUntilUtc:x.wire.review.validUntilUtc,
  retentionNotAfterUtc:x.wire.review.retentionNotAfterUtc}))),"utf8"));
}
export function p6AdvanceEpochInventorySha256(revisions){
 need(Array.isArray(revisions)&&revisions.length>=1&&revisions.length<=1024&&
  revisions.every(x=>x&&exact(x.wire,["review","signatureBase64"])&&exact(x.wire.review,reviewKeys)),"RETIREMENT_INVENTORY_SIZE");
 return retirementInventory(revisions);
}
function verifyRetirementMetadataRow(x,review,signed,now){
 const m=x.row;
 need(!Object.hasOwn(x,"indexBytes")&&exact(m,retirementMetadataKeys)&&
  m.run_day_index===review.runDayIndex&&m.revision===review.indexRevision&&
  m.previous_index_sha256===review.previousIndexSha256&&m.content_sha256===review.indexSha256&&
  m.reviewed_code_sha===review.reviewedCodeSha&&m.manifest_sha256===review.manifestSha256&&
  m.calendar_sha256===review.calendarSha256&&m.release_sha256===review.releaseSha256&&
  m.rights_sha256===review.rightsSha256&&m.external_review_sha256===review.externalReviewEvidenceSha256&&
  db(m.externally_reviewed_at_utc)===signed.reviewed&&db(m.retention_not_after_utc)===signed.expiry&&
  db(m.committed_at_utc)>=signed.reviewed&&db(m.committed_at_utc)<signed.valid&&
  db(m.committed_at_utc)<=now&&m.review_wire_sha256===hash(Buffer.from(JSON.stringify(x.wire),"utf8")),
 "RETIREMENT_EXACT_METADATA_ROW_DRIFT");
}
function verifyRetirementPlanCore({revisions,retirementWire,retirementPublicKeyPem,retirementPins,observedDbClockUtc}={},mode="closed-full"){
 const preparing=mode==="prepare",metadataOnly=mode==="closed-metadata",r=retirementWire?.review;
 need(retirementPins?.independentProspectiveRetirementReviewApproved===true&&
  exact(retirementWire,["review","signatureBase64"])&&exact(r,retirementKeys)&&
  r.schema===P6_EPOCH_RETIREMENT_REVIEW_SCHEMA&&int(r.runDayIndex,1,31)&&
  r.runDayIndex===retirementPins.expectedRunDayIndex&&Array.isArray(revisions)&&revisions.length>=1&&revisions.length<=1024&&
  r.headRevision===revisions.length&&
  [r.manifestSha256,r.calendarSha256,r.rightsSha256,r.releaseSha256,r.headSha256,r.epochInventorySha256,
   r.dependencyClosureEvidenceSha256,r.reviewerPublicKeyFingerprintSha256].every(sha)&&
  r.manifestSha256===retirementPins.expectedManifestSha256&&r.calendarSha256===retirementPins.expectedCalendarSha256&&
  r.rightsSha256===retirementPins.expectedRightsSha256&&r.releaseSha256===retirementPins.expectedReleaseSha256&&
  r.dependencyClosureEvidenceSha256===retirementPins.expectedDependencyClosureEvidenceSha256&&
  r.reviewerPublicKeyFingerprintSha256===retirementPins.expectedReviewerPublicKeyFingerprintSha256&&
  r.headSha256===retirementPins.expectedHeadSha256&&r.epochInventorySha256===retirementPins.expectedEpochInventorySha256,
 "RETIREMENT_UNAPPROVED_OR_WRONG_SCOPE");
 const now=utc(observedDbClockUtc),reviewed=utc(r.reviewedAtUtc),access=utc(r.accessNotAfterUtc),hard=utc(r.physicalNotAfterUtc),margin=r.minimumCleanupMarginSeconds;
 need(Number.isSafeInteger(margin)&&margin>=1&&margin<=86400&&margin===retirementPins.expectedMinimumCleanupMarginSeconds&&
  reviewed<=now&&reviewed<access&&access<hard&&hard-access>=margin*1000&&now<hard&&
  (preparing?now<access:now>=access),"RETIREMENT_CLOCK_OR_MARGIN");
 let key;try{key=createPublicKey(retirementPublicKeyPem)}catch{throw Error("UV022_SIGNED_DAY_RETIREMENT_SIGNATURE")}
 need(key.asymmetricKeyType==="ed25519"&&hash(key.export({type:"spki",format:"der"}))===r.reviewerPublicKeyFingerprintSha256&&
  typeof retirementWire.signatureBase64==="string"&&/^[A-Za-z0-9+/]{86}==$/.test(retirementWire.signatureBase64),"RETIREMENT_SIGNATURE");
 const signature=Buffer.from(retirementWire.signatureBase64,"base64");
 need(signature.length===64&&signature.toString("base64")===retirementWire.signatureBase64&&
  verify(null,p6AdvanceEpochRetirementPreimage(r),key,signature),"RETIREMENT_SIGNATURE");
 let prior=null,priorReview=null,priorSha=null,earliest=Infinity;
 for(let i=0;i<revisions.length;i++){
  const x=revisions[i];
  need(x&&exact(x,["wire","pins","publicKeyPem","row",...(metadataOnly?[]:["indexBytes"])])&&
   exact(x.wire,["review","signatureBase64"])&&exact(x.row,metadataOnly?retirementMetadataKeys:retirementFullRowKeys),"RETIREMENT_REVISION_SHAPE");
  const t=x.pins,dayKey=publicDayKey(t),v=x.wire.review;
  need(t.manifestSha256===r.manifestSha256&&t.calendarSha256===r.calendarSha256&&t.rightsSha256===r.rightsSha256&&
   t.releaseSha256===r.releaseSha256&&v.runDayIndex===r.runDayIndex&&v.indexRevision===i+1&&
   v.previousIndexSha256===priorSha&&v.manifestSha256===r.manifestSha256&&v.calendarSha256===r.calendarSha256&&
   v.rightsSha256===r.rightsSha256&&v.releaseSha256===r.releaseSha256,"RETIREMENT_CHAIN_SCOPE");
  const signedRow={...x.row,review_wire_bytes:Buffer.from(JSON.stringify(x.wire),"utf8")};
  const meta=checkMetadata(signedRow,t,r.runDayIndex,now),verified=authenticate(signedRow,t,dayKey,r.runDayIndex,now,meta);
  const dayEvidence={review:v,reviewed:meta.reviewed,valid:verified.valid,expiry:verified.expiry};
  need(dayEvidence.reviewed<=reviewed&&dayEvidence.valid<=access&&dayEvidence.expiry>now&&
   (preparing?dayEvidence.valid>now:true)&&
   (priorReview===null||(v.reviewedCodeSha===priorReview.review.reviewedCodeSha&&dayEvidence.reviewed>=priorReview.reviewed&&dayEvidence.expiry<=priorReview.expiry)),
   "RETIREMENT_CHAIN_OR_LIVE_REVIEW");
  if(metadataOnly)verifyRetirementMetadataRow(x,v,dayEvidence,now);
  else{
   need(Buffer.isBuffer(x.indexBytes)&&hash(x.indexBytes)===v.indexSha256,"RETIREMENT_CHAIN_OR_LIVE_REVIEW");
   const index=parseIndex({...signedRow,payload_bytes:x.indexBytes},t,r.runDayIndex);
   validateEntries(index,dayEvidence.reviewed);
   if(prior)need(prior.entries.length<index.entries.length&&prior.entries.every((entry,j)=>JSON.stringify(entry)===JSON.stringify(index.entries[j])),"RETIREMENT_CHAIN_APPEND_ONLY");
   need(index.entries.every(entry=>utc(entry.hardLatestUtc)<=access),"RETIREMENT_LIVE_INDEX_ROUTE");prior=index;
  }
  earliest=Math.min(earliest,dayEvidence.expiry);priorReview=dayEvidence;priorSha=v.indexSha256;
 }
 need(priorSha===r.headSha256&&earliest===hard&&retirementInventory(revisions)===r.epochInventorySha256,"RETIREMENT_INVENTORY_OR_MAXIMUM_DRIFT");
 const marginMissed=hard-now<margin*1000;
 return Object.freeze({status:preparing?"PROSPECTIVE_EPOCH_RETIREMENT_PLAN_PREPARED_NO_DELETE":
  metadataOnly?(marginMissed?"CLOSED_EPOCH_URGENT_METADATA_RECHECK_NO_DELETE":"CLOSED_EPOCH_METADATA_RECHECK_NO_DELETE"):
  marginMissed?"CLOSED_EPOCH_URGENT_PLAN_VERIFIED_NO_DELETE":"CLOSED_EPOCH_ADVANCE_PLAN_VERIFIED_NO_DELETE",
  accessClosureReached:!preparing,fullIndexByteChainVerifiedHere:!metadataOnly,
  actualLockedDependencyClosureVerifiedHere:false,detachedReviewMetadataVerifiedHere:metadataOnly,
  cleanupMarginMissedAtObservation:marginMissed,runDayIndex:r.runDayIndex,indexRevisions:revisions.length,
  observedDbClockUtc,accessNotAfterUtc:r.accessNotAfterUtc,physicalNotAfterUtc:r.physicalNotAfterUtc,
  minimumCleanupMarginSeconds:margin,remainingPhysicalMarginSeconds:Math.floor((hard-now)/1000),
  independentLockedDependencyRecheckRequired:true,physicalDeletionAuthorizedHere:false,
  databaseWrites:0,providerCalls:0,phase6PaidGo:false});
}
/** Verify a proposed closed-epoch plan from full signed index bytes before access closes. */
export function prepareP6AdvanceEpochRetirementPlan(args){return verifyRetirementPlanCore(args,"prepare");}
/** Verify the same signed plan at/after access closure using full content evidence. */
export function verifyP6AdvanceEpochRetirementPlan(args){return verifyRetirementPlanCore(args,"closed-full");}
/** Recheck immutable row metadata after access closure; payload bytes are refused. */
export function verifyP6AdvanceEpochRetirementMetadata(args){return verifyRetirementPlanCore(args,"closed-metadata");}

const retirementMetadataSql="SELECT "+metadata+",review_wire_bytes FROM "+INDEX+" WHERE run_day_index=$1 ORDER BY revision ASC";
/** Read-only, transaction-fenced metadata recheck using the existing restricted
 * signed-day reader. It shares V0108's private-expiry advisory fence and reads
 * one repeatable-read snapshot. The restricted reader has no table-lock or
 * write grant, so this is not a publisher/dependency fence; any later physical
 * retirement must repeat exact checks under the existing owner transaction. */
export async function readProductionP6AdvanceEpochRetirementMetadata({pool,trust,runDayIndex,retirementWire,retirementPublicKeyPem,retirementPins}){
 const t=structuredClone(trust);publicDayKey(t);
 need(typeof pool?.connect==="function"&&int(runDayIndex,1,31)&&retirementPins?.expectedRunDayIndex===runDayIndex,"RETIREMENT_READ_SCOPE");
 const c=await pool.connect();let begun=false,rollbackAttempted=false,discard=true,result;
 try{
  begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
  await readerClock(c,t);
  const fence=one(await c.query("SELECT pg_try_advisory_xact_lock_shared(390015,106) AS locked"));
  if(fence.locked!==true)result=noGo("EPOCH_RETIREMENT_EXPIRY_LOCK_BUSY_NO_DELETE",runDayIndex);
  else{
   if(!result){
    const observedDbClockUtc=one(await c.query("SELECT clock_timestamp() AS now")).now.toISOString();
    const got=await scopedEpochQuery(c,retirementMetadataSql,[runDayIndex],t);
    need(got?.rowCount===got?.rows?.length&&got.rowCount>=1&&got.rowCount<=1024,"RETIREMENT_ROW_COUNT");
    const revisions=got.rows.map(dbrow=>{
     const wireBytes=dbrow.review_wire_bytes,wire=json(wireBytes,100,4096);
     need(Buffer.from(JSON.stringify(wire),"utf8").equals(wireBytes),"RETIREMENT_REVIEW_WIRE_CANONICAL");
     const {review_wire_bytes,...rowData}=dbrow;
     return {wire,pins:t,publicKeyPem:t.dayReviewerPublicKeyPem,row:{...rowData,review_wire_sha256:hash(wireBytes)}};
    });
    result=verifyP6AdvanceEpochRetirementMetadata({revisions,retirementWire,retirementPublicKeyPem,retirementPins,observedDbClockUtc});
    result=Object.freeze({...result,epochInventorySha256:retirementWire.review.epochInventorySha256,
     publicationTableLockedHere:false,privateExpiryFenceHeldHere:true});
   }
  }
  rollbackAttempted=true;await c.query("ROLLBACK");begun=false;return result;
 }catch(e){
  if(begun&&!rollbackAttempted){rollbackAttempted=true;try{await c.query("ROLLBACK");begun=false}catch{discard=true;return noGo("EPOCH_RETIREMENT_ROLLBACK_UNACKNOWLEDGED_NO_DELETE",runDayIndex)}}
  if(String(e?.message??"").startsWith("UV022_SIGNED_DAY_"))return noGo("EPOCH_RETIREMENT_METADATA_RECHECK_HOLD_NO_DELETE",runDayIndex);
  throw Error("UV022_SIGNED_DAY_RETIREMENT_READ_FAILED_NO_DELETE");
 }finally{
  try{if(begun&&!rollbackAttempted){rollbackAttempted=true;try{await c.query("ROLLBACK");begun=false}catch{discard=true}}}
  finally{c.release(discard)}
 }
}

// The restricted read API above remains nonmutating. These two explicit
// owner-only operations are separate calls: first gather a locked, rolled-back
// review snapshot; after the existing independent reviewer signs the exact
// final closure, apply once and confirm through another database connection.
// Neither operation is connected to a scheduled collection or retention lane.
const epochRetirement=createP6EpochRetirementRuntime({
 verifyMetadata:verifyP6AdvanceEpochRetirementMetadata,
 verifyTrust:trust=>{const t=structuredClone(trust);publicDayKey(t);return t}
});
export function reviewProductionP6AdvanceEpochRetirement(args){return epochRetirement.review(args)}
export function applyProductionP6AdvanceEpochRetirement(args){return epochRetirement.apply(args)}
