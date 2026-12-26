// S199: one protected attestation wake, run as a fresh process by
// tests/uv022-pre-attest-walk.test.mjs. The database is a JSON state file: the
// signed shards, the members already attested, the members that can never be
// issued, and shards whose roster read fails once. The fake reader mirrors the
// later-PRE reader's contract: its rotation cursor is process memory and starts
// empty in every process, as in production.
import {readFileSync, writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {walkLaterPreInputPages} from "../server/collection/detached-pre-walk.mjs";

export function fakeLaterReader(state) {
 const days = state.days;
 let previousDay, last = null;
 const previousShards = new Map();
 return {
  async readReviewedEntries({limit, signal}) {
   if (signal.aborted) {
    last = {status: "LATER_SELECTION_STOPPED", activeDays: days.length};
    return [];
   }
   if (state.delayMs) await new Promise((resolve) => setTimeout(resolve, state.delayMs));
   const prior = days.findIndex((x) => x.day === previousDay);
   const dayRow = days[(prior + 1) % days.length];
   const eligible = [...dayRow.shards].sort((a, b) => a.deadline - b.deadline || a.shardIndex - b.shardIndex);
   const previous = eligible.findIndex((x) => x.shardIndex === previousShards.get(dayRow.day));
   const chosen = eligible[(previous + 1) % eligible.length];
   const failing = (state.failOnce ?? []).findIndex((f) => f.day === dayRow.day && f.shardIndex === chosen.shardIndex);
   previousDay = dayRow.day;
   previousShards.set(dayRow.day, chosen.shardIndex);
   if (failing >= 0) {
    // Real reader: the roster read fails after the selected shard is recorded.
    const [fault] = state.failOnce.splice(failing, 1);
    if (fault.kind === "held-empty") {
     // Real reader: a selected shard with no selectable member, after rotation.
     last = {status: "SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO", runDayIndex: dayRow.day, shardIndex: chosen.shardIndex, heldShards: 1, deferredShards: eligible.length - 1, selected: 0, activeDays: days.length};
     throw Error("UV022_SIGNED_DAY_LATER_ROSTER_HELD");
    }
    last = {status: "LATER_DAY_READ_UNAVAILABLE", runDayIndex: dayRow.day, shardIndex: chosen.shardIndex, heldShards: 1, activeDays: days.length, heldDomains: ["LATER_DAY"]};
    throw Error("UV022_SIGNED_DAY_LATER_ROSTER_UNAVAILABLE_OR_TOO_LARGE");
   }
   last = {status: "SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO", runDayIndex: dayRow.day, shardIndex: chosen.shardIndex, activeDays: days.length, deferredShards: eligible.length - 1, selected: Math.min(chosen.members.length, limit), deferredMembers: Math.max(0,chosen.members.length-limit)};
   return chosen.members.slice(0, limit).map((packetSha256) => ({packetSha256, bytes: Buffer.from(packetSha256)}));
  },
  selectionSummary() {
   return last;
  }
 };
}

// One wake. Verified members are skipped (ALREADY_VERIFIED); unissuable members
// are tallied as unverified; the rest are issued. Returns what the wake issued
// and the attested set a successful publish would leave behind.
export async function runWake(state, {examineLimit = 384, pageLimit = 24, issueLimit = 96, softDeadlineMs = Infinity} = {}) {
 const input = fakeLaterReader(state);
 const attested = new Set(state.verified ?? []);
 const unissuable = new Set(state.unissuable ?? []);
 const issuedNow = [];
 const signal = {aborted: false};
 const walk = await walkLaterPreInputPages({
  input, signal, issueLimit, examineLimit, maxPages: pageLimit, softDeadlineMs,
  processPage: async (entries) => {
   let issued = 0;
   for (const e of entries) {
    if (attested.has(e.packetSha256) || unissuable.has(e.packetSha256)) continue;
    issuedNow.push(e.packetSha256);
    attested.add(e.packetSha256);
    issued++;
   }
   return {issued, stop: false};
  }
 });
 return {walk, issued: issuedNow, verifiedAfter: [...attested]};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
 const file = process.argv[2];
 const state = JSON.parse(readFileSync(file, "utf8"));
 const out = await runWake(state, {examineLimit: state.examineLimit ?? 384, pageLimit: state.pageLimit ?? 24, issueLimit: state.issueLimit ?? 96});
 state.verified = out.verifiedAfter;
 writeFileSync(file, JSON.stringify(state));
 process.stdout.write(JSON.stringify({issued: out.issued, stopped: out.walk.stopped, pages: out.walk.pages, heldReads: out.walk.heldReads, heldShards: out.walk.heldShards, coverageComplete: out.walk.coverageComplete, examined: out.walk.examined}));
}
