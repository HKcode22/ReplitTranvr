// S200: one protected PRE attestation wake, run as a fresh process by
// tests/uv022-pre-attest-issue-bound.test.mjs. It runs the same shared sweep
// sequence as the production sweep (walk, settlement, accounting) over the fake
// later-PRE reader. The state file stands in for the database: signed shards,
// members attested by earlier wakes (published), and members that can never be issued.
import {readFileSync, writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {walkDetachedPreAttestationSweep, makeDetachedPreTally} from "../server/collection/signed-day.mjs";
import {fakeLaterReader} from "./uv022-pre-attest-walk-wake.mjs";

// One wake. onRead(entry, ctx) lets a test change the soft deadline at an exact
// member, so the test does not depend on timing.
export async function runSweepWake(state, {limit = 96, softDeadlineMs = Infinity, onRead} = {}) {
 const input = fakeLaterReader(state);
 const signal = {aborted: false};
 const attested = new Set(state.verified ?? []);
 const unissuable = new Set(state.unissuable ?? []);
 const out = {status: "DETACHED_PRE_ATTESTATION_BATCH_NO_GO", selected: 0, issued: 0, unverified: 0, alreadyVerified: 0, providerCalls: 0, databaseWrites: 0, physicalGateOutVerified: false};
 const wires = [], stages = {};
 const ctx = {
  out, wires, tally: makeDetachedPreTally(out, stages), limit, signal, softDeadlineMs,
  assertCommissioned: async () => true,
  read: async (entry) => {
   if (onRead) onRead(entry, ctx);
   const p = entry.packetSha256;
   if (attested.has(p)) return {status: "DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED"};
   if (unissuable.has(p)) return {status: "DETACHED_PRE_ATTESTATION_NOT_ISSUED", reason: "MEMBER_EXCEPTION"};
   return {status: "ISSUABLE", packetSha256: p};
  },
  issue: (e) => ({
   issued: 1,
   privateReference: {reference: "ref-" + e.packetSha256, runDayIndex: 1},
   privateMember: {packetSha256: e.packetSha256},
   privateWire: {payloadBase64: "p-" + e.packetSha256, signatureBase64: "s-" + e.packetSha256}
  })
 };
 const result = await walkDetachedPreAttestationSweep({input, signal, limit, softDeadlineMs, ctx, out, wires, stages});
 return {result, walk: result.walk, issued: wires.map((w) => w.member.packetSha256)};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
 const file = process.argv[2];
 const state = JSON.parse(readFileSync(file, "utf8"));
 const {result, walk, issued} = await runSweepWake(state, {limit: state.limit ?? 96});
 // A published batch becomes attested. The next fresh process must not reissue it.
 state.verified = [...(state.verified ?? []), ...issued];
 writeFileSync(file, JSON.stringify(state));
 process.stdout.write(JSON.stringify({status: result.status, issued, selected: result.selected, unverified: result.unverified, walkStopped: walk.stopped, pages: walk.pages}));
}
