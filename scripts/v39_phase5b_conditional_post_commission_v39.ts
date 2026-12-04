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
export const CONDITIONAL_COMMISSION_ARTIFACT="conditional-post-commission.json";
export async function admitConditionalCommission(e:NodeJS.ProcessEnv,publication=false){
 const hosted=publication&&e.GITHUB_ACTOR==="github-actions[bot]"&&e.GITHUB_TRIGGERING_ACTOR==="github-actions[bot]";
 if(e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||e.GITHUB_REF!=="refs/heads/main"||e.GITHUB_EVENT_NAME!=="workflow_dispatch"||e.GITHUB_RUN_ATTEMPT!=="1"||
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
export async function runConditionalCommission(e:NodeJS.ProcessEnv,mode:string){
 // Common readiness uses the existing separately approved standalone route
 // when witnessed custody is absent; this does not issue or authorize a PRE review.
 await admitConditionalCommission(e);const c=compileP6ConditionalSchedulePolicy(e,undefined,true);
 const pre="P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64",post="P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64";
 if(mode==="pre-key"||mode==="post-key"){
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
 const a=admitPhase7ProtectedPostResolver(local),r=openP6ConditionalPostReadResources(local);
 const writer=new Pool({connectionString:a.privateUrls.writer,max:1,connectionTimeoutMillis:8000,query_timeout:20000}),reader=new Pool({connectionString:a.privateUrls.reader,max:1,connectionTimeoutMillis:8000,query_timeout:20000});
 try{
  const first=await r.preflight("NONPAID_COMMISSION",c.witnessedT24CustodyApproved?"WITNESSED":"STANDALONE"),observedAtUtc=await preflightP7ConditionalBundleStore(writer,reader,c.policy.researchExpiryUtc);
  assertP6ConditionalReadinessClock(e,c.policy,first,first,observedAtUtc,"NONPAID_COMMISSION");
  await admitConditionalCommission(e);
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
if(process.argv[1]?.endsWith("v39_phase5b_conditional_post_commission_v39.ts"))runConditionalCommission(process.env,process.argv[2]??"").then(v=>console.log(JSON.stringify(v))).catch(()=>{console.error("HOLD_P6_CONDITIONAL_POST_COMMISSION_REDACTED");process.exitCode=2});
