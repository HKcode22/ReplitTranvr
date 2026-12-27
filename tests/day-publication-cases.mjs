import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadOriginalSignedDayPlans} from "../scripts/uv022-branch-prepare-runtime.mjs";
import {generateKeyPairSync} from "node:crypto";
import {buildStage} from "../scripts/uv022-cycle-stage.mjs";
import {packageFromStaged} from "../scripts/uv022-cycle-package.mjs";
import {admitPackage,findStageSettings,selectDueDays} from "../scripts/uv022-day-publication.mjs";

const root=process.cwd(),settingsPath="config/phase6b/cycle-02/stage-settings.json",code="a".repeat(40);
const stage=buildStage({root,settingsPath,codeSha40:code});
const zones=["Asia/Tokyo","Europe/Paris"];
const frameRows=[...new Set(stage.input.calendarDays.flatMap(d=>[d.anchorIcao,...Object.values(d.pairAirportSet??{}).map(a=>a.icao)]).filter(Boolean))]
 .map((icao,i)=>({icao,in_frame:true,pre_eligible:true,post_eligible:true,exclusion_reason:null,airport_timezone:zones[i%2]}));
const key=()=>Buffer.from(generateKeyPairSync("ed25519").privateKey.export({type:"pkcs8",format:"pem"})).toString("base64");
const env={V39_P5_PROVIDER_CONTRACT_SHA256:"ab".repeat(32),
 P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:key(),P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:key(),
 P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64:key(),
 P6_PRIVATE_READER_DATABASE_URL:"postgresql://phase6_private_reader_login_abcdef:x@h/neondb",
 P6_PRIVATE_PUBLISHER_DATABASE_URL:"postgresql://phase6_private_publisher_login_abcdef:x@h/neondb"};
const staged={auth:{code_sha:code,manifest_sha256:stage.input.manifestSha256,calendar_hash:stage.input.calendarSha256,
 config_hash:stage.input.configSha256},frameHash:stage.input.frameSha256,frameRows};
const build=(x={})=>packageFromStaged({root,settingsPath,staged:{...staged,...x},env});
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
