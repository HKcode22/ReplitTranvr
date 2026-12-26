// S197: the protected detached PRE attestation must reach every signed member
// of a shard. An 8-slot page starved: the roster is cutoff-ordered, each wake
// is a fresh process whose cursors restart, and already-attested members keep
// the first slots until they expire. These tests use the exact later-PRE reader
// with an injected roster, so they run without a database.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {createLaterPreInputForVerification} from "../server/collection/signed-day.mjs";

const successStatus = "SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const now = Date.now();

// Twelve members in one shard, already in cutoff order as the signed reader
// returns them (readProductionSignedLaterPreRoster sorts ready members by cutoff).
const members = Array.from({length: 12}, (_, i) => {
 const bytes = Buffer.from(`member-${String(i).padStart(2, "0")}`);
 return {bytes, packetSha256: hash(bytes), notAfter: now + 3600000 + i * 60000};
});

const roster = async () => ({
 status: successStatus, runDayIndex: 1, shardIndex: 1, selected: members.length,
 rejected: 0, heldShards: 0, deferredShards: 0, conflictingMembers: 0, elapsedOrExpired: 0,
 observedDbClockUtc: new Date().toISOString(),
 privateEntries: members.map((m) => ({bytes: Buffer.from(m.bytes), packetSha256: m.packetSha256, notAfter: m.notAfter}))
});

const config = {
 pool: {},
 scope: {approvedCodeSha: "c".repeat(40), manifestSha256: "a".repeat(64), rightsSha256: "b".repeat(64)},
 selectionPurpose: "PRE_EXECUTION"
};
const signal = {aborted: false};

// One fresh reader per wake, as the protected job creates one per process.
const wake = async (limit) => {
 const input = createLaterPreInputForVerification(config, null, roster);
 return (await input.readReviewedEntries({limit, signal})).map((e) => e.packetSha256);
};

test("an 8-slot page returns the same first cutoff-ordered members of a shard on every fresh reader", async () => {
 const first = await wake(8);
 const second = await wake(8);
 assert.deepEqual(first, members.slice(0, 8).map((m) => m.packetSha256));
 // The reader has no attestation state, so the same eight come back and the rest are never reached.
 assert.deepEqual(second, first);
 for (const m of members.slice(8)) assert.ok(!second.includes(m.packetSha256));
});

test("a full-shard page reaches every signed member in a single wake", async () => {
 const all = await wake(96);
 assert.deepEqual(all, members.map((m) => m.packetSha256));
});

test("a full-shard page still returns the later members when the earliest are already attested", async () => {
 // Members 0-7 are attested and still in the roster until their cutoff. A
 // full-shard page keeps members 8-11 visible in the same wake.
 const page = await wake(96);
 for (const m of members.slice(8)) assert.ok(page.includes(m.packetSha256));
});

test("the protected attestation job requests a full signed shard, not an 8-slot page", () => {
 const script = readFileSync(new URL("../scripts/uv022-pre-attest-execution.mjs", import.meta.url), "utf8");
 const match = script.match(/P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64",limit=(\d+),/);
 assert.ok(match, "attestation page limit is declared");
 assert.equal(Number(match[1]), 96);
});

test("the handoff byte bound admits a full 96-member batch of maximum-size wires", () => {
 const script = readFileSync(new URL("../scripts/uv022-pre-attest-execution.mjs", import.meta.url), "utf8");
 const max = Number(script.match(/limit=96,max=(\d+);/)?.[1]);
 // Association verifier bound: payload <= 16000 bytes, base64 = 21336 chars; signature 64 bytes.
 // The 4096-byte metadata allowance per member is deliberately generous.
 const perWire = Math.ceil((16000 * 4) / 3) + 88 + 4096;
 assert.ok(Number.isSafeInteger(max));
 assert.ok(max >= 96 * perWire, `handoff bound ${max} < ${96 * perWire}`);
});
