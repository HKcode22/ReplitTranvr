// Clean reader for the installed V0097/V0098 day-epoch index contract.
// No new signing schema, role, DDL, network provider or paid authorization.
// One restricted repeatable-read snapshot for the current and prior index.
import {createHash,createPublicKey,verify} from "node:crypto";
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const path=x=>typeof x==="string"&&/^data-collection\/phase5\/frozen\/[A-Za-z0-9_.-]{8,125}\.json$/.test(x);
const exact=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const need=(ok,why)=>{if(!ok)throw Error("UV022_SIGNED_DAY_"+why)};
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
async function readerClock(c,t){
 const a=one(await c.query(identitySql));need(a.db==="neondb"&&int(a.ver,160000,169999)&&a.ro==="on"&&a.replica===false&&a.actor===ROLE&&a.login===t.expectedReaderSessionLogin&&a.login_enabled===true&&[a.login_super,a.login_createrole,a.login_createdb,a.login_bypass,a.group_login,a.group_super,a.group_bypass].every(v=>v===false),"READER_ROLE");
 for(let i=0;i<3;i++)need(a["acl_"+i+"_select"]===true&&["insert","update","delete","truncate"].every(k=>a["acl_"+i+"_"+k]===false),"READER_ACL");return db(a.now);
}
const metadata="run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc";
const headSql="SELECT "+metadata+",CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(review_wire_bytes) BETWEEN 100 AND 4096 THEN review_wire_bytes END AS review_wire_bytes,CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(payload_bytes) BETWEEN 100 AND 1048576 THEN payload_bytes END AS payload_bytes FROM "+INDEX+" WHERE run_day_index=$1 ORDER BY revision DESC LIMIT 1";
const priorSql="SELECT "+metadata+",CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(payload_bytes) BETWEEN 100 AND 1048576 THEN payload_bytes END AS payload_bytes FROM "+INDEX+" WHERE run_day_index=$1 AND revision=$2";
const noGo=(status,day)=>Object.freeze({status,runDayIndex:day,providerCalls:0,databaseWrites:0,paidGo:false});
export async function readProductionSignedDay({pool,trust,runDayIndex}){
 const t=structuredClone(trust),key=publicDayKey(t);
 need(typeof pool?.connect==="function"&&int(runDayIndex,1,31),"READ_SCOPE");
 const c=await pool.connect();let begun=false,rollbackAttempted=false;
 try{
  begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
  const now=await readerClock(c,t);
  const got=await c.query(headSql,[runDayIndex]);
  let result;
  if(got?.rowCount===0&&got.rows?.length===0){
   const claim=await c.query("SELECT run_day_index,first_committed_at_utc FROM "+CLAIM+" WHERE run_day_index=$1",[runDayIndex]);
   need(claim?.rowCount===0&&claim.rows?.length===0||claim?.rowCount===1&&claim.rows?.length===1&&claim.rows[0].run_day_index===runDayIndex&&db(claim.rows[0].first_committed_at_utc)<=now,"CLAIM");
   result=noGo(claim.rowCount?"CLAIMED_SIGNED_DAY_INDEX_UNAVAILABLE_NO_REPLAY":"SIGNED_DAY_NOT_PUBLISHED",runDayIndex);
  }else{
   const row=one(got),meta=checkMetadata(row,t,runDayIndex,now);
   if(meta.expiry<=now)result=noGo("SIGNED_DAY_INDEX_EXPIRED_NO_REPLAY",runDayIndex);
   else{
    const signed=authenticate(row,t,key,runDayIndex,now,meta);
    if(signed.valid<=now)result=noGo("SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY",runDayIndex);
    else{
     const current=parseIndex(row,t,runDayIndex);validateEntries(current,meta.reviewed);
     if(row.revision>1){
      const prior=one(await c.query(priorSql,[runDayIndex,row.revision-1])),m=checkMetadata(prior,t,runDayIndex,now);
      need(prior.revision===row.revision-1&&prior.content_sha256===row.previous_index_sha256&&m.expiry>=meta.expiry&&m.committed<=meta.committed,"PRIOR_PIN");
      const previous=parseIndex(prior,t,runDayIndex);
      need(previous.entries.length<current.entries.length&&previous.entries.every((e,i)=>JSON.stringify(e)===JSON.stringify(current.entries[i])),"APPEND_ONLY");
     }
     const at=db(one(await c.query("SELECT clock_timestamp() AS now")).now);
     need(at>=now&&at<signed.valid&&at<signed.expiry,"FINAL_CLOCK");
     result={status:"SIGNED_DAY_INDEX_VERIFIED_NO_GO",runDayIndex,revision:row.revision,entryCount:current.entries.length,observedDbClockUtc:new Date(at).toISOString(),providerCalls:0,databaseWrites:0,paidGo:false};
     // Exact signed bytes stay in process; never serialize private identities
     // or confuse index integrity with actual SOURCE/PRE/POST admission.
     Object.defineProperties(result,{privateIndex:{get:()=>structuredClone(current),enumerable:false},privateIndexBytes:{get:()=>Buffer.from(row.payload_bytes),enumerable:false},privateIndexSha256:{value:row.content_sha256,enumerable:false}});Object.freeze(result);
    }
   }
  }
  rollbackAttempted=true;await c.query("ROLLBACK");begun=false;return result;
 }finally{try{if(begun&&!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
}
