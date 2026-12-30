import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadOriginalSignedDayPlans} from "../scripts/uv022-branch-prepare-runtime.mjs";
import {createHash,generateKeyPairSync} from "node:crypto";
import {buildStage} from "../scripts/uv022-cycle-stage.mjs";
import {packageFromStaged,readPreCapture,reviewerKey,REVIEWER_KEY_NAMES,LATER_REVIEWER_KEY_NAME} from "../scripts/uv022-cycle-package.mjs";
import {buildCyclePackage} from "../server/collection/cycle-package.mjs";
import {selectBranchConditionalPreScope,selectBranchT24Enrollment} from "../scripts/uv022-prepare-runtime.mjs";
import {nativeStandaloneLaterProtocol} from "../scripts/uv022-branch-pre-runtime.mjs";
import {selectP6ProspectiveConditionalSourceScope} from "../server/lib/disruption/phase6ReviewedPreparedSourceShardSigner_v39.ts";
import {admitPackage,findStageSettings,selectDueDays} from "../scripts/uv022-day-publication.mjs";

const root=process.cwd(),settingsPath="config/phase6b/cycle-02/stage-settings.json",code="a".repeat(40);
const stage=buildStage({root,settingsPath,codeSha40:code});
const zones=["Asia/Tokyo","Europe/Paris"];
const frameRows=[...new Set(stage.input.calendarDays.flatMap(d=>[d.anchorIcao,...Object.values(d.pairAirportSet??{}).map(a=>a.icao)]).filter(Boolean))]
 .map((icao,i)=>({icao,in_frame:true,pre_eligible:true,post_eligible:true,exclusion_reason:null,airport_timezone:zones[i%2]}));
const key=()=>Buffer.from(generateKeyPairSync("ed25519").privateKey.export({type:"pkcs8",format:"pem"})).toString("base64");
const env={V39_P5_PROVIDER_CONTRACT_SHA256:"ab".repeat(32),
 P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:key(),P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:key(),
 P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64:key(),P6_PRIVATE_LATER_REVIEWER_KEY_BASE64:key(),
 P6_PRIVATE_READER_DATABASE_URL:"postgresql://phase6_private_reader_login_abcdef:x@h/neondb",
 P6_PRIVATE_PUBLISHER_DATABASE_URL:"postgresql://phase6_private_publisher_login_abcdef:x@h/neondb"};
const staged={auth:{code_sha:code,manifest_sha256:stage.input.manifestSha256,calendar_hash:stage.input.calendarSha256,
 config_hash:stage.input.configSha256},frameHash:stage.input.frameSha256,frameRows};
const build=(x={})=>packageFromStaged({root,settingsPath,staged:{...staged,...x},env});
const rightsSha256=createHash("sha256").update(readFileSync(stage.settings.providerRights)).digest("hex");
const packageInput={settings:stage.settings,input:stage.input,stageSha256:stage.stageSha256,costSha256:stage.costSha256,files:stage.files,
 stagedCodeSha:code,frameRows,rightsSha256,providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
 reviewerKeys:Object.fromEntries(Object.entries(REVIEWER_KEY_NAMES).map(([k,n])=>[k,reviewerKey(env,n)])),
 laterReviewerKey:reviewerKey(env,LATER_REVIEWER_KEY_NAME),
 readerLogin:"phase6_private_reader_login_abcdef",publisherLogin:"phase6_private_publisher_login_abcdef"};
const values=build();
assert.deepEqual(build(),values,"same input, same bytes");
admitPackage({env:values,files:stage.files,stage});
assert.equal(findStageSettings(root,stage.input.manifestSha256),settingsPath);
assert.throws(()=>findStageSettings(root,"0".repeat(64)),/NO_CYCLE_SETTINGS/);
assert.throws(()=>build({frameHash:"0".repeat(64)}),/ACTIVE_FRAME_IS_NOT_THE_SIGNED_FRAME/);
assert.throws(()=>build({auth:{...staged.auth,manifest_sha256:"0".repeat(64)}}),/STAGED_CYCLE_IS_NOT_THIS_PACKAGE/);
assert.throws(()=>build({frameRows:frameRows.slice(1)}),/SIGNED_AIRPORT_WITHOUT_TIMEZONE/);
assert.throws(()=>admitPackage({env:values,files:stage.files,stage:{...stage,stageSha256:"0".repeat(64)}}),/ANOTHER_CYCLE/);
assert.throws(()=>admitPackage({env:{...values,P6_NONPAID_SIGNING_POLICY_SHA256:"0".repeat(64)},files:stage.files,stage}),/PACKAGE_VALUE/);
// A package without the no-leg-ID rules would publish and then keep nothing:
// the provider sends no leg ID, so those rules cover every flight.
{
 const pack=(name,value)=>{const bytes=Buffer.from(JSON.stringify(value));return {[name+"_BASE64"]:bytes.toString("base64"),[name+"_SHA256"]:createHash("sha256").update(bytes).digest("hex")}};
 const read=name=>JSON.parse(Buffer.from(values[name+"_BASE64"],"base64"));
 const signing={...read("P6_NONPAID_SIGNING_POLICY")};delete signing.conditionalServicePolicy;
 const changed=pack("P6_NONPAID_SIGNING_POLICY",signing);
 const transport=pack("P6_NONPAID_TRANSPORT_TRUST",{...read("P6_NONPAID_TRANSPORT_TRUST"),signingPolicySha256:changed.P6_NONPAID_SIGNING_POLICY_SHA256});
 assert.throws(()=>admitPackage({env:{...values,...changed,...transport},files:stage.files,stage}),/WOULD_KEEP_NO_FLIGHT_RECORDS/);
}

// The collector's own readers must accept the T-6h/T-90m sections: without them
// no flight qualifies, which is how Cycle 1 ended with no 90-minute records.
const daily=JSON.parse(Buffer.from(values.P6_NONPAID_DAILY_POLICY_BASE64,"base64"));
const signing=JSON.parse(Buffer.from(values.P6_NONPAID_SIGNING_POLICY_BASE64,"base64"));
const trust=JSON.parse(Buffer.from(values.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64,"base64"));
const calendar={policyBytes:Buffer.from(values.P6_NONPAID_DAILY_POLICY_BASE64,"base64"),policySha256:values.P6_NONPAID_DAILY_POLICY_SHA256};
const scope=selectBranchConditionalPreScope({...values},calendar,trust);
assert.equal(scope.protocolSha256,values.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256);
assert.equal(nativeStandaloneLaterProtocol(values),values.P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256);
assert.notEqual(values.P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256,scope.protocolSha256);
const template=JSON.parse(stage.files[0].bytes).templates.find(t=>t.horizon==="T-6h");
const sourceScope=selectP6ProspectiveConditionalSourceScope(signing,
 {day:{runDayIndex:1,scheduledStartUtc:stage.input.calendarDays[0].startUtc},acquisition:template},
 new Date(Date.parse(template.scheduledRequestUtc)-3600000).toISOString());
assert.equal(sourceScope.protocolSha256,scope.protocolSha256);
assert.equal(daily.nativeLaterReview.selectedTConfig.milestone,"departure.scheduledTime.utc");
assert.ok(Date.parse(daily.nativeLaterReview.validFromUtc)>=Date.parse(readPreCapture(root).settings.adoptedAtUtc),"never backdated");
assert.throws(()=>buildCyclePackage({preCapture:{settings:{...readPreCapture(root).settings,reviewedRightsSha256:"0".repeat(64)},documentSha256:{}},
 ...packageInput}),/PRE_CAPTURE_RIGHTS_REVIEW_CHANGED/);

// 24-hour records: refused by the current package, accepted once switched on.
{
 const gate=v=>({GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",P6_PRIVATE_T24_ENROLL_ENABLED:"1",
  P5_CD_GH_T24_PREPARE_APPROVED:"1",P5_CD_GH_T24_WITNESS_APPROVED:"1",P6_NONPAID_DAILY_POLICY_SHA256:v.P6_NONPAID_DAILY_POLICY_SHA256});
 const check=v=>selectBranchT24Enrollment(gate(v),{policyBytes:Buffer.from(v.P6_NONPAID_DAILY_POLICY_BASE64,"base64"),
  policySha256:v.P6_NONPAID_DAILY_POLICY_SHA256},JSON.parse(Buffer.from(v.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64,"base64"))).status;
 assert.equal(readPreCapture(root).settings.t24Records.enabled,false,"off until the owner says so");
 assert.equal(check(values),"T24_ENROLLMENT_CONFIGURATION_HELD");
 const pre=readPreCapture(root),preCapture={...pre,settings:{...pre.settings,t24Records:{enabled:true}}};
 assert.equal(check(buildCyclePackage({preCapture,...packageInput})),"T24_ENROLLMENT_REVIEW_CONFIGURED");
}

const plans=stage.files.map(f=>JSON.parse(f.bytes));
const first=Math.min(...plans[0].templates.map(t=>Date.parse(t.scheduledRequestUtc))),H=3600000;
const pick=(nowMs,draws=[[1,4]],published=[])=>selectDueDays({plans,drawCounts:new Map(draws),published:new Set(published),
 nowMs,leadMinutes:30,lookaheadMinutes:2880});
assert.deepEqual(pick(first-24*H).due.map(d=>d.day),[1]);
assert.deepEqual(pick(first-24*H,[]).waitingForDraw.map(d=>d.day),[1],"no draw, no preparation");
assert.deepEqual(pick(first-24*H,[[1,4]],[1]).due,[],"a published day is left alone");
assert.deepEqual(pick(first-10*60000).due,[],"too late to prepare");
assert.deepEqual(pick(first-10*60000).lost[0],{day:1,requestsStillAhead:true},"a missed day is reported");
assert.equal(pick(first-30*24*H).later,31);
// The enrollment job reads the committed copies: they must be the built bytes.
assert.deepEqual(loadOriginalSignedDayPlans(values),stage.files.map(f=>Buffer.from(f.bytes)));
// Packet B: the same field rules, reviewed for this cycle. Fixture rules only.
const {cfg:short,contract,setup}=await import("./packet-fixture.mjs");
const {researchDigest,loadPacketBPolicy}=await import("../server/collection/packet.mjs");
const wire=c=>Buffer.from(JSON.stringify({...c,reviewSha256:researchDigest(c.review)})).toString("base64");
assert.throws(()=>packageFromStaged({root,settingsPath,staged,env:{...env,P6_PHASE7_PRE_POLICY_BASE64:wire(short)}}),
 /RESEARCH_RETENTION_ENDS_BEFORE_THE_CYCLE/);
const cfg=setup({...contract,researchExpiryUtc:"2030-01-01T00:00:00.000Z"}),stored=wire(cfg);
const wrapped=packageFromStaged({root,settingsPath,staged,env:{...env,P6_PHASE7_PRE_POLICY_BASE64:stored}});
const review=JSON.parse(Buffer.from(wrapped.P6_PHASE7_PRE_CYCLE_REVIEW_BASE64,"base64"));
assert.equal(review.manifestSha256,stage.input.manifestSha256);
assert.deepEqual([review.contractSha256,review.profileSha256,review.dispositionsSha256,review.researchExpiryUtc],
 [cfg.review.contractSha256,cfg.review.profileSha256,cfg.review.dispositionsSha256,cfg.review.researchExpiryUtc],"rules unchanged");
loadPacketBPolicy({...cfg,review},wrapped.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256);
assert.match(wrapped.P6_INDEPENDENT_NONPAID_PRE_APPROVAL,/^v39\.nonpaid-pre-preservation\.commitment\.v2:[a-f0-9]{64}$/);
assert.ok(!Object.values(wrapped).includes(stored),"the field rules are not written out");
console.log("DAY_PUBLICATION_CASES_PASS");
