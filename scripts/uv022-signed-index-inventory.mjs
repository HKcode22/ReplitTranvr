// S239: bounded, redacted presence census using the existing private reader.
// This observes publication/claim state; it never authenticates a review or
// authorizes publication, replay, paid work, retention or a cycle rollover.
import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createRestrictedRolePool} from '../server/collection/roles.mjs';

const confirmation='UV022_SIGNED_INDEX_INVENTORY_NO_PAID';
const branch=RELEASE_REF;
const workflow='HKcode22/ReplitTranvr/.github/workflows/phase6-private-transport-two-login-readonly-manual.yml@'+branch;
const fail=()=>{throw Error('UV022_SIGNED_INDEX_INVENTORY_HOLD_NO_GO')};
const sha40=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
export function inventoryHostApproved(e,head){
 return !!e&&sha40(head)&&e.GITHUB_ACTIONS==='true'&&e.GITHUB_REPOSITORY==='HKcode22/ReplitTranvr'&&
 e.GITHUB_REF===branch&&e.GITHUB_WORKFLOW_REF===workflow&&e.GITHUB_JOB==='protected-signed-index-inventory-readonly'&&
 e.GITHUB_EVENT_NAME==='workflow_dispatch'&&e.GITHUB_RUN_ATTEMPT==='1'&&e.GITHUB_SHA===head&&
 e.UV022_SIGNED_INDEX_INVENTORY_CONFIRM===confirmation&&e.ADB_AUTO_COLLECT==='0'&&
 e.V39_PHASE6_PROCESS_ARMED==='0'&&e.NODE_TLS_REJECT_UNAUTHORIZED!=='0'&&
 !['DATABASE_URL','V39_DATABASE_RUNTIME_URL','AERODATABOX_API_KEY','AERODATABOX_WEBHOOK_SECRET','RAPIDAPI_KEY','GH_TOKEN','GITHUB_TOKEN'].some(k=>e[k]);
}
export function projectIndexInventory(indexRows,claimRows){
 if(!Array.isArray(indexRows)||!Array.isArray(claimRows))fail();
 const indices=new Map(),claims=new Set();
 for(const row of indexRows){
  if(!Number.isInteger(row.run_day_index)||row.run_day_index<1||row.run_day_index>31||
   !Number.isInteger(row.revisions)||row.revisions<1||row.revisions>1024||indices.has(row.run_day_index))fail();
  indices.set(row.run_day_index,row.revisions);
 }
 for(const row of claimRows){
  if(!Number.isInteger(row.run_day_index)||row.run_day_index<1||row.run_day_index>31||claims.has(row.run_day_index))fail();
  claims.add(row.run_day_index);
 }
 return Object.freeze({status:'SIGNED_INDEX_PRESENCE_OBSERVED_NOT_ADMISSION',
  publishedDays:[...indices.keys()].sort((a,b)=>a-b).map(d=>'D'+String(d).padStart(2,'0')),
  claimedDays:[...claims].sort((a,b)=>a-b).map(d=>'D'+String(d).padStart(2,'0')),
  missingDays:Array.from({length:31},(_,i)=>i+1).filter(d=>!indices.has(d)).map(d=>'D'+String(d).padStart(2,'0')),
  providerCalls:0,databaseWrites:0,paidGo:false,independentReviewVerified:false});
}
// The original installed schema has no cycle column; after atomic namespace
// migration BOTH tables must expose it. Never group successor ordinals into
// predecessor ordinals, or infer a cycle from an empty or missing table.
export function projectCycleIndexInventory(indexRows,claimRows,namespaceInstalled){
 if(typeof namespaceInstalled!=='boolean'||!Array.isArray(indexRows)||!Array.isArray(claimRows))fail();
 if(!namespaceInstalled){
  if([...indexRows,...claimRows].some(r=>Object.hasOwn(r,'cycle_namespace')))fail();
  return Object.freeze({...projectIndexInventory(indexRows,claimRows),cycleNamespace:1,namespaceInstalled:false});
 }
 const valid=r=>r&&Number.isInteger(r.cycle_namespace)&&[1,2].includes(r.cycle_namespace);
 if(![...indexRows,...claimRows].every(valid))fail();
 const cycles=[1,2].map(n=>Object.freeze({cycleNamespace:n,...projectIndexInventory(indexRows.filter(r=>r.cycle_namespace===n),claimRows.filter(r=>r.cycle_namespace===n))}));
 return Object.freeze({status:'CYCLE_SCOPED_SIGNED_INDEX_PRESENCE_NOT_ADMISSION',namespaceInstalled:true,cycles:Object.freeze(cycles),providerCalls:0,databaseWrites:0,paidGo:false,independentReviewVerified:false});
}
export async function readIndexInventorySnapshot(c){
 if(typeof c?.query!=='function')fail();
 // Catalog visibility, not table contents; no broad actor and no DDL.
 const meta=await c.query("SELECT c.relname, EXISTS(SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid=c.oid AND a.attname='cycle_namespace' AND NOT a.attisdropped AND a.atttypid='pg_catalog.int2'::regtype AND a.attnotnull) AS namespaced, EXISTS(SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid=c.oid AND a.attname='cycle_namespace' AND NOT a.attisdropped) AS present FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='phase6_private' AND c.relname IN ('signed_run_day_index_revision_v39','signed_run_day_epoch_claim_v39')");
 const rows=meta?.rows;
 if(meta?.rowCount!==2||!Array.isArray(rows)||rows.length!==2||new Set(rows.map(r=>r.relname)).size!==2||!rows.every(r=>['signed_run_day_index_revision_v39','signed_run_day_epoch_claim_v39'].includes(r.relname)&&typeof r.namespaced==='boolean'&&typeof r.present==='boolean'&&r.namespaced===r.present)||rows[0].namespaced!==rows[1].namespaced)fail();
 const namespaceInstalled=rows[0].namespaced;
 const cols=namespaceInstalled?'cycle_namespace,run_day_index':'run_day_index';
 const a=await c.query('SELECT '+cols+',count(*)::int AS revisions FROM phase6_private.signed_run_day_index_revision_v39 GROUP BY '+cols+' ORDER BY '+cols);
 const b=await c.query('SELECT '+cols+' FROM phase6_private.signed_run_day_epoch_claim_v39 GROUP BY '+cols+' ORDER BY '+cols);
 return projectCycleIndexInventory(a.rows,b.rows,namespaceInstalled);
}
export async function readIndexInventory(e=process.env,{createPool=createRestrictedRolePool}={}){
 const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:5000}).trim();
 if(!inventoryHostApproved(e,head)||!e.P6_PRIVATE_READER_DATABASE_URL)fail();
 let endpoint;
 try{const u=new URL(e.P6_PRIVATE_READER_DATABASE_URL);endpoint=createHash('sha256').update(u.host.toLowerCase()+u.pathname).digest('hex')}catch{fail()}
 // This URL-derived hash validates this read-only session's shape. It is not
 // an independently reviewed executable or database endpoint approval.
 const pool=createPool({actor:'PRIVATE_READER',raw:e.P6_PRIVATE_READER_DATABASE_URL,
  expectedLogin:decodeURIComponent(new URL(e.P6_PRIVATE_READER_DATABASE_URL).username),endpointSha256:endpoint,maxConnections:1});
 try{
  const c=await pool.connect();let began=false;
  try{
   await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');began=true;
   await c.query("SET LOCAL statement_timeout='12000ms'");
   await c.query("SET LOCAL lock_timeout='1500ms'");
   const result=await readIndexInventorySnapshot(c);
   await c.query('ROLLBACK');began=false;
   if(!inventoryHostApproved(e,head))fail();
   return result;
  }finally{
   let rollbackFailed=false;
   if(began)try{await c.query('ROLLBACK')}catch{rollbackFailed=true}
   c.release(true);
   if(rollbackFailed)fail();
  }
 }finally{await pool.end()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv.length!==3||process.argv[2]!=='--read-only')fail();
 readIndexInventory().then(x=>console.log(JSON.stringify(x))).catch(()=>{console.error('UV022_SIGNED_INDEX_INVENTORY_HOLD_NO_GO');process.exitCode=2});
}
