// Writes one cycle's preparation package to a directory, one file per protected
// value, for the owner's release step to store. Read-only on the database, no
// provider key. Only public keys, digests, role names and airport timezones
// leave it; private keys and database URLs never do.
//   node --import tsx scripts/uv022-cycle-package.mjs <stage-settings.json> <output-directory>
import pg from "pg";
import {createHash,createPrivateKey} from "node:crypto";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {buildStage} from "./uv022-cycle-stage.mjs";
import {admitDrawEnvironment} from "./uv022-cycle-draw.mjs";
import {buildCyclePackage,cyclePreservationReview,preservationPolicyShape} from "../server/collection/cycle-package.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_CYCLE_PACKAGE_"+c)};
export function reviewerKey(env,name){
 const raw=env[name];
 need(typeof raw==="string"&&raw.length>=16,"REVIEWER_KEY_MISSING_"+name);
 let key;try{key=createPrivateKey(Buffer.from(raw,"base64"));}catch{need(false,"REVIEWER_KEY_UNREADABLE_"+name);}
 need(key.asymmetricKeyType==="ed25519","REVIEWER_KEY_TYPE_"+name);
 return key;
}
export const REVIEWER_KEY_NAMES=Object.freeze({daily:"P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64",
 query:"P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64",registry:"P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64"});
export const LATER_REVIEWER_KEY_NAME="P6_PRIVATE_LATER_REVIEWER_KEY_BASE64";
/** The committed T-6h/T-90m settings and the digests of the documents they name. */
export function readPreCapture(root,path="config/phase6b/pre-capture.json"){
 const settings=JSON.parse(readFileSync(resolve(root,path),"utf8"));
 const documentSha256=Object.fromEntries(Object.entries(settings.documents??{}).map(([name,file])=>
  [name,createHash("sha256").update(readFileSync(resolve(root,file))).digest("hex")]));
 return {settings,documentSha256};
}
export const loginOf=(env,name)=>{
 let u;try{u=new URL(env[name]);}catch{need(false,"DATABASE_URL_MISSING_"+name);}
 return decodeURIComponent(u.username);
};

export async function readStagedCycle(pool){
 const c=await pool.connect();
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='10000ms'");
  const auth=(await c.query("SELECT manifest_sha256,calendar_hash,config_hash,code_sha,enabled FROM clean.adb_phase6_authorization WHERE singleton_key=true")).rows[0];
  need(auth,"NOTHING_IS_STAGED");
  const registry=(await c.query("SELECT active_frame_version,frame_hash FROM clean.adb_sampling_frame_registry WHERE registry_key='ACTIVE'")).rows[0];
  need(registry,"NO_ACTIVE_FRAME");
  const frameRows=(await c.query("SELECT icao,in_frame,pre_eligible,post_eligible,exclusion_reason,airport_timezone FROM clean.adb_sampling_frame WHERE frame_version=$1 AND frame_hash=$2 ORDER BY icao",
   [registry.active_frame_version,registry.frame_hash])).rows;
  return {auth,frameHash:registry.frame_hash,frameRows};
 }finally{
  await c.query("ROLLBACK").catch(()=>{});
  c.release();
 }
}

export function packageFromStaged({root,settingsPath,staged,env}){
 const stage=buildStage({root,settingsPath,codeSha40:staged.auth.code_sha});
 need(stage.input.manifestSha256===staged.auth.manifest_sha256&&stage.input.calendarSha256===staged.auth.calendar_hash&&
  stage.input.configSha256===staged.auth.config_hash,"STAGED_CYCLE_IS_NOT_THIS_PACKAGE");
 need(stage.input.frameSha256===staged.frameHash,"ACTIVE_FRAME_IS_NOT_THE_SIGNED_FRAME");
 const rightsSha256=createHash("sha256").update(readFileSync(resolve(root,stage.settings.providerRights))).digest("hex");
 const values=buildCyclePackage({settings:stage.settings,input:stage.input,stageSha256:stage.stageSha256,costSha256:stage.costSha256,
  files:stage.files,stagedCodeSha:staged.auth.code_sha,frameRows:staged.frameRows,rightsSha256,
  providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
  reviewerKeys:Object.fromEntries(Object.entries(REVIEWER_KEY_NAMES).map(([k,n])=>[k,reviewerKey(env,n)])),
  preCapture:readPreCapture(root),laterReviewerKey:reviewerKey(env,LATER_REVIEWER_KEY_NAME),
  readerLogin:loginOf(env,"P6_PRIVATE_READER_DATABASE_URL"),publisherLogin:loginOf(env,"P6_PRIVATE_PUBLISHER_DATABASE_URL")});
 if(!env.P6_PHASE7_PRE_POLICY_BASE64)return values;
 const daily=JSON.parse(Buffer.from(values.P6_NONPAID_DAILY_POLICY_BASE64,"base64").toString("utf8"));
 return Object.freeze({...values,...cyclePreservationReview({storedPolicyBase64:env.P6_PHASE7_PRE_POLICY_BASE64,
  manifestSha256:daily.manifestSha256,rightsSha256:daily.rightsSha256,neededUntilUtc:daily.validUntilUtc,
  dailyPolicySha256:values.P6_NONPAID_DAILY_POLICY_SHA256})});
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 let pool;
 try{
  need(process.argv.length===4,"USAGE_SETTINGS_AND_OUTPUT_DIRECTORY");
  pool=new pg.Pool({connectionString:admitDrawEnvironment(process.env),max:1,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"uv022_cycle_package"});
  const values=packageFromStaged({root:process.cwd(),settingsPath:process.argv[2],staged:await readStagedCycle(pool),env:process.env});
  mkdirSync(process.argv[3],{recursive:true,mode:0o700});
  for(const [name,value] of Object.entries(values))writeFileSync(join(process.argv[3],name),value,{mode:0o600});
  console.log(JSON.stringify({status:"CYCLE_PACKAGE_WRITTEN_NOTHING_STORED",values:Object.keys(values),databaseWrites:0,providerCalls:0}));
  if(process.env.P6_PHASE7_PRE_POLICY_BASE64)console.log(JSON.stringify({status:"STORED_FIELD_RULES_SHAPE",...preservationPolicyShape(process.env.P6_PHASE7_PRE_POLICY_BASE64)}));
 }catch(e){
  const s=String(e?.message??"");
  console.error(/^(UV022|REFUSED)_[A-Z0-9_]+$/.test(s)?s:"UV022_CYCLE_PACKAGE_UNKNOWN_FAILURE "+(e?.code??""));
  process.exitCode=1;
 }finally{await pool?.end().catch(()=>{});}
}
