import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync} from "node:crypto";
import {existsSync,mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {composeSettlementValues,associationReviewSha256,ASSOCIATION_REVIEW_APPROVAL} from "../scripts/uv022-detached-settlement-compose.mjs";
import {runOnce,stageEnvironment,SIGNING_KEY,PUBLIC_KEY} from "../scripts/uv022-pre-attest-once.mjs";

const key=()=>generateKeyPairSync("ed25519");
const b64=x=>Buffer.from(x).toString("base64");

test("nothing is composed without the owner's approval of the review file",()=>{
 assert.match(associationReviewSha256(),/^[a-f0-9]{64}$/);
 assert.throws(()=>composeSettlementValues({env:{},code:"a".repeat(40)}),/REVIEW_NOT_APPROVED_BY_OWNER/);
 assert.throws(()=>composeSettlementValues({env:{[ASSOCIATION_REVIEW_APPROVAL]:"0".repeat(64)},code:"a".repeat(40)}),/REVIEW_NOT_APPROVED_BY_OWNER/);
});

test("an owner-made scope is left alone",()=>{
 assert.equal(composeSettlementValues({env:{UV022_POST_SETTLEMENT_SCOPE_BASE64:"x"}}),null);
});

test("each half runs without the other's secrets and both see the same public key",()=>{
 const env={[SIGNING_KEY]:b64(key().privateKey.export({type:"pkcs8",format:"pem"})),
  P6_PRIVATE_PUBLISHER_DATABASE_URL:"p",V39_P5_SOURCE_DATABASE_URL:"s",P6_PHASE7_POST_SCOPED_DATABASE_URL:"c"};
 const issue=stageEnvironment(env,"--issue"),publish=stageEnvironment(env,"--publish");
 assert.equal(issue.P6_PRIVATE_PUBLISHER_DATABASE_URL,undefined);
 for(const name of [SIGNING_KEY,"V39_P5_SOURCE_DATABASE_URL","P6_PHASE7_POST_SCOPED_DATABASE_URL"])assert.equal(publish[name],undefined);
 assert.equal(publish[PUBLIC_KEY],issue[PUBLIC_KEY]);
 assert.ok(!Buffer.from(publish[PUBLIC_KEY],"base64").toString().includes("PRIVATE"));
});

test("a failed signing half stops the pass, and the handoff file never stays",()=>{
 const dir=mkdtempSync(join(tmpdir(),"attest-"));
 const env={RUNNER_TEMP:dir,GITHUB_RUN_ID:"123456"},file=join(dir,"uv022-pre-attestation-123456.json");
 const modes=[];
 assert.equal(runOnce(env,mode=>{modes.push(mode);writeFileSync(file,"x");return 2}),2);
 assert.deepEqual(modes,["--issue"]);
 assert.equal(existsSync(file),false);
 assert.equal(runOnce(env,mode=>{modes.push(mode);writeFileSync(file,"x");return 0}),0);
 assert.deepEqual(modes,["--issue","--issue","--publish"]);
 assert.equal(existsSync(file),false);
});
