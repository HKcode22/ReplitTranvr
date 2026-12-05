/** Protected, nonpaid commissioning. Publish only a bounded commitment and
 * actual restricted actor readback; never policy bytes, keys or source data. */
import {createHash,createPrivateKey,createPublicKey} from "node:crypto";
import {readFileSync,writeFileSync,lstatSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {Pool} from "pg";
import {compileP6ConditionalSchedulePolicy,P6_CONDITIONAL_POST_REVIEW_PATH} from "../server/lib/disruption/phase6ConditionalSchedulePolicyCompiler_v39";
import {openP6ConditionalPostReadResources,preflightP7ConditionalBundleStore,assertP6ConditionalReadinessClock} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {verifyHostedDay8PublicationChild} from "./v39_phase5b_hosted_day8_publication_admission_v39.mjs";
import {admitPhase7ProtectedPostResolver} from "../server/lib/disruption/phase7ProtectedPostResolver_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_POST_COMMISSION_"+s)},sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
// The protected verify job used to erase every actionable failure into one
// REDACTED code. Report only fixed stage and enumerated internal reason codes;
// never an exception string, host, SQL, policy contents or secret value.
const commissionStages=["OWNER_ADMISSION","POLICY_COMPILE","KEY_CUSTODY","RESOLVER_ADMISSION","READ_RESOURCES","RESTRICTED_READERS","BUNDLE_STORAGE","FINAL_CLOCK","FINAL_ADMISSION","ARTIFACT"] as const;
type CommissionStage=typeof commissionStages[number];
const commissionReasons=new Map<string,string>([
 ["HOLD_P6_CONDITIONAL_POST_COMMISSION_EXACT_NONPAID_MAIN_OWNER_SCOPE","OWNER_SCOPE"],
 ["HOLD_P6_CONDITIONAL_POST_COMMISSION_MAIN_READBACK_TOKEN","MAIN_READBACK_TOKEN"],
 ["HOLD_P6_CONDITIONAL_POST_COMMISSION_CURRENT_MAIN_DRIFT","CURRENT_MAIN_DRIFT"],
 ["HOLD_P7_PROTECTED_POST_RESOLVER_PROTECTED_STORAGE_SCOPE","STORAGE_SCOPE"],
 ["HOLD_P7_PROTECTED_POST_RESOLVER_PRE_POST_CONTRACT_MISMATCH","CONTRACT_MISMATCH"],
 ["HOLD_P7_PROTECTED_POST_RESOLVER_DISTINCT_EXACT_REVIEWER","REVIEWER_SCOPE"],
 ["HOLD_P7_PROTECTED_POST_RESOLVER_MISSING_RESTRICTED_URL","RESTRICTED_URL_MISSING"],
 ["HOLD_P7_PROTECTED_POST_RESOLVER_DISTINCT_TLS_ACTOR","RESTRICTED_TLS_ACTOR"],
 ["HOLD_P7_PROTECTED_POST_RESOLVER_SOURCE_ENDPOINT","SOURCE_ENDPOINT"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_RESTRICTED_ENDPOINT","RESTRICTED_ENDPOINT"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_COMMISSIONED_RESTRICTED_SCOPE","RESTRICTED_SCOPE"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_PRIVATE_READER_IDENTITY","PRIVATE_READER_IDENTITY"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_COMMISSION_READONLY_FUTURE_SCOPE","READONLY_SCOPE"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_COMPLETED_POLICY_CLOCK","POLICY_CLOCK"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_WITNESSED_T24_CUSTODY_NOT_APPROVED","WITNESSED_CUSTODY"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_V0116_EXACT_INSTALLED_SHAPE","V0116_CATALOG"],
 ["HOLD_P6_CONDITIONAL_RUNTIME_ROLLBACK_UNACKNOWLEDGED","ROLLBACK_UNACKNOWLEDGED"],
 ["HOLD_P7_EXACT_PRE_PRODUCER_RESTRICTED_REAL_CLOCK","SOURCE_CLOCK"],
 ["HOLD_P7_EXACT_PRE_PRODUCER_SOURCE_CLOCK_CLEANUP_UNACKNOWLEDGED","SOURCE_ROLLBACK"],
 ["HOLD_P7_SCOPED_POST_GROUP_READER_SCOPE_OR_CLOCK","SCOPED_READER_SCOPE_OR_CLOCK"],
 ["HOLD_P6_LATER_T24_EVIDENCE_READ_CONDITIONAL_METADATA_ROLE_OR_ACL","T24_METADATA_ACL"],
 ["HOLD_P6_DAY_EPOCH_INDEX_NO_ACTUAL_POSTGRESQL_READER_IDENTITY","PRIVATE_READER_IDENTITY"],
 ["HOLD_P6_DAY_EPOCH_INDEX_NOT_RESTRICTED_REAL_NEON_PG16_ROLE_OR_ACL","PRIVATE_READER_ROLE_ACL"],
 ["REFUSED_P5_STAGE28_UNREVIEWED_ROLE_LOGIN_OR_SET_PRIVILEGE","SOURCE_LOGIN_ROLE"],
 ["REFUSED_P5_STAGE28_CROSS_GROUP_OR_ADMIN_RUNTIME_MEMBERSHIP","SOURCE_ROLE_MEMBERSHIP"],
 ["REFUSED_P5_STAGE28_INDIRECT_CROSS_GROUP_OR_INHERITED_RUNTIME_ACCESS","SOURCE_ROLE_MEMBERSHIP"],
 ["REFUSED_P5_STAGE28_CURRENT_USER_OR_PAID_DIRECT_WRITE_BREACH","SOURCE_ROLE_ACL"],
 ["REFUSED_P5_STAGE28_NON_ISOLATED_ROLE_PRIVILEGE_MATRIX","SOURCE_ROLE_ACL"],
 ["HOLD_P7_SCOPED_POST_GROUP_ROLLBACK_UNACKNOWLEDGED","SCOPED_READER_ROLLBACK"],
 ["HOLD_P7_PROTECTED_PRE_RESOLVER_MISSING_POLICY","PRE_POLICY_MISSING"],
 ["HOLD_P7_PROTECTED_PRE_RESOLVER_POLICY_ENCODING","PRE_POLICY_ENCODING"],
 ["HOLD_P7_PROTECTED_PRE_RESOLVER_UNCOMMISSIONED_POLICY","PRE_POLICY_SCOPE"],
 ["HOLD_P6_STORED_SOURCE_TRUST_SEPARATE_STORED_MODE_APPROVAL_REQUIRED","SOURCE_TRUST_APPROVAL"],
 ["HOLD_P6_STORED_SOURCE_TRUST_MISSING_BOUNDED_TRUST","SOURCE_TRUST_MISSING"],
 ["HOLD_P6_STORED_SOURCE_TRUST_NONCANONICAL_TRUST","SOURCE_TRUST_ENCODING"],
 ["HOLD_P6_STORED_SOURCE_TRUST_INVALID_TRUST_JSON","SOURCE_TRUST_ENCODING"],
 ["HOLD_P6_STORED_SOURCE_TRUST_DRIFTED_STABLE_STUDY_PINS","SOURCE_TRUST_PINS"],
 ["HOLD_P6_STORED_SOURCE_TRUST_NOT_PUBLIC_KEY_ONLY","SOURCE_TRUST_PUBLIC_KEY"],
 ["HOLD_P6_STORED_SOURCE_TRUST_WRONG_APPROVED_SIGNER","SOURCE_TRUST_SIGNER"],
 ["HOLD_P6_STORED_SOURCE_TRUST_INVALID_PINNED_PUBLIC_KEY","SOURCE_TRUST_PUBLIC_KEY"],
 ["HOLD_P6_STORED_SOURCE_TRUST_SEPARATE_POST_REVIEW_APPROVAL_REQUIRED","POST_TRUST_APPROVAL"],
 ["HOLD_P6_STORED_SOURCE_TRUST_POST_REVIEW_TRUST_MISSING","POST_TRUST_MISSING"],
 ["HOLD_P6_STORED_SOURCE_TRUST_POST_REVIEW_TRUST_NONCANONICAL","POST_TRUST_ENCODING"],
 ["HOLD_P6_STORED_SOURCE_TRUST_INVALID_POST_TRUST_JSON","POST_TRUST_ENCODING"],
 ["HOLD_P6_STORED_SOURCE_TRUST_DISTINCT_POST_REVIEWER_PINS_REQUIRED","POST_TRUST_REVIEWER_PINS"],
 ["HOLD_P6_STORED_SOURCE_TRUST_POST_PUBLIC_KEY_ONLY","POST_TRUST_PUBLIC_KEY"],
 ["HOLD_P6_STORED_SOURCE_TRUST_WRONG_POST_SIGNER","POST_TRUST_SIGNER"],
 ["HOLD_P6_STORED_SOURCE_TRUST_INVALID_POST_PUBLIC_KEY","POST_TRUST_PUBLIC_KEY"],
 ["HOLD_P7_SIGNED_POST_REVIEW_PROTECTED_POLICY","POST_REVIEW_POLICY"],
 ["HOLD_P7_SIGNED_POST_REVIEW_PUBLIC_KEY_ONLY","POST_REVIEW_PUBLIC_KEY"],
 ["HOLD_P7_SIGNED_POST_REVIEW_DISTINCT_SIGNER","POST_REVIEW_SIGNER"],
 ["HOLD_P7_SIGNED_POST_REVIEW_ENCODING","POST_REVIEW_ENCODING"],
 ["PHASE7_DURABLE_BUNDLE_REJECTED:restricted-actor","BUNDLE_ACTOR_ACL"],
 ["PHASE7_DURABLE_BUNDLE_REJECTED:database-research-expired","RESEARCH_EXPIRY"],
 ["PHASE7_DURABLE_BUNDLE_REJECTED:exact-installed-shape","V0116_CATALOG"],
]);
const commissionSqlStates=new Map<string,string>([["42501","DB_ACL"],["42P01","DB_RELATION"],["42883","DB_FUNCTION"],["28000","DB_AUTH"],["28P01","DB_AUTH"],["57014","DB_TIMEOUT"],["40001","DB_SERIALIZATION"],["53300","DB_CAPACITY"],["08006","DB_CONNECTION"],["08001","DB_CONNECTION"]]);
export function conditionalCommissionFailure(stage:unknown,error:unknown):string{
 if(typeof stage!=="string"||!commissionStages.includes(stage as CommissionStage))return "HOLD_P6_CONDITIONAL_POST_COMMISSION_REDACTED";
 const x=error instanceof Error?error:undefined,sql=(x as (Error&{code?:unknown})|undefined)?.code;
 const reason=(x&&commissionReasons.get(x.message))||(typeof sql==="string"&&commissionSqlStates.get(sql))||"REDACTED";
 return "HOLD_P6_CONDITIONAL_POST_COMMISSION_"+stage+"_"+reason;
}
export const CONDITIONAL_COMMISSION_ARTIFACT="conditional-post-commission.json";
export async function admitConditionalCommission(e:NodeJS.ProcessEnv,publication=false){
 const hosted=publication&&e.GITHUB_ACTOR==="github-actions[bot]"&&e.GITHUB_TRIGGERING_ACTOR==="github-actions[bot]";
 if(e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||e.GITHUB_REF!=="refs/heads/main"||!["workflow_dispatch","push"].includes(e.GITHUB_EVENT_NAME??"")||e.GITHUB_RUN_ATTEMPT!=="1"||
  (!hosted&&(e.GITHUB_ACTOR!=="HKcode22"||e.GITHUB_TRIGGERING_ACTOR!=="HKcode22"||publication&&e.P6_CONDITIONAL_POST_DAY==="8"&&e.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED==="1"))||e.GITHUB_WORKFLOW_REF!=="HKcode22/ReplitTranvr/.github/workflows/phase5b-conditional-post-commission.yml@refs/heads/main"||
  !/^[a-f0-9]{40}$/.test(e.GITHUB_SHA??"")||e.GITHUB_SHA!==e.P6_CONDITIONAL_POST_EXPECTED_MAIN_SHA||!/^\d{5,25}$/.test(e.GITHUB_RUN_ID??"")||
  e.P6_CONDITIONAL_POST_CONFIRM!==(publication?"PUBLISH_ONE_PROSPECTIVE_CONDITIONAL_POST_NO_PROVIDER":"VERIFY_PROSPECTIVE_CONDITIONAL_POST_COMMISSION_NO_PROVIDER")||e.P6_PRIVATE_POST_PARENT_ENABLED!=="false"||e.P5_POST_AUTO_DISPATCH_ENABLED!=="false"||
  (!publication&&[e.P6_CONDITIONAL_POST_DAY,e.P6_CONDITIONAL_POST_SOURCE_QUERY_SHA256,e.P6_CONDITIONAL_POST_PRE_PACKET_SHA256].some(Boolean))||
  (publication&&(!/^(?:[5-9]|[12][0-9]|3[01])$/.test(e.P6_CONDITIONAL_POST_DAY??"")||!(/^[a-f0-9]{64}$/).test(e.P6_CONDITIONAL_POST_SOURCE_QUERY_SHA256??"")||e.P6_CONDITIONAL_POST_PRE_PACKET_SHA256&&!(/^[a-f0-9]{64}$/).test(e.P6_CONDITIONAL_POST_PRE_PACKET_SHA256)))||
  e.ADB_AUTO_COLLECT!=="0"||e.V39_PHASE6_PROCESS_ARMED!=="0"||e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
  [e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY,e.AERODATABOX_WEBHOOK_SECRET,e.DATABASE_URL,e.V39_DATABASE_RUNTIME_URL,e.P5_V39_OTHER_REST_REVIEW_DATABASE_URL,e.P5_V39_OTHER_REST_RESERVE_DATABASE_URL,!publication&&e.P6_PRIVATE_PUBLISHER_DATABASE_URL,e.P5_V39_PRE_DATABASE_URL].some(Boolean)||
  execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim()!==e.GITHUB_SHA)hold("EXACT_NONPAID_MAIN_OWNER_SCOPE");
 const token=e.GITHUB_TOKEN;if(!token)hold("MAIN_READBACK_TOKEN");
 const response=await fetch("https://api.github.com/repos/HKcode22/ReplitTranvr/git/ref/heads/main",{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},signal:AbortSignal.timeout(12000)});
 if(!response.ok||(await response.json() as any)?.object?.sha!==e.GITHUB_SHA)hold("CURRENT_MAIN_DRIFT");
 if(hosted)await verifyHostedDay8PublicationChild(e);
}
export async function runConditionalCommission(e:NodeJS.ProcessEnv,mode:string,stage:(value:CommissionStage)=>void=()=>{}){
 // Common readiness uses the existing separately approved standalone route
 // when witnessed custody is absent; this does not issue or authorize a PRE review.
 stage("OWNER_ADMISSION");await admitConditionalCommission(e);stage("POLICY_COMPILE");const c=compileP6ConditionalSchedulePolicy(e,undefined,true);
 const pre="P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64",post="P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64";
 if(mode==="pre-key"||mode==="post-key"){
  stage("KEY_CUSTODY");
  const name=mode==="pre-key"?pre:post,other=mode==="pre-key"?post:pre;
  if(e[other]||Object.entries(e).some(([k,v])=>v&&k!==name&&/(?:_PRIVATE_KEY_BASE64|_REVIEWER_KEY_BASE64)$/.test(k)))hold("DISTINCT_KEY_CUSTODY");
  const raw=e[name]??"",b=Buffer.from(raw,"base64");
  try{if(!raw||raw.length>12000||b.toString("base64")!==raw)hold("PRIVATE_KEY_BYTES");const k=createPrivateKey(b);
   if(k.type!=="private"||k.asymmetricKeyType!=="ed25519"||sha(createPublicKey(k).export({type:"spki",format:"der"}))!==(mode==="pre-key"?c.policy.pairPolicy.preSignerSpkiSha256:c.policy.pairPolicy.postSignerSpkiSha256))hold("EXISTING_KEY_PIN");}
  finally{b.fill(0)}
  return {status:"EXISTING_CONDITIONAL_REVIEW_KEY_CUSTODY_VERIFIED",role:mode,providerCalls:0,databaseWrites:0,signaturesIssued:0};
 }
 if(mode!=="verify"||Object.entries(e).some(([k,v])=>v&&/(?:_PRIVATE_KEY_BASE64|_REVIEWER_KEY_BASE64)$/.test(k)))hold("VERIFY_WITHOUT_SIGNERS");
 const local={...e,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:c.policyCommitmentSha256};
 stage("RESOLVER_ADMISSION");const a=admitPhase7ProtectedPostResolver(local);
 stage("READ_RESOURCES");const r=openP6ConditionalPostReadResources(local);
 const writer=new Pool({connectionString:a.privateUrls.writer,max:1,connectionTimeoutMillis:8000,query_timeout:20000}),reader=new Pool({connectionString:a.privateUrls.reader,max:1,connectionTimeoutMillis:8000,query_timeout:20000});
 try{
  stage("RESTRICTED_READERS");const first=await r.preflight("NONPAID_COMMISSION",c.witnessedT24CustodyApproved?"WITNESSED":"STANDALONE");
  stage("BUNDLE_STORAGE");const observedAtUtc=await preflightP7ConditionalBundleStore(writer,reader,c.policy.researchExpiryUtc);
  stage("FINAL_CLOCK");assertP6ConditionalReadinessClock(e,c.policy,first,first,observedAtUtc,"NONPAID_COMMISSION");
  stage("FINAL_ADMISSION");await admitConditionalCommission(e);
  stage("ARTIFACT");
  const receipt={schema:"v39.phase5b.conditional-post-commission-readback.v1",status:"CONDITIONAL_POST_POLICY_AND_RESTRICTED_ACTORS_VERIFIED_NO_GO",
   repository:e.GITHUB_REPOSITORY!,headSha:e.GITHUB_SHA!,runId:e.GITHUB_RUN_ID!,runAttempt:1,observedAtUtc,policyCommitmentSha256:c.policyCommitmentSha256,
   policyEffectiveUtc:c.policy.pairPolicy.effectiveUtc,policyExpiresUtc:c.policy.pairPolicy.expiresUtc,
   reviewSha256:sha(readFileSync(P6_CONDITIONAL_POST_REVIEW_PATH)),migrationSha256:sha(readFileSync("migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql")),
   providerCalls:0,databaseWrites:0,signaturesIssued:0,paidParentEnabled:false,physicalGateOutCertified:false};
  const root=e.RUNNER_TEMP;if(!root||!lstatSync(root).isDirectory())hold("ARTIFACT_DIRECTORY");
  writeFileSync(join(root!,CONDITIONAL_COMMISSION_ARTIFACT),JSON.stringify(receipt)+"\n",{flag:"wx",mode:0o600});
  return {status:receipt.status,providerCalls:0,databaseWrites:0,signaturesIssued:0,physicalGateOutCertified:false};
 }finally{await Promise.allSettled([r.close(),writer.end(),reader.end()])}
}
if(process.argv[1]?.endsWith("v39_phase5b_conditional_post_commission_v39.ts")){
 let current:CommissionStage="OWNER_ADMISSION";
 runConditionalCommission(process.env,process.argv[2]??"",stage=>{current=stage;}).then(v=>console.log(JSON.stringify(v))).catch(e=>{console.error(conditionalCommissionFailure(current,e));process.exitCode=2});
}
