// S200: issuer-to-publisher batch contract for detached PRE attestation.
// The issuer examines up to DETACHED_PRE_WALK.examineLimit members (384) and
// issues up to 96 signed wires. The publisher tick must bound the same two
// quantities separately: examined counts by the examine limit, wires by the
// issue limit. These tests run the real handoff serializer, the real parser and
// the real tick. Nothing between them is replaced by a mock.
import {test} from "node:test";
import assert from "node:assert/strict";
import {makePreAttestationHandoff, parsePreAttestationHandoff} from "../scripts/uv022-pre-attest-execution.mjs";
import {createProtectedSignedReviewTick} from "../server/collection/review-wake.mjs";
import {DETACHED_PRE_WALK} from "../server/collection/detached-pre-walk.mjs";

const CODE = "a".repeat(40);
const ENV = {GITHUB_RUN_ID: "1234567", UV022_POST_ASSOCIATION_POLICY_SHA256: "b".repeat(64)};
const TRUST = {manifestSha256: "c".repeat(64), rightsSha256: "d".repeat(64)};
const ISSUE_LIMIT = 96;
const EXAMINE_LIMIT = DETACHED_PRE_WALK.examineLimit;
const PUBLISHED = "DETACHED_PRE_ATTESTATION_COMMITTED_VERIFIED";

function wire(i) {
 return {
  reference: {reference: "ref-" + i, runDayIndex: 1},
  member: {packetSha256: "m-" + i},
  wire: {payloadBase64: "p" + i, signatureBase64: "s" + i}
 };
}

// A sweep result in the exact shape createStoredProductionDetachedPreAttestationSweep returns.
// S201: every PRE receipt states coverage. The default is a complete scope with no held shard.
function receipt({status = "DETACHED_PRE_ATTESTATION_BATCH_NO_GO", selected, issued, alreadyVerified = 0, unverified = 0, providerCalls = 0, databaseWrites = 0, coverageComplete = true, heldShards = 0}) {
 const r = {status, selected, issued, alreadyVerified, unverified, providerCalls, databaseWrites, physicalGateOutVerified: false, coverageComplete, heldShards};
 if (unverified > 0) r.unverifiedStages = {MEMBER_EXCEPTION: unverified};
 Object.defineProperty(r, "privateWires", {value: Array.from({length: issued}, (_, i) => wire(i)), enumerable: false});
 return r;
}

// The production path: serialize in the issue job, parse in the publish job.
function throughHandoff(r) {
 return parsePreAttestationHandoff(makePreAttestationHandoff(ENV, CODE, TRUST, r), ENV, CODE, TRUST);
}

function preTick(issuer, {examineLimit = EXAMINE_LIMIT} = {}) {
 const published = [];
 const tick = createProtectedSignedReviewTick({
  kind: "PRE_ATTESTATION",
  issue: async () => issuer,
  publish: async (item) => {
   published.push(item);
   return {status: PUBLISHED, verified: true, insertAttempted: true, commitAcknowledged: true};
  },
  limit: ISSUE_LIMIT,
  examineLimit,
  signal: {aborted: false}
 });
 return {tick, published};
}

test("97 examined members with one issued wire publish through the real handoff and tick", async () => {
 const {tick, published} = preTick(throughHandoff(receipt({selected: 97, issued: 1, alreadyVerified: 96})));
 const result = await tick();
 assert.equal(result.status, "PRE_ATTESTATION_PUBLISHED_VERIFIED");
 assert.equal(result.issued, 1);
 assert.equal(result.alreadyVerified, 96);
 assert.equal(published.length, 1);
});

test("384 examined members with 96 issued wires publish all 96 once each", async () => {
 const {tick, published} = preTick(throughHandoff(receipt({selected: 384, issued: 96, alreadyVerified: 288})));
 const result = await tick();
 assert.equal(result.status, "PRE_ATTESTATION_PUBLISHED_VERIFIED");
 assert.equal(published.length, 96);
 assert.equal(new Set(published.map((x) => x.reference.reference)).size, 96);
});

// S201: 384 verified members that hit the examine bound are NOT idle. More eligible
// members may lie beyond the bound, so the wake reports partial coverage.
test("384 previously verified members at the examine bound are partial, not idle, with no publication", async () => {
 const {tick, published} = preTick(throughHandoff(receipt({selected: 384, issued: 0, alreadyVerified: 384, coverageComplete: false})));
 const result = await tick();
 assert.equal(result.status, "SIGNED_REVIEW_ISSUER_PARTIAL");
 assert.equal(published.length, 0);
});

test("a complete scope whose members are all verified is still NO_DUE_WORK", async () => {
 const {tick, published} = preTick(throughHandoff(receipt({selected: 384, issued: 0, alreadyVerified: 384})));
 const result = await tick();
 assert.equal(result.status, "NO_DUE_WORK");
 assert.equal(published.length, 0);
});

test("a held shard refuses an incomplete-coverage receipt that claims complete coverage", () => {
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, receipt({selected: 1, issued: 0, alreadyVerified: 1, coverageComplete: true, heldShards: 1})), /ISSUER_RECEIPT/);
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, receipt({selected: 1, issued: 0, alreadyVerified: 1, heldShards: 25})), /ISSUER_RECEIPT/);
});

test("valid peers publish when another shard is held, and the wake is never reported complete", async () => {
 const {tick, published} = preTick(throughHandoff(receipt({selected: 2, issued: 2, coverageComplete: false, heldShards: 1})));
 const result = await tick();
 assert.equal(published.length, 2, "independently valid peers are published");
 assert.notEqual(result.status, "PRE_ATTESTATION_PUBLISHED_VERIFIED");
});

test("mixed already-verified, unverified and newly issued members publish only the issued wires and stay partial", async () => {
 const {tick, published} = preTick(throughHandoff(receipt({selected: 300, issued: 50, alreadyVerified: 200, unverified: 50})));
 const result = await tick();
 assert.equal(result.status, "SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 assert.equal(published.length, 50);
 assert.equal(result.unverified, 50);
});

test("385 examined members are rejected at the handoff and by the tick", async () => {
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, receipt({selected: 385, issued: 0, alreadyVerified: 385})), /ISSUER_RECEIPT/);
 const {tick, published} = preTick(receipt({selected: 385, issued: 0, alreadyVerified: 385}));
 const result = await tick();
 assert.equal(result.status, "SIGNED_REVIEW_ISSUER_UNVERIFIED");
 assert.equal(published.length, 0);
});

test("97 issued wires are rejected at the handoff and by the tick", async () => {
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, receipt({selected: 97, issued: 97})), /ISSUER_RECEIPT/);
 const {tick, published} = preTick(receipt({selected: 97, issued: 97}));
 const result = await tick();
 assert.equal(result.status, "SIGNED_REVIEW_ISSUER_UNVERIFIED");
 assert.equal(published.length, 0);
});

test("mismatched accounting totals are rejected at the handoff and never reported complete", async () => {
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, receipt({selected: 10, issued: 3, alreadyVerified: 4, unverified: 2})), /ISSUER_RECEIPT/);
 const {tick} = preTick(receipt({selected: 10, issued: 3, alreadyVerified: 4, unverified: 2}));
 const result = await tick();
 assert.notEqual(result.status, "PRE_ATTESTATION_PUBLISHED_VERIFIED");
});

test("unknown or malformed receipt fields are rejected by the parser", () => {
 const bytes = makePreAttestationHandoff(ENV, CODE, TRUST, receipt({selected: 2, issued: 1, alreadyVerified: 1}));
 const withExtra = JSON.parse(bytes.toString("utf8"));
 withExtra.batch.extraField = 1;
 assert.throws(() => parsePreAttestationHandoff(Buffer.from(JSON.stringify(withExtra)), ENV, CODE, TRUST), /HANDOFF_SCOPE/);
 const withBadWire = JSON.parse(bytes.toString("utf8"));
 delete withBadWire.batch.items[0].wire.signatureBase64;
 assert.throws(() => parsePreAttestationHandoff(Buffer.from(JSON.stringify(withBadWire)), ENV, CODE, TRUST), /WIRE/);
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, {...receipt({selected: 1, issued: 0, alreadyVerified: 1}), status: "DETACHED_PRE_ATTESTATION_HOLD"}), /ISSUER_RECEIPT/);
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, receipt({selected: -1, issued: 0})), /ISSUER_RECEIPT/);
});

test("the tick refuses an examine limit below the issue limit or above the reviewed walk bound", () => {
 const base = {kind: "PRE_ATTESTATION", issue: async () => null, publish: async () => null, limit: ISSUE_LIMIT, signal: {aborted: false}};
 assert.throws(() => createProtectedSignedReviewTick({...base, examineLimit: ISSUE_LIMIT - 1}), /CONFIG/);
 assert.throws(() => createProtectedSignedReviewTick({...base, examineLimit: EXAMINE_LIMIT + 1}), /CONFIG/);
 createProtectedSignedReviewTick({...base, examineLimit: EXAMINE_LIMIT});
});

test("POST review keeps one bound: 97 selected is still refused and examineLimit is not accepted", async () => {
 const post = receipt({selected: 97, issued: 1, alreadyVerified: 96});
 const tick = createProtectedSignedReviewTick({
  kind: "POST_REVIEW", issue: async () => ({...post, status: "DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO"}),
  publish: async () => { throw Error("no publish") }, limit: ISSUE_LIMIT, signal: {aborted: false}
 });
 assert.equal((await tick()).status, "SIGNED_REVIEW_ISSUER_UNVERIFIED");
 assert.throws(() => createProtectedSignedReviewTick({
  kind: "POST_REVIEW", issue: async () => null, publish: async () => null, limit: ISSUE_LIMIT, examineLimit: EXAMINE_LIMIT, signal: {aborted: false}
 }), /CONFIG/);
});
