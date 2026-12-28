import test from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {mkdtempSync,readFileSync,statSync,existsSync,cpSync,mkdirSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {composeInputs,writeInputs,childEnvironment,inputsPath} from "../scripts/uv022-outcome-inputs.mjs";
import {outcomeReviewSha256,OUTCOME_REVIEW_APPROVAL} from "../scripts/uv022-outcome-request-compose.mjs";

const h=x=>createHash("sha256").update(x).digest("hex"),b64=x=>Buffer.from(x).toString("base64");
const code="a".repeat(40),keys=generateKeyPairSync("ed25519"),hour=3600000;
const day=Date.parse("2027-01-02T00:00:00.000Z");
const trust={reviewedCodeSha:code,manifestSha256:h("manifest"),rightsSha256:h("rights")};
const plan=b64(JSON.stringify({reviewedCodeSha:code,sourceLimits:{manifestSha256:trust.manifestSha256,rightsNotAfterUtc:"2027-02-14T06:00:00.000Z"},
 roles:{REVIEW_PUBLISHER:{expectedLogin:"phase6_private_publisher_login_compose"}}}));
const reviewer=b64(JSON.stringify({independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:h(keys.publicKey.export({type:"spki",format:"der"})),
 postReviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"})}));
const env=(over={})=>({GITHUB_RUN_ID:"123456789",RUNNER_TEMP:mkdtempSync(join(tmpdir(),"uv022-outcome-")),
 UV022_PROTECTED_ROLE_PLAN_BASE64:plan,UV022_PROTECTED_ROLE_PLAN_SHA256:h(Buffer.from(plan,"base64")),
 [OUTCOME_REVIEW_APPROVAL]:outcomeReviewSha256(),P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:h("protocol"),
 P6_PRIVATE_POST_REVIEWER_TRUST_BASE64:reviewer,UV022_POST_SETTLEMENT_SCOPE_BASE64:b64("stored scope"),...over});
const rows=["OMAA","OMSJ"].map(airport=>({run_day_index:1,airport_icao:airport,airport_iana_timezone:"Asia/Dubai",
 service_window_start_utc:new Date(day),service_window_end_utc:new Date(day+2*hour),provider_contract_sha256:h("contract")}));
// A settings root whose extra cycle names this fixture's manifest and budget.
const root=mkdtempSync(join(tmpdir(),"uv022-outcome-root-"));
cpSync("config",join(root,"config"),{recursive:true});
mkdirSync(join(root,"config/phase6b/cycle-99"),{recursive:true});
writeFileSync(join(root,"config/phase6b/cycle-99/stage-settings.json"),JSON.stringify({signedManifestSha256:trust.manifestSha256,signedCostSha256:h("budget")}));
const compose=(e,now=day,read=async()=>rows)=>composeInputs({env:e,code,nowMs:now,readDays:read,readTrust:()=>trust,root});

test("the day's route is composed and reaches only the child that runs the job",async()=>{
 const e=env({UV022_POST_REVIEWED_ROUTE_BASE64:"",UV022_POST_REVIEWED_ROUTE_SHA256:""}),result=await compose(e);
 assert.deepEqual([result.status,result.ready,result.runDayIndex,result.requests],["COMPOSED",true,1,2]);
 writeInputs(e,code,result);
 assert.equal(statSync(inputsPath(e)).mode&0o777,0o600);
 const child=childEnvironment(e,code);
 assert.equal(child.ready,true);
 assert.equal(h(Buffer.from(child.env.UV022_POST_REVIEWED_ROUTE_BASE64,"base64")),child.env.UV022_POST_REVIEWED_ROUTE_SHA256);
 assert.equal(e.UV022_POST_REVIEWED_ROUTE_BASE64,"");
 assert.throws(()=>childEnvironment({...e},"b".repeat(40)),/ANOTHER_RUN/);
 assert.ok(!readFileSync(inputsPath(e),"utf8").includes("PRIVATE KEY"));
});
test("with no day due the job is told to do nothing",async()=>{
 const e=env(),result=await compose(e,day-48*hour);
 assert.deepEqual([result.status,result.ready],["NO_OUTCOME_DAY_DUE",false]);
});
test("a route stored by hand is used as it is, without reading the database",async()=>{
 const result=await compose(env({UV022_POST_REVIEWED_ROUTE_BASE64:b64("stored")}),day,async()=>{throw Error("read")});
 assert.deepEqual([result.status,result.ready,result.values],["STORED_VALUES_USED",true,{}]);
});
test("nothing is composed for another release's role plan or without the review approval",async()=>{
 await assert.rejects(()=>composeInputs({env:env(),code:"b".repeat(40),nowMs:day,readDays:async()=>rows,readTrust:()=>trust}),/ROLE_PLAN_SCOPE/);
 await assert.rejects(()=>compose(env({[OUTCOME_REVIEW_APPROVAL]:""})),/REVIEW_NOT_APPROVED_BY_OWNER/);
 assert.equal(existsSync(inputsPath(env())),false);
});
