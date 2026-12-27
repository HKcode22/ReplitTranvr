import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {protectedMainLaterEnrollmentHostApproved,protectedLaterEnrollmentHostApproved,
 protectedBranchLaterEnrollmentHostApproved,existingBranchPrepareModeApproved,resolveUv022EnrollmentStudyScope,originalReviewedLaterScope,safeLaterWorkerRefusal,loadUv022EnrollmentCalendar} from "../scripts/uv022-prepare-runtime.mjs";
import {loadOriginalSignedDayPlans,signedCycleDirectory,branchEnrollmentStartupScope,
 runProtectedBranchCurrentEnrollment} from "../scripts/uv022-branch-prepare-runtime.mjs";

const code="a".repeat(40),h=x=>createHash("sha256").update(x).digest("hex");
const day=generateKeyPairSync("ed25519").publicKey,query=generateKeyPairSync("ed25519").publicKey;
const pem=k=>k.export({type:"spki",format:"pem"});
const pin=k=>h(k.export({type:"spki",format:"der"}));
const trust={independentStudyTrustPinsApproved:true,
 expectedReaderSessionLogin:"phase6_private_reader_login_fixture",
 reviewedCodeSha:code,manifestSha256:"1".repeat(64),calendarSha256:"2".repeat(64),
 releaseSha256:"3".repeat(64),rightsSha256:"4".repeat(64),
 dayReviewerFingerprintSha256:pin(day),dayReviewerPublicKeyPem:pem(day),
 queryReviewerFingerprintSha256:pin(query),queryReviewerPublicKeyPem:pem(query)};
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-current-pre-enrollment",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50770002222",GITHUB_SHA:code,
 UV022_BRANCH_PREPARE_CONFIRM:"UV022_ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER",
 P6_PRIVATE_LATER_ENROLL_ENTRYPOINT:"1",P6_PRIVATE_LATER_ENROLL_ENABLED:"1",
 P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM:"ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER",
 P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"1",P5_CD_GH_PREPARE_ARMED:"1",
 P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PRE_STOP:"0",V39_PHASE6_PROCESS_ARMED:"1",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P5_CD_GH_PRE_APPROVED_CODE_SHA:code,
 ADB_AUTO_COLLECT:"0",P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(trust)).toString("base64"),
 P6_PRIVATE_READER_DATABASE_URL:"postgresql://private_reader@example.com/travnr?sslmode=require",
 P5_V39_PREPARE_DATABASE_URL:"postgresql://prepare@example.com/travnr?sslmode=require",
 P6_NONPAID_DAILY_POLICY_BASE64:"nonempty",P6_NONPAID_DAILY_POLICY_SHA256:"5".repeat(64),
 V39_P5_MANIFEST_SHA256:trust.manifestSha256,V39_P5_RELEASE_SHA256:trust.releaseSha256,
 V39_P5_RIGHTS_SHA256:trust.rightsSha256
});
test("I440/T437: protected branch PREPARE host is distinct from main, no schedule, paid/source/POST credentials or approval bypass",()=>{
 const good=env();
 assert.equal(protectedBranchLaterEnrollmentHostApproved(good),true);
 assert.equal(protectedLaterEnrollmentHostApproved(good),true);
 assert.equal(protectedMainLaterEnrollmentHostApproved(good),false);
 const s=branchEnrollmentStartupScope(good,code);
 assert.equal(s.manifestSha256,trust.manifestSha256);
 assert.equal(s.readerUrl,good.P6_PRIVATE_READER_DATABASE_URL);
 assert.equal(s.prepareUrl,good.P5_V39_PREPARE_DATABASE_URL);
 for(const [name,value] of [
  ["GITHUB_REF","refs/heads/main"],["GITHUB_WORKFLOW_REF","other"],
  ["GITHUB_JOB","protected-branch-signed-source-one-get"],
  ["GITHUB_EVENT_NAME","schedule"],["GITHUB_RUN_ATTEMPT","2"],
  ["GITHUB_SHA","b".repeat(40)],["P5_CD_GH_PRE_APPROVED_CODE_SHA","b".repeat(40)],
  ["P5_CD_GH_PRE_STOP","1"],["P5_CD_GH_PRE_ARMED","0"],
  ["P5_CD_GH_PREPARE_ARMED","0"],["P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED","0"],
  ["V39_PHASE6_PROCESS_ARMED","0"],["V39_PHASE5_FREEZE_SIGNED","0"],
  ["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],["P6_PRIVATE_LATER_ENROLL_ENABLED","0"],
  ["P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","0"],
  ["ADB_AUTO_COLLECT","1"],["AERODATABOX_API_KEY","forbidden"],
  ["DATABASE_URL","forbidden"],["P5_V39_T24_WITNESS_DATABASE_URL","forbidden"],
  ["RAPIDAPI_KEY","forbidden"],["NODE_TLS_REJECT_UNAUTHORIZED","0"],
  ["UV022_BRANCH_PREPARE_CONFIRM","UV022_DUE_SIGNED_SOURCE_ONE_AUTO"]
 ])assert.equal(protectedBranchLaterEnrollmentHostApproved({...good,[name]:value}),false,name);
 for(const value of [{...trust,reviewedCodeSha:"INVALID"},
  {...trust,rightsSha256:"a".repeat(64)},
  {...trust,dayReviewerFingerprintSha256:"b".repeat(64)}]){
  const e={...good,P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(value)).toString("base64")};
  assert.throws(()=>branchEnrollmentStartupScope(e,code),/UV022_BRANCH_SOURCE/);
 }
});
const policyEnv=first=>({P6_NONPAID_DAILY_POLICY_BASE64:Buffer.from(JSON.stringify({dayPlanSha256s:[{runDayIndex:1,sha256:first}]})).toString("base64")});
test("I440/T437: the signed daily policy chooses the cycle folder; 31 immutable detached day plans",()=>{
 const seen=[],raw=Array.from({length:31},(_,i)=>Buffer.alloc(120,i+1));
 const read=path=>{
  const m=/^config\/phase6b\/(cycle-\d\d)\/phase6-source-day-(\d\d)\.json$/.exec(path);
  assert.ok(m);
  if(m[1]!=="cycle-02")return Buffer.alloc(120,200);
  seen.push(path);return raw[Number(m[2])-1];
 };
 const list=()=>["README.md","cycle-01","cycle-02","cycle-03"],signed=policyEnv(h(raw[0]));
 assert.equal(signedCycleDirectory(signed,{read,list}),"config/phase6b/cycle-02");
 seen.length=0;
 const plans=loadOriginalSignedDayPlans(signed,read,list);
 assert.equal(plans.length,31);
 assert.match(seen.at(-1),/cycle-02\/phase6-source-day-31\.json$/);
 assert.notEqual(plans[0],raw[0]);
 raw[0][0]^=1;assert.equal(plans[0][0],1);
 // Nothing matches, two folders match, or the policy names nothing: refuse.
 assert.throws(()=>signedCycleDirectory(policyEnv("0".repeat(64)),{read,list}),/SIGNED_CYCLE_DIRECTORY/);
 assert.throws(()=>signedCycleDirectory(signed,{read:()=>raw[1],list:()=>["cycle-01","cycle-02"]}),/SIGNED_CYCLE_DIRECTORY|CALENDAR_POLICY/);
 assert.throws(()=>signedCycleDirectory(policyEnv(h(raw[1])),{read:()=>raw[1],list}),/SIGNED_CYCLE_DIRECTORY/);
 for(const bad of [{},{P6_NONPAID_DAILY_POLICY_BASE64:"nonempty"},policyEnv("short")])
  assert.throws(()=>signedCycleDirectory(bad,{read,list}),/CALENDAR_POLICY/);
 const one=policyEnv(h(Buffer.alloc(120,9))),only=()=>["cycle-01"],day1=Buffer.alloc(120,9);
 const then=rest=>path=>path.endsWith("-01.json")?day1:rest();
 assert.throws(()=>loadOriginalSignedDayPlans(one,then(()=>Buffer.alloc(0)),only),/EXACT_ORIGINAL_CALENDAR_BYTES/);
 assert.throws(()=>loadOriginalSignedDayPlans(one,then(()=>{throw Error("offline")}),only),/EXACT_ORIGINAL_CALENDAR_MISSING/);
 assert.throws(()=>loadOriginalSignedDayPlans(one,then(()=>null),only),/EXACT_ORIGINAL_CALENDAR_BYTES/);
 assert.throws(()=>loadOriginalSignedDayPlans(one,null),/READ_SCOPE/);
});
test("I440/T437: no free-running CLI or unauthorized actor/open DB before identity check",async()=>{
 const r=spawnSync(process.execPath,["scripts/uv022-branch-prepare-runtime.mjs","--once-current"],{
  encoding:"utf8",timeout:10000,env:{PATH:process.env.PATH,HOME:process.env.HOME}});
 assert.equal(r.status,2);assert.equal(r.stdout,"");
 assert.match(r.stderr,/UV022_BRANCH_PREPARE_REFUSED_NO_REPLAY/);
 let reads=0;
 await assert.rejects(runProtectedBranchCurrentEnrollment(env(),{
  readOriginal:()=>{reads++;return Buffer.alloc(120)}}),/UV022_BRANCH_PREPARE_PROTECTED_PROCESS_REQUIRED/);
 assert.equal(reads,0);
});
test("I440/T437: clean-branch uses the existing registered workflow and one nonpaid restricted PREPARE child, not main code or a new scheduler",()=>{
 const s=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(s))return;
 const chunks=s.split("\n  protected-branch-current-pre-enrollment:\n");
 assert.equal(chunks.length,2);
 const j=chunks[1].split(/\n  [a-z][a-z0-9-]*:\n/)[0];
 assert.match(j,/inputs\.confirm == 'UV022_ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER'/);
 assert.match(j,/github\.ref == 'refs\/heads\/phase6b\/uv022-clean-restart'/);
 assert.match(j,/environment: phase6-protected-runtime/);
 assert.match(j,/node scripts\/uv022-cycle-plan-audit\.mjs/);
 assert.doesNotMatch(j,/\.uv022-original-reviewed-day-plans|sparse-checkout: data-collection\/phase5\/planning/);
 assert.match(j,/secrets\.P6_NONPAID_DAILY_POLICY_BASE64/);
 assert.match(j,/secrets\.P5_V39_PREPARE_DATABASE_URL/);
 assert.match(j,/secrets\.P6_PRIVATE_READER_DATABASE_URL/);
 assert.match(j,/node scripts\/uv022-branch-prepare-runtime\.mjs --once-current/);
 assert.match(j,/ADB_AUTO_COLLECT: '0'/);
 assert.match(j,/AERODATABOX_API_KEY: ''/);
 assert.match(j,/V39_P5_SOURCE_DATABASE_URL: ''/);
 assert.doesNotMatch(j,/secrets\.AERODATABOX_API_KEY|secrets\.RAPIDAPI_KEY|secrets\.DATABASE_URL/);
 assert.doesNotMatch(j,/\bgh workflow run\b|\bnpx prisma migrate\b|\bCREATE ROLE\b|\bschedule:\b|\bcron:\b/);
 assert.doesNotMatch(s,/^\s*schedule:|^\s*cron:/m);
});

test("I440/T437: existing independently approved nonpaid PREPARE works when paid collection is OFF without a global Phase6 paid GO",()=>{
 const original=env();
 assert.equal(existingBranchPrepareModeApproved(original),true);
 assert.equal(protectedBranchLaterEnrollmentHostApproved(original),true);
 const nonpaid={...original,V39_PHASE6_PROCESS_ARMED:"0",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED"};
 const daily=nonpaid.P6_NONPAID_DAILY_POLICY_SHA256;
 const digest=createHash("sha256").update(JSON.stringify({
  schema:"v39.phase5b.conditional-derived-policy-commitment.v1",
  kind:"daily",side:"successor",digest:daily})).digest("hex");
 assert.equal(protectedBranchLaterEnrollmentHostApproved(nonpaid),false);
 for(const permit of [
  "v39.nonpaid-pre-enroll.v1:"+code+":"+daily,
  "v39.nonpaid-pre-preservation.v1:"+code+":"+daily,
  "v39.nonpaid-pre-enroll.commitment.v1:"+code+":"+digest,
  "v39.nonpaid-pre-preservation.commitment.v1:"+code+":"+digest,
  "v39.nonpaid-pre-enroll.commitment.v2:"+digest,
  "v39.nonpaid-pre-preservation.commitment.v2:"+digest
 ]){
  const configured={...nonpaid,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:permit};
  assert.equal(existingBranchPrepareModeApproved(configured),true,permit);
  assert.equal(protectedBranchLaterEnrollmentHostApproved(configured),true,permit);
  assert.equal(protectedMainLaterEnrollmentHostApproved(configured),false);
 }
 for(const broken of [
  {...nonpaid,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"unreviewed"},
  {...nonpaid,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+code+":"+daily,
   P6_NONPAID_DAILY_POLICY_SHA256:"wrong"},
  {...nonpaid,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+"b".repeat(40)+":"+daily},
  {...nonpaid,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+code+":"+daily,
   P5_CD_GH_PRE_STOP:"1"},
  {...nonpaid,P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-enroll.v1:"+code+":"+daily,
   P5_CD_GH_PRE_MODE:"UNREVIEWED"}
 ])assert.equal(protectedBranchLaterEnrollmentHostApproved(broken),false);
 const workflow=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 // This test also runs against the deliberately preserved original main
 // overlay in complete-main-offline. That tree has no branch-owned workflow.
 // Runtime admission tests above always run in both integration trees.
 if(/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(workflow)){
  const job=workflow.split("\n  protected-branch-current-pre-enrollment:\n")[1]
   ?.split("\n  protected-branch-source-batch-no-provider:\n")[0];
  assert.equal(typeof job,"string");
  assert.match(job,/P6_INDEPENDENT_NONPAID_PRE_APPROVAL: \$\{\{ secrets\.P6_INDEPENDENT_NONPAID_PRE_APPROVAL \}\}/);
  assert.match(job,/protectedBranchLaterEnrollmentHostApproved as ok/);
  assert.doesNotMatch(job,/V39_PHASE6_PROCESS_ARMED:\$\{\{ secrets\.V39_PHASE6_PROCESS_ARMED \}\}.*required_paid_go/s);
 }
});


test("S098: independently authenticated ORIGINAL study SHA survives distinct exact protected executable approval",()=>{
 const original={...trust,reviewedCodeSha:"b".repeat(40)};
 const e={...env(),P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(original)).toString("base64")};
 const a=branchEnrollmentStartupScope(e,code);
 assert.equal(a.trust.reviewedCodeSha,original.reviewedCodeSha);
 const ctx={trust:a.trust,readerUrl:a.readerUrl,scoped:{databaseUrl:a.prepareUrl,gate:{stop:false,approvedCodeSha:code,manifestSha256:original.manifestSha256,rightsSha256:original.rightsSha256}}};
 const scope=resolveUv022EnrollmentStudyScope(e,ctx,code);
 assert.equal(scope.approvedCodeSha,original.reviewedCodeSha);
 assert.equal(scope.manifestSha256,original.manifestSha256);
 assert.equal(scope.rightsSha256,original.rightsSha256);
 assert.equal(originalReviewedLaterScope(a.trust).approvedCodeSha,original.reviewedCodeSha);
 for(const patch of [{approvedCodeSha:original.reviewedCodeSha},{stop:true},{rightsSha256:"e".repeat(64)}])
  assert.throws(()=>resolveUv022EnrollmentStudyScope(e,{...ctx,scoped:{...ctx.scoped,gate:{...ctx.scoped.gate,...patch}}},code),/OWNER_SCOPE/);
 assert.throws(()=>resolveUv022EnrollmentStudyScope({...e,P5_CD_GH_PRE_APPROVED_CODE_SHA:original.reviewedCodeSha},ctx,code),/OWNER_SCOPE/);
 assert.throws(()=>resolveUv022EnrollmentStudyScope(e,ctx,original.reviewedCodeSha),/OWNER_SCOPE/);
 assert.throws(()=>originalReviewedLaterScope({...a.trust,independentStudyTrustPinsApproved:false}),/STUDY_SCOPE/);
 assert.equal(safeLaterWorkerRefusal(Error("UV022_SIGNED_DAY_LATER_LANE_TRUST")),"UV022_SIGNED_DAY_LATER_LANE_TRUST");
 assert.equal(safeLaterWorkerRefusal(Error("UV022_PRE_QUEUE_CONFIG")),"UV022_PRE_QUEUE_CONFIG");
 assert.equal(safeLaterWorkerRefusal(Error("UV022_PRE_QUEUE_CONFIG secret")),"UNCLASSIFIED_REDACTED");
 for(const hostile of [Error("UV022_SIGNED_DAY_LATER_LANE_TRUST secret"),Error("postgresql://secret"),{get message(){throw Error("secret")}}])
  assert.equal(safeLaterWorkerRefusal(hostile),"UNCLASSIFIED_REDACTED");
});

test("S173 branch-owned actual original 31 day bytes retain independent SHA256 policy admission; changed bytes refused",()=>{
 const plans=loadOriginalSignedDayPlans(policyEnv(h(readFileSync("config/phase6b/cycle-01/phase6-source-day-01.json"))));
 const daily=Buffer.from(JSON.stringify({dayPlanSha256s:plans.map((p,i)=>({runDayIndex:i+1,sha256:h(p)}))}));
 // This is a fixture policy pin, not independent scientific approval.
 const env={P6_NONPAID_DAILY_POLICY_BASE64:daily.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:h(daily)};
 assert.equal(loadUv022EnrollmentCalendar(env,plans).dayPlans.length,31);
 for(const i of [0,19,24,30]){
  const changed=plans.map(p=>Buffer.from(p));changed[i][0]^=1;
  assert.throws(()=>loadUv022EnrollmentCalendar(env,changed),/CALENDAR_DAY_PIN/);
 }
 assert.throws(()=>loadUv022EnrollmentCalendar(env,plans.slice().reverse()),/CALENDAR_DAY_PIN/);
});

test("G14 protected PREPARE reuses original signed daily T24 public key and existing approvals, no new key",async()=>{
 const {createHash,generateKeyPairSync}=await import("node:crypto");
 const {selectBranchT24Enrollment}=await import("../scripts/uv022-prepare-runtime.mjs");
 const hash=x=>createHash("sha256").update(x).digest("hex"),k=generateKeyPairSync("ed25519").publicKey;
 const trust={reviewedCodeSha:"a".repeat(40),manifestSha256:hash("manifest"),calendarSha256:hash("calendar"),releaseSha256:hash("release"),rightsSha256:hash("rights"),dayReviewerFingerprintSha256:hash("day"),queryReviewerFingerprintSha256:hash("query")};
 const p={approvedCodeSha:trust.reviewedCodeSha,...Object.fromEntries(["manifestSha256","calendarSha256","releaseSha256","rightsSha256"].map(k=>[k,trust[k]])),nativeLaterReview:{nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",laterReviewerFingerprintSha256:hash(k.export({type:"spki",format:"der"})),laterReviewerPublicKeyPem:k.export({type:"spki",format:"pem"}).toString()}};
 const check=(policy=p,over={},trusted=trust)=>{const policyBytes=Buffer.from(JSON.stringify(policy)),policySha256=hash(policyBytes);return selectBranchT24Enrollment({GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",P6_PRIVATE_T24_ENROLL_ENABLED:"1",P5_CD_GH_T24_PREPARE_APPROVED:"1",P5_CD_GH_T24_WITNESS_APPROVED:"1",P6_NONPAID_DAILY_POLICY_SHA256:policySha256,...over},{policyBytes,policySha256},trusted)};
 assert.equal(check().status,"T24_ENROLLMENT_REVIEW_CONFIGURED");assert.equal(check().t24ReviewerPublicKeyPem,p.nativeLaterReview.laterReviewerPublicKeyPem);
 assert.equal(check(p,{P6_PRIVATE_T24_ENROLL_ENABLED:"0"}).status,"T24_ENROLLMENT_DISABLED");
 assert.equal(check(p,{GITHUB_REF:"refs/heads/main"}).status,"T24_ENROLLMENT_DISABLED");
 for(const over of [{P5_CD_GH_T24_PREPARE_APPROVED:"0"},{P5_CD_GH_T24_WITNESS_APPROVED:"0"},{P6_NONPAID_DAILY_POLICY_SHA256:hash("bad")}])assert.equal(check(p,over).status,"T24_ENROLLMENT_CONFIGURATION_HELD");
 assert.equal(check({...p,rightsSha256:hash("wrong")}).status,"T24_ENROLLMENT_CONFIGURATION_HELD");
 assert.equal(check({...p,nativeLaterReview:{...p.nativeLaterReview,laterReviewerFingerprintSha256:hash("bad")}}).status,"T24_ENROLLMENT_CONFIGURATION_HELD");
 assert.equal(check(p,{}, {...trust,dayReviewerFingerprintSha256:p.nativeLaterReview.laterReviewerFingerprintSha256}).status,"T24_ENROLLMENT_CONFIGURATION_HELD");
});
