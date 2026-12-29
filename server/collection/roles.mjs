// C009/S009: existing restricted production logins, never an app/admin pool.
// No CREATE ROLE, GRANT, DDL, paid request, or secret output.
import {createHash} from "node:crypto";
import pg from "pg";
const need=(v,c)=>{if(!v)throw Error("UV022_ROLE_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const roleName=x=>typeof x==="string"&&/^[a-z][a-z0-9_]{5,62}$/.test(x);
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
// Reuse the exact host+database already bound and checked by the
// restricted PG16 pool. The SQL actor must report the SAME database as
// the authenticated connection; no hardcoded vendor/database name.
// Legacy no-connectionParameters synthetic clients remain limited to the
// original 'neondb' fixture and cannot authorize an arbitrary database.
export function restrictedSessionDatabaseMatches(client,observed){
 if(!client||typeof client.query!=="function"||
  typeof observed!=="string"||
  !/^[a-z_][a-z0-9_-]{0,62}$/i.test(observed))return false;
 const endpoint=client.connectionParameters?.database;
 return typeof endpoint==="string"?endpoint===observed:observed==="neondb";
}
export const isVerifiedNeonDirectHost=host=>typeof host==="string"&&
 /^ep-[a-z0-9-]+(?:\.[a-z0-9-]+){2,}\.neon\.tech$/.test(host.toLowerCase())&&
 !/(?:^|[.-])pooler(?:[.-]|$)/.test(host.toLowerCase());
const freeze=Object.freeze;
const directRestrictedRoleClients=new WeakSet();
const restrictedClientReleaseStates=new WeakMap();
export const isDirectRestrictedRoleClient=client=>!!client&&directRestrictedRoleClients.has(client);
const spec=(group,login)=>freeze({group,login});
export const productionActors=freeze({
 SOURCE:spec("phase5_fids_source_prod_20261107","phase5_p5_source_login_20261108"),
 PREPARE:spec("phase5_fids_prepare_prod_20261107","phase5_p30_prepare_login_20261107"),
 PRE:spec("phase5_fids_pre_writer_prod_20261107","phase5_p30_pre_login_20261107"),
 WITNESS:spec("phase5_fids_t24_witness_prod_20261107","phase5_p30_witness_login_20261107"),
 POST_RESERVE:spec("phase5_other_rest_reserve_prod_20261108","phase5_p5_other_rest_reserve_login_20261110"),
 POST_REVIEW:spec("phase5_other_rest_review_prod_20261108","phase5_p5_other_rest_review_login_20261110"),
 PRIVATE_READER:spec("phase6_private_frozen_reader_v39",null),
 PRIVATE_PUBLISHER:spec("phase6_private_frozen_publisher_v39",null),
 // Existing commissioned Nov 20 Phase7 preservation login is a DIRECT
 // restricted role: the owner verified group===session_user and no other
 // inherited memberships. Do not invent a second login or GRANT.
 FRAGMENT_READER:spec("phase7_pre_reader_prod20261120","phase7_pre_reader_prod20261120"),
 BUNDLE_WRITER:spec("phase7_bundle_writer_prod20261120","phase7_bundle_writer_prod20261120"),
 BUNDLE_READER:spec("phase7_bundle_reader_prod20261120","phase7_bundle_reader_prod20261120"),
 POST_SCOPED:spec("phase7_post_scoped_prod20261120","phase7_post_scoped_prod20261120"),
 RETENTION_WRITER:spec("phase5_primary_fids_expiry_prod20261116","phase5_primary_fids_expiry_prod20261116"),
 RETENTION_READER:spec("phase5_retention_reader_prod20261114","phase5_retention_reader_prod20261114"),
 // Existing independent Phase 7 due-only actors, not new SQL roles.
 RESEARCH_EXPIRY_READER:spec("phase7_expiry_reader_prod20261120","phase7_expiry_reader_prod20261120"),
 RESEARCH_EXPIRY_WRITER:spec("phase7_expiry_writer_prod20261120","phase7_expiry_writer_prod20261120")
});
function actorScope(actor,expectedLogin){
 need(Object.hasOwn(productionActors,actor),"ACTOR");
 const {group,login}=productionActors[actor],actual=login??expectedLogin;
 need(roleName(actual)&&(!login?actor==="PRIVATE_READER"?/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(actual):actor==="PRIVATE_PUBLISHER"?/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(actual):/^phase7_[a-z0-9_]{6,54}$/.test(actual)&&actual!==group:expectedLogin===undefined||expectedLogin===login),"LOGIN");
 return {group,login:actual};
}
// Match a separately reviewed endpoint pin. Explicit TLS options avoid
// connection-string sslmode overriding certificate/hostname validation.
export function parseRestrictedDatabaseUrl({actor,expectedLogin,raw,endpointSha256,maxConnections=2}){
 const {group,login}=actorScope(actor,expectedLogin);
 try{
  need(typeof raw==="string"&&raw.length<=8192&&sha(endpointSha256)&&Number.isInteger(maxConnections)&&maxConnections>=1&&maxConnections<=4,"CONNECTION_SCOPE");
  const u=new URL(raw),keys=[...u.searchParams.keys()],port=u.port?Number(u.port):5432;
  // Use the independently approved exact endpoint (host AND database), not
  // a hardcoded hosting vendor or database name. A Replit-managed PostgreSQL
  // deployment may not use Neon DNS; no generic DATABASE_URL fallback exists.
  const db=decodeURIComponent(u.pathname.slice(1)),hostname=u.hostname.toLowerCase();
  need(["postgres:","postgresql:"].includes(u.protocol)&&decodeURIComponent(u.username)===login&&u.password&&
   /^[a-z_][a-z0-9_-]{0,62}$/i.test(db)&&u.pathname==="/"+db&&
   /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/.test(hostname)&&
   !hostname.includes("..")&&hostname!=="localhost"&&
   // Protected owner relies on session-level SET ROLE and identity checks
   // across multiple statements. PgBouncer transaction-mode connections
   // cannot preserve this session contract. Refuse a known "-pooler" host
   // even if it has an exact reviewed endpoint hash.
   !/(?:^|[.-])pooler(?:[.-]|$)/.test(hostname)&&
   !/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(hostname)&&
   !u.hash&&port===5432&&new Set(keys).size===keys.length&&
   keys.every(k=>["sslmode","channel_binding"].includes(k))&&
   ["require","verify-full"].includes(u.searchParams.get("sslmode"))&&
   (!u.searchParams.has("channel_binding")||u.searchParams.get("channel_binding")==="require"),"TLS_URL");
  // The reviewed SHA must cover the full hostname, port and exact DB path.
  need(hash(u.host.toLowerCase()+u.pathname)===endpointSha256,"ENDPOINT_PIN");
  need(process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0","TLS_DISABLED");
  return {group,login,config:{host:hostname,port,database:db,user:login,password:decodeURIComponent(u.password),ssl:{rejectUnauthorized:true,servername:hostname},enableChannelBinding:u.searchParams.get("channel_binding")==="require",max:maxConnections,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,application_name:"uv022-collector"}};
 }catch{throw Error("UV022_ROLE_CONNECTION_REFUSED")}
}
const identitySql="SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int ver,pg_is_in_recovery() replica,a.rolcanlogin can_login,a.rolsuper superuser,a.rolcreaterole create_role,a.rolcreatedb create_db,a.rolbypassrls bypass,a.rolreplication replication,a.rolinherit inherits, EXISTS(SELECT 1 FROM pg_catalog.pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) tls FROM pg_catalog.pg_roles a WHERE a.rolname=session_user";
const groupSql="SELECT rolname,rolcanlogin,rolsuper,rolcreaterole,rolcreatedb,rolbypassrls,rolreplication,rolinherit FROM pg_catalog.pg_roles WHERE rolname=$1";
const memberSql="SELECT g.rolname target,m.set_option,m.inherit_option,m.admin_option FROM pg_catalog.pg_auth_members m JOIN pg_catalog.pg_roles g ON g.oid=m.roleid JOIN pg_catalog.pg_roles a ON a.oid=m.member WHERE a.rolname=session_user";
const reachSql="SELECT rolname,pg_has_role(session_user,oid,'SET') can_set,pg_has_role(session_user,oid,'USAGE') inherits FROM pg_catalog.pg_roles WHERE rolname=ANY($1::text[])";
const one=r=>{need(r?.rowCount===1&&r.rows?.length===1,"EXACT_ROW");return r.rows[0]};
const groups=[...new Set(Object.values(productionActors).map(x=>x.group))];
// Neon direct PostgreSQL endpoints terminate public TLS at Neon's
// authenticated proxy, so pg_stat_ssl in PostgreSQL sees the internal
// proxy-to-compute hop (often ssl=false). This is not an exception for
// unauthenticated clients or arbitrary proxies: the **exact** code-reviewed
// host/database pin already passed in parseRestrictedDatabaseUrl, and the
// live Node TLS socket MUST prove encryption and certificate authentication.
// All PostgreSQL login/membership/SET ROLE/ACL checks below stay mandatory.
export function verifyRestrictedTlsBoundary(client,{backendTls,endpointHost=null}){
 need(typeof backendTls==="boolean","SESSION_TLS_SHAPE");
 if(endpointHost===null){
  // A direct unit-test helper can inspect an already supplied mocked
  // PostgreSQL identity. Real protected pools always bind endpointHost.
  need(backendTls===true,"SESSION_TLS_BACKEND");
  return freeze({tlsVerified:true,backendTlsObserved:true,neonEdgeTermination:false});
 }
 need(typeof endpointHost==="string"&&
  client?.connectionParameters?.host===endpointHost,"SESSION_ENDPOINT_HOST");
 const stream=client?.connection?.stream;
 need(stream?.encrypted===true&&stream?.authorized===true,"SESSION_TLS_CLIENT_CERT");
 const neonEdge=!backendTls&&isVerifiedNeonDirectHost(endpointHost);
 need(backendTls||neonEdge,"SESSION_TLS_UNREVIEWED_PROXY");
 return freeze({tlsVerified:true,backendTlsObserved:backendTls,neonEdgeTermination:neonEdge});
}
// The production and fixture paths share catalog checks. The public
// checkout cannot disable TLS, role membership or identity enforcement.
export async function verifyRestrictedSession(client,{actor,expectedLogin,expectedDatabase="neondb",endpointHost=null}){
 need(typeof expectedDatabase==="string"&&/^[a-z_][a-z0-9_-]{0,62}$/i.test(expectedDatabase),"EXPECTED_DATABASE");
 const {group,login}=actorScope(actor,expectedLogin),a=one(await client.query(identitySql));
 need(a.db===expectedDatabase&&a.actor===login&&a.login===login&&a.ver>=160000&&a.ver<170000&&a.replica===false&&a.can_login===true&&["superuser","create_role","create_db","bypass","replication","inherits"].every(k=>a[k]===false),"SESSION_IDENTITY");
 const transport=verifyRestrictedTlsBoundary(client,{backendTls:a.tls,endpointHost});
 const m=await client.query(memberSql),direct=group===login;
 need(m?.rowCount===(direct?0:1)&&m.rows.length===m.rowCount&&(direct||m.rows[0].target===group&&m.rows[0].set_option===true&&m.rows[0].inherit_option===false&&m.rows[0].admin_option===false),"MEMBERSHIP");
 if(!direct){
  const g=one(await client.query(groupSql,[group]));
  need(g.rolname===group&&["rolcanlogin","rolsuper","rolcreaterole","rolcreatedb","rolbypassrls","rolreplication","rolinherit"].every(k=>g[k]===false),"GROUP");
 }
 const reachable=await client.query(reachSql,[groups]);
 need(reachable.rows.some(x=>x.rolname===group)&&reachable.rows.every(x=>groups.includes(x.rolname)&&x.can_set===(x.rolname===group)&&x.inherits===(direct&&x.rolname===group)),"CROSS_ROLE_ACCESS");
 if(!direct)await client.query("SET ROLE "+group);
 const after=one(await client.query(identitySql));
 need(after.db===expectedDatabase&&after.actor===group&&after.login===login&&after.replica===false,"ROLE_SWITCH");
 const finalTransport=verifyRestrictedTlsBoundary(client,{backendTls:after.tls,endpointHost});
 need(transport.backendTlsObserved===finalTransport.backendTlsObserved&&
  transport.neonEdgeTermination===finalTransport.neonEdgeTermination,"SESSION_TLS_DRIFT");
 return freeze({actor,role:group,login,tlsVerified:true,
  backendTlsObserved:transport.backendTlsObserved,
  neonEdgeTermination:transport.neonEdgeTermination,pgMajor:16});
}
export function createRestrictedRolePool(config){
 const stable=Object.freeze({...config}),scope=parseRestrictedDatabaseUrl(stable),pool=new pg.Pool(scope.config);
 // Pool idle error must not become an unhandled process event or leak DSNs.
 pool.on("error",()=>{});
 const directRole=scope.group===scope.login;
 return freeze({
  async connect(){
   const c=await pool.connect();
   try{
    // Reset the release guard on every pool checkout. Direct-role sessions
    // remain destroy-by-default unless a caller confirms a clean transaction.
    bindRestrictedRoleClientRelease(c,directRole);
    await verifyRestrictedSession(c,{...stable,expectedDatabase:scope.config.database,endpointHost:scope.config.host});
    // A session switched with SET ROLE must always be destroyed. A direct
    // login already has the exact restricted role, so it may return to this
    // role-specific pool only after its caller confirms transaction outcome.
    return c;
   }catch{c.release(true);throw Error("UV022_ROLE_CHECKOUT_REFUSED")}
  },
  async end(){await pool.end()}
 });
}
export function bindRestrictedRoleClientRelease(client,directRole){
 need(client&&typeof client.release==="function"&&typeof directRole==="boolean","CLIENT_RELEASE_SCOPE");
 let state=restrictedClientReleaseStates.get(client);
 if(state){
  need(state.directRole===directRole,"CLIENT_RELEASE_ROLE_DRIFT");
  // pg-pool installs a fresh one-shot release callback on every checkout.
  // Capture that callback before restoring our boundary wrapper.
  if(client.release!==state.wrapper)state.release=client.release.bind(client);
  state.released=false;state.reuseAuthorized=false;
 }
 else{
  state={directRole,released:false,reuseAuthorized:false,release:client.release.bind(client),wrapper:null};
  restrictedClientReleaseStates.set(client,state);
 }
 state.wrapper=destroy=>{
  if(state.released)return;
  state.released=true;
  const reuse=state.directRole&&state.reuseAuthorized&&!destroy;
  state.reuseAuthorized=false;
  if(reuse)directRestrictedRoleClients.add(client);else directRestrictedRoleClients.delete(client);
  state.release(reuse?undefined:true);
 };
 client.release=state.wrapper;
 if(directRole)directRestrictedRoleClients.add(client);
 else directRestrictedRoleClients.delete(client);
 return client;
}
export function authorizeRestrictedRoleClientReuse(client){
 const state=restrictedClientReleaseStates.get(client);
 need(state?.directRole===true&&!state.released,"CLIENT_REUSE_SCOPE");
 state.reuseAuthorized=true;
}
// Read-only commissioning proof for exact existing SQL contracts. Trusted
// pins must describe the ACTUAL reviewed function body, not a self-computed
// approval from this audit. No public EXECUTE and no direct ledger writes.
export async function inspectRestrictedContracts({pool,functions=[],tables=[]}){
 need(typeof pool?.connect==="function"&&Array.isArray(functions)&&functions.length<=32&&Array.isArray(tables)&&tables.length<=32,"CONTRACT_SCOPE");
 need(functions.every(x=>x&&typeof x.signature==="string"&&/^(clean|phase6_private|phase7_private)\.[a-z0-9_]+\([a-z0-9_, \[\]]*\)$/.test(x.signature)&&typeof x.execute==="boolean"&&typeof x.securityDefiner==="boolean"&&sha(x.bodySha256)&&roleName(x.owner))&&new Set(functions.map(x=>x.signature)).size===functions.length,"FUNCTION_PINS");
 need(tables.every(x=>x&&typeof x.relation==="string"&&/^(clean|phase6_private|phase7_private)\.[a-z0-9_]+$/.test(x.relation)&&["select","insert","update","delete","truncate"].every(k=>typeof x[k]==="boolean")),"TABLE_PINS");
 const c=await pool.connect();let begun=false,rollbackAttempted=false;
 try{
  begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");await c.query("SET LOCAL statement_timeout='12000ms'");
  const f=await c.query("SELECT x.sig,pg_get_userbyid(p.proowner) owner,p.prosrc body,p.prosecdef definer,has_function_privilege(current_user,p.oid,'EXECUTE') execute,EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') public_execute FROM unnest($1::text[]) x(sig) JOIN pg_proc p ON p.oid=to_regprocedure(x.sig)",[functions.map(x=>x.signature)]);
  // Tables are found through the catalog, not to_regclass: to_regclass refuses
  // a schema the login may not use, which is exactly what a no-access pin means.
  const t=await c.query("SELECT x.rel,has_table_privilege(current_user,c.oid,'SELECT') AS select,has_table_privilege(current_user,c.oid,'INSERT') AS insert,has_any_column_privilege(current_user,c.oid,'SELECT') AS select_any,has_any_column_privilege(current_user,c.oid,'INSERT') AS insert_any,has_any_column_privilege(current_user,c.oid,'UPDATE') AS update,has_table_privilege(current_user,c.oid,'DELETE') AS delete,has_table_privilege(current_user,c.oid,'TRUNCATE') AS truncate FROM unnest($1::text[]) x(rel) JOIN pg_namespace n ON n.nspname=split_part(x.rel,'.',1) JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=split_part(x.rel,'.',2)",[tables.map(x=>x.relation)]);
  const functionMatches=functions.filter(x=>f.rows.some(z=>z.sig===x.signature&&z.owner===x.owner&&typeof z.body==="string"&&hash(z.body)===x.bodySha256&&z.definer===x.securityDefiner&&z.execute===x.execute&&z.public_execute===false)).length;
  // A false SELECT/INSERT pin must exclude column-level access too.
  // A true pin still requires the full table privilege, not one column.
  // UPDATE retains the existing any-column semantics. No grant is changed.
  const tableMatches=tables.filter(x=>t.rows.some(z=>z.rel===x.relation&&
   ["select","insert","update","delete","truncate"].every(k=>z[k]===x[k])&&
   z.select_any===x.select&&z.insert_any===x.insert)).length;
  rollbackAttempted=true;await c.query("ROLLBACK");begun=false;
  return freeze({status:functionMatches===functions.length&&tableMatches===tables.length?"RESTRICTED_CONTRACTS_MATCH":"RESTRICTED_CONTRACTS_MISMATCH",functionMatches,functionsExpected:functions.length,tableMatches,tablesExpected:tables.length,databaseWrites:0,providerCalls:0});
 }finally{try{if(begun&&!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
}
