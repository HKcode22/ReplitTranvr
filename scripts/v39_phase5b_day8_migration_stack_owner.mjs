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
const OWNER="neondb_owner",REPO="HKcode22/ReplitTranvr",BASE="d01dfe5e28e45a0bc44467d438007b9eff112759",RELAY="f66fc6294c16f86fb14aa2f202535992c3701373";
const READER="phase6_private_frozen_reader_v39",WRITER="phase6_private_frozen_publisher_v39";
const MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e",CALENDAR="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b";
const hold=code=>{throw Error("HOLD_P5B_DAY8_MIGRATION_STACK_"+code);};
const need=(v,code)=>{if(!v)hold(code);};
const sha=b=>createHash("sha256").update(b).digest("hex");
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
const code=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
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
async function catalog(c,bodies,ro){
 const ctx=await context(c,ro),entries=[];
 for(const [i,sig,tag,definer,volatility,returns,language,role,bytea] of signatures){
  const q=await c.query(fnSQL,[sig,role]),x=q.rows[0],parts=bodies[i].split(tag);
  if(q.rowCount===0){entries.push(null);continue;}
  need(q.rowCount===1&&parts.length===3&&x.owner===OWNER&&x.body===parts[1]&&x.definer===definer&&x.volatility===volatility&&x.returns===returns&&x.language===language&&x.returns_set===false&&x.exact_grants===true&&x.role_grants===(role?1:0)&&Array.isArray(x.config)&&x.config.length===(bytea?3:2)&&x.config.includes("search_path=pg_catalog, pg_temp")&&x.config.some(v=>/^timezone=UTC$/i.test(v))&&(!bytea||x.config.includes("bytea_output=hex")),"FUNCTION_CATALOG_DRIFT");
  entries.push(x);
 }
 for(const [name,columns] of tables){
  const q=await c.query(tableSQL,["phase6_private."+name,READER,WRITER]),x=q.rows[0];
  if(q.rowCount===0){entries.push(null);continue;}
  need(q.rowCount===1&&x.owner===OWNER&&x.relkind==="r"&&x.relpersistence==="p"&&!x.relrowsecurity&&!x.relforcerowsecurity&&x.exact_acl===true&&x.isolated===true&&x.triggers===0&&JSON.stringify(x.columns.map(a=>a.name+":"+a.type))===JSON.stringify(columns)&&x.columns.every(a=>a.acl==="")&&Array.isArray(x.constraints)&&x.constraints.every(k=>k.validated===true)&&x.constraints.filter(k=>k.kind==="p").length===1,"TABLE_CATALOG_DRIFT");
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
async function policyState(c,bodies,ro){
 const stack=await catalog(c,bodies,ro);
 need(stack.state==="INSTALLED_STACK_READBACK_NO_GO","EXACT_STACK_REQUIRED");
 const roles=await c.query("SELECT g.rolname AS role,l.rolname AS login FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.roleid JOIN pg_roles l ON l.oid=m.member WHERE g.rolname IN ($1,$2) AND m.set_option AND NOT m.inherit_option AND NOT m.admin_option AND l.rolcanlogin AND NOT l.rolinherit AND NOT l.rolsuper AND NOT l.rolcreaterole AND NOT l.rolcreatedb AND NOT l.rolreplication AND NOT l.rolbypassrls ORDER BY g.rolname,l.rolname",[READER,WRITER]);
 const readers=roles.rows.filter(x=>x.role===READER&&/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(x.login));
 const writers=roles.rows.filter(x=>x.role===WRITER&&/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(x.login));
 need(readers.length===1&&writers.length===1&&roles.rowCount===2&&readers[0].login!==writers[0].login,"EXACT_EXISTING_RESTRICTED_LOGIN_PAIR");
 const q=await c.query("SELECT reviewed_main_sha,independent_review_sha256,writer_login::text,reader_login::text FROM phase6_private.day8_operation_policy_v39");
 const n=(await c.query("SELECT (SELECT count(*)::int FROM phase6_private.day8_operation_custody_v39) custody,(SELECT count(*)::int FROM phase6_private.day8_post_settlement_v39) settlement")).rows[0];
 need(q.rowCount<=1&&Number.isSafeInteger(n?.custody)&&Number.isSafeInteger(n?.settlement),"POLICY_DENOMINATOR");
 const row=q.rows[0]??null;
 if(row)need(code(row.reviewed_main_sha)&&hash(row.independent_review_sha256)&&row.reader_login===readers[0].login&&row.writer_login===writers[0].login,"EXISTING_POLICY_DRIFT");
 return {stack,row,readerLogin:readers[0].login,writerLogin:writers[0].login,custody:n.custody,settlement:n.settlement};
}
async function readPolicy(open,bodies){
 const c=await open();let cleanup=false;
 try{await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");const x=await policyState(c,bodies,"on");cleanup=true;await c.query("ROLLBACK");return x;}
 finally{try{if(!cleanup)await c.query("ROLLBACK");}finally{await c.end();}}
}
function exactPolicy(x,head,review){
 return x.row!==null&&x.row.reviewed_main_sha===head&&x.row.independent_review_sha256===review&&x.custody===0&&x.settlement===0&&x.stack.unresolvedStops===0;
}
export async function inspectDay8HostedPolicy({open,sqlBytes,head,review}){
 const x=await readPolicy(open,reviewedDay8MigrationBodies(sqlBytes));
 return {schema:"v39.phase5b.day8-hosted-policy-readback.v1",status:x.row?"POLICY_PRESENT_READBACK_ONLY":"POLICY_ABSENT_READBACK_ONLY",exactPolicy:exactPolicy(x,head,review),custodyRows:x.custody,settlementRows:x.settlement,unresolvedStops:x.stack.unresolvedStops,policyRowsWritten:0,providerCalls:0,phase6PaidGo:false};
}
export async function commissionDay8HostedPolicyOnce({open,sqlBytes,head,review,assertScope,persistIntent}){
 need(code(head)&&hash(review)&&typeof assertScope==="function"&&typeof persistIntent==="function","EXPLICIT_POLICY_SCOPE");
 const bodies=reviewedDay8MigrationBodies(sqlBytes);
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
  await persistIntent({head,review,catalogSha256:current.stack.catalogSha256,automaticRetry:false});
  const q=await c.query("INSERT INTO phase6_private.day8_operation_policy_v39(singleton,reviewed_main_sha,independent_review_sha256,writer_login,reader_login) VALUES(true,$1,$2,$3,$4)",[head,review,current.writerLogin,current.readerLogin]);
  need(q.rowCount===1,"POLICY_INSERT_DENOMINATOR");
  need(exactPolicy(await policyState(c,bodies,"off"),head,review),"POLICY_TRANSACTION_READBACK");
  await assertScope();commitAttempted=true;await c.query("COMMIT");
 }catch(e){if(commitAttempted)hold("POLICY_COMMIT_UNKNOWN_INSPECT_ONLY");await c.query("ROLLBACK");throw e;}
 finally{await c.end();}
 const after=await readPolicy(open,bodies);
 need(exactPolicy(after,head,review),"POLICY_FRESH_READBACK_NO_REPLAY");
 return {schema:"v39.phase5b.day8-hosted-policy-readback.v1",status:"EXACT_HOSTED_POLICY_COMMITTED_NO_GO",exactPolicy:true,custodyRows:0,settlementRows:0,unresolvedStops:0,policyRowsWritten:1,providerCalls:0,phase6PaidGo:false};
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
 const ownerNonpaid=isDay8OwnerNonpaidSchemaMode(mode);
 need(["INSTALL_REVIEWED_STACK_ONCE","INSTALL_OWNER_APPROVED_NONPAID_STACK_ONCE","INSPECT_STACK_READONLY","STAGE_REVIEWED_HOSTED_DAY8_ONCE","VERIFY_AND_ARM_STAGED_HOSTED_DAY8_ONCE","INSPECT_HOSTED_POLICY_READONLY"].includes(mode)&&code(head)&&code(main)&&!rest.length&&process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","OWNER_CLI");
 const env={GH_HOST:"github.com",GH_PROMPT_DISABLED:"1"};
 for(const k of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME"])if(typeof process.env[k]==="string")env[k]=process.env[k];
 const gh=(...args)=>JSON.parse(execFileSync("gh",args,{env,encoding:"utf8",timeout:20000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}));
 const get=(path)=>gh("api","--method","GET",path);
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
  }else{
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
  return sha(JSON.stringify({schema:"v39.phase5b.day8-exact-independent-release-review.v1",repository:REPO,pr:990,head,main,reviewId:independent.id,reviewer:independent.user.login,submittedAt:independent.submitted_at,reviewBodySha256:sha(independent.body??"")}));
 };
 const work=realpathSync(process.cwd()),self=fileURLToPath(import.meta.url),temp=resolve(self,"..");
 const fetchBytes=path=>{const r=get("repos/"+REPO+"/contents/"+path+"?ref="+head);need(r.type==="file"&&r.path===path&&r.encoding==="base64","EXACT_GITHUB_FILE");const b=Buffer.from(r.content,"base64");need(b.length===r.size&&blob(b)===r.sha,"GITHUB_BLOB");return b;};
 need(readFileSync(self).equals(fetchBytes("scripts/v39_phase5b_day8_migration_stack_owner.mjs")),"SELF_BLOB_DRIFT");
 const ciFilter=fetchBytes("review-tools/phase5b_day8_offline_ci.jq").toString("utf8");
 const sqlBytes=DAY8_MIGRATIONS.map(([p])=>fetchBytes("migrations/staged/"+p));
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
 need(hash(review),"INDEPENDENT_EXACT_REVIEW");
 if(mode==="INSPECT_HOSTED_POLICY_READONLY"){console.log(JSON.stringify(await inspectDay8HostedPolicy({...args,head:main,review})));return;}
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
 if(mode==="STAGE_REVIEWED_HOSTED_DAY8_ONCE"){
  states({});await guardReview();await safeFence();
  const result=await commissionDay8HostedPolicyOnce({...args,head:main,review,assertScope:async()=>{await safeFence();},persistIntent:x=>save("hosted-policy-intent",x)});
  await guardReview();await safeFence();states({});
  save("hosted-stage-variable-intent",{head:main,review,automaticRetry:false});
  await createVariable(PILOT,main);await createVariable(REVIEW,review);states(staged);
  console.log(JSON.stringify({...result,status:"HOSTED_DAY8_POLICY_AND_STAGED_PINS_NO_PAID_GO",repositoryVariableCreates:2}));return;
 }
 states(staged);
 need((await inspectDay8HostedPolicy({...args,head:main,review})).exactPolicy,"STAGED_POLICY_REQUIRED");
 await guardReview();await safeFence();
 const workflowContext=owner.createConditionalOwnerContext(main,dir,{gh:owner.conditionalOwnerGh(env)});
 const baseGuard=workflowContext.guard;workflowContext.guard=async()=>{const x=await baseGuard();states(staged);return x;};
 const ready=await owner.runConditionalOwnerWorkflow(workflowContext,{key:"day8-hosted-readiness-"+main,workflow:READY_WORKFLOW,inputs:{confirm:DAY8_STAGED_READINESS_CONFIRM},job:READY_JOB,steps:["Read exact staged hosted Day8 restricted custody without provider","Upload redacted staged hosted Day8 readiness"],artifactName:"day8-hosted-readiness",artifactFile:"day8-hosted-readiness.json",stopAt:Date.parse("2026-12-01T15:45:00Z"),validateReceipt:(x,p)=>validateDay8StagedReadinessReceipt(x,p,review)});
 need(ready.status==="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED","ACTUAL_READINESS_NOT_VERIFIED_NO_REPLAY");
 await guardReview();states(staged);
 need((await inspectDay8HostedPolicy({...args,head:main,review})).exactPolicy,"STAGED_POLICY_CHANGED");
 const fresh=await safeFence();
 need(Date.now()-Date.parse(ready.receipt.observedAtUtc)<=600000,"READINESS_STALE");
 const claimed=await completion.claimFencedDay8SuccessorOnce({current:main,head:main,observedAtUtc:fresh.observedAtUtc,databaseObservedAtUtc:fresh.databaseObservedAtUtc},{get:async path=>completion.completionGithubRead(path,env),save:async(label,x)=>save(label.toLowerCase(),x),createVariable});
 need(claimed.status==="DAY8_SUCCESSOR_ONE_USE_CLAIM_ACKNOWLEDGED","CLAIM_ACKNOWLEDGEMENT");
 const claimedState={...staged,[CLAIM]:main+":"+main};states(claimedState);await guardReview();await safeFence();
 save("hosted-arm-intent",{head:main,review,readinessRunId:ready.receipt.runId,automaticRetry:false});
 await createVariable(PREPARE,main);states({...claimedState,[PREPARE]:main});
 need(fence.prewindowFenceTime(Date.now())&&Date.now()-Date.parse(ready.receipt.observedAtUtc)<=600000,"ORIGINAL_PREWINDOW_OR_READINESS_EXPIRED");
 // This is the only activation write; ordinary routes remain paused and
 // all existing per-original signed time, budget, STOP and custody gates remain.
 await createVariable(ENABLE,"1");states({...claimedState,[PREPARE]:main,[ENABLE]:"1"});
 await guardReview();
 console.log(JSON.stringify({status:"BOUNDED_HOSTED_DAY8_COMMISSIONED_NOT_COLLECTION_PROOF",head:main,reviewSha256:review,readinessRunId:ready.receipt.runId,claimVerified:true,ordinaryPhase6Paused:true,providerCalls:0,phase6PaidGo:false}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(/^HOLD_P5B_DAY8_MIGRATION_STACK_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_DAY8_MIGRATION_STACK_REDACTED_INSPECT_NO_REPLAY");process.exitCode=2;});
