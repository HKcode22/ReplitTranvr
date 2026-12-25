// S200: issuance budget inside a page, the soft deadline, and the zero-page
// false idle. Every test runs the production page processor, the walk, the real
// handoff serializer and parser, and the real publisher tick. Only the database
// reader is replaced by the fixture's state, as in the walk tests.
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync, writeFileSync, readFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {runSweepWake} from "./uv022-pre-attest-issue-bound-wake.mjs";
import {makePreAttestationHandoff, parsePreAttestationHandoff} from "../scripts/uv022-pre-attest-execution.mjs";
import {createProtectedSignedReviewTick} from "../server/collection/review-wake.mjs";
import {DETACHED_PRE_WALK} from "../server/collection/detached-pre-walk.mjs";

const CODE = "a".repeat(40);
const ENV = {GITHUB_RUN_ID: "1234567", UV022_POST_ASSOCIATION_POLICY_SHA256: "b".repeat(64)};
const TRUST = {manifestSha256: "c".repeat(64), rightsSha256: "d".repeat(64)};
const WAKE = fileURLToPath(new URL("./uv022-pre-attest-issue-bound-wake.mjs", import.meta.url));

const range = (prefix, n) => Array.from({length: n}, (_, i) => prefix + i);
const shard = (shardIndex, deadline, members) => ({shardIndex, deadline, members});

function throughHandoff(result) {
 return parsePreAttestationHandoff(makePreAttestationHandoff(ENV, CODE, TRUST, result), ENV, CODE, TRUST);
}

function preTick(issuer) {
 const published = [];
 const tick = createProtectedSignedReviewTick({
  kind: "PRE_ATTESTATION",
  issue: async () => issuer,
  publish: async (item) => {
   published.push(item);
   return {status: "DETACHED_PRE_ATTESTATION_COMMITTED_VERIFIED", verified: true, insertAttempted: true, commitAcknowledged: true};
  },
  limit: 96,
  examineLimit: DETACHED_PRE_WALK.examineLimit,
  signal: {aborted: false}
 });
 return {tick, published};
}

test("two pages cannot carry the batch past 96 wires: the overflow waits for the next wake", async () => {
 // 80 members on the earliest shard, then 40 on the next. The second page can
 // hold only 16 more wires.
 const state = {days: [{day: 1, shards: [shard(1, 1, range("a", 80)), shard(2, 2, range("b", 40))]}]};
 const {result, walk} = await runSweepWake(state);
 assert.equal(result.issued, 96);
 assert.equal(result.selected, 96, "members not reached are not part of this batch");
 assert.equal(walk.stopped, "ISSUE_BOUND");
 const {tick, published} = preTick(throughHandoff(result));
 assert.equal((await tick()).status, "PRE_ATTESTATION_PUBLISHED_VERIFIED");
 assert.equal(published.length, 96);
});

test("exact budget exhaustion: a page of 96 stops the walk before the next page is read", async () => {
 const state = {days: [{day: 1, shards: [shard(1, 1, range("a", 96)), shard(2, 2, range("b", 10))]}]};
 let reads = 0;
 const {result, walk} = await runSweepWake(state, {onRead: () => reads++});
 assert.equal(result.issued, 96);
 assert.equal(walk.stopped, "ISSUE_BOUND");
 assert.equal(walk.pages, 1);
 assert.equal(reads, 96, "no member of the second shard is read");
});

test("mixed outcomes across pages keep exact accounting and stay partial", async () => {
 // Page 1: 10 already verified, 5 not issuable, 20 issuable. Page 2: 100 issuable,
 // of which 76 fit. The batch is 96 wires, 10 verified and 5 unverified.
 const state = {
  days: [{day: 1, shards: [shard(1, 1, [...range("v", 10), ...range("u", 5), ...range("a", 20)]), shard(2, 2, range("b", 100))]}],
  verified: range("v", 10),
  unissuable: range("u", 5)
 };
 const {result, walk} = await runSweepWake(state);
 assert.equal(walk.stopped, "ISSUE_BOUND");
 assert.equal(result.issued, 96);
 assert.equal(result.alreadyVerified, 10);
 assert.equal(result.unverified, 5);
 assert.equal(result.selected, 111);
 const {tick, published} = preTick(throughHandoff(result));
 const r = await tick();
 assert.equal(r.status, "SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 assert.equal(published.length, 96);
});

test("a soft deadline inside a page keeps the wires already issued and counts the rest as not evaluated", async () => {
 // The deadline is moved to 0 while member 4 is read. Members 1-4 are issued,
 // and members 5-10 of the page are not evaluated.
 const state = {days: [{day: 1, shards: [shard(1, 1, range("a", 10)), shard(2, 2, range("b", 10))]}]};
 const {result, walk} = await runSweepWake(state, {
  onRead: (entry, ctx) => { if (entry.packetSha256 === "a3") ctx.softDeadlineMs = 0; }
 });
 assert.equal(walk.stopped, "SOFT_DEADLINE");
 assert.equal(walk.pages, 1);
 assert.equal(result.issued, 4);
 assert.equal(result.selected, 10);
 assert.equal(result.unverified, 6);
 assert.equal(result.unverifiedStages?.NOT_EVALUATED, 6);
 const {tick, published} = preTick(throughHandoff(result));
 assert.equal((await tick()).status, "SIGNED_REVIEW_PARTIAL_NO_REPLAY");
 assert.equal(published.length, 4);
});

test("a soft deadline before any page is read is a selection hold, never an idle batch", async () => {
 // Otherwise a slow setup reads as NO_DUE_WORK: exit 0 with members still due.
 const state = {days: [{day: 1, shards: [shard(1, 1, range("a", 5))]}]};
 const {result, walk} = await runSweepWake(state, {softDeadlineMs: 0});
 assert.equal(walk.pages, 0);
 assert.equal(result.status, "DETACHED_PRE_ATTESTATION_SELECTION_UNAVAILABLE");
 assert.throws(() => makePreAttestationHandoff(ENV, CODE, TRUST, result), /ISSUER_RECEIPT/);
 const {tick} = preTick(result);
 const r = await tick();
 assert.equal(r.status, "SIGNED_REVIEW_ISSUER_UNVERIFIED");
});

test("successive fresh processes issue every member exactly once, with no reissue of published wires", () => {
 const dir = mkdtempSync(join(tmpdir(), "uv022-issue-bound-"));
 const file = join(dir, "state.json");
 const state = {days: [{day: 1, shards: [shard(1, 1, range("a", 80)), shard(2, 2, range("b", 40)), shard(3, 3, range("c", 30))]}]};
 writeFileSync(file, JSON.stringify(state));
 const wake = () => {
  const r = spawnSync(process.execPath, [WAKE, file], {encoding: "utf8"});
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
 };
 const first = wake();
 assert.equal(first.issued.length, 96);
 assert.equal(first.walkStopped, "ISSUE_BOUND");
 const second = wake();
 assert.equal(second.issued.length, 54);
 assert.equal(second.walkStopped, "COVERED");
 const third = wake();
 assert.equal(third.issued.length, 0);
 assert.equal(third.walkStopped, "COVERED");
 const all = [...first.issued, ...second.issued];
 assert.equal(new Set(all).size, 150, "no member is issued twice across processes");
 assert.equal(JSON.parse(readFileSync(file, "utf8")).verified.length, 150);
});
