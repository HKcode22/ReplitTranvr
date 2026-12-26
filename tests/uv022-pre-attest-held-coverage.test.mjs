// S201: held-shard coverage. A shard whose read fails after selection was
// counted as visited, so a wake whose only shard was held reported COVERED. The
// sweep then had zero selected members and the tick reported NO_DUE_WORK, a
// false idle. These tests run the production walk, sweep and tick. They touch no
// database; PG16 contract tests run in hosted CI.
import {test} from "node:test";
import assert from "node:assert/strict";
import {walkLaterPreInputPages} from "../server/collection/detached-pre-walk.mjs";
import {makeDetachedPreTally, walkDetachedPreAttestationSweep} from "../server/collection/signed-day.mjs";
import {createProtectedSignedReviewTick} from "../server/collection/review-wake.mjs";
import {fakeLaterReader} from "./uv022-pre-attest-walk-wake.mjs";

const stateOf = ({shards, failOnce = [], verified = []}) => ({
 days: [{day: 1, shards}],
 failOnce: structuredClone(failOnce),
 verified
});

// Same ctx shape as the production sweep (processDetachedPreAttestationPage).
function sweepCtx(verified = []) {
 const out = {status: "DETACHED_PRE_ATTESTATION_BATCH_NO_GO", selected: 0, issued: 0, unverified: 0,
  alreadyVerified: 0, notDue: 0, providerCalls: 0, databaseWrites: 0, physicalGateOutVerified: false};
 const stages = {}, wires = [];
 const signal = {aborted: false};
 const ctx = {
  out, limit: 96, softDeadlineMs: Infinity, signal, assertCommissioned: async () => true,
  read: async (entry) => verified.includes(entry.packetSha256)
   ? {status: "DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED"}
   : {status: "DETACHED_PRE_ATTESTATION_READY", packetSha256: entry.packetSha256},
  issue: (e) => ({issued: 1, privateReference: "ref:" + e.packetSha256,
   privateMember: "m:" + e.packetSha256, privateWire: "w:" + e.packetSha256}),
  tally: makeDetachedPreTally(out, stages), wires
 };
 return {ctx, out, stages, wires, signal};
}

async function runSweep(state) {
 const {ctx, out, stages, wires, signal} = sweepCtx(state.verified);
 const receipt = await walkDetachedPreAttestationSweep({input: fakeLaterReader(state), signal, limit: 96,
  softDeadlineMs: Infinity, ctx, out, wires, stages});
 return receipt;
}

// The tick receives the parsed handoff receipt: enumerable fields plus a
// non-enumerable privateWires array. The sweep's non-enumerable walk is not part of it.
function handoffShape(receipt) {
 const plain = {};
 for (const k of ["status", "selected", "issued", "alreadyVerified", "unverified", "providerCalls",
  "databaseWrites", "physicalGateOutVerified", "coverageComplete", "heldShards", "unverifiedStages"]) {
  if (receipt[k] !== undefined) plain[k] = receipt[k];
 }
 Object.defineProperty(plain, "privateWires", {value: [...receipt.privateWires], enumerable: false});
 return plain;
}

async function tickOver(receipt) {
 const handoff = handoffShape(receipt);
 const tick = createProtectedSignedReviewTick({kind: "PRE_ATTESTATION", issue: async () => handoff,
  publish: async () => { throw Error("PUBLISH_NOT_EXPECTED") }, limit: 96, examineLimit: 384,
  signal: {aborted: false}});
 return tick();
}

test("a scope whose only shard is held never reports complete coverage", async () => {
 const state = stateOf({
  shards: [{shardIndex: 1, deadline: 100, members: ["a1", "a2"]}],
  failOnce: [{day: 1, shardIndex: 1, kind: "held-empty"}]
 });
 const receipt = await runSweep(state);
 assert.equal(receipt.issued, 0);
 assert.equal(receipt.coverageComplete, false, "a held shard is not complete coverage");
 assert.equal(receipt.heldShards, 1);
 const result = await tickOver(receipt);
 assert.notEqual(result.status, "NO_DUE_WORK", "held coverage must not read as no due work");
 assert.equal(result.status, "SIGNED_REVIEW_ISSUER_PARTIAL");
});

test("held shard beside a valid shard: valid peers are issued, coverage stays incomplete", async () => {
 const state = stateOf({
  shards: [
   {shardIndex: 1, deadline: 100, members: ["a1"]},
   {shardIndex: 2, deadline: 200, members: ["b1", "b2"]}
  ],
  failOnce: [{day: 1, shardIndex: 1, kind: "held-empty"}]
 });
 const receipt = await runSweep(state);
 assert.equal(receipt.issued, 2, "independently valid peers are still issued");
 assert.equal(receipt.coverageComplete, false);
 assert.equal(receipt.heldShards, 1);
});

test("a complete scope with no due work is still NO_DUE_WORK", async () => {
 const state = stateOf({
  shards: [{shardIndex: 1, deadline: 100, members: ["a1", "a2"]}],
  verified: ["a1", "a2"]
 });
 const receipt = await runSweep(state);
 assert.equal(receipt.coverageComplete, true);
 assert.equal(receipt.heldShards, 0);
 const result = await tickOver(receipt);
 assert.equal(result.status, "NO_DUE_WORK");
});

test("held coverage is checked at the walk, not only in the sweep", async () => {
 const state = stateOf({
  shards: [{shardIndex: 1, deadline: 100, members: ["a1"]}],
  failOnce: [{day: 1, shardIndex: 1, kind: "held-empty"}]
 });
 const signal = {aborted: false};
 const walk = await walkLaterPreInputPages({input: fakeLaterReader(state), signal, issueLimit: 96,
  examineLimit: 384, maxPages: 24, processPage: async () => ({issued: 0, stop: false})});
 assert.notEqual(walk.stopped, "COVERED", "a held-only walk must not stop as COVERED");
 assert.equal(walk.heldShards, 1);
});
