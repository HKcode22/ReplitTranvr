import {test} from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign} from "node:crypto";
import {standingPreimage,verifyStandingAuthorization,evaluateSuccessorAdmission,STANDING_SCHEMA} from "../server/collection/standing-authorization.mjs";
const d=c=>c.repeat(64);
const body=()=>({schema:STANDING_SCHEMA,signedAtUtc:"2026-12-27T00:00:00.000Z",authorizedThroughUtc:"2027-12-31T00:00:00.000Z",firstCycleNumber:3,maxCycles:3,rightsReviewSha256:d("a"),rightsValidUntilUtc:"2027-12-31T00:00:00.000Z",perCycleUnitCap:45000,quotaFloorUnits:5000,generatorSha256:d("b"),maxGapHours:72,stopRulesSha256:d("c")});
const mk=(b=body())=>{const {publicKey,privateKey}=generateKeyPairSync("ed25519");return {body:b,signerPublicKeyPem:publicKey.export({type:"spki",format:"pem"}),signatureBase64:sign(null,standingPreimage(b),privateKey).toString("base64")};};
const ctx=a=>({auth:a,cycleNumber:3,now:Date.parse("2027-02-15T00:00:00.000Z"),remainingProviderUnits:57000,plannedUnits:42000,successorStartUtc:"2027-02-16T00:00:00.000Z",successorEndUtc:"2027-03-30T06:00:00.000Z",rightsReviewSha256:d("a"),generatorSha256:d("b"),predecessor:{lastServiceEndUtc:"2027-02-14T06:00:00.000Z",authorityEnabled:false}});
test("a valid standing authorization admits a clean successor cycle with no human step, never a paid GO",()=>{
 const a=mk(),r=evaluateSuccessorAdmission(ctx(a));
 assert.equal(r.admit,true);assert.deepEqual(r.reasons,[]);assert.equal(r.paidGo,false);assert.equal(r.status,"SUCCESSOR_ADMISSION_ELIGIBLE_NO_GO");
});
test("each machine-checked condition refuses with its own named reason",()=>{
 const a=mk(),c=ctx(a),run=o=>evaluateSuccessorAdmission({...c,...o}).reasons;
 assert.deepEqual(run({now:Date.parse("2028-01-01T00:00:00.000Z")}),["AUTHORIZATION_EXPIRED"]);
 assert.ok(run({cycleNumber:6}).includes("CYCLE_NUMBER_OUTSIDE_AUTHORIZED_RANGE"));
 assert.ok(run({cycleNumber:2}).includes("CYCLE_NUMBER_OUTSIDE_AUTHORIZED_RANGE"));
 assert.ok(run({rightsReviewSha256:d("e")}).includes("RIGHTS_REVIEW_CHANGED"));
 assert.ok(run({generatorSha256:d("e")}).includes("GENERATOR_CODE_CHANGED"));
 assert.ok(run({plannedUnits:45001}).includes("PLAN_EXCEEDS_UNIT_CAP"));
 assert.ok(run({remainingProviderUnits:46000}).includes("QUOTA_BELOW_FLOOR_AFTER_PLAN"));
 assert.ok(run({successorEndUtc:"2028-01-02T00:00:00.000Z"}).includes("CYCLE_EXCEEDS_RIGHTS_VALIDITY"));
 assert.ok(run({predecessor:{lastServiceEndUtc:"2027-02-14T06:00:00.000Z",authorityEnabled:true}}).includes("PREDECESSOR_AUTHORITY_STILL_ENABLED"));
 assert.ok(run({now:Date.parse("2027-02-14T05:00:00.000Z")}).includes("PREDECESSOR_NOT_ENDED"));
 assert.ok(run({successorStartUtc:"2027-02-25T00:00:00.000Z"}).includes("SUCCESSOR_START_GAP_OUT_OF_BOUNDS"));
 assert.ok(run({successorStartUtc:"2027-02-14T05:00:00.000Z"}).includes("SUCCESSOR_START_GAP_OUT_OF_BOUNDS"));
});
test("tampered body, wrong key, excluded signer and malformed bodies are refused outright",()=>{
 const a=mk();
 assert.throws(()=>verifyStandingAuthorization({...a,body:{...a.body,perCycleUnitCap:50000}}),/SIGNATURE_INVALID/);
 assert.throws(()=>verifyStandingAuthorization({...a,signerPublicKeyPem:mk().signerPublicKeyPem}),/SIGNATURE_INVALID/);
 const fp=verifyStandingAuthorization(a).signerFingerprintSha256;
 assert.throws(()=>verifyStandingAuthorization({...a,excludedSignerFingerprints:[fp]}),/SIGNER_EXCLUDED/);
 assert.throws(()=>mk({...body(),perCycleUnitCap:60000}),/UNIT_CAP/);
 assert.throws(()=>mk({...body(),maxCycles:7}),/CYCLE_RANGE/);
 assert.throws(()=>mk({...body(),extra:1}),/BODY_SHAPE/);
 assert.throws(()=>mk({...body(),authorizedThroughUtc:"2030-01-01T00:00:00.000Z"}),/WINDOW/);
});
import {buildStandingBody,signStandingAuthorization} from "../scripts/uv022-owner-standing-authorization-sign.mjs";
import {computeGeneratorSha256} from "../scripts/uv022-standing-generator-digest.mjs";
test("owner signer builds the body from the repository, self-verifies, and the generator digest is stable",()=>{
 const {privateKey}=generateKeyPairSync("ed25519"),keyPem=privateKey.export({type:"pkcs8",format:"pem"});
 const body=buildStandingBody(process.cwd(),Date.parse("2026-12-27T00:00:00.000Z"));
 assert.equal(body.generatorSha256,computeGeneratorSha256());assert.equal(computeGeneratorSha256(),computeGeneratorSha256());
 const r=signStandingAuthorization({keyPem,body});
 assert.equal(r.selfVerified.status,"STANDING_AUTHORIZATION_VERIFIED_NO_GO");assert.equal(r.selfVerified.paidGo,false);
 assert.equal(JSON.stringify(r).includes("PRIVATE KEY"),false);
});
