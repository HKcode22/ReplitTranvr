#!/usr/bin/env node
/** Exact three-CHECK replacement in the existing derived bundle store.
 * No new table, actor, grant, raw retention rule or scientific observation.
 * A lost COMMIT acknowledgement requires read-only reconciliation.
 */
import {createHash} from "node:crypto";
import {readFileSync,existsSync,mkdirSync,lstatSync,openSync,writeFileSync,fsyncSync,closeSync} from "node:fs";
import {createRequire} from "node:module";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";

export const V0116_SQL_PATH="migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql";
export const V0116_CATALOG_PATH="data-collection/phase5b/reviews/v0116_expected_catalog.json";
const SELF="scripts/v39_phase5b_v0116_owner_once_v39.mjs",REPO="HKcode22/ReplitTranvr";
const OWNER="neondb_owner",TABLE="phase7_private.derived_release_bundle_v39";
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");
const gitBlob=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
const need=(value,code)=>{if(!value)throw Error("HOLD_P5B_V0116_"+code);};
export function v0116GithubEnv(env){
 const out={ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
 for(const key of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_TOKEN","GITHUB_TOKEN","GH_HOST","GH_CONFIG_DIR","XDG_CONFIG_HOME"])
  if(typeof env[key]==="string")out[key]=env[key];
 return {...out,GH_HOST:"github.com",GH_PROMPT_DISABLED:"1"};
}
function contract(sqlBytes,catalogBytes){
 need(Buffer.isBuffer(sqlBytes)&&Buffer.isBuffer(catalogBytes),"REVIEWED_BYTES");
 let c;try{c=JSON.parse(catalogBytes.toString("utf8"));}catch{need(false,"CATALOG_CONTRACT_JSON");}
 need(c?.schema==="v39.phase5b.v0116.catalog-contract.v1"&&c.sqlSha256===sha256(sqlBytes)&&
  c.newConstraintName==="p7_v0116_separate_conditional_bundle_shape"&&typeof c.newExpression==="string"&&c.newExpression.length>100&&
  Array.isArray(c.oldExpressions)&&c.oldExpressions.length===3&&new Set(c.oldExpressions).size===3&&
  c.oldExpressions.every(x=>typeof x==="string"&&x.length>20),"CATALOG_CONTRACT");
 const sql=sqlBytes.toString("utf8");need((sql.match(/^BEGIN;$/gm)??[]).length===1&&/\nCOMMIT;\s*$/.test(sql),"SQL_TRANSACTION_BOUNDARY");
 return {...c,body:sql.replace(/^BEGIN;\r?\n/m,"").replace(/\nCOMMIT;\s*$/,"")};
}
const contextSQL=`SELECT current_database() db,current_user actor,session_user login,
 current_setting('server_version_num')::int version,pg_is_in_recovery() replica,
 current_setting('transaction_read_only') ro,r.rolsuper,
 pg_get_userbyid(c.relowner) table_owner,pg_get_userbyid(n.nspowner) schema_owner,
 c.relkind,c.relpersistence,clock_timestamp() at,
 to_regprocedure('phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text)') IS NOT NULL v0115_present
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_roles r ON r.rolname=current_user
 WHERE c.oid=to_regclass('phase7_private.derived_release_bundle_v39')`;
const checksSQL=`SELECT conname name,contype kind,convalidated validated,connoinherit no_inherit,
 pg_get_constraintdef(oid,true) expression FROM pg_constraint
 WHERE conrelid='phase7_private.derived_release_bundle_v39'::regclass ORDER BY conname`;
const metadataSQL=`SELECT jsonb_build_object(
 'owner',pg_get_userbyid(c.relowner),'acl',coalesce(c.relacl::text,''),'rowsecurity',c.relrowsecurity,'force_rls',c.relforcerowsecurity,
 'columns',(SELECT jsonb_agg(jsonb_build_object('name',a.attname,'type',format_type(a.atttypid,a.atttypmod),
   'notnull',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated,'acl',coalesce(a.attacl::text,'')) ORDER BY a.attnum)
   FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped),
 'triggers',(SELECT coalesce(jsonb_agg(pg_get_triggerdef(t.oid,true) ORDER BY t.tgname),'[]'::jsonb) FROM pg_trigger t WHERE t.tgrelid=c.oid),
 'indexes',(SELECT coalesce(jsonb_agg(pg_get_indexdef(i.indexrelid) ORDER BY i.indexrelid::regclass::text),'[]'::jsonb) FROM pg_index i WHERE i.indrelid=c.oid)
 ) metadata FROM pg_class c WHERE c.oid='phase7_private.derived_release_bundle_v39'::regclass`;
async function catalog(client,c,ro){
 const q=await client.query(contextSQL),x=q.rows[0];
 need(q.rowCount===1&&x.db==="neondb"&&x.actor===OWNER&&x.login===OWNER&&x.rolsuper===false&&
  x.table_owner===OWNER&&x.schema_owner===OWNER&&x.version>=160000&&x.version<170000&&x.replica===false&&
  x.ro===ro&&x.relkind==="r"&&x.relpersistence==="p"&&x.v0115_present===true,"EXACT_NONSUPERUSER_OWNER_V0115");
 const rows=(await client.query(checksSQL)).rows;
 need(Array.isArray(rows)&&rows.length>=4&&rows.every(r=>r.validated===true)&&new Set(rows.map(r=>r.name)).size===rows.length,"CONSTRAINT_CATALOG");
 const old=rows.filter(r=>c.oldExpressions.includes(r.expression)),fresh=rows.filter(r=>r.name===c.newConstraintName);
 let state;
 if(old.length===3&&c.oldExpressions.every(e=>old.filter(r=>r.kind==="c"&&r.expression===e).length===1)&&fresh.length===0)state="V0116_ABSENT_EXACT_NATIVE_SHAPE";
 else if(old.length===0&&fresh.length===1&&fresh[0].kind==="c"&&fresh[0].expression===c.newExpression)state="V0116_INSTALLED_EXACT_NO_GO";
 else need(false,"EXACT_CONSTRAINT_SHAPE_DRIFT");
 const meta=await client.query(metadataSQL);need(meta.rowCount===1&&meta.rows[0]?.metadata,"PRESERVED_METADATA");
 const preserved=rows.filter(r=>!old.includes(r)&&!fresh.includes(r));
 return {state,at:new Date(x.at).toISOString(),preservedSha256:sha256(JSON.stringify({metadata:meta.rows[0].metadata,constraints:preserved}))};
}
async function rollback(client){try{await client.query("ROLLBACK");}catch{need(false,"ROLLBACK_UNACKNOWLEDGED_SESSION_CLOSED");}}
async function read(open,c){
 const client=await open();let attempted=false;
 try{
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await client.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'");
  const out=await catalog(client,c,"on");attempted=true;await rollback(client);return out;
 }finally{
  try{if(!attempted){attempted=true;await rollback(client);}}finally{await client.end();}
 }
}
const receipt=(state,extra={})=>({schema:"v39.phase5b.v0116-owner-readback.v1",status:state.state,
 observedAtUtc:state.at,schemaInstalled:state.state==="V0116_INSTALLED_EXACT_NO_GO",preservedCatalogSha256:state.preservedSha256,
 providerCalls:0,studyDataWrites:0,newTables:0,newRoles:0,grantChanges:0,credentialChanges:0,
 postIssuerCommissioned:false,actualScientificEvidence:false,phase6PaidGo:false,...extra});
export async function inspectV0116({open,sqlBytes,catalogBytes}){return receipt(await read(open,contract(sqlBytes,catalogBytes)),{schemaDdlCommitted:false});}
export async function installV0116Once({open,sqlBytes,catalogBytes,assertPinned=async()=>{},persistIntent=async()=>{}}){
 const c=contract(sqlBytes,catalogBytes);await assertPinned();const before=await read(open,c);
 if(before.state==="V0116_INSTALLED_EXACT_NO_GO")return receipt(before,{schemaDdlCommitted:false,alreadyInstalledNoReplay:true});
 const client=await open();let commitAttempted=false;
 try{
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  await client.query("SET LOCAL statement_timeout='30000ms'; SET LOCAL lock_timeout='2000ms'");
  const lock=await client.query("SELECT pg_try_advisory_xact_lock(hashtext('v39-phase6-provider-mutation')::bigint) ok");
  need(lock.rowCount===1&&lock.rows[0].ok===true,"PROVIDER_MUTATION_FENCE");
  await client.query("LOCK TABLE phase7_private.derived_release_bundle_v39 IN ACCESS EXCLUSIVE MODE");
  const immediate=await catalog(client,c,"off");
  need(immediate.state===before.state&&immediate.preservedSha256===before.preservedSha256,"CATALOG_CHANGED_NO_REPLAY");
  await persistIntent(before);
  await client.query(c.body);
  const applied=await catalog(client,c,"off");
  need(applied.state==="V0116_INSTALLED_EXACT_NO_GO"&&applied.preservedSha256===before.preservedSha256,"INSTALL_PRESERVED_CATALOG");
  await assertPinned();commitAttempted=true;await client.query("COMMIT");
 }catch(error){
  if(commitAttempted)need(false,"COMMIT_UNKNOWN_READONLY_RECONCILE");
  await rollback(client);throw error;
 }finally{
  // Every session is physically closed, including BEGIN and COMMIT ACK loss.
  // A failed rollback is never sent again as an automatic retry.
  await client.end();
 }
 const after=await read(open,c);
 need(after.state==="V0116_INSTALLED_EXACT_NO_GO"&&after.preservedSha256===before.preservedSha256,"FRESH_READBACK_UNVERIFIED_NO_REPLAY");
 return receipt(after,{schemaDdlCommitted:true,alreadyInstalledNoReplay:false});
}

async function cli(){
 const [mode,main,head,pauseFile,receiptDirectory,...extra]=process.argv.slice(2);
 need(["INSTALL_V0116_ONCE","INVENTORY_V0116_READONLY"].includes(mode)&&[main,head].every(x=>/^[a-f0-9]{40}$/.test(x??""))&&extra.length===0&&
  typeof pauseFile==="string"&&typeof receiptDirectory==="string"&&resolve(receiptDirectory)===receiptDirectory,"ARGUMENTS");
 need(process.env.GITHUB_ACTIONS!=="true"&&process.env.ADB_AUTO_COLLECT==="0"&&process.env.V39_PHASE6_PROCESS_ARMED==="0"&&
  process.env.V39_PHASE6_OWNER_APPROVED==="0"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
  ![process.env.AERODATABOX_API_KEY,process.env.RAPIDAPI_KEY,process.env.AERODATABOX_WEBHOOK_SECRET,process.env.V39_DATABASE_RUNTIME_URL].some(Boolean),"OWNER_NO_PROVIDER_SCOPE");
 const childEnv=v0116GithubEnv(process.env);
 const gh=args=>execFileSync("gh",[...args,"--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"],
  {env:childEnv,encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024,stdio:["ignore","pipe","ignore"]}).trim();
 const api=path=>JSON.parse(gh(["api",path]));
 need(gh(["api","user","--jq",".login"])==="HKcode22","OWNER");
 const pr=api("repos/"+REPO+"/pulls/986");
 need(pr.merged===true&&pr.head?.sha===head&&pr.merge_commit_sha===main&&pr.base?.ref==="main","EXACT_MERGED_986");
 const code=api("repos/"+REPO+"/git/commits/"+head),merge=api("repos/"+REPO+"/git/commits/"+main);
 need(code.tree.sha===merge.tree.sha,"EXACT_REVIEWED_TREE");
 const files=[SELF,V0116_SQL_PATH,V0116_CATALOG_PATH],bytes=files.map(path=>readFileSync(path));
 for(let i=0;i<files.length;i++)need(api("repos/"+REPO+"/contents/"+files[i]+"?ref="+head).sha===gitBlob(bytes[i]),"EXACT_REVIEWED_FILE_BLOBS");
 need(gitBlob(readFileSync(pauseFile))==="c47c4d688d746f3e7c8f3119d3eb9068c3840c30","EXACT_PAUSE_HELPER");
 const relay=api("repos/HKcode22/TravnrClockRelay/git/ref/heads/main").object.sha;
 const assertPinned=async()=>{
  need(api("repos/"+REPO+"/git/ref/heads/main").object.sha===main,"CURRENT_MAIN_DRIFT");
  const p=JSON.parse(execFileSync("bash",[pauseFile,"VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION",main,relay],
   {env:childEnv,encoding:"utf8",timeout:90000,maxBuffer:2*1024*1024,stdio:["ignore","pipe","ignore"]}));
  need(p.status==="PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY","PAUSED_PINS_UNVERIFIED");
 };
 const u=new URL(process.env.DATABASE_URL??"");
 need(["postgres:","postgresql:"].includes(u.protocol)&&decodeURIComponent(u.username)===OWNER&&u.password&&u.hostname.endsWith(".neon.tech")&&
  u.pathname==="/neondb"&&u.searchParams.getAll("sslmode").length===1&&["require","verify-full"].includes(u.searchParams.get("sslmode")),"EXISTING_OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");
 const {Client}=createRequire(resolve(process.cwd(),"package.json"))("pg");
 const open=async()=>{const c=new Client({connectionString:u.toString(),application_name:"phase5b-v0116-owner-once",connectionTimeoutMillis:8000,query_timeout:35000});try{await c.connect();return c;}catch(error){await c.end().catch(()=>{});throw error;}};
 mkdirSync(receiptDirectory,{recursive:true,mode:0o700});
 const ds=lstatSync(receiptDirectory);need(ds.isDirectory()&&!ds.isSymbolicLink()&&(ds.mode&0o077)===0&&ds.uid===process.getuid(),"PRIVATE_RECEIPT_DIRECTORY");
 const intentPath=join(receiptDirectory,"v0116-install-intent-"+main+".json");
 const persistIntent=async before=>{
  let fd;try{
   fd=openSync(intentPath,"wx",0o600);
   try{writeFileSync(fd,JSON.stringify({schema:"v39.phase5b.v0116-install-intent.v1",reviewedMainSha:main,reviewedHelperHead:head,
    sqlSha256:sha256(bytes[1]),preservedCatalogSha256:before.preservedSha256,mutationAttempted:true,automaticRetry:false})+"\n");fsyncSync(fd);}
   finally{closeSync(fd);}
   fd=openSync(receiptDirectory,"r");try{fsyncSync(fd);}finally{closeSync(fd);}
  }catch{need(false,"PRIOR_INTENT_OR_DURABILITY_UNVERIFIED_NO_REPLAY");}
 };
 const args={open,sqlBytes:bytes[1],catalogBytes:bytes[2],assertPinned,persistIntent};await assertPinned();
 if(existsSync(intentPath)){
  const stat=lstatSync(intentPath);need(stat.isFile()&&!stat.isSymbolicLink()&&stat.size<4096&&(stat.mode&0o077)===0&&stat.uid===process.getuid(),"INTENT_SHAPE");
  const intent=JSON.parse(readFileSync(intentPath,"utf8"));
  need(intent.schema==="v39.phase5b.v0116-install-intent.v1"&&intent.reviewedMainSha===main&&intent.reviewedHelperHead===head&&
   intent.sqlSha256===sha256(bytes[1])&&/^[a-f0-9]{64}$/.test(intent.preservedCatalogSha256)&&intent.mutationAttempted===true&&intent.automaticRetry===false,"INTENT_SCOPE");
  const out=await inspectV0116(args);
  need(out.status==="V0116_INSTALLED_EXACT_NO_GO"&&out.preservedCatalogSha256===intent.preservedCatalogSha256,"PRIOR_INTENT_REQUIRES_READONLY_RECONCILIATION_NO_REPLAY");
  console.log(JSON.stringify({...out,alreadyInstalledNoReplay:true,priorIntentReconciled:true}));return;
 }
 console.log(JSON.stringify(mode==="INSTALL_V0116_ONCE"?await installV0116Once(args):await inspectV0116(args)));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(error=>{
 console.error(/^HOLD_P5B_V0116_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"HOLD_P5B_V0116_REDACTED_NO_REPLAY");process.exitCode=2;
});
