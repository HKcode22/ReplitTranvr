// S199: the protected detached PRE attestation must not starve later shards.
// A fresh process starts with empty reader rotation state. Before the walk, a
// wake whose first shard was fully attested issued nothing and never reached a
// later shard. These tests run successive FRESH node processes (one per
// protected wake) against a JSON state file that stands in for the database.
// Nothing here touches a database; PG16 contract tests run in hosted CI.
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {DETACHED_PRE_WALK, walkLaterPreInputPages, createDetachedPreSweepFence} from "../server/collection/detached-pre-walk.mjs";
import {runWake} from "./uv022-pre-attest-walk-wake.mjs";

const wakeFile = fileURLToPath(new URL("./uv022-pre-attest-walk-wake.mjs", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "uv022-walk-"));
let counter = 0;
const clone = (x) => structuredClone(x);

// Three shards in one active day, in deadline order.
const days = [{
 day: 1,
 shards: [
  {shardIndex: 1, deadline: 100, members: ["a1", "a2", "a3"]},
  {shardIndex: 2, deadline: 200, members: ["b1", "b2"]},
  {shardIndex: 3, deadline: 300, members: ["c1"]}
 ]
}];

// One protected wake = one fresh node process reading and writing the state file.
const freshWake = (state) => {
 const file = join(dir, "state-" + counter++ + ".json");
 writeFileSync(file, JSON.stringify(state));
 const r = spawnSync(process.execPath, [wakeFile, file], {encoding: "utf8"});
 assert.equal(r.status, 0, r.stderr);
 return {wake: JSON.parse(r.stdout), state: JSON.parse(readFileSync(file, "utf8"))};
};

test.after(() => rmSync(dir, {recursive: true, force: true}));

test("a fully attested first shard does not block later shards in the same wake", async () => {
 const out = await runWake(clone({days, verified: ["a1", "a2", "a3"]}));
 assert.deepEqual(out.issued, ["b1", "b2", "c1"]);
 assert.equal(out.walk.stopped, "COVERED");
 assert.equal(out.walk.visitedShards, 3);
 assert.equal(out.walk.pages, 3);
});

test("successive fresh processes drain every shard once and never replay", async () => {
 const first = freshWake({days, verified: ["a1", "a2", "a3"]});
 assert.deepEqual(first.wake.issued, ["b1", "b2", "c1"]);
 assert.equal(first.wake.stopped, "COVERED");
 const second = freshWake(first.state);
 assert.deepEqual(second.wake.issued, []);
 assert.equal(second.wake.stopped, "COVERED");
 const third = freshWake(second.state);
 assert.deepEqual(third.wake.issued, []);
 const all = [...first.wake.issued, ...second.wake.issued, ...third.wake.issued];
 assert.equal(new Set(all).size, all.length, "no member is issued twice across wakes");
});

test("a selected shard with no selectable member does not stop the wake (held-empty)", () => {
 const first = freshWake({days, verified: ["a1", "a2", "a3"], failOnce: [{day: 1, shardIndex: 2, kind: "held-empty"}]});
 assert.deepEqual(first.wake.issued, ["c1"]);
 assert.equal(first.wake.heldReads, 1);
 // S201: a held shard is unresolved, so the wake is incomplete coverage, never COVERED.
 assert.equal(first.wake.stopped, "COVERED_INCOMPLETE");
 assert.equal(first.wake.heldShards, 1);
 assert.equal(first.wake.coverageComplete, false);
 const second = freshWake(first.state);
 assert.deepEqual(second.wake.issued, ["b1", "b2"]);
});

test("identical state gives identical selections in separate fresh processes", () => {
 const a = freshWake({days, verified: ["a2"]});
 const b = freshWake({days, verified: ["a2"]});
 assert.deepEqual(a.wake.issued, b.wake.issued);
 assert.equal(a.wake.pages, b.wake.pages);
});

test("a held shard does not stop the wake and is retried by a later fresh process", () => {
 const first = freshWake({days, verified: ["a1", "a2", "a3"], failOnce: [{day: 1, shardIndex: 2}]});
 assert.deepEqual(first.wake.issued, ["c1"]);
 assert.equal(first.wake.heldReads, 1);
 assert.equal(first.wake.stopped, "COVERED_INCOMPLETE");
 assert.equal(first.wake.coverageComplete, false);
 assert.deepEqual(first.state.failOnce, []);
 const second = freshWake(first.state);
 assert.deepEqual(second.wake.issued, ["b1", "b2"]);
});

test("the examine budget is reported, and attested members never consume the issue budget", () => {
 // The walk requires examineLimit >= issueLimit, so both budgets are set.
 const state = {days, verified: ["a1", "a2", "a3"], examineLimit: 2, issueLimit: 2};
 const first = freshWake(state);
 assert.deepEqual(first.wake.issued, []);
 assert.equal(first.wake.stopped, "EXAMINE_BOUND");
 assert.equal(first.wake.examined, 2);
 // The residual is explicit: while the attested prefix exceeds the examine
 // budget, the same prefix is re-examined in every fresh process. A durable
 // skip (SQL-backed, owner-installed) is the fix; see the S199 audit.
 const second = freshWake({...first.state, examineLimit: 2, issueLimit: 2});
 assert.equal(second.wake.stopped, "EXAMINE_BOUND");
 assert.deepEqual(second.wake.issued, []);
});

test("the page bound is reported and stops the walk", async () => {
 const out = await runWake(clone({days, verified: ["a1", "a2", "a3"]}), {pageLimit: 1});
 assert.deepEqual(out.issued, []);
 assert.equal(out.walk.stopped, "PAGE_BOUND");
 assert.equal(out.walk.pages, 1);
});

test("a first-page failure that does not advance rotation is rethrown", async () => {
 const input = {
  async readReviewedEntries() { throw Error("UV022_SIGNED_DAY_LATER_ROSTER_UNAVAILABLE_OR_TOO_LARGE"); },
  selectionSummary() { return null; }
 };
 await assert.rejects(
  walkLaterPreInputPages({input, signal: {aborted: false}, issueLimit: 96, examineLimit: 384, maxPages: 24, processPage: async () => ({issued: 0, stop: false})}),
  /LATER_ROSTER_UNAVAILABLE/
 );
});

test("an abort stops the walk before any read", async () => {
 let reads = 0;
 const input = {
  async readReviewedEntries() { reads++; return []; },
  selectionSummary() { return null; }
 };
 const walk = await walkLaterPreInputPages({input, signal: {aborted: true}, issueLimit: 96, examineLimit: 384, maxPages: 24, processPage: async () => ({issued: 0, stop: false})});
 assert.equal(walk.stopped, "ABORTED");
 assert.equal(walk.pages, 0);
 assert.equal(reads, 0);
});

test("a soft deadline ends the wake cleanly with the wires already issued, not a hold", async () => {
 // Each read takes 20 ms and the soft budget ends in 10 ms, so the first page
 // completes and the walk stops before the second.
 const out = await runWake(clone({days, verified: [], delayMs: 20}), {softDeadlineMs: Date.now() + 10});
 assert.equal(out.walk.stopped, "SOFT_DEADLINE");
 assert.equal(out.walk.pages, 1);
 assert.deepEqual(out.issued, ["a1", "a2", "a3"]);
});

test("walk bounds are the reviewed constants", () => {
 assert.deepEqual({...DETACHED_PRE_WALK}, {pageLimit: 24, examineLimit: 384, softBudgetMs: 150000});
});

test("G14/G16: partial final shard never certifies complete coverage", async()=>{
 const input={
  async readReviewedEntries(){return [{packetSha256:"a"},{packetSha256:"b"}]},
  selectionSummary(){return {status:"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO",runDayIndex:1,shardIndex:1,activeDays:1,deferredShards:0,deferredMembers:1}}
 };
 const result=await walkLaterPreInputPages({input,signal:{aborted:false},issueLimit:2,examineLimit:2,maxPages:24,processPage:async()=>({issued:0})});
 assert.equal(result.stopped,"EXAMINE_BOUND");assert.equal(result.coverageComplete,false);assert.equal(result.visitedShards,0);
});
test("G14/G16: empty first day cannot veto a later independently valid day", async()=>{
 let n=0;const input={
  async readReviewedEntries(){return ++n===1?[]:[{packetSha256:"peer"}]},
  selectionSummary(){return {status:"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO",runDayIndex:n,shardIndex:n===1?null:1,activeDays:2,deferredShards:0,deferredMembers:0}}
 };
 const result=await walkLaterPreInputPages({input,signal:{aborted:false},issueLimit:96,examineLimit:384,maxPages:24,processPage:async e=>({issued:e.length})});
 assert.equal(result.pages,2);assert.equal(result.issued,1);assert.equal(result.coverageComplete,true);
});
test("G14/G16: roster omissions and conflicts remain incomplete despite valid peers",async()=>{
 for(const key of ["heldShards","conflictingMembers","rejected","deferredDays"]){
  const input={async readReviewedEntries(){return [{packetSha256:"peer"}]},selectionSummary(){return {status:"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO",runDayIndex:1,shardIndex:1,activeDays:1,deferredShards:0,deferredMembers:0,[key]:1}}};
  const result=await walkLaterPreInputPages({input,signal:{aborted:false},issueLimit:96,examineLimit:384,maxPages:24,processPage:async e=>({issued:e.length})});
  assert.equal(result.issued,1);assert.equal(result.stopped,"COVERED_INCOMPLETE");assert.equal(result.coverageComplete,false);
 }
});
test("G14/G16: two authenticated empty days complete without false hold",async()=>{
 let n=0;const input={async readReviewedEntries(){n++;return []},selectionSummary(){return {status:"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO",runDayIndex:n,shardIndex:null,activeDays:2,deferredShards:0}}};
 const r=await walkLaterPreInputPages({input,signal:{aborted:false},issueLimit:96,examineLimit:384,maxPages:24,processPage:async()=>({issued:0})});
 assert.equal(r.pages,2);assert.equal(r.coverageComplete,true);
});
test("G14/G17: overlap fence stays held through async completion and rejection",async()=>{
 let release;const run=createDetachedPreSweepFence(()=>new Promise(resolve=>{release=resolve}));
 const first=run();await assert.rejects(run(),/DETACHED_PRE_SWEEP_OVERLAP/);release(7);assert.equal(await first,7);
 const second=run();release(8);assert.equal(await second,8);
 let calls=0;const failure=createDetachedPreSweepFence(async()=>{if(++calls===1)throw Error("fixture");return 9});
 await assert.rejects(failure(),/fixture/);assert.equal(await failure(),9);
});
