/** Prospective Day8 authority component (no CLI or paid arm).
 * The commissioned V0121 helper is an immutable historical artifact. Import
 * its canonical receipt and exact migration-byte verification rather than
 * alter either historical helper. The read-only catalog/policy validators
 * below are the predecessor's checks with explicit v2/v3 support; they are
 * needed inside the same locked transaction, not a second installer.
 */
import {createHash} from "node:crypto";
import {day8OwnerAdmissionAuthority,reviewedDay8MigrationBodies} from "./v39_phase5b_day8_migration_stack_owner.mjs";
const OWNER="neondb_owner";
const READER="phase6_private_frozen_reader_v39",WRITER="phase6_private_frozen_publisher_v39";
const MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e",CALENDAR="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b";
const OWNER_PAID_MAIN="3984639013b4672e0fa4690c8e5b0eb78f91a453",OWNER_PAID_HEAD="5cb08049526732c3ba93f2ab9a2db347858cbfa9";
const hold=code=>{throw Error("HOLD_P5B_DAY8_MIGRATION_STACK_"+code);};
const need=(v,code)=>{if(!v)hold(code);};
const sha=b=>createHash("sha256").update(b).digest("hex");
const code=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
function exactOwnerAuthority(authority,main,review){
 try{
  const x=JSON.parse(authority.receipt),want=day8OwnerAdmissionAuthority({actor:x.actor,main,head:x.originalReleaseHead,amendment:x.amendmentHead});
  return authority.kind===want.kind&&authority.receipt===want.receipt&&authority.digest===want.digest&&review===want.digest;
 }catch{return false;}
}
const signatures=[
 [0,"phase6_private.read_frozen_rest_budget_aggregate_v39()","$budget$",true,"s","jsonb","sql",READER,false],
 [1,"phase6_private.read_day8_t24_preservation_aggregate_v39()","$preservation$",true,"s","jsonb","plpgsql",READER,false],
 [2,"phase6_private.append_day8_operation_custody_v39(text,text,text,bigint,integer,bigint)","$append$",true,"v","jsonb","plpgsql",WRITER,false],
 [2,"phase6_private.read_day8_operation_custody_v39(text,text,text)","$read$",true,"s","jsonb","plpgsql",READER,false],
 [3,"phase6_private.check_day8_post_settlement_scope_v39(text,text,text,bigint,bigint,bigint)","$scope$",false,"s","void","plpgsql",null,false],
 [3,"phase6_private.day8_post_settlement_evidence_v39(text,text,text,bigint)","$evidence$",false,"s","jsonb","plpgsql",null,true],
 [3,"phase6_private.read_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text)","$reader$",true,"s","jsonb","plpgsql",READER,true],
 [3,"phase6_private.record_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text,text,timestamptz,timestamptz,integer)","$writer$",true,"v","jsonb","plpgsql",WRITER,true]
];
const tables=[
 ["day8_operation_policy_v39",["singleton:boolean","reviewed_main_sha:text","independent_review_sha256:text","writer_login:name","reader_login:name"]],
 ["day8_operation_custody_v39",["operation:text","ordinal:integer","reviewed_main_sha:text","parent_run_id:bigint","child_run_id:bigint","recorded_at_utc:timestamp with time zone"]],
 ["day8_post_settlement_v39",["slot:text","reviewed_main_sha:text","post_run_id:bigint","observed_at_utc:timestamp with time zone","recorded_at_utc:timestamp with time zone","evidence_expiry_utc:timestamp with time zone","retained_pre_rows:integer"]]
];
const fnSQL="SELECT pg_get_userbyid(p.proowner) owner,p.prosrc body,p.prosecdef definer,p.provolatile volatility,p.proretset returns_set,p.prorettype::regtype::text returns,l.lanname language,p.proconfig config,(SELECT count(*)::int FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=to_regrole($2)::oid AND a.privilege_type='EXECUTE' AND NOT a.is_grantable) role_grants,NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE (a.grantee<>p.proowner AND ($2::text IS NULL OR a.grantee<>to_regrole($2)::oid)) OR a.privilege_type<>'EXECUTE' OR (a.grantee<>p.proowner AND a.is_grantable)) exact_grants FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure($1)";
const tableSQL="SELECT pg_get_userbyid(c.relowner) owner,c.relkind,c.relpersistence,c.relrowsecurity,c.relforcerowsecurity,NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE a.grantee<>c.relowner) exact_acl,NOT EXISTS(SELECT 1 FROM (VALUES($2::name),($3::name)) r(name) WHERE has_any_column_privilege(r.name,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r.name,c.oid,'DELETE,TRUNCATE,TRIGGER')) isolated,(SELECT jsonb_agg(jsonb_build_object('name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'notnull',a.attnotnull,'default',pg_get_expr(d.adbin,d.adrelid),'acl',coalesce(a.attacl::text,'')) ORDER BY a.attnum) FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped) columns,(SELECT jsonb_agg(jsonb_build_object('kind',k.contype,'validated',k.convalidated,'definition',pg_get_constraintdef(k.oid,true)) ORDER BY k.conname) FROM pg_constraint k WHERE k.conrelid=c.oid) constraints,(SELECT count(*)::int FROM pg_trigger t WHERE t.tgrelid=c.oid) triggers FROM pg_class c WHERE c.oid=to_regclass($1)";
async function context(c,ro){
 const q=await c.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int version,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,r.rolsuper,clock_timestamp() at FROM pg_roles r WHERE r.rolname=current_user"),x=q.rows[0];
 need(q.rowCount===1&&x.db==="neondb"&&x.actor===OWNER&&x.login===OWNER&&x.rolsuper===false&&x.version>=160000&&x.version<170000&&x.ro===ro&&x.replica===false,"OWNER_PRIMARY_PG16");
 const roles=await c.query("SELECT rolname,rolcanlogin,rolsuper,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls FROM pg_roles WHERE rolname IN ($1,$2)",[READER,WRITER]);
 need(roles.rowCount===2&&roles.rows.every(r=>!r.rolcanlogin&&!r.rolsuper&&!r.rolcreaterole&&!r.rolcreatedb&&!r.rolreplication&&!r.rolbypassrls),"RESTRICTED_ROLES");
 const a=await c.query("SELECT manifest_sha256,calendar_hash,(SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) stops FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL");
 need(a.rowCount===1&&a.rows[0].manifest_sha256===MANIFEST&&a.rows[0].calendar_hash===CALENDAR,"FROZEN_AUTHORIZATION");
 return {at:new Date(x.at).toISOString(),stops:a.rows[0].stops};
}
async function catalog(c,bodies,ro,authorityVersion=1){
 const ctx=await context(c,ro),entries=[];
 for(const [i,sig,tag,definer,volatility,returns,language,role,bytea] of signatures){
  const q=await c.query(fnSQL,[sig,role]),x=q.rows[0],parts=bodies[i].split(tag);
  if(q.rowCount===0){entries.push(null);continue;}
  need(q.rowCount===1&&parts.length===3&&x.owner===OWNER&&x.body===parts[1]&&x.definer===definer&&x.volatility===volatility&&x.returns===returns&&x.language===language&&x.returns_set===false&&x.exact_grants===true&&x.role_grants===(role?1:0)&&Array.isArray(x.config)&&x.config.length===(bytea?3:2)&&x.config.includes("search_path=pg_catalog, pg_temp")&&x.config.some(v=>/^timezone=UTC$/i.test(v))&&(!bytea||x.config.includes("bytea_output=hex")),"FUNCTION_CATALOG_DRIFT");
  entries.push(x);
 }
 for(const [name,originalColumns] of tables){
  const columns=name==="day8_operation_policy_v39"&&authorityVersion>=2?["singleton:boolean","reviewed_main_sha:text","release_authority_sha256:text","writer_login:name","reader_login:name","release_authority_kind:text","release_authority_receipt:text","independent_review_sha256:text"]:originalColumns;
  const q=await c.query(tableSQL,["phase6_private."+name,READER,WRITER]),x=q.rows[0];
  if(q.rowCount===0){entries.push(null);continue;}
  need(q.rowCount===1&&x.owner===OWNER&&x.relkind==="r"&&x.relpersistence==="p"&&!x.relrowsecurity&&!x.relforcerowsecurity&&x.exact_acl===true&&x.isolated===true&&x.triggers===0&&JSON.stringify(x.columns.map(a=>a.name+":"+a.type))===JSON.stringify(columns)&&x.columns.every(a=>a.acl==="")&&Array.isArray(x.constraints)&&x.constraints.every(k=>k.validated===true)&&x.constraints.filter(k=>k.kind==="p").length===1,"TABLE_CATALOG_DRIFT");
  if(name==="day8_operation_policy_v39"&&authorityVersion>=2){
   const generated=await c.query("SELECT attgenerated,pg_get_expr(d.adbin,d.adrelid) expression FROM pg_attribute a JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE a.attrelid='phase6_private.day8_operation_policy_v39'::regclass AND a.attname='independent_review_sha256'");
   need(generated.rowCount===1&&generated.rows[0].attgenerated==="s"&&generated.rows[0].expression==="release_authority_sha256"&&x.columns.find(a=>a.name==="release_authority_kind")?.notnull===true&&x.columns.find(a=>a.name==="release_authority_receipt")?.notnull===true&&x.constraints.some(k=>k.kind==="c"&&k.definition.includes(authorityVersion===2?"day8-owner-admission-authority.v1":"day8-owner-admission-authority.v2")&&k.definition.includes("release_authority_receipt")&&k.definition.includes("maximumApiUnits")),"OWNER_AUTHORITY_CATALOG_DRIFT");
  }
  entries.push(x);
 }
 const count=entries.filter(x=>x!==null).length;
 need(count===0||count===signatures.length+tables.length,"PARTIAL_STACK_NO_REPLAY");
 return {state:count?"INSTALLED_STACK_READBACK_NO_GO":"ABSENT_STACK_NO_GO",catalogSha256:sha(JSON.stringify(entries)),observedAtUtc:ctx.at,unresolvedStops:ctx.stops};
}
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
async function policyState(c,bodies,ro,authorityVersion=1){
 const stack=await catalog(c,bodies,ro,authorityVersion);
 need(stack.state==="INSTALLED_STACK_READBACK_NO_GO","EXACT_STACK_REQUIRED");
 const roles=await c.query("SELECT g.rolname AS role,l.rolname AS login FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.roleid JOIN pg_roles l ON l.oid=m.member WHERE g.rolname IN ($1,$2) AND m.set_option AND NOT m.inherit_option AND NOT m.admin_option AND l.rolcanlogin AND NOT l.rolinherit AND NOT l.rolsuper AND NOT l.rolcreaterole AND NOT l.rolcreatedb AND NOT l.rolreplication AND NOT l.rolbypassrls ORDER BY g.rolname,l.rolname",[READER,WRITER]);
 const readers=roles.rows.filter(x=>x.role===READER&&/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(x.login));
 const writers=roles.rows.filter(x=>x.role===WRITER&&/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(x.login));
 need(readers.length===1&&writers.length===1&&roles.rowCount===2&&readers[0].login!==writers[0].login,"EXACT_EXISTING_RESTRICTED_LOGIN_PAIR");
 const q=await c.query("SELECT reviewed_main_sha,independent_review_sha256,writer_login::text,reader_login::text"+(authorityVersion>=2?",release_authority_sha256,release_authority_kind,release_authority_receipt":"")+" FROM phase6_private.day8_operation_policy_v39");
 const n=(await c.query("SELECT (SELECT count(*)::int FROM phase6_private.day8_operation_custody_v39) custody,(SELECT count(*)::int FROM phase6_private.day8_post_settlement_v39) settlement")).rows[0];
 need(q.rowCount<=1&&Number.isSafeInteger(n?.custody)&&Number.isSafeInteger(n?.settlement),"POLICY_DENOMINATOR");
 const row=q.rows[0]??null;
 if(row)need(code(row.reviewed_main_sha)&&hash(row.independent_review_sha256)&&row.reader_login===readers[0].login&&row.writer_login===writers[0].login,"EXISTING_POLICY_DRIFT");
 if(row&&authorityVersion===2)need(row.release_authority_sha256===row.independent_review_sha256&&exactOwnerAuthority({kind:row.release_authority_kind,receipt:row.release_authority_receipt,digest:row.release_authority_sha256},row.reviewed_main_sha,row.release_authority_sha256),"OWNER_AUTHORITY_ROW_DRIFT");
 if(row&&authorityVersion===3)need(row.release_authority_sha256===row.independent_review_sha256&&exactDay8SuccessorAuthority({kind:row.release_authority_kind,receipt:row.release_authority_receipt,digest:row.release_authority_sha256},row.reviewed_main_sha),"SUCCESSOR_AUTHORITY_ROW_DRIFT");
 return {stack,row,readerLogin:readers[0].login,writerLogin:writers[0].login,custody:n.custody,settlement:n.settlement};
}
async function readPolicy(open,bodies,authorityVersion=1){
 const c=await open();let cleanup=false;
 try{await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");const x=await policyState(c,bodies,"on",authorityVersion);cleanup=true;await c.query("ROLLBACK");return x;}
 finally{try{if(!cleanup)await c.query("ROLLBACK");}finally{await c.end();}}
}
/** Candidate component only, not an owner CLI mode or a paid arm. */
export const DAY8_SAME_CALENDAR_CONFIRM="AUTHORIZE_UNUSED_DAY8_SAME_CALENDAR_SUCCESSOR";
export const DAY8_SAME_CALENDAR_DEADLINE="2026-12-02T02:05:00.000Z";
const DAY8_ORIGINAL_AUTHORITY_DIGEST="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087";
const DAY8_ORIGINAL_CLAIM=OWNER_PAID_MAIN+":"+OWNER_PAID_MAIN;
const DAY8_OLDER_CLAIM="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86";
const DAY8_PLAN_SHA="5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb";
const successorClock=at=>typeof at==="string"&&Number.isFinite(Date.parse(at))&&new Date(at).toISOString()===at&&at>="2026-12-01T16:00:00.000Z"&&at<DAY8_SAME_CALENDAR_DEADLINE;
export function day8SameCalendarSuccessorAuthority({actor,confirmation,originalReceipt,main,head,approvedAtUtc}={}){
 need(actor==="HKcode22"&&confirmation===DAY8_SAME_CALENDAR_CONFIRM&&code(main)&&code(head)&&main!==head&&main!==OWNER_PAID_MAIN&&head!==OWNER_PAID_MAIN&&head!==OWNER_PAID_HEAD&&successorClock(approvedAtUtc),"SUCCESSOR_EXACT_PROSPECTIVE_OWNER_SCOPE");
 need(typeof originalReceipt==="string"&&sha(originalReceipt)===DAY8_ORIGINAL_AUTHORITY_DIGEST,"SUCCESSOR_EXACT_ORIGINAL_RECEIPT");
 const old={kind:"OWNER_APPROVED_BOUNDED_PAID",receipt:originalReceipt,digest:DAY8_ORIGINAL_AUTHORITY_DIGEST};
 need(exactOwnerAuthority(old,OWNER_PAID_MAIN,old.digest),"SUCCESSOR_EXACT_ORIGINAL_RECEIPT");
 const kind=old.kind;
 const receipt=JSON.stringify({
  schema:"v39.phase5b.day8-owner-admission-authority.v2",authority:kind,actor,independentHumanReview:false,
  confirmation,main,approvedHead:head,approvedAtUtc,previousMain:OWNER_PAID_MAIN,
  previousAuthoritySha256:old.digest,previousAuthorityReceipt:old.receipt,
  previousSuccessorClaim:DAY8_ORIGINAL_CLAIM,olderFencedClaim:DAY8_OLDER_CLAIM,successorClaim:main+":"+main,
  manifestSha256:MANIFEST,calendarSha256:CALENDAR,planSha256:DAY8_PLAN_SHA,
  maximumSourceGets:12,maximumPostGets:4,maximumApiUnits:32,
  firstAdmissionOpensUtc:"2026-12-02T02:15:00.000Z",firstDispatchUtc:"2026-12-02T03:45:00.000Z",
  authorizationDeadlineUtc:DAY8_SAME_CALENDAR_DEADLINE,ordinaryPhase6Paused:true,automaticReplay:false
 });
 return Object.freeze({kind,receipt,digest:sha(receipt)});
}
function exactDay8SuccessorAuthority(authority,main){
 try{
  const x=JSON.parse(authority.receipt);
  const want=day8SameCalendarSuccessorAuthority({actor:x.actor,confirmation:x.confirmation,originalReceipt:x.previousAuthorityReceipt,main,head:x.approvedHead,approvedAtUtc:x.approvedAtUtc});
  return authority.kind===want.kind&&authority.receipt===want.receipt&&authority.digest===want.digest;
 }catch{return false;}
}
/** Exact statements shared with disposable PG16; only validated hex pins
 * are interpolated into CHECK; receipt bytes are bound parameters. */
export function day8SuccessorPolicyStatements(authority){
 let x;try{x=JSON.parse(authority.receipt);}catch{hold("SUCCESSOR_AUTHORITY_SHAPE");}
 need(exactDay8SuccessorAuthority(authority,x?.main),"SUCCESSOR_AUTHORITY_SHAPE");
 return [
  {text:"ALTER TABLE phase6_private.day8_operation_policy_v39 DROP CONSTRAINT day8_owner_authority_receipt_v39"},
  {text:"UPDATE phase6_private.day8_operation_policy_v39 SET reviewed_main_sha=$1,release_authority_sha256=$2,release_authority_receipt=$3 WHERE singleton AND reviewed_main_sha=$4 AND release_authority_sha256=$5 AND independent_review_sha256=$5 AND release_authority_receipt=$6",values:[x.main,authority.digest,authority.receipt,OWNER_PAID_MAIN,DAY8_ORIGINAL_AUTHORITY_DIGEST,x.previousAuthorityReceipt],expectOne:true},
  {text:`ALTER TABLE phase6_private.day8_operation_policy_v39 ADD CONSTRAINT day8_owner_authority_receipt_v39 CHECK((
   reviewed_main_sha='${x.main}' AND release_authority_kind='OWNER_APPROVED_BOUNDED_PAID'
   AND release_authority_sha256='${authority.digest}'
   AND release_authority_sha256=encode(sha256(convert_to(release_authority_receipt,'UTF8')),'hex')
   AND release_authority_receipt::jsonb->>'schema'='v39.phase5b.day8-owner-admission-authority.v2'
   AND release_authority_receipt::jsonb->>'main'=reviewed_main_sha
   AND release_authority_receipt::jsonb->>'previousAuthoritySha256'='${DAY8_ORIGINAL_AUTHORITY_DIGEST}'
   AND encode(sha256(convert_to(release_authority_receipt::jsonb->>'previousAuthorityReceipt','UTF8')),'hex')='${DAY8_ORIGINAL_AUTHORITY_DIGEST}'
   AND release_authority_receipt::jsonb->'maximumSourceGets'='12'::jsonb
   AND release_authority_receipt::jsonb->'maximumPostGets'='4'::jsonb
   AND release_authority_receipt::jsonb->'maximumApiUnits'='32'::jsonb
   ) IS TRUE)`}
 ];
}
const DAY8_UNUSED_LOCKS="LOCK TABLE phase6_private.day8_operation_policy_v39,phase6_private.day8_operation_custody_v39,phase6_private.day8_post_settlement_v39,clean.adb_phase6_authorization,clean.adb_phase6_calendar_day,clean.adb_incident_stop,clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_github_prearm_v39,clean.phase5_fids_original_binding_v39,clean.phase5_other_rest_physical_reservation_v39,phase6_private.signed_run_day_index_revision_v39 IN SHARE ROW EXCLUSIVE MODE";
export const DAY8_SUCCESSOR_UNUSED_SQL=`SELECT
 (SELECT count(*)::int FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1 AND run_day_index=8) prepared,
 (SELECT count(*)::int FROM clean.phase5_fids_physical_attempt_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL)) attempts,
 (SELECT count(*)::int FROM clean.phase5_fids_github_prearm_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL)) prearms,
 (SELECT count(*)::int FROM clean.phase5_fids_original_binding_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL)) originals,
 (SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1) reservations,
 (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE manifest_sha256=$1 AND run_day_index=8) indexes,
 (SELECT count(*)::int FROM clean.adb_phase6_calendar_day WHERE calendar_hash=$2 AND run_day_index=8 AND scheduled_start_utc='2026-12-03T04:00:00Z'::timestamptz) calendar,
 (SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) stops`;
export function requireDay8SuccessorUnused(x){
 need(x&&x.prepared===192&&x.calendar===1&&["attempts","prearms","originals","reservations","indexes","stops"].every(k=>x[k]===0),"SUCCESSOR_UNUSED_LEDGER");
}
async function dbSuccessorClock(c){
 const q=await c.query("SELECT clock_timestamp() at");
 const x=q.rowCount===1?new Date(q.rows[0].at).toISOString():null;
 need(successorClock(x),"SUCCESSOR_ORIGINAL_ADMISSION_CLOCK");return x;
}
const originalUnusedPolicy=x=>x.row?.reviewed_main_sha===OWNER_PAID_MAIN&&x.row.release_authority_sha256===DAY8_ORIGINAL_AUTHORITY_DIGEST&&x.custody===0&&x.settlement===0&&x.stack.unresolvedStops===0;
/** Owner-only aggregate preflight/readback. No row mutation, provider,
 * key material or raw packet data leaves this function. Existing catalog and
 * canonical typed authority checks remain the source of truth. */
export async function inspectDay8TransferState({open,sqlBytes,main,head,successor=false,requirePublished=false}){
 need(typeof open==="function"&&code(main)&&code(head)&&typeof successor==="boolean"&&typeof requirePublished==="boolean"&&(!requirePublished||successor),"TRANSFER_INSPECT_SCOPE");
 const c=await open();let begun=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");begun=true;
  await c.query("SET LOCAL statement_timeout='15000ms'; SET LOCAL lock_timeout='2000ms'");
  const x=await policyState(c,reviewedDay8MigrationBodies(sqlBytes),"on",successor?3:2);
  const q=await c.query(DAY8_SUCCESSOR_UNUSED_SQL,[MANIFEST,CALENDAR]);
  need(q.rowCount===1,"SUCCESSOR_UNUSED_LEDGER");
  const n=q.rows[0];
  if(successor){
   need(x.row?.reviewed_main_sha===main&&JSON.parse(x.row.release_authority_receipt).approvedHead===head&&x.custody===0&&x.settlement===0&&x.stack.unresolvedStops===0,"SUCCESSOR_POLICY_READBACK");
   requireDay8SuccessorUnused({...n,indexes:0});
   need(n.indexes===(requirePublished?1:0),"SUCCESSOR_PUBLICATION_DENOMINATOR");
  }else{
   need(main===OWNER_PAID_MAIN&&originalUnusedPolicy(x),"SUCCESSOR_ORIGINAL_CUSTODY_OR_POLICY");
   requireDay8SuccessorUnused(n);
  }
  if(requirePublished){
   const i=await c.query("SELECT revision,previous_index_sha256,retention_not_after_utc>clock_timestamp() AS live,committed_at_utc<=clock_timestamp() AS committed,payload_bytes IS NOT NULL AND encode(sha256(payload_bytes),'hex')=content_sha256 AS digest_ok,review_wire_bytes IS NOT NULL AS review_present FROM phase6_private.signed_run_day_index_revision_v39 WHERE manifest_sha256=$1 AND run_day_index=8",[MANIFEST]);
   const v=i.rows[0];
   need(i.rowCount===1&&Number(v.revision)===1&&v.previous_index_sha256===null&&v.live===true&&v.committed===true&&v.digest_ok===true&&v.review_present===true,"SUCCESSOR_LIVE_GENESIS_READBACK");
  }
  const observedAtUtc=(await context(c,"on")).at;
  await c.query("ROLLBACK");begun=false;
  return {status:requirePublished?"SUCCESSOR_LIVE_SIGNED_INDEX_OBSERVED_NO_PAID_GO":successor?"SUCCESSOR_UNUSED_POLICY_VERIFIED_NO_GO":"ORIGINAL_UNUSED_POLICY_VERIFIED_NO_GO",
   main,head,observedAtUtc,counts:n,custody:x.custody,settlement:x.settlement,
   releaseAuthoritySha256:x.row.release_authority_sha256,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 }finally{try{if(begun)await c.query("ROLLBACK");}finally{await c.end();}}
}
/** No CLI entrypoint or paid arm. A future owner orchestrator must prove
 * exact reviewed merged release, disabled/drained old routes, complete
 * child history, fresh budget, retention and rights in assertScope. */
export async function replaceUnusedDay8OwnerAuthorityOnce({open,sqlBytes,main,head,actor,confirmation,assertScope,persistIntent}){
 need(typeof open==="function"&&typeof assertScope==="function"&&typeof persistIntent==="function"&&actor==="HKcode22"&&confirmation===DAY8_SAME_CALENDAR_CONFIRM&&code(main)&&code(head)&&main!==head&&main!==OWNER_PAID_MAIN&&head!==OWNER_PAID_MAIN,"SUCCESSOR_EXPLICIT_RELEASE_GUARDS");
 const bodies=reviewedDay8MigrationBodies(sqlBytes);
 await assertScope({main,head,stage:"BEFORE_TRANSACTION"});
 const before=await readPolicy(open,bodies,2);
 need(originalUnusedPolicy(before),"SUCCESSOR_ORIGINAL_CUSTODY_OR_POLICY");
 const c=await open();let committing=false,authority;
 try{
  await c.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  await c.query("SET LOCAL statement_timeout='30000ms'; SET LOCAL lock_timeout='3000ms'");
  // Lock before the first data snapshot, so concurrent ledger writers cannot
  // make an earlier serializable read appear to be a fresh unused census.
  await c.query(DAY8_UNUSED_LOCKS);
  need((await c.query("SELECT pg_try_advisory_xact_lock(hashtext('v39-phase6-provider-mutation')::bigint) ok")).rows[0]?.ok===true,"PROVIDER_MUTATION_FENCE");
  const current=await policyState(c,bodies,"off",2);
  need(originalUnusedPolicy(current)&&current.row.release_authority_receipt===before.row.release_authority_receipt&&current.stack.catalogSha256===before.stack.catalogSha256,"SUCCESSOR_ORIGINAL_CUSTODY_OR_POLICY");
  const counts=await c.query(DAY8_SUCCESSOR_UNUSED_SQL,[MANIFEST,CALENDAR]);
  need(counts.rowCount===1,"SUCCESSOR_UNUSED_LEDGER");requireDay8SuccessorUnused(counts.rows[0]);
  const approvedAtUtc=await dbSuccessorClock(c);
  authority=day8SameCalendarSuccessorAuthority({actor,confirmation,originalReceipt:current.row.release_authority_receipt,main,head,approvedAtUtc});
  await persistIntent({main,head,previousAuthoritySha256:DAY8_ORIGINAL_AUTHORITY_DIGEST,successorAuthoritySha256:authority.digest,previousClaim:DAY8_ORIGINAL_CLAIM,successorClaim:main+":"+main,observedAtUtc:approvedAtUtc,automaticReplay:false,phase6PaidGo:false});
  for(const s of day8SuccessorPolicyStatements(authority)){
   const q=await c.query(s.text,s.values);if(s.expectOne)need(q.rowCount===1,"SUCCESSOR_POLICY_UPDATE_DENOMINATOR");
  }
  const applied=await policyState(c,bodies,"off",3);
  need(applied.row?.reviewed_main_sha===main&&applied.row.release_authority_receipt===authority.receipt&&applied.row.release_authority_sha256===authority.digest&&applied.readerLogin===current.readerLogin&&applied.writerLogin===current.writerLogin&&applied.custody===0&&applied.settlement===0&&applied.stack.unresolvedStops===0,"SUCCESSOR_POLICY_TRANSACTION_READBACK");
  await assertScope({main,head,stage:"BEFORE_COMMIT"});await dbSuccessorClock(c);
  committing=true;await c.query("COMMIT");
 }catch(e){if(committing)hold("SUCCESSOR_COMMIT_UNKNOWN_INSPECT_ONLY");await c.query("ROLLBACK");throw e;}
 finally{await c.end();}
 const after=await readPolicy(open,bodies,3);
 need(after.row?.reviewed_main_sha===main&&after.row.release_authority_receipt===authority.receipt&&after.row.release_authority_sha256===authority.digest&&after.custody===0&&after.settlement===0&&after.stack.unresolvedStops===0,"SUCCESSOR_FRESH_READBACK_NO_REPLAY");
 return {schema:"v39.phase5b.day8-owner-authority-successor-readback.v1",status:"SUCCESSOR_POLICY_COMMITTED_NO_PAID_GO",main,head,previousAuthoritySha256:DAY8_ORIGINAL_AUTHORITY_DIGEST,releaseAuthoritySha256:authority.digest,previousClaimPreservedInReceipt:true,policyRowsWritten:1,providerCalls:0,variableWrites:0,ordinaryPhase6Paused:true,phase6PaidGo:false,protectedReadinessRequired:true};
}

