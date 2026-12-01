#!/usr/bin/env node
/** Owner-only atomic V0117..V0120 schema installation. Existing Replit
 * DATABASE_URL only. Never creates a policy, claim, paid route or login.
 * On uncertain COMMIT, inspect using a fresh session; do not replay. */
import {createHash} from "node:crypto";
import {readFileSync,openSync,writeFileSync,fsyncSync,closeSync,lstatSync,realpathSync,mkdirSync,existsSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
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
async function cli(){
 const [mode,head,main,...rest]=process.argv.slice(2);
 need(["INSTALL_REVIEWED_STACK_ONCE","INSPECT_STACK_READONLY"].includes(mode)&&code(head)&&code(main)&&!rest.length&&process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","OWNER_CLI");
 const env={GH_HOST:"github.com",GH_PROMPT_DISABLED:"1"};
 for(const k of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME"])if(typeof process.env[k]==="string")env[k]=process.env[k];
 const gh=(...args)=>JSON.parse(execFileSync("gh",args,{env,encoding:"utf8",timeout:20000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}));
 const get=(path)=>gh("api","--method","GET",path);
 const assertPinned=async()=>{
  need(get("user").login==="HKcode22"&&get("repos/"+REPO+"/git/ref/heads/main").object.sha===main&&get("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha===RELAY,"EXACT_PRODUCTION_MAIN");
  const pr=get("repos/"+REPO+"/pulls/990"),merge=get("repos/"+REPO+"/git/commits/"+main),candidate=get("repos/"+REPO+"/git/commits/"+head);
  need(pr.merged===true&&pr.merge_commit_sha===main&&pr.head.sha===head&&pr.base.ref==="main"&&merge.tree.sha===candidate.tree.sha&&merge.parents.length===2&&merge.parents[0].sha===BASE&&merge.parents[1].sha===head,"EXACT_REVIEWED_MERGED_TREE");
  const reviews=gh("api","--paginate","--slurp","repos/"+REPO+"/pulls/990/reviews?per_page=100").flat(),latest=new Map();
  for(const r of reviews)if(["APPROVED","CHANGES_REQUESTED","DISMISSED"].includes(r.state))latest.set(r.user?.login,r);
  need([...latest.values()].some(r=>r.state==="APPROVED"&&r.commit_id===head&&r.user?.type==="User"&&r.user.login!==pr.user.login&&r.user.login!=="HKcode22"),"INDEPENDENT_EXACT_REVIEW");
  const runs=get("repos/"+REPO+"/actions/runs?head_sha="+head+"&event=pull_request&per_page=100");
  need(runs.total_count>=20&&runs.total_count===runs.workflow_runs.length&&runs.workflow_runs.every(r=>r.head_sha===head&&r.run_attempt===1&&r.status==="completed"&&r.conclusion==="success")&&new Set(runs.workflow_runs.map(r=>r.path)).size===runs.total_count,"EXACT_CI");
  // Full established read-only pin/pause guard, no mutation or provider.
  execFileSync("bash",[join(temp,"pins.sh"),main,RELAY,"PAUSED"],{env,stdio:["ignore","pipe","pipe"],timeout:60000});
  execFileSync("bash",[join(temp,"pause.sh"),"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION",main,RELAY],{env,stdio:["ignore","pipe","pipe"],timeout:60000});
 };
 const work=realpathSync(process.cwd()),self=fileURLToPath(import.meta.url),temp=resolve(self,"..");
 const fetchBytes=path=>{const r=get("repos/"+REPO+"/contents/"+path+"?ref="+head);need(r.type==="file"&&r.path===path&&r.encoding==="base64","EXACT_GITHUB_FILE");const b=Buffer.from(r.content,"base64");need(b.length===r.size&&blob(b)===r.sha,"GITHUB_BLOB");return b;};
 need(readFileSync(self).equals(fetchBytes("scripts/v39_phase5b_day8_migration_stack_owner.mjs")),"SELF_BLOB_DRIFT");
 const sqlBytes=DAY8_MIGRATIONS.map(([p])=>fetchBytes("migrations/staged/"+p));
 for(const [name,path] of [["pins.sh","scripts/v39_phase5b_post_cutover_pin_readonly.sh"],["pause.sh","scripts/v39_phase5b_scientific_pause_owner.sh"]])need(readFileSync(join(temp,name)).equals(fetchBytes(path)),"REVIEWED_GUARD_BLOB");
 let u;try{u=new URL(process.env.DATABASE_URL??"");}catch{hold("OWNER_DATABASE_URL");}
 need(["postgresql:","postgres:"].includes(u.protocol)&&decodeURIComponent(u.username)===OWNER&&u.password&&u.hostname.endsWith(".neon.tech")&&u.pathname==="/neondb"&&!u.hash&&u.searchParams.getAll("sslmode").length===1&&["require","verify-full"].includes(u.searchParams.get("sslmode"))&&[...u.searchParams.keys()].every(k=>["sslmode","channel_binding","connect_timeout","application_name"].includes(k)),"EXISTING_REPLIT_OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");
 const {Client}=createRequire(join(work,"package.json"))("pg");
 const open=async()=>{const c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:30000,application_name:"phase5b_day8_stack_owner"});try{await c.connect();return c;}catch(e){await c.end().catch(()=>{});throw e;}};
 const args={open,sqlBytes,assertPinned,persistIntent:async x=>{
  const root=join(work,".private"),dir=join(root,"phase5b-day8-migration-stack");privateDir(root);privateDir(dir);
  persist(join(dir,"intent-"+main+".json"),{...x,reviewedHead:head,mergedMain:main,automaticRetry:false});
 }};
 if(mode==="INSPECT_STACK_READONLY")console.log(JSON.stringify(await inspectDay8MigrationStack(args)));
 else console.log(JSON.stringify(await installDay8MigrationStack(args)));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(/^HOLD_P5B_DAY8_MIGRATION_STACK_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_DAY8_MIGRATION_STACK_REDACTED_INSPECT_NO_REPLAY");process.exitCode=2;});
