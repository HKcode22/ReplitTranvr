// Existing V0092/V0087 queue and actual V0088 + Packet B writer.
// No direct task DML, new queue, signing, provider, grant or timing activation.
// The protected caller supplies the independently authenticated packet and
// scientific material resolver. This legacy-window adapter does not enable
// prospective V0124 or create independently reviewed source/field evidence.
import {createHash} from "node:crypto";
import {readProductionEnrollmentPacket,prepareProductionPreMaterial} from "./production.mjs";
import {createPreFieldProofVerifier} from "./pre.mjs";
import {loadPacketBPolicy,writeClaimedCanonicalPreInTransaction,readClaimedCanonicalSnapshot,readCanonicalCommittedPre} from "./packet.mjs";
const PRE="phase5_fids_pre_writer_prod_20261107",LOGIN="phase5_p30_pre_login_20261107",P7="phase7_pre_reader_prod20261120",QOWNER="phase5_cd_queue_function_owner_v39";
const CLAIM="clean.phase5_cd_claim_signed_roster_v39(text[],text[],text,integer,integer)",START="clean.phase5_cd_mark_write_started_v39(bigint,text,bigint)",ACK="clean.phase5_cd_ack_verified_v39(bigint,text,bigint,bigint,text)",GENERIC="clean.phase5_cd_claim_due_v39(text,integer,integer)";
const horizons=["T-24h","T-6h","T-90m"],sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[1-9][0-9]{0,18}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const need=(x,c)=>{if(!x)throw Error("UV022_PRE_QUEUE_"+c)};
const one=r=>{need(r?.rowCount===1&&r.rows?.length===1,"ROW");return r.rows[0]};
const ms=x=>{need(x instanceof Date&&Number.isFinite(x.getTime()),"CLOCK");return x.getTime()};
const iso=x=>new Date(ms(x)).toISOString();
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const utc=x=>{need(typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x,"UTC");return Date.parse(x)};
const hold=status=>Object.freeze({status,scientificPreVerified:false,providerCalls:0});
async function checkedTransaction(pool,actor,login,ro,work){
 const c=await pool.connect();let begun=false;
 try{
  begun=true;await c.query(ro?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE");
  await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='1500ms'");
  const a=one(await c.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int ver,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,clock_timestamp() now,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolinherit,r.rolreplication,r.rolcanlogin FROM pg_roles r WHERE r.rolname=session_user"));
  need(a.db==="neondb"&&a.actor===actor&&a.login===login&&int(a.ver,160000,169999)&&a.ro===(ro?"on":"off")&&a.replica===false&&a.rolcanlogin===true&&[a.rolsuper,a.rolcreaterole,a.rolcreatedb,a.rolbypassrls,a.rolinherit,a.rolreplication].every(x=>x===false),"RESTRICTED_ACTOR");
  const out=await work(c,ms(a.now));await c.query(ro?"ROLLBACK":"COMMIT");begun=false;return out;
 }finally{try{if(begun)await c.query("ROLLBACK").catch(()=>{})}finally{c.release(true)}}
}
async function verifyQueue(c){
 const rows=await c.query("SELECT x.sig,pg_get_userbyid(p.proowner) owner,p.prosecdef,p.proconfig,has_function_privilege(current_user,p.oid,'EXECUTE') allowed,EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') public_allowed FROM unnest($1::text[]) AS x(sig) JOIN pg_proc p ON p.oid=to_regprocedure(x.sig)",[[CLAIM,START,ACK,GENERIC]]);
 need(rows.rowCount===4&&[CLAIM,START,ACK,GENERIC].every(sig=>{const r=rows.rows.find(x=>x.sig===sig);return r&&r.owner===QOWNER&&r.prosecdef===true&&r.allowed===(sig!==GENERIC)&&r.public_allowed===false&&Array.isArray(r.proconfig)&&r.proconfig.length===1&&r.proconfig[0].replace(/ /g,"")==="search_path=pg_catalog,pg_temp"}),"FUNCTION_SCOPE");
 const x=one(await c.query("SELECT has_any_column_privilege(current_user,'clean.phase5_cd_pre_task_v39','INSERT') task_insert,has_any_column_privilege(current_user,'clean.phase5_cd_pre_task_v39','UPDATE') task_update,has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','DELETE,TRUNCATE') task_delete,has_table_privilege(current_user,'clean.phase5_fids_physical_attempt_v39','INSERT') paid_insert"));
 need(Object.values(x).every(v=>v===false),"EXCESSIVE_QUEUE_PRIVILEGES");
}
function claimFromRow(r,expected,owner,now,leaseSeconds){
 const a=expected.args,cutoff=iso(r.prediction_cutoff_utc),expiry=iso(r.source_expires_at_utc),until=iso(r.lease_until_utc);
 need(r.state==="CLAIMED"&&id(String(r.task_id))&&id(String(r.lease_generation))&&r.lease_owner===owner&&r.packet_sha256===expected.packetSha256&&r.manifest_sha256===a[0]&&r.flight_instance_id===a[2]&&r.horizon===a[3]&&iso(r.selected_native_t_utc)===a[4]&&utc(cutoff)===expected.cutoff&&r.source_population_query_id===a[6]&&r.source_response_sha256===a[7]&&r.reviewed_source_rights_sha256===a[8]&&now<utc(expiry)&&now+2000<utc(cutoff)&&utc(cutoff)-180000<=now&&utc(until)>now&&utc(until)<=now+leaseSeconds*1000+12000,"CLAIM_BINDING");
 return Object.freeze({taskId:String(r.task_id),owner,generation:String(r.lease_generation),packetSha256:r.packet_sha256,manifestSha256:a[0],queryDigestSha256:a[1],flightInstanceId:a[2],horizon:a[3],selectedNativeTUtc:a[4],cutoffUtc:cutoff,populationQueryId:a[6],sourceResponseSha256:a[7],rightsSha256:a[8],sourceExpiresAtUtc:expiry,leaseUntilUtc:until});
}
function matchMaterial(claim,scope){
 need(scope&&["manifestSha256","queryDigestSha256","flightInstanceId","horizon","selectedNativeTUtc","cutoffUtc","populationQueryId","sourceResponseSha256","rightsSha256","sourceExpiresAtUtc"].every(k=>scope[k]===claim[k]),"MATERIAL_CLAIM_BINDING");
}
export function createProductionPreQueue({pool,fragmentReader,fragmentReaderLogin,scope,authenticatePacket,assertCommissioned,liveAdmission,signal,fieldProofTrust,sourcePool,sourceReadTrust}){
 need(typeof pool?.connect==="function"&&typeof fragmentReader?.connect==="function"&&typeof fragmentReaderLogin==="string"&&/^phase7_[a-z0-9_]{6,60}$/.test(fragmentReaderLogin)&&fragmentReaderLogin!==P7&&typeof authenticatePacket==="function"&&typeof assertCommissioned==="function"&&typeof liveAdmission==="function"&&typeof signal?.aborted==="boolean","CONFIG");
 const trust=structuredClone(scope),issued=new WeakMap(),readTrust=structuredClone(sourceReadTrust);
 const authenticateProof=fieldProofTrust===undefined?null:createPreFieldProofVerifier(structuredClone(fieldProofTrust));
 const policy=authenticateProof?loadPacketBPolicy(fieldProofTrust.policy,fieldProofTrust.policySha256):null;
 const current=async()=>!signal.aborted&&await assertCommissioned()===true;
 const tx=(ro,work)=>checkedTransaction(pool,PRE,LOGIN,ro,work);
 return Object.freeze({
  // Only exact independently reviewed packets and explicit horizons are
  // eligible. The historical signed roster function enforces READY-only.
  async claim(entries,{owner,allowedHorizons,limit,leaseSeconds}){
   need(Array.isArray(entries)&&entries.length<=96&&typeof owner==="string"&&/^[A-Za-z0-9_.:-]{5,96}$/.test(owner)&&Array.isArray(allowedHorizons)&&int(allowedHorizons.length,1,3)&&new Set(allowedHorizons).size===allowedHorizons.length&&allowedHorizons.every(h=>horizons.includes(h))&&int(limit,1,2)&&int(leaseSeconds,30,120),"CLAIM_SCOPE");
   const valid=new Map(),keys=new Map(),conflicts=new Set();let rejected=0;
   for(const e of entries){let x,packet;try{const bytes=Buffer.from(e.bytes);x=await readProductionEnrollmentPacket({...e,bytes},trust,authenticatePacket);packet=JSON.parse(bytes.toString("utf8"));}catch{rejected++;continue}
    if(!allowedHorizons.includes(x.args[3])||conflicts.has(x.key)||valid.has(x.packetSha256)){rejected++;continue}
    // Two DIFFERENT authenticated packet digests for one immutable
    // flight/horizon are a member-local conflict, not a first-wins rule.
    if(keys.has(x.key)){valid.delete(keys.get(x.key));keys.delete(x.key);conflicts.add(x.key);rejected+=2;continue;}
    valid.set(x.packetSha256,{...x,packet});keys.set(x.key,x.packetSha256);
   }
   const result=(status,claims=[])=>{const o={status,selected:entries.length,rejected,conflictingMembers:conflicts.size,claimed:claims.length,providerCalls:0,scientificPreVerified:false};Object.defineProperty(o,"privateClaims",{value:Object.freeze(claims),enumerable:false});return Object.freeze(o)};
   if(!valid.size)return result("NO_DUE_WORK");
   if(!authenticateProof||!policy)return result("PRE_REVIEW_UNAVAILABLE");
   if(typeof sourcePool?.connect!=="function"||sourcePool===pool||sourcePool===fragmentReader||!readTrust||readTrust.manifestSha256!==trust.manifestSha256||readTrust.rightsSha256!==trust.rightsSha256)return result("PRE_SOURCE_READER_UNAVAILABLE");
   // Validate only eligible member-local reviews; do not consume a lease
   // for an unsigned or mismatched field proof. Compile static policy once.
   for(const [pin,x] of valid){try{x.proof=authenticateProof({permit:x.packet.prePermit,wire:x.packet.phase7FieldProof,policy});x.permit=x.packet.prePermit;delete x.packet;}catch{valid.delete(pin);rejected++;}}
   if(!valid.size)return result("NO_DUE_WORK");
   if(!await current()||await liveAdmission(null)!==true)return result("HOLD_REVIEW_SCOPE");
   let claims;
   try{claims=await tx(false,async(c)=>{
    await verifyQueue(c);
    const now=ms(one(await c.query("SELECT clock_timestamp() AS now")).now);
    const eligible=[...valid.values()].filter(x=>now>=x.proof.validFromMs&&now+2000<Math.min(x.proof.validUntilMs,x.cutoff,x.reviewNotAfterMs??Infinity)&&x.cutoff-180000<=now).map(x=>x.packetSha256);
    if(!eligible.length)return [];
    const r=await c.query("SELECT * FROM clean.phase5_cd_claim_signed_roster_v39($1::text[],$2::text[],$3,$4,$5)",[eligible,allowedHorizons,owner,limit,leaseSeconds]);
    need(Array.isArray(r.rows)&&r.rowCount===r.rows.length&&r.rows.length<=limit,"CLAIM_COUNT");
    const mapped=r.rows.map(row=>{const expected=valid.get(row.packet_sha256);need(expected&&eligible.includes(row.packet_sha256),"FOREIGN_CLAIM");return claimFromRow(row,expected,owner,now,leaseSeconds)});
    need(new Set(mapped.map(x=>x.taskId)).size===mapped.length,"DUPLICATE_CLAIM");return mapped;
   })}catch{return result("PRE_CLAIM_UNKNOWN_NO_REPLAY")}
   for(const c of claims)issued.set(c,{started:false,finished:false,proof:valid.get(c.packetSha256).proof,permit:valid.get(c.packetSha256).permit,reviewNotAfterMs:valid.get(c.packetSha256).reviewNotAfterMs});
   return result(claims.length?"PRE_CLAIMS_COMMITTED":"NO_DUE_WORK",claims);
  },
  // The queue cannot accept caller-generated scientific material. Read
  // the original through its existing distinct restricted SOURCE role.
  async preserve(claim){
   const state=issued.get(claim);need(state,"UNKNOWN_CLAIM");
   if(state.started||state.finished)return hold("HOLD_NO_REPLAY");
   if(state.running)return hold("PRE_CLAIM_ALREADY_PROCESSING");
   state.running=true;
   try{
   if(!await current()||await liveAdmission(claim)!==true)return hold("HOLD_REVIEW_SCOPE");
   const proof=state.proof,reviewUntil=Math.min(proof.validUntilMs,state.reviewNotAfterMs??Infinity);
   if(proof.validUntilMs>utc(claim.sourceExpiresAtUtc))return hold("HOLD_REVIEW_SCOPE");
   let prepared;
   try{
    prepared=await prepareProductionPreMaterial({pool:sourcePool,claim,permit:state.permit,sourceReadTrust:readTrust});
    if(!prepared)return hold("PRE_ORIGINAL_UNAVAILABLE");
   }catch{return hold("PRE_SOURCE_UNVERIFIED")}
   // Verify the exact source-derived selection BEFORE durable write-start.
   // An independently signed but nonmatching field is a known review hold,
   // not an unknown scientific write. Rebind again at the actual issue clock.
   try{need(utc(prepared.observedAtUtc)+2000<reviewUntil,"REVIEW_EXPIRED");const m=prepared.buildAt(prepared.observedAtUtc);matchMaterial(claim,m.scope);proof.bindFeatures(m.features,prepared.observedAtUtc,claim.sourceExpiresAtUtc);}catch{return hold("PRE_FIELD_PROOF_MISMATCH")}
   if(!await current()||await liveAdmission(claim)!==true)return hold("HOLD_REVIEW_SCOPE");
   // Once the start call may have run, never call it or the writer again
   // for this claim. The real queue watchdog owns durable recovery.
   state.started=true;
   let started;
   try{started=await tx(false,async(c,now)=>{
    if(now<proof.validFromMs||now+2000>=Math.min(utc(claim.cutoffUtc),utc(claim.sourceExpiresAtUtc),utc(claim.leaseUntilUtc),reviewUntil))return false;
    return one(await c.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[claim.taskId,claim.owner,claim.generation])).ok;
   })}catch{return hold("PRE_START_UNKNOWN_NO_REPLAY")}
   if(started!==true)return hold("CLAIMED_NOT_STARTED");
   try{if(!await current()||await liveAdmission(claim)!==true)return hold("PRE_WRITE_STARTED_SCOPE_REVOKED_NO_REPLAY");}catch{return hold("PRE_WRITE_STARTED_SCOPE_UNVERIFIED_NO_REPLAY")}
   let receipt;
   try{receipt=await tx(false,async(c,now)=>{
    if(signal.aborted||now<proof.validFromMs||now+2000>=Math.min(utc(claim.cutoffUtc),utc(claim.sourceExpiresAtUtc),utc(claim.leaseUntilUtc),reviewUntil))throw Error("PRE_WINDOW_CLOSED");
    const issuedAtUtc=iso(one(await c.query("SELECT clock_timestamp() AS now")).now);
    const material=await prepared.buildAt(issuedAtUtc,claim);
    matchMaterial(claim,material.scope);need(material.scope.issuedAtUtc===issuedAtUtc,"ISSUE_CLOCK");
    const verifiedFields=proof.bindFeatures(material.features,issuedAtUtc,claim.sourceExpiresAtUtc);
    const receipt=await writeClaimedCanonicalPreInTransaction(c,{scope:material.scope,features:material.features,...verifiedFields,policy,claim});
    need(utc(receipt.beforeCommitAtUtc)+2000<reviewUntil,"PROOF_COMMIT_WINDOW");return receipt;
   })}catch{return hold("PRE_COMMIT_UNKNOWN_NO_REPLAY")}
   // Real fragment readback first, then a separately checked-out snapshot
   // readback. Both must be observed before actual cutoff/custody expiry.
   let fragment,snapshot;
   try{
    fragment=await checkedTransaction(fragmentReader,P7,fragmentReaderLogin,true,c=>readCanonicalCommittedPre(c,receipt));
    snapshot=await tx(true,c=>readClaimedCanonicalSnapshot(c,receipt));
    need(fragment.fragmentVerified===true&&fragment.onTimeReadback===true&&snapshot.snapshotVerified===true&&snapshot.onTimeReadback===true&&utc(snapshot.observedAtUtc)>=utc(fragment.observedAtUtc),"POSTCOMMIT_READBACK");
   }catch{return hold("PRE_READBACK_UNVERIFIED_NO_REPLAY")}
   // Preserve the historical procedural receipt preimage: first real
   // postcommit DB observation, then independent snapshot observation.
   const digest=hash(JSON.stringify(["phase5-cd-v0087-v0088-postcommit-procedural-v1",claim.taskId,claim.owner,claim.generation,receipt.snapshotId,claim.packetSha256,fragment.observedAtUtc,snapshot.observedAtUtc]));
   let ack;
   try{ack=await tx(false,async c=>one(await c.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[claim.taskId,claim.owner,claim.generation,receipt.snapshotId,digest])).ok)}catch{return hold("PRE_QUEUE_ACK_UNKNOWN_NO_REPLAY")}
   if(ack!==true)return hold("PRE_QUEUE_ACK_UNVERIFIED_NO_REPLAY");
   state.finished=true;const result={status:"PRE_FRAGMENT_VERIFIED",scientificPreVerified:true,labelQualified:false,providerCalls:0};
   Object.defineProperty(result,"privateReceipt",{value:receipt,enumerable:false});return Object.freeze(result);
   }finally{state.running=false;}
  }
 });
}
// Connect to the existing independent lane supervisor: one fresh bounded
// roster per wake, per-member isolation, no new scheduler or database queue.
export function createProductionPreTick({queue,readReviewedEntries,owner,allowedHorizons,limit,leaseSeconds,signal}){
 need(typeof queue?.claim==="function"&&typeof queue?.preserve==="function"&&typeof readReviewedEntries==="function"&&typeof signal?.aborted==="boolean","TICK_SCOPE");
 let active=false;
 return async()=>{
  if(signal.aborted)return hold("PRE_STOPPED");need(!active,"TICK_OVERLAP");active=true;
  try{
   let entries;try{entries=await readReviewedEntries({limit:96,signal})}catch{return hold("PRE_SELECTION_UNAVAILABLE")}
   const selected=await queue.claim(entries,{owner,allowedHorizons,limit,leaseSeconds});
   if(!selected.claimed)return {...selected,processed:0,verified:0,outcomes:{}};
   let verified=0,processed=0;const outcomes={};
   for(const claim of selected.privateClaims){if(signal.aborted)break;let r;try{r=await queue.preserve(claim)}catch{r=hold("PRE_EXECUTION_UNKNOWN_NO_REPLAY")}processed++;if(r.scientificPreVerified===true)verified++;outcomes[r.status]=(outcomes[r.status]??0)+1}
   return {status:"PRE_TICK_COMPLETE",selected:selected.selected,claimed:selected.claimed,processed,verified,outcomes,providerCalls:0};
  }finally{active=false}
 };
}
