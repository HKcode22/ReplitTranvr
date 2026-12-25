// S203 (P0-C): a fresh process has no rotation memory, so every wake
// previously passed afterShardIndex=undefined into shard selection, which
// always resolved to eligible[0]. If that shard's members were already
// attested, no other shard was ever reached - the durable cross-wake
// starvation defect recorded in S199/S200/S201/S202.
//
// selectNextEligibleShard(eligible, afterShardIndex, now) is the extracted,
// pure selection step from readAutomaticLaterRoster. It needs no database
// and no signed material: eligible entries are only ever read by their
// route.shardIndex field.
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {selectNextEligibleShard, rotationMix, LATER_PRE_SHARD_ROTATION_PERIOD_MS} from "../server/collection/signed-day.mjs";

const shards = (n) => Array.from({length: n}, (_, i) => ({route: {shardIndex: 100 + i}}));

test("explicit afterShardIndex found: unchanged within-wake rotation, including wrap-around", () => {
 const eligible = shards(5); // shardIndex 100..104
 assert.equal(selectNextEligibleShard(eligible, 100, 0).route.shardIndex, 101);
 assert.equal(selectNextEligibleShard(eligible, 102, 0).route.shardIndex, 103);
 assert.equal(selectNextEligibleShard(eligible, 104, 0).route.shardIndex, 100, "wraps around after the last shard");
});

test("explicit afterShardIndex not present in eligible (expired/rotated away): falls back to index 0, unchanged", () => {
 const eligible = shards(5);
 // afterShardIndex=999 never matches route.shardIndex, so findIndex=-1, same as the pre-S203 behavior.
 assert.equal(selectNextEligibleShard(eligible, 999, 123456789).route.shardIndex, 100);
});

test("afterShardIndex undefined with one eligible shard always returns it, at any time", () => {
 const eligible = shards(1);
 for (const now of [0, 1, LATER_PRE_SHARD_ROTATION_PERIOD_MS, 999999999999])
  assert.equal(selectNextEligibleShard(eligible, undefined, now).route.shardIndex, 100);
});

test("pure and deterministic: same inputs always produce the same shard", () => {
 const eligible = shards(37);
 const a = selectNextEligibleShard(eligible, undefined, 1771000000000);
 const b = selectNextEligibleShard(eligible, undefined, 1771000000000);
 assert.equal(a.route.shardIndex, b.route.shardIndex);
});

test("afterShardIndex undefined never throws and always returns a member of eligible", () => {
 const eligible = shards(30);
 const valid = new Set(eligible.map((e) => e.route.shardIndex));
 for (let now = 0; now < 50_000_000; now += 3_333_333) assert.ok(valid.has(selectNextEligibleShard(eligible, undefined, now).route.shardIndex));
});

// The reported defect: more than 24 shards (the audit's stated P0 threshold,
// and S200/S201's examine/page bounds), simulating independent fresh-process
// wakes spaced like a real relay cadence. Every wake passes
// afterShardIndex=undefined, exactly as a fresh process does.
function simulateWakes(shardCount, wakeIntervalMs, wakeCount, startAtMs = 1771000000000) {
 const eligible = shards(shardCount);
 const visited = new Set();
 for (let i = 0; i < wakeCount; i++) visited.add(selectNextEligibleShard(eligible, undefined, startAtMs + i * wakeIntervalMs).route.shardIndex);
 return visited;
}

test("more than 24 shards, a regular wake cadence: every shard is eventually chosen, not just shard 0", () => {
 // S209 doubled index 0's weight (n+1 effective slots instead of n), a small
 // dilution of every other index's share, so the wake budget here has more
 // margin than before (700, not 400) to stay reliably above the coupon-
 // collector expectation rather than sit right at its edge.
 for (const wakeIntervalMs of [30_000, 60_000, 90_000, 150_000, 180_000, 300_000, 900_000]) {
  const visited = simulateWakes(30, wakeIntervalMs, 700);
  assert.equal(visited.size, 30, `wake interval ${wakeIntervalMs}ms only reached ${visited.size}/30 shards`);
 }
});

test("384+ previously-verified-shaped scope: 50 shards, sparse wakes, full coverage within a bounded number of wakes", () => {
 // A wake every 5 minutes, bounding worst-case starvation of any one shard
 // to roughly (shardCount * wakeIntervalMs) of wall-clock time, not forever.
 const visited = simulateWakes(50, 300_000, 600);
 assert.equal(visited.size, 50);
});

test("regression guard: a naive linear counter (no mix) can resonate with a regular cadence and starve most shards forever - the mix must not", () => {
 const length = 30, wakeIntervalMs = 180_000; // exactly 2 periods per wake: gcd(2,30)=2
 const naiveVisited = new Set();
 for (let i = 0; i < 400; i++) {
  const now = i * wakeIntervalMs;
  naiveVisited.add(Math.floor(now / LATER_PRE_SHARD_ROTATION_PERIOD_MS) % length);
 }
 assert.ok(naiveVisited.size < length, "the naive counter is expected to resonate and under-cover this cadence (demonstrates why the mix is required)");
 const mixedVisited = simulateWakes(length, wakeIntervalMs, 400);
 assert.equal(mixedVisited.size, length, "the mixed selector must not inherit the naive counter's resonance");
});

test("rotationMix is a pure 32-bit function with no obvious short cycle over consecutive inputs", () => {
 const seen = new Set();
 for (let i = 0; i < 2000; i++) seen.add(rotationMix(i) % 97); // a prime modulus unrelated to the implementation
 assert.ok(seen.size > 90, `expected broad coverage mod 97, got ${seen.size}/97`);
});

// S205: readT24Roster had the identical defect (eligible.findIndex on an
// undefined afterShardIndex resolving to -1, always eligible[0] on a fresh
// process) at its own shard-selection line, independent of the later-PRE
// reader. It was fixed by delegating to the same selectNextEligibleShard
// rather than a separate copy, so the rotation guarantees proved above for
// later-PRE apply to T24 unchanged. This is a source-level regression test
// (readT24Roster is reachable only through a live pool, exercised by the
// authentic PG16 CI job, not independently unit-testable here) guarding
// against the inline duplicate reappearing.
test("S205: readT24Roster delegates its shard choice to selectNextEligibleShard, not a separate copy", () => {
 const src = readFileSync(new URL("../server/collection/signed-day.mjs", import.meta.url), "utf8");
 const fn = src.slice(src.indexOf("async function readT24Roster("), src.indexOf("async function readT24Roster(") + 4000);
 assert.ok(fn.includes("selectNextEligibleShard(eligible,selector.afterShardIndex,now)"), "readT24Roster must call the shared selector");
 assert.ok(!/eligible\.findIndex\(x=>x\.route\.shardIndex===selector\.afterShardIndex\)/.test(fn), "a separate inline copy of the old defective selection must not reappear in readT24Roster");
});

// S209 (G15/G16): the audit's valid point - a fresh-process start was as
// likely to pick the least urgent eligible item as the most urgent one,
// since `eligible` is sorted by deadline but the seed was uniform. These
// tests verify the new, deliberately modest bias toward index 0 (the
// earliest deadline): roughly double the uniform share, not an aggressive
// weighting that would make the least-urgent item's coverage time blow up.
test("S209: index 0 (earliest deadline) is picked roughly twice as often as any other index", () => {
 const eligible = shards(30);
 const hist = new Array(30).fill(0);
 const samples = 93000; // 93000/31 = 3000 exactly, for a clean expected count
 for (let i = 0; i < samples; i++) hist[selectNextEligibleShard(eligible, undefined, i * 30000).route.shardIndex - 100]++;
 const expectedOther = samples / 31; // 3000
 assert.ok(Math.abs(hist[0] - 2 * expectedOther) < expectedOther * 0.15, `index 0: expected ~${2 * expectedOther}, got ${hist[0]}`);
 for (let i = 1; i < 30; i++) assert.ok(Math.abs(hist[i] - expectedOther) < expectedOther * 0.25, `index ${i}: expected ~${expectedOther}, got ${hist[i]}`);
});

test("S209: every index still has strictly positive probability - no permanent starvation introduced by the weighting", () => {
 const eligible = shards(50);
 const seen = new Set();
 for (let i = 0; i < 3000; i++) seen.add(selectNextEligibleShard(eligible, undefined, i * 300000).route.shardIndex);
 assert.equal(seen.size, 50, "every index, including the least-urgent, must still be reachable");
});

test("S209: explicit afterShardIndex behavior is byte-identical to before the weighting change", () => {
 const eligible = shards(5);
 assert.equal(selectNextEligibleShard(eligible, 100, 999).route.shardIndex, 101);
 assert.equal(selectNextEligibleShard(eligible, 104, 999).route.shardIndex, 100);
 assert.equal(selectNextEligibleShard(eligible, 999, 999).route.shardIndex, 100);
});
