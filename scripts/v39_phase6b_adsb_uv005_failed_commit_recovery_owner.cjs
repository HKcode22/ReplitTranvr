"use strict";
// Reconcile the Dec10 V0128 XX000 attempt before any new writes. Exact
// rollback-only recovery; complete or mixed catalog is never overwritten.
// Neon requires plaintext random passwords over TLS, not SCRAM verifiers.
// Only the three exact orphan secret names from the failed attempt can be
// replaced, AFTER database commit and independent actual actor verification.
// No SOURCE/PRE/POST switch or provider request.
const {createRequire}=require("node:module"),{join}=require("node:path"),{readFileSync}=require("node:fs"),{createHash,randomBytes}=require("node:crypto"),{execFileSync}=require("node:child_process");
const R="HKcode22/ReplitTranvr",E="phase6-protected-runtime",DDL_BLOB="87ed4544544f19593ba097c171d92c604e96dd1b";
const entries=[
 {group:"phase6_adsb_writer_v39",login:"phase6_adsb_writer_login_v39",secret:"P6_ADSB_WRITER_DATABASE_URL"},
 {group:"phase6_adsb_reader_v39",login:"phase6_adsb_reader_login_v39",secret:"P6_ADSB_READER_DATABASE_URL"},
 {group:"phase6_adsb_expiry_v39",login:"phase6_adsb_expiry_login_v39",secret:"P6_ADSB_EXPIRY_DATABASE_URL"}
];
const groups=entries.map(e=>e.group),logins=entries.map(e=>e.login),names=entries.map(e=>e.secret);
const fail=()=>{throw Error("ADSB_ROLE_COMMISSION_HOLD");};
const one=x=>x?.rows?.length===1?x.rows[0]:fail();
function gh(args,input){
 const env={...process.env};for(const k of ["DATABASE_URL","DATABASE_RUNTIME_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","P6_ADSB_LOL_API_KEY"])delete env[k];
 return execFileSync("gh",args,{env,input,encoding:"utf8",stdio:[input===undefined?"ignore":"pipe","pipe","pipe"],timeout:20000,maxBuffer:4000000});
}
function listed(kind,scope){
 const root="repos/"+R+(scope==="protected"?"/environments/"+E:"/actions")+"/"+kind;
 const pages=JSON.parse(gh(["api","--paginate","--slurp",root+"?per_page=100"]));
 if(!Array.isArray(pages)||!pages.length||pages.some(p=>!Array.isArray(p[kind])||p.total_count!==pages[0].total_count))fail();
 const all=pages.flatMap(p=>p[kind]);if(all.length!==pages[0].total_count||new Set(all.map(x=>x.name)).size!==all.length)fail();
 return all;
}
function routesActive(){
 for(const scope of ["repo","protected"]){
  const vars=listed("variables",scope);
  for(const k of ["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"])
   if(vars.find(x=>x.name===k)?.value!=="true")fail();
  for(const k of ["P6_ADSB_COLLECT_ENABLED","P6_ADSB_EXPIRY_ENABLED"]){
   const v=vars.find(x=>x.name===k)?.value;if(v!==undefined&&v!=="false")fail();
  }
 }
}
const M="3f989a5d84b4d6874423d10db4bdfdeaf480552f";
const expectedTables=["adsb_live_expiry_receipt_v39","adsb_live_scope_v39"];
const expectedFunctions=["adsb_live_admitted_v39","adsb_live_commit_v39","adsb_live_expire_v39","adsb_live_finish_v39","adsb_live_reserve_v39","adsb_live_status_v39","adsb_live_verify_commit_v39","adsb_live_verify_finished_v39","adsb_live_verify_reservation_v39"];
const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
function stateOf(roles,tables,funcs){
 if(!roles.length&&!tables.length&&!funcs.length)return "ABSENT";
 if(same(roles,[...groups,...logins])&&same(tables,expectedTables)&&same(funcs,expectedFunctions))return "COMPLETE_NAMES_ONLY";
 return "MIXED_OR_UNEXPECTED";
}
function exactMain(){
 if(gh(["api","repos/"+R+"/git/ref/heads/main","--jq",".object.sha"]).trim()!==M||
    gh(["variable","get","P6_PHASE5B_RUNTIME_EXECUTABLE_SHA","-R",R]).trim()!==M)fail();
}
function orphanInventory(){
 if(listed("secrets","repo").some(x=>names.includes(x.name)))fail();
 const p=listed("secrets","protected").filter(x=>names.includes(x.name));
 if(!same(p.map(x=>x.name),names)||p.some(x=>!Number.isFinite(Date.parse(x.updated_at))||Date.parse(x.updated_at)<Date.parse("2026-12-11T03:58:00Z")))fail();
 return p.map(x=>({name:x.name,updatedAt:x.updated_at}));
}
async function catalog(c){
 const roles=(await c.query("SELECT rolname FROM pg_roles WHERE rolname LIKE 'phase6_adsb_%' ORDER BY rolname")).rows.map(x=>x.rolname);
 const tables=(await c.query("SELECT t.relname FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='phase6_private' AND t.relname LIKE 'adsb_live_%' AND t.relkind IN ('r','p') ORDER BY t.relname")).rows.map(x=>x.relname);
 const funcs=(await c.query("SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='phase6_private' AND p.proname LIKE 'adsb_live_%' ORDER BY p.proname")).rows.map(x=>x.proname);
 return {state:stateOf(roles,tables,funcs),roles,tables,functions:funcs};
}
function newPassword(){return randomBytes(48).toString("hex");}
async function checkDedicated(Client,cred){
 let c;
 try{
  c=new Client({connectionString:cred.url,connectionTimeoutMillis:8000,query_timeout:15000});await c.connect();
  const b=one(await c.query("SELECT current_database()='neondb' db,current_user=session_user AND session_user=$1 exact,NOT pg_is_in_recovery() primary,current_setting('server_version_num')::int version,rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls AND NOT rolinherit restricted,(SELECT count(*)::int FROM pg_auth_members m WHERE m.member=r.oid) memberships,EXISTS(SELECT 1 FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.roleid WHERE m.member=r.oid AND g.rolname=$2 AND NOT g.rolcanlogin AND NOT g.rolsuper AND NOT g.rolcreaterole AND NOT g.rolbypassrls AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option) member FROM pg_roles r WHERE r.rolname=session_user",[cred.entry.login,cred.entry.group]));
  if(!b.db||!b.exact||!b.primary||b.version<160000||b.version>=170000||!b.restricted||b.memberships!==1||!b.member)fail();
  await c.query("SET ROLE "+cred.entry.group);
  const v=one(await c.query("SELECT current_user=$1 exact,NOT has_schema_privilege(current_user,'phase6_private','CREATE') AND NOT has_schema_privilege(current_user,'clean','CREATE') AND NOT has_database_privilege(current_user,current_database(),'CREATE') isolated,NOT EXISTS(SELECT 1 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname IN ('clean','phase6_private') AND t.relkind IN ('r','p','v','m','f') AND (has_any_column_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(current_user,t.oid,'DELETE,TRUNCATE,TRIGGER'))) no_direct_tables",[cred.entry.group]));
  if(!v.exact||!v.isolated||!v.no_direct_tables)fail();
  // Verify the reader and no enabled authority; no source or candidate rows.
  if(cred.entry.group===groups[1]){
   const out=one(await c.query("SELECT phase6_private.adsb_live_status_v39() v")).v;
   if(out.liveCandidates!==0||out.dueCandidates!==0||out.reservedToday!==0||out.unknownOutstanding!==0)fail();
  }
  return true;
 }finally{await c?.end().catch(()=>{});}
}
async function main(){
 let c,stage="ADMISSION",open=false,commitStarted=false,committed=false,secretsCreated=0;
 try{
  if(process.argv.length!==3||process.env.GITHUB_ACTIONS==="true"||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||["AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","V39_DATABASE_RUNTIME_URL","DATABASE_RUNTIME_URL"].some(k=>process.env[k]))fail();
  const bytes=readFileSync(process.argv[2]),text=bytes.toString("utf8");
  if(bytes.length>65536||createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!==DDL_BLOB|| (text.match(/^BEGIN;$/gm)||[]).length!==1||(text.match(/^COMMIT;$/gm)||[]).length!==1||!text.trimEnd().endsWith("COMMIT;"))fail();
  const u=new URL(process.env.DATABASE_URL??"");
  if(!["postgres:","postgresql:"].includes(u.protocol)||decodeURIComponent(u.username)!=="neondb_owner"||!u.password||!u.hostname.endsWith(".neon.tech")||u.pathname!=="/neondb"||u.searchParams.getAll("sslmode").length!==1||!["require","verify-full"].includes(u.searchParams.get("sslmode")))fail();
  u.hostname=u.hostname.replace(/-pooler(?=\.)/,"");
  u.searchParams.set("sslmode","verify-full");
  if(gh(["api","user","--jq",".login"]).trim()!=="HKcode22")fail();
  exactMain();routesActive();
  const oldSecrets=orphanInventory();
  const {Client}=createRequire(join(process.cwd(),"package.json"))("pg");
  c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:30000});await c.connect();open=true;await c.query("BEGIN");
  await c.query("SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s'; SET LOCAL idle_in_transaction_session_timeout='90s'");
  const g=one(await c.query("SELECT current_database()='neondb' db,current_user='neondb_owner' AND session_user='neondb_owner' owner,NOT pg_is_in_recovery() primary,current_setting('server_version_num')::int version,pg_try_advisory_xact_lock(613926,1) got"));
  if(!g.db||!g.owner||!g.primary||g.version<160000||g.version>=170000||!g.got)fail();
  stage="EXACT_EMPTY_BASE_AND_ROLE_CENSUS";
  for(const name of ["phase6_private.adsb_study_request_v39","phase6_private.adsb_candidate_batch_v39","phase6_private.adsb_conditional_candidate_v39"]){
   const t=one(await c.query("SELECT to_regclass($1) IS NOT NULL present",[name]));if(!t.present||one(await c.query("SELECT count(*)::int n FROM "+name)).n!==0)fail();
  }
  const observed=await catalog(c);
  console.log(JSON.stringify({status:"ADSB_FAILED_COMMIT_CATALOG_RECONCILIATION",...observed,protectedSecretNames:oldSecrets.map(x=>x.name),providerCalls:0,collectionSwitchWrites:0}));
  // Only a positively absent catalog permits the rollback recovery.
  // Complete/mixed state requires separate review, not password rotation.
  if(observed.state!=="ABSENT"){await c.query("ROLLBACK");open=false;stage="EXISTING_OR_MIXED_CATALOG_HOLD";fail();}
  if(one(await c.query("SELECT count(*)::int n FROM clean.adb_incident_stop WHERE NOT resolved")).n!==0)fail();
  stage="INSTALL_V0128_AND_DEDICATED_LOGINS";
  await c.query(text.replace(/^BEGIN;$/m,"").replace(/^COMMIT;$/m,""));
  const creds=[];
  for(const entry of entries){
   const password=newPassword();
   await c.query("CREATE ROLE "+entry.login+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+password+"'");
   await c.query("GRANT "+entry.group+" TO "+entry.login+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
   const v=new URL(u.toString());v.username=entry.login;v.password=password;creds.push({entry,url:v.toString()});
  }
  if(one(await c.query("SELECT count(*)::int n FROM phase6_private.adsb_live_scope_v39")).n!==0)fail();
  const grant=one(await c.query("SELECT count(*)::int n FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='phase6_private' AND p.proname LIKE 'adsb_live_%' AND p.prosecdef AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0)"));
  if(grant.n!==9)fail();
  // Commit without touching secret state; no uncommitted password-bearing
  // operation may overwrite the existing orphan secrets.
  stage="COMMIT_NEON_PLAINTEXT_SQL";
  commitStarted=true;await c.query("COMMIT");committed=true;open=false;
  stage="ACTUAL_DISTINCT_ACTOR_READBACK";
  const installed=await catalog(c);
  if(installed.state!=="COMPLETE_NAMES_ONLY")fail();
  for(const cred of creds)if(!await checkDedicated(Client,cred))fail();
  stage="EXACT_ORPHAN_SECRET_REPLACEMENT";
  exactMain();routesActive();
  if(JSON.stringify(orphanInventory().sort((a,b)=>a.name.localeCompare(b.name)))!==JSON.stringify(oldSecrets.sort((a,b)=>a.name.localeCompare(b.name))))fail();
  for(const cred of creds){
   gh(["secret","set",cred.entry.secret,"-R",R,"-e",E],cred.url+"\n");secretsCreated++;
  }
  if(listed("secrets","protected").filter(x=>names.includes(x.name)).length!==3)fail();
  await c.end();c=null;
  routesActive();
  console.log(JSON.stringify({status:"ADSB_V0128_RESTRICTED_LOGINS_COMMISSIONED_INERT",newTables:2,newFunctions:9,newNologinGroups:3,restrictedLogins:3,protectedOrphanSecretsReplaced:3,actualDistinctActorReadbacks:3,liveScopeRows:0,providerCalls:0,collectionSwitchWrites:0,actualAirborneRows:0,liveCollectorCommissioned:false},null,2));
 }catch(e){
  console.error(JSON.stringify({status:commitStarted?"ADSB_COMMISSION_COMMIT_OR_READBACK_UNKNOWN_DO_NOT_REPEAT":secretsCreated?"ADSB_COMMISSION_PARTIAL_SECRET_STATE_DO_NOT_REPEAT":"ADSB_COMMISSION_HOLD_NO_COMMIT",stage,secretsCreated,commitAcknowledged:committed,code:/^[A-Z0-9]{5}$/.test(e?.code??"")?e.code:"SCOPE_OR_CATALOG_HOLD",knownNeonPasswordRefusal:typeof e?.message==="string"&&/only supports being given plaintext passwords/i.test(e.message),providerCalls:0,collectionSwitchWrites:0}));
  process.exitCode=2;
 }finally{if(c){if(open&&!commitStarted)await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}}
}
module.exports={stateOf,newPassword};
if(require.main===module)void main();
