#!/usr/bin/env node
/** Owner-only atomic V0117..V0120 schema installation. Existing Replit
 * DATABASE_URL only. Schema mode is inert; separate reviewed hosted
 * commissioning binds existing logins and the original one-use claim.
 * On uncertain COMMIT, inspect using a fresh session; do not replay. */
import {createHash} from "node:crypto";
import {readFileSync,openSync,writeFileSync,fsyncSync,closeSync,lstatSync,realpathSync,mkdirSync,existsSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createRequire} from "node:module";
import {execFileSync} from "node:child_process";
export const DAY8_MIGRATIONS=Object.freeze([
 ["V0117__phase5b_frozen_rest_budget_aggregate_reader_v39.sql","5dfa25552e4c934ff953d857e8427ea7ffcf9140"],
 ["V0118__phase5b_day8_t24_preservation_aggregate_reader_v39.sql","55cf399f16a1110a77c636fcf3dd28ab13d80362"],
 ["V0119__phase5b_day8_hosted_operation_custody_v39.sql","3d248fee4c203c64d434933ab270a8391fac665e"],
 ["V0120__phase5b_day8_post_settlement_v39.sql","e3939b85bb2f94e1969cb75fda1a67e7f9368fec"]
].map(x=>Object.freeze(x)));
export const DAY8_OWNER_AUTHORITY_MIGRATION=Object.freeze(["migrations/staged/V0121__phase5b_day8_owner_admission_authority_v39.sql","788064832a157314150688ff648f05e281edf809"]);
const OWNER="neondb_owner",REPO="HKcode22/ReplitTranvr",BASE="d01dfe5e28e45a0bc44467d438007b9eff112759",RELAY="f66fc6294c16f86fb14aa2f202535992c3701373";
const READER="phase6_private_frozen_reader_v39",WRITER="phase6_private_frozen_publisher_v39";
const MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e",CALENDAR="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b";
const OWNER_PAID_MAIN="3984639013b4672e0fa4690c8e5b0eb78f91a453",OWNER_PAID_HEAD="5cb08049526732c3ba93f2ab9a2db347858cbfa9";
const hold=code=>{throw Error("HOLD_P5B_DAY8_MIGRATION_STACK_"+code);};
const need=(v,code)=>{if(!v)hold(code);};
const sha=b=>createHash("sha256").update(b).digest("hex");
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const code=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
export function day8OwnerAdmissionAuthority({actor,main,head,amendment}){
 need(actor==="HKcode22"&&main===OWNER_PAID_MAIN&&head===OWNER_PAID_HEAD&&code(amendment)&&amendment!==main&&amendment!==head,"OWNER_PAID_EXACT_SCOPE");
 const kind="OWNER_APPROVED_BOUNDED_PAID";
 const receipt=JSON.stringify({schema:"v39.phase5b.day8-owner-admission-authority.v1",authority:kind,actor,independentHumanReview:false,main,originalReleaseHead:head,amendmentHead:amendment,manifestSha256:MANIFEST,calendarSha256:CALENDAR,planSha256:"5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb",maximumSourceGets:12,maximumPostGets:4,maximumApiUnits:32,prewindowClosesUtc:"2026-12-01T15:50:00.000Z",ordinaryPhase6Paused:true,automaticReplay:false});
 return Object.freeze({kind,receipt,digest:sha(receipt)});
}
function exactOwnerAuthority(authority,main,review){
 try{
  const x=JSON.parse(authority.receipt),want=day8OwnerAdmissionAuthority({actor:x.actor,main,head:x.originalReleaseHead,amendment:x.amendmentHead});
  return authority.kind===want.kind&&authority.receipt===want.receipt&&authority.digest===want.digest&&review===want.digest;
 }catch{return false;}
}
export function day8OwnerAuthorityMigrationBody(bytes){
 need(Buffer.isBuffer(bytes)&&blob(bytes)===DAY8_OWNER_AUTHORITY_MIGRATION[1],"OWNER_AUTHORITY_SQL_BLOB_DRIFT");
 const s=bytes.toString("utf8");
 need((s.match(/^BEGIN;$/gm)??[]).length===1&&(s.match(/^COMMIT;$/gm)??[]).length===1&&/\nCOMMIT;\s*$/.test(s),"OWNER_AUTHORITY_SQL_BOUNDARY");
 return s.replace(/^BEGIN;\r?\n/m,"").replace(/\nCOMMIT;\s*$/,"");
}
export function day8OwnerPaidMode(mode){return mode==="COMMISSION_AND_ARM_OWNER_APPROVED_DAY8_ONCE"||mode==="INSPECT_OWNER_APPROVED_DAY8_POLICY_READONLY";}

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
export function reviewedDay8MigrationBodies(bytes){
 need(Array.isArray(bytes)&&bytes.length===4,"FOUR_EXACT_FILES");
 return bytes.map((b,i)=>{
  need(Buffer.isBuffer(b)&&blob(b)===DAY8_MIGRATIONS[i][1],"SQL_BLOB_DRIFT");
  const s=b.toString("utf8");
  need((s.match(/^BEGIN;$/gm)??[]).length===1&&(s.match(/^COMMIT;$/gm)??[]).length===1&&/\nCOMMIT;\s*$/.test(s),"SQL_TRANSACTION_BOUNDARY");
  return s.replace(/^BEGIN;\r?\n/m,"").replace(/\nCOMMIT;\s*$/,"");
 });
}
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
async function fresh(open,bodies){
 const c=await open();let rollback=false;
 try{await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");const x=await catalog(c,bodies,"on");rollback=true;await c.query("ROLLBACK");return x;}
 finally{try{if(!rollback)await c.query("ROLLBACK");}finally{await c.end();}}
}
const receipt=(x,extra={})=>({schema:"v39.phase5b.day8-migration-stack-owner.v1",...x,...extra,providerCalls:0,studyDataWrites:0,policyRowsWritten:0,claimWrites:0,phase6PaidGo:false});
export async function inspectDay8MigrationStack({open,sqlBytes}){return receipt(await fresh(open,reviewedDay8MigrationBodies(sqlBytes)),{schemaDdlCommitted:false});}
export async function installDay8MigrationStack({open,sqlBytes,assertPinned,persistIntent}){
 need(typeof assertPinned==="function"&&typeof persistIntent==="function","EXPLICIT_RELEASE_GUARDS");
 const bodies=reviewedDay8MigrationBodies(sqlBytes);await assertPinned();
 const before=await fresh(open,bodies);
 need(before.state==="ABSENT_STACK_NO_GO"&&before.unresolvedStops===0,"ABSENT_STACK_AND_CLEAR_STOP_REQUIRED");
 const c=await open();let committing=false;
 let applied;
 try{
  await c.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  await c.query("SET LOCAL statement_timeout='30000ms'; SET LOCAL lock_timeout='3000ms'");
  const lock=await c.query("SELECT pg_try_advisory_xact_lock(hashtext('v39-phase6-provider-mutation')::bigint) ok");
  need(lock.rowCount===1&&lock.rows[0].ok===true,"PROVIDER_MUTATION_FENCE");
  const now=await catalog(c,bodies,"off");
  need(now.state===before.state&&now.catalogSha256===before.catalogSha256&&now.unresolvedStops===0,"CATALOG_OR_STOP_CHANGED");
  await persistIntent(before);
  for(const body of bodies)await c.query(body);
  applied=await catalog(c,bodies,"off");
  need(applied.state==="INSTALLED_STACK_READBACK_NO_GO"&&applied.unresolvedStops===0,"INSTALL_CATALOG");
  await assertPinned();committing=true;await c.query("COMMIT");
 }catch(e){if(committing)hold("COMMIT_UNKNOWN_INSPECT_ONLY");await c.query("ROLLBACK");throw e;}
 finally{await c.end();}
 const after=await fresh(open,bodies);
 need(after.state===applied.state&&after.catalogSha256===applied.catalogSha256,"FRESH_READBACK_UNVERIFIED_NO_REPLAY");
 return receipt(after,{schemaDdlCommitted:true});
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
function exactPolicy(x,head,review,authority){
 return x.row!==null&&x.row.reviewed_main_sha===head&&x.row.independent_review_sha256===review&&x.custody===0&&x.settlement===0&&x.stack.unresolvedStops===0&&(!authority||exactOwnerAuthority(authority,head,review)&&x.row.release_authority_kind===authority.kind&&x.row.release_authority_receipt===authority.receipt&&x.row.release_authority_sha256===authority.digest);
}
export async function inspectDay8HostedPolicy({open,sqlBytes,head,review,authority}){
 const bodies=reviewedDay8MigrationBodies(sqlBytes);
 let x,typed=Boolean(authority);
 try{x=await readPolicy(open,bodies,typed?2:1);}
 catch(e){
  // An exact still-unmodified original catalog is a read-only outcome,
  // not a permission to retry an uncertain policy commit.
  if(!typed||e?.message!=="HOLD_P5B_DAY8_MIGRATION_STACK_TABLE_CATALOG_DRIFT")throw e;
  x=await readPolicy(open,bodies,1);typed=false;
 }
 return {schema:"v39.phase5b.day8-hosted-policy-readback.v1",status:x.row?"POLICY_PRESENT_READBACK_ONLY":"POLICY_ABSENT_READBACK_ONLY",exactPolicy:exactPolicy(x,head,review,authority),...(authority?{releaseAuthority:authority.kind,independentApproval:false,authorityMigrationCommitted:typed}:{}),custodyRows:x.custody,settlementRows:x.settlement,unresolvedStops:x.stack.unresolvedStops,policyRowsWritten:0,providerCalls:0,phase6PaidGo:false};
}
export async function commissionDay8HostedPolicyOnce({open,sqlBytes,head,review,assertScope,persistIntent,authority,authoritySqlBytes}){
 need(code(head)&&hash(review)&&typeof assertScope==="function"&&typeof persistIntent==="function","EXPLICIT_POLICY_SCOPE");
 const bodies=reviewedDay8MigrationBodies(sqlBytes);
 const upgrade=authority?day8OwnerAuthorityMigrationBody(authoritySqlBytes):null;
 need(!authority||exactOwnerAuthority(authority,head,review),"TYPED_OWNER_AUTHORITY");
 await assertScope();
 const before=await readPolicy(open,bodies);
 need(!before.row&&before.custody===0&&before.settlement===0&&before.stack.unresolvedStops===0,"POLICY_ORIGINAL_CUSTODY_PRESENT_NO_REPLAY");
 const c=await open();let commitAttempted=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  await c.query("SET LOCAL statement_timeout='30000ms'; SET LOCAL lock_timeout='3000ms'");
  need((await c.query("SELECT pg_try_advisory_xact_lock(hashtext('v39-phase6-provider-mutation')::bigint) ok")).rows[0]?.ok===true,"PROVIDER_MUTATION_FENCE");
  const current=await policyState(c,bodies,"off");
  need(!current.row&&current.custody===0&&current.settlement===0&&current.stack.unresolvedStops===0&&current.stack.catalogSha256===before.stack.catalogSha256&&current.readerLogin===before.readerLogin&&current.writerLogin===before.writerLogin,"POLICY_PREDECESSOR_CHANGED");
  await persistIntent({head,...(authority?{releaseAuthority:authority.kind,releaseAuthoritySha256:authority.digest,independentApproval:false}: {review}),catalogSha256:current.stack.catalogSha256,automaticRetry:false});
  if(authority)await c.query(upgrade);
  const q=authority?
   await c.query("INSERT INTO phase6_private.day8_operation_policy_v39(singleton,reviewed_main_sha,release_authority_sha256,writer_login,reader_login,release_authority_kind,release_authority_receipt) VALUES(true,$1,$2,$3,$4,$5,$6)",[head,review,current.writerLogin,current.readerLogin,authority.kind,authority.receipt]):
   await c.query("INSERT INTO phase6_private.day8_operation_policy_v39(singleton,reviewed_main_sha,independent_review_sha256,writer_login,reader_login) VALUES(true,$1,$2,$3,$4)",[head,review,current.writerLogin,current.readerLogin]);
  need(q.rowCount===1,"POLICY_INSERT_DENOMINATOR");
  need(exactPolicy(await policyState(c,bodies,"off",authority?2:1),head,review,authority),"POLICY_TRANSACTION_READBACK");
  await assertScope();commitAttempted=true;await c.query("COMMIT");
 }catch(e){if(commitAttempted)hold("POLICY_COMMIT_UNKNOWN_INSPECT_ONLY");await c.query("ROLLBACK");throw e;}
 finally{await c.end();}
 const after=await readPolicy(open,bodies,authority?2:1);
 need(exactPolicy(after,head,review,authority),"POLICY_FRESH_READBACK_NO_REPLAY");
 return {schema:"v39.phase5b.day8-hosted-policy-readback.v1",status:"EXACT_HOSTED_POLICY_COMMITTED_NO_GO",exactPolicy:true,...(authority?{releaseAuthority:authority.kind,releaseAuthoritySha256:authority.digest,independentApproval:false,authorityMigrationCommitted:true}:{}),custodyRows:0,settlementRows:0,unresolvedStops:0,policyRowsWritten:1,providerCalls:0,phase6PaidGo:false};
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

export const DAY8_STAGED_READINESS_CONFIRM="VERIFY_STAGED_HOSTED_DAY8_CUSTODY_NO_PROVIDER";
const READY_JOB="protected-main-day8-staged-readiness",READY_WORKFLOW="phase6-nonpaid-source-day-prepare-publish.yml";
const PREPARE="P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA",PILOT="P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA",REVIEW="P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256",ENABLE="P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED",CLAIM="P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM";
const HOSTED_KEYS=[PREPARE,PILOT,REVIEW,ENABLE,CLAIM];
export function validateDay8StagedReadinessReceipt(x,p,review){
 const keys=["schema","status","headSha","reviewSha256","runId","observedAtUtc","restrictedReaderVerified","restrictedPublisherVerified","originalCustodyKeys","emptyOriginalCustody","budgetLedgerVerified","t24CatalogVerified","settlementCatalogVerified","providerCalls","databaseWrites","phase6PaidGo"];
 const at=Date.parse(x?.observedAtUtc);
 need(x&&Object.keys(x).sort().join("|")===keys.sort().join("|")&&x.schema==="v39.phase5b.hosted-day8-staged-readiness.v1"&&x.status==="EXACT_STAGED_HOSTED_DAY8_RESTRICTED_READBACK_NO_GO"&&x.headSha===p.head&&x.reviewSha256===review&&x.runId===String(p.runId)&&Number.isFinite(at)&&new Date(at).toISOString()===x.observedAtUtc&&at>=p.startedAt&&at<=p.completedAt+999&&at<=p.now&&p.now-at<=600000&&x.restrictedReaderVerified===true&&x.restrictedPublisherVerified===true&&x.originalCustodyKeys===11&&x.emptyOriginalCustody===true&&x.budgetLedgerVerified===true&&x.t24CatalogVerified===true&&x.settlementCatalogVerified===true&&x.providerCalls===0&&x.databaseWrites===0&&x.phase6PaidGo===false,"ACTUAL_STAGED_READINESS_RECEIPT");
 return true;
}

function privateDir(path){
 if(!existsSync(path))mkdirSync(path,{mode:0o700});
 const s=lstatSync(path);
 need(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0&&realpathSync(path)===path,"PRIVATE_CUSTODY_DIRECTORY");
}
function persist(path,value){
 const fd=openSync(path,"wx",0o600);
 try{writeFileSync(fd,JSON.stringify(value)+"\n");fsyncSync(fd);}finally{closeSync(fd);}
 const d=openSync(resolve(path,".."),"r");try{fsyncSync(d);}finally{closeSync(d);}
}
// Only this exact schema-install mode has owner nonpaid authority.
// Every hosted policy/readiness/arm mode still requires independent review.
export function isDay8OwnerNonpaidSchemaMode(mode){
 return mode==="INSTALL_OWNER_APPROVED_NONPAID_STACK_ONCE";
}
async function cli(){
 const [mode,head,main,...rest]=process.argv.slice(2);
 const ownerNonpaid=isDay8OwnerNonpaidSchemaMode(mode),ownerPaid=day8OwnerPaidMode(mode);
 const [amendment,amendmentPrText]=rest,amendmentPr=Number(amendmentPrText);
 need((ownerPaid||["INSTALL_REVIEWED_STACK_ONCE","INSTALL_OWNER_APPROVED_NONPAID_STACK_ONCE","INSPECT_STACK_READONLY","STAGE_REVIEWED_HOSTED_DAY8_ONCE","VERIFY_AND_ARM_STAGED_HOSTED_DAY8_ONCE","INSPECT_HOSTED_POLICY_READONLY"].includes(mode))&&code(head)&&code(main)&&(ownerPaid?rest.length===2&&code(amendment)&&Number.isSafeInteger(amendmentPr)&&amendmentPr>990:!rest.length)&&process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","OWNER_CLI");
 const env={GH_HOST:"github.com",GH_PROMPT_DISABLED:"1"};
 for(const k of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME"])if(typeof process.env[k]==="string")env[k]=process.env[k];
 const gh=(...args)=>JSON.parse(execFileSync("gh",args,{env,encoding:"utf8",timeout:20000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}));
 const get=(path)=>gh("api","--method","GET",path);
 const authority=ownerPaid?day8OwnerAdmissionAuthority({actor:get("user").login,main,head,amendment}):null;
 const checkAmendment=()=>{
  const pr=get("repos/"+REPO+"/pulls/"+amendmentPr);
  need(pr.state==="open"&&pr.merged===false&&pr.user?.login==="HKcode22"&&pr.head.sha===amendment&&pr.head.repo?.full_name===REPO&&pr.base.ref==="main"&&pr.base.repo?.full_name===REPO&&pr.base.sha===main,"EXACT_OWNER_AMENDMENT_PR");
  const runs=get("repos/"+REPO+"/actions/runs?head_sha="+amendment+"&event=pull_request&per_page=100");
  need(Array.isArray(runs.workflow_runs)&&runs.total_count===runs.workflow_runs.length&&runs.total_count<=100,"AMENDMENT_CI_CENSUS");
  const relevant=runs.workflow_runs.filter(x=>x.path===".github/workflows/phase5b-source-diagnostics-offline.yml");
  need(relevant.length===1&&relevant[0].head_sha===amendment&&relevant[0].event==="pull_request"&&relevant[0].status==="completed"&&relevant[0].conclusion==="success"&&Number.isSafeInteger(relevant[0].run_attempt)&&relevant[0].run_attempt>0,"AMENDMENT_APPLICABLE_CI");
  const run=relevant[0],jobs=get("repos/"+REPO+"/actions/runs/"+run.id+"/attempts/"+run.run_attempt+"/jobs");
  need(jobs.total_count===jobs.jobs?.length&&jobs.total_count===2&&jobs.jobs.every(j=>j.head_sha===amendment&&j.run_id===run.id&&j.run_attempt===run.run_attempt&&j.status==="completed"&&j.conclusion==="success"),"AMENDMENT_EXACT_JOBS");
  for(const name of ["fixed-metadata-only","conditional-query-owner-real-pg16"])need(jobs.jobs.filter(j=>j.name===name).length===1,"AMENDMENT_REQUIRED_JOB");
  need(jobs.jobs.find(j=>j.name==="fixed-metadata-only").steps.some(x=>x.name==="Full offline suite on exact clean recovery commit"&&x.conclusion==="success"),"AMENDMENT_FULL_OFFLINE");
  need(jobs.jobs.find(j=>j.name==="conditional-query-owner-real-pg16").steps.some(x=>x.name.includes("phase5b_conditional_query_scope_real_pg16_v39.mjs")&&x.conclusion==="success"),"AMENDMENT_REAL_PG16");
 };
 const assertPinned=async()=>{
  need(get("user").login==="HKcode22"&&get("repos/"+REPO+"/git/ref/heads/main").object.sha===main&&get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha===RELAY,"EXACT_PRODUCTION_MAIN");
  const pr=get("repos/"+REPO+"/pulls/990"),merge=get("repos/"+REPO+"/git/commits/"+main),candidate=get("repos/"+REPO+"/git/commits/"+head);
  need(pr.merged===true&&pr.merge_commit_sha===main&&pr.head.sha===head&&pr.base.ref==="main"&&merge.tree.sha===candidate.tree.sha&&merge.parents.length===2&&merge.parents[0].sha===BASE&&merge.parents[1].sha===head,"EXACT_REVIEWED_MERGED_TREE");
  let independent;
  if(ownerNonpaid){
   need(pr.number===990&&pr.user?.login==="HKcode22"&&pr.head.repo?.full_name===REPO&&pr.base.repo?.full_name===REPO,"OWNER_APPROVED_NONPAID_SCOPE");
   const completionPath=join(temp,"completion.mjs");
   need(readFileSync(completionPath).equals(fetchBytes("scripts/v39_phase5b_production_completion_986_owner.mjs")),"EXACT_COMMISSION_HELPER_BLOB");
   const {completionCombineClaimPages}=await import(pathToFileURL(completionPath).href);
   for(const endpoint of ["repos/"+REPO+"/actions/variables","repos/"+REPO+"/environments/phase6-protected-runtime/variables"]){
    const rows=completionCombineClaimPages(gh("api","--paginate","--slurp",endpoint+"?per_page=100")).variables;
    need(!rows.some(v=>HOSTED_KEYS.includes(v.name)),"OWNER_NONPAID_HOSTED_AUTHORITY_PRESENT");
   }
  }else if(ownerPaid){checkAmendment();}
  else{
  const reviews=gh("api","--paginate","--slurp","repos/"+REPO+"/pulls/990/reviews?per_page=100").flat(),latest=new Map();
  for(const r of reviews)if(["APPROVED","CHANGES_REQUESTED","DISMISSED"].includes(r.state))latest.set(r.user?.login,r);
  independent=[...latest.values()].filter(r=>r.state==="APPROVED"&&r.commit_id===head&&r.user?.type==="User"&&r.user.login!==pr.user.login&&r.user.login!=="HKcode22").sort((a,b)=>a.id-b.id)[0];
  need(independent&&Number.isSafeInteger(independent.id)&&typeof independent.submitted_at==="string","INDEPENDENT_EXACT_REVIEW");
  }
  const runs=get("repos/"+REPO+"/actions/runs?head_sha="+head+"&event=pull_request&per_page=100");
  try{execFileSync("jq",["-e","--arg","h",head,ciFilter],{env,input:JSON.stringify(runs),stdio:["pipe","pipe","pipe"],timeout:10000,maxBuffer:1024*1024});}catch{hold("EXACT_CI");}
  // Full established read-only pin/pause guard, no mutation or provider.
  execFileSync("bash",[join(temp,"pins.sh"),main,RELAY,"PAUSED"],{env,stdio:["ignore","pipe","pipe"],timeout:60000});
  execFileSync("bash",[join(temp,"pause.sh"),"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION",main,RELAY],{env,stdio:["ignore","pipe","pipe"],timeout:60000});
  if(ownerNonpaid)return null; // Never create a review digest for owner approval.
  if(ownerPaid)return authority.digest; // typed owner receipt; old transport name is an alias only
  return sha(JSON.stringify({schema:"v39.phase5b.day8-exact-independent-release-review.v1",repository:REPO,pr:990,head,main,reviewId:independent.id,reviewer:independent.user.login,submittedAt:independent.submitted_at,reviewBodySha256:sha(independent.body??"")}));
 };
 const work=realpathSync(process.cwd()),self=fileURLToPath(import.meta.url),temp=resolve(self,"..");
 const fetchBytes=(path,ref=head)=>{const r=get("repos/"+REPO+"/contents/"+path+"?ref="+ref);need(r.type==="file"&&r.path===path&&r.encoding==="base64","EXACT_GITHUB_FILE");const b=Buffer.from(r.content,"base64");need(b.length===r.size&&blob(b)===r.sha,"GITHUB_BLOB");return b;};
 need(readFileSync(self).equals(fetchBytes("scripts/v39_phase5b_day8_migration_stack_owner.mjs",ownerPaid?amendment:head)),"SELF_BLOB_DRIFT");
 const ciFilter=fetchBytes("review-tools/phase5b_day8_offline_ci.jq").toString("utf8");
 const sqlBytes=DAY8_MIGRATIONS.map(([p])=>fetchBytes("migrations/staged/"+p));
 const authoritySqlBytes=ownerPaid?fetchBytes(DAY8_OWNER_AUTHORITY_MIGRATION[0],amendment):undefined;
 for(const [name,path] of [["pins.sh","scripts/v39_phase5b_post_cutover_pin_readonly.sh"],["pause.sh","scripts/v39_phase5b_scientific_pause_owner.sh"]])need(readFileSync(join(temp,name)).equals(fetchBytes(path)),"REVIEWED_GUARD_BLOB");
 let u;try{u=new URL(process.env.DATABASE_URL??"");}catch{hold("OWNER_DATABASE_URL");}
 need(["postgresql:","postgres:"].includes(u.protocol)&&decodeURIComponent(u.username)===OWNER&&u.password&&u.hostname.endsWith(".neon.tech")&&u.pathname==="/neondb"&&!u.hash&&u.searchParams.getAll("sslmode").length===1&&["require","verify-full"].includes(u.searchParams.get("sslmode"))&&[...u.searchParams.keys()].every(k=>["sslmode","channel_binding","connect_timeout","application_name"].includes(k)),"EXISTING_REPLIT_OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");
 const {Client}=createRequire(join(work,"package.json"))("pg");
 const open=async()=>{const c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:30000,application_name:"phase5b_day8_stack_owner"});try{await c.connect();return c;}catch(e){await c.end().catch(()=>{});throw e;}};
 const args={open,sqlBytes,assertPinned,persistIntent:async x=>{
  const root=join(work,".private"),dir=join(root,"phase5b-day8-migration-stack");privateDir(root);privateDir(dir);
  persist(join(dir,"intent-"+main+".json"),{...x,reviewedHead:head,mergedMain:main,automaticRetry:false,...(ownerNonpaid?{releaseAuthority:"OWNER_APPROVED_NONPAID",independentApproval:false}: {})});
 }};
 if(mode==="INSPECT_STACK_READONLY"){console.log(JSON.stringify(await inspectDay8MigrationStack(args)));return;}
 if(mode==="INSTALL_REVIEWED_STACK_ONCE"||ownerNonpaid){
  const result=await installDay8MigrationStack(args);
  console.log(JSON.stringify({...result,...(ownerNonpaid?{releaseAuthority:"OWNER_APPROVED_NONPAID",independentApproval:false}: {})}));return;
 }
 const review=await assertPinned();
 need(hash(review),"INDEPENDENT_EXACT_REVIEW"); // legacy binding name; owner mode separately verifies typed authority
 if(mode==="INSPECT_HOSTED_POLICY_READONLY"||mode==="INSPECT_OWNER_APPROVED_DAY8_POLICY_READONLY"){console.log(JSON.stringify(await inspectDay8HostedPolicy({...args,head:main,review,authority})));return;}
 // Existing exact helpers are downloaded into private scratch, never a
 // different checkout or a new long-lived owner runner.
 for(const [name,path] of [["prewindow-fence.mjs","scripts/v39_phase5b_prewindow_fence_owner.mjs"],["completion.mjs","scripts/v39_phase5b_production_completion_986_owner.mjs"],["conditional-owner.mjs","scripts/v39_phase5b_conditional_post_commission_owner.mjs"]])need(readFileSync(join(temp,name)).equals(fetchBytes(path)),"EXACT_COMMISSION_HELPER_BLOB");
 const fence=await import(pathToFileURL(join(temp,"prewindow-fence.mjs")).href);
 const completion=await import(pathToFileURL(join(temp,"completion.mjs")).href);
 const owner=await import(pathToFileURL(join(temp,"conditional-owner.mjs")).href);
 const root=join(work,".private"),dir=join(root,"phase5b-day8-migration-stack");privateDir(root);privateDir(dir);
 const readVariables=scope=>{
  const endpoint="repos/"+REPO+(scope?"/environments/phase6-protected-runtime":"/actions")+"/variables?per_page=100";
  const pages=gh("api","--paginate","--slurp",endpoint);
  return new Map(completion.completionCombineClaimPages(pages).variables.map(v=>[v.name,v.value]));
 };
 const flags={P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"true",P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_ENROLL_ENABLED:"1",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"1",P5_CD_GH_PRE_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_EXECUTION_ENABLED:"1",P5_CD_GH_T24_SCHEDULE_ENABLED:"1",P6_T24_CUSTODY_ENABLED:"1",P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1"};
 const states=expected=>{
  const repo=readVariables(false),protectedVars=readVariables(true);
  for(const key of HOSTED_KEYS)need(!protectedVars.has(key)&&repo.get(key)===expected[key],"EXACT_HOSTED_VARIABLE_STATE");
  for(const [key,value] of Object.entries(flags))need(repo.get(key)===value&&(!protectedVars.has(key)||protectedVars.get(key)===value),"EXISTING_PRE_AND_POST_FLAGS");
  for(const key of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED","P5_T24_AUTO_DISPATCH_ENABLED"])for(const map of [repo,protectedVars])need(!map.has(key)||map.get(key)==="false","LEGACY_PAID_ROUTE");
  need(hash(repo.get("P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256"))&&!protectedVars.has("P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256")&&typeof repo.get("P6_PHASE5B_CONDITIONAL_DERIVATION_APPROVAL_BASE64")==="string"&&repo.get("P6_PHASE5B_CONDITIONAL_DERIVATION_APPROVAL_BASE64").length>100&&!protectedVars.has("P6_PHASE5B_CONDITIONAL_DERIVATION_APPROVAL_BASE64")&&!repo.get("P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256")&&!protectedVars.get("P6_PHASE5B_CONDITIONAL_ACTIVE_PROTOCOL_SHA256"),"EXISTING_TOKENLESS_COMMISSION");
  return repo;
 };
 const staged={[PILOT]:main,[REVIEW]:review};
 const safeFence=async()=>{
  completion.assertFencedDay8CustodyClear(work,main);
  return fence.auditPrewindowFence(main,{get,readDatabase:async()=>{const c=await open();try{return await fence.readPrewindowFenceDatabase(c);}finally{await c.end();}}});
 };
 const guardReview=async()=>{need(await assertPinned()===review,"INDEPENDENT_REVIEW_CHANGED");};
 const createVariable=async(name,value)=>{
  need(HOSTED_KEYS.includes(name)&&typeof value==="string"&&!readVariables(false).has(name)&&!readVariables(true).has(name),"VARIABLE_CREATE_ONLY");
  need(fence.prewindowFenceTime(Date.now())&&get("repos/"+REPO+"/git/ref/heads/main").object.sha===main&&fence.prewindowFenceTime(Date.now()),"ORIGINAL_PREWINDOW_OR_MAIN_DRIFT");
  await owner.conditionalOwnerGh(env)(["api","--method","POST","repos/"+REPO+"/actions/variables","--input","-"],JSON.stringify({name,value}));
  need(readVariables(false).get(name)===value&&!readVariables(true).has(name),"VARIABLE_ACK_UNKNOWN_NO_REPLAY");
  return true;
 };
 const save=(label,x)=>persist(join(dir,label+"-"+main+".json"),x);
 const policyArgs={...args,head:main,review,authority,authoritySqlBytes};
 const verifyPublishedReceiver=async()=>{
  need(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",timeout:5000}).trim()===main&&execFileSync("git",["status","--porcelain"],{encoding:"utf8",timeout:5000}).trim()==="","EXACT_CLEAN_REPLIT_WORKSPACE");
  const response=await fetch("https://replit-tranvr--hk84164.replit.app/__v39/workspace-runtime",{redirect:"error",signal:AbortSignal.timeout(15000)});
  need(response.ok,"PUBLISHED_RECEIVER_READBACK");
  const x=await response.json();
  need(x.schema==="v39.phase2f-workspace-runtime.v1"&&x.status==="PASS"&&x.git_head==="5c4c608ef43d5536bc06edbd46e5ef6ec4989118"&&x.published_deployment===true&&x.runtime_owner_mode==="replit-published-deployment"&&x.gate05_durable_custody_ready===true&&x.provider_mutation===false,"EXACT_PUBLISHED_RECEIVER");
 };
 const ownerBudget=async(label)=>{
  const path="scripts/v39_phase5b_budget_reconcile_owner.mjs",dep="server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs";
  for(const p of [path,dep])need(readFileSync(join(work,p)).equals(fetchBytes(p)),"EXACT_BUDGET_HELPER");
  const {readP5BRestBudget}=await import(pathToFileURL(join(work,path)).href);
  const freePath="review-tools/p6_launch_free_account_audit_v39.mjs";
  need(readFileSync(join(work,freePath)).equals(fetchBytes(freePath)),"EXACT_FREE_ACCOUNT_HELPER");
  need(typeof process.env.AERODATABOX_API_KEY==="string"&&process.env.AERODATABOX_API_KEY.length>=8,"FREE_ACCOUNT_CREDENTIAL_REQUIRED");
  const freeEnv={PATH:process.env.PATH??"",HOME:process.env.HOME??"",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",AERODATABOX_API_KEY:process.env.AERODATABOX_API_KEY};
  const account=JSON.parse(execFileSync(process.execPath,[join(work,freePath)],{env:freeEnv,encoding:"utf8",timeout:65000,stdio:["ignore","pipe","pipe"]}));
  const c=await open();let budget;try{budget=await readP5BRestBudget(c);}finally{await c.end();}
  completion.verifyCompletionBudget(budget,account,Date.now());
  const until=Math.min(Date.parse(budget.observedAtUtc),Date.parse(account.observedAtUtc))+120000;
  need(Date.now()<until,"BUDGET_EXPIRED");
  save("owner-fresh-budget-"+label,{releaseAuthority:authority.kind,head:main,ledger:budget,account,automaticRetry:false});
  console.log(JSON.stringify({status:"OWNER_ADMISSION_FRESH_BUDGET_VERIFIED_NO_PAID_GO",observedAtUtc:budget.observedAtUtc,providerFreeReads:account.providerFreeReads,providerPaidGets:0,apiUnitsRemaining:account.apiUnitsRemaining,protectedFloor:budget.protectedFloor,phase6PaidGo:false}));
  return until;
 };
 if(ownerPaid){await verifyPublishedReceiver();await safeFence();}
 if(mode==="STAGE_REVIEWED_HOSTED_DAY8_ONCE"||ownerPaid){
  states({});await guardReview();await safeFence();
  const result=await commissionDay8HostedPolicyOnce({...policyArgs,assertScope:async()=>{await safeFence();},persistIntent:x=>save("hosted-policy-intent",x)});
  await guardReview();await safeFence();states({});
  save("hosted-stage-variable-intent",{head:main,...(authority?{releaseAuthority:authority.kind,releaseAuthoritySha256:authority.digest,independentApproval:false}:{review}),automaticRetry:false});
  await createVariable(PILOT,main);await createVariable(REVIEW,review);states(staged);
  console.log(JSON.stringify({...result,status:"HOSTED_DAY8_POLICY_AND_STAGED_PINS_NO_PAID_GO",repositoryVariableCreates:2}));if(!ownerPaid)return;
 }
 states(staged);
 need((await inspectDay8HostedPolicy(policyArgs)).exactPolicy,"STAGED_POLICY_REQUIRED");
 await guardReview();await safeFence();
 const workflowContext=owner.createConditionalOwnerContext(main,dir,{gh:owner.conditionalOwnerGh(env)});
 const baseGuard=workflowContext.guard;workflowContext.guard=async()=>{const x=await baseGuard();states(staged);return x;};
 const ready=await owner.runConditionalOwnerWorkflow(workflowContext,{key:"day8-hosted-readiness-"+main,workflow:READY_WORKFLOW,inputs:{confirm:DAY8_STAGED_READINESS_CONFIRM},job:READY_JOB,steps:["Read exact staged hosted Day8 restricted custody without provider","Upload redacted staged hosted Day8 readiness"],artifactName:"day8-hosted-readiness",artifactFile:"day8-hosted-readiness.json",stopAt:Date.parse("2026-12-01T15:45:00Z"),validateReceipt:(x,p)=>validateDay8StagedReadinessReceipt(x,p,review)});
 need(ready.status==="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED","ACTUAL_READINESS_NOT_VERIFIED_NO_REPLAY");
 await guardReview();states(staged);
 need((await inspectDay8HostedPolicy(policyArgs)).exactPolicy,"STAGED_POLICY_CHANGED");
 let budgetUntil=ownerPaid?await ownerBudget("preclaim"):Infinity;
 const fresh=await safeFence();
 need(Date.now()-Date.parse(ready.receipt.observedAtUtc)<=600000&&Date.now()<budgetUntil,"READINESS_OR_BUDGET_STALE");
 const claimed=await completion.claimFencedDay8SuccessorOnce({current:main,head:main,observedAtUtc:fresh.observedAtUtc,databaseObservedAtUtc:fresh.databaseObservedAtUtc},{get:async path=>completion.completionGithubRead(path,env),save:async(label,x)=>save(label.toLowerCase(),x),createVariable});
 need(claimed.status==="DAY8_SUCCESSOR_ONE_USE_CLAIM_ACKNOWLEDGED","CLAIM_ACKNOWLEDGEMENT");
 const claimedState={...staged,[CLAIM]:main+":"+main};states(claimedState);await guardReview();await safeFence();
 save("hosted-arm-intent",{head:main,...(authority?{releaseAuthority:authority.kind,releaseAuthoritySha256:authority.digest,independentApproval:false}:{review}),readinessRunId:ready.receipt.runId,automaticRetry:false});
 await createVariable(PREPARE,main);states({...claimedState,[PREPARE]:main});
 // Read-only refresh only if the actual initial budget receipt has aged out.
 // Never repeat the claim, policy transaction or any paid operation.
 if(ownerPaid&&Date.now()>=budgetUntil){budgetUntil=await ownerBudget("prearm");await safeFence();states({...claimedState,[PREPARE]:main});}
 need(fence.prewindowFenceTime(Date.now())&&Date.now()-Date.parse(ready.receipt.observedAtUtc)<=600000&&Date.now()<budgetUntil,"ORIGINAL_PREWINDOW_OR_READINESS_EXPIRED");
 // This is the only activation write; ordinary routes remain paused and
 // all existing per-original signed time, budget, STOP and custody gates remain.
 await createVariable(ENABLE,"1");states({...claimedState,[PREPARE]:main,[ENABLE]:"1"});
 await guardReview();
 console.log(JSON.stringify({status:"BOUNDED_HOSTED_DAY8_COMMISSIONED_NOT_COLLECTION_PROOF",head:main,...(authority?{releaseAuthority:authority.kind,releaseAuthoritySha256:authority.digest,independentApproval:false}:{reviewSha256:review}),readinessRunId:ready.receipt.runId,claimVerified:true,ordinaryPhase6Paused:true,providerCalls:0,phase6PaidGo:false}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(/^HOLD_P5B_DAY8_MIGRATION_STACK_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_DAY8_MIGRATION_STACK_REDACTED_INSPECT_NO_REPLAY");process.exitCode=2;});
