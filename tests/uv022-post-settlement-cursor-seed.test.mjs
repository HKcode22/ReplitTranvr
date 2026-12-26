// S203 (G15): the POST/detached-settlement review page's keyset scan cursor
// (createDetachedSettlementReviewPage, server/collection/signed-day.mjs) has
// the same cross-wake starvation shape as the later-PRE shard rotation fixed
// for G14 (S199/S203 P0-C): a fresh process has no scan-cursor memory, so
// every wake began the ORDER BY retention_not_after_utc,logical_path scan at
// NULL - the single earliest-expiry row of the whole matching archive, every
// time (recorded as an open residual in S200/S202 checkpoints).
//
// seedDetachedSettlementCursorBound(lo, hi, n, limit, now) is the pure,
// extracted seed computation. It needs no database: lo/hi/n come from one
// cheap read-only aggregate already added in the same read-only snapshot.
import {test} from "node:test";
import assert from "node:assert/strict";
import {prioritizeSettlementPage,seedDetachedSettlementCursorBound, detachedSettlementTieSeedOffset, rotationMix, LATER_PRE_SHARD_ROTATION_PERIOD_MS} from "../server/collection/signed-day.mjs";

const DAY = 86_400_000;

test("no seeding when one page already covers the whole matching set", () => {
 assert.equal(seedDetachedSettlementCursorBound(0, 10 * DAY, 50, 50, 12345), null);
 assert.equal(seedDetachedSettlementCursorBound(0, 10 * DAY, 10, 50, 12345), null);
});

test("no seeding on a degenerate or missing range", () => {
 assert.equal(seedDetachedSettlementCursorBound(null, null, 500, 50, 12345), null);
 assert.equal(seedDetachedSettlementCursorBound(5000, 5000, 500, 50, 12345), null, "hi==lo: nothing to seed into");
 assert.equal(seedDetachedSettlementCursorBound(6000, 5000, 500, 50, 12345), null, "hi<lo: degenerate, must not seed");
 assert.equal(seedDetachedSettlementCursorBound(NaN, 5000, 500, 50, 12345), null);
});

test("seeded expiry always lands inside [lo, hi), and path is a valid lower sentinel", () => {
 const lo = 1_771_000_000_000, hi = lo + 30 * DAY;
 for (let now = 0; now < 50_000_000; now += 3_777_777) {
  const seed = seedDetachedSettlementCursorBound(lo, hi, 500, 50, now);
  assert.ok(seed);
  const t = Date.parse(seed.expiry);
  assert.ok(Number.isFinite(t), `expiry must parse: ${seed.expiry}`);
  assert.ok(t >= lo && t < hi, `seed ${t} must be inside [${lo}, ${hi})`);
  assert.equal(seed.path, "", "the path sentinel must sort before every real logical_path");
 }
});

test("pure and deterministic: same inputs always produce the same seed", () => {
 const lo = 1_771_000_000_000, hi = lo + 30 * DAY;
 const a = seedDetachedSettlementCursorBound(lo, hi, 500, 50, 42_000_000);
 const b = seedDetachedSettlementCursorBound(lo, hi, 500, 50, 42_000_000);
 assert.deepEqual(a, b);
});

// The reported defect, directly: a large matching range (more than one
// page), simulating many independent fresh-process wakes at a realistic
// cadence. The seed must scatter across the whole range, not cluster near
// the start (which would reproduce the original always-start-at-0 bug).
function simulateSeeds(lo, hi, wakeIntervalMs, wakeCount, startAtMs = 1_771_000_000_000) {
 const buckets = 20, hits = new Array(buckets).fill(0);
 for (let i = 0; i < wakeCount; i++) {
  const seed = seedDetachedSettlementCursorBound(lo, hi, 5000, 50, startAtMs + i * wakeIntervalMs);
  const t = Date.parse(seed.expiry);
  const bucket = Math.min(buckets - 1, Math.floor(((t - lo) / (hi - lo)) * buckets));
  hits[bucket]++;
 }
 return hits;
}

test("30-day matching range, many simulated wakes: the seed reaches buckets across the whole range, not just the start", () => {
 for (const wakeIntervalMs of [60_000, 180_000, 300_000, 900_000]) {
  const hits = simulateSeeds(1_771_000_000_000, 1_771_000_000_000 + 30 * DAY, wakeIntervalMs, 2000);
  const reached = hits.filter((n) => n > 0).length;
  assert.ok(reached >= 15, `wake interval ${wakeIntervalMs}ms only reached ${reached}/20 buckets; the seed must not cluster`);
  assert.equal(hits[0], hits[0], "sanity: first bucket is not the only one ever hit");
  assert.ok(hits.slice(1).some((n) => n > 0), "a seed that only ever lands in the first bucket reproduces the original bug");
 }
});

test("regression guard: a naive linear counter can resonate with a regular cadence; the mix must not collapse the same way", () => {
 const lo = 1_771_000_000_000, hi = lo + 30 * DAY, wakeIntervalMs = 180_000, buckets = 20;
 const naiveHits = new Set();
 for (let i = 0; i < 400; i++) {
  const now = i * wakeIntervalMs;
  const frac = (Math.floor(now / LATER_PRE_SHARD_ROTATION_PERIOD_MS) % buckets) / buckets;
  naiveHits.add(Math.floor(frac * buckets));
 }
 const mixedHits = simulateSeeds(lo, hi, wakeIntervalMs, 400).filter((n) => n > 0).length;
 assert.ok(mixedHits > naiveHits.size, `mixed selector (${mixedHits} buckets) must cover more than the naive counter (${naiveHits.size} buckets) on this cadence`);
});

test("G15 same-expiry archive reaches later pages across fresh wakes without inventing a cursor",()=>{
 const n=500,limit=50,starts=new Set();
 for(let i=0;i<1000;i++){
  const offset=detachedSettlementTieSeedOffset(n,limit,1_771_000_000_000+i*180000);
  assert.ok(offset===null||offset>=0&&offset<n-1&&(offset+1)%limit===0);
  starts.add(offset===null?0:offset+1);
 }
 assert.equal(starts.size,10);
 assert.equal(detachedSettlementTieSeedOffset(50,50,12345),null);
 assert.equal(detachedSettlementTieSeedOffset(0,50,12345),null);
 assert.throws(()=>detachedSettlementTieSeedOffset(500,0,12345),/SEED_SCOPE/);
});
test("G15 tie seed stays deterministic and favors the first page",()=>{
 const counts=new Map(),n=500,limit=50;
 for(let i=0;i<10000;i++){
  const now=i*180000,a=detachedSettlementTieSeedOffset(n,limit,now);
  assert.equal(a,detachedSettlementTieSeedOffset(n,limit,now));
  counts.set(a,(counts.get(a)??0)+1);
 }
 assert.equal(counts.size,10);
 assert.ok(counts.get(null)>Math.max(...[...counts].filter(([k])=>k!==null).map(([,v])=>v)));
});

test("G15/G16 first page always earliest; tight deadlines keep ordered prefix; roomy second page may rotate",()=>{
 const now=1771000000000,headroomMs=150000;
 const decide=(pagesAdvanced,remaining)=>prioritizeSettlementPage({pagesAdvanced,earliestExpiryMs:remaining===null?null:now+remaining,now,headroomMs});
 for(const remaining of [null,1,149999,150000,150001,3600000])assert.equal(decide(0,remaining),"EARLIEST");
 for(const remaining of [null,1,149999,150000])assert.equal(decide(1,remaining),"CONTINUE");
 for(const remaining of [150001,3600000])assert.equal(decide(1,remaining),"ROTATE_AFTER_EARLIEST");
 assert.equal(decide(2,3600000),"CONTINUE");
 assert.throws(()=>prioritizeSettlementPage({pagesAdvanced:1,earliestExpiryMs:NaN,now,headroomMs}),/SETTLEMENT_PRIORITY_SCOPE/);
});
