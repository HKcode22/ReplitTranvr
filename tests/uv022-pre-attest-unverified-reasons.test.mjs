// S196: detached PRE attestation must say why a member was not issued.
// Unverified members reconcile exactly to one closed, non-secret reason,
// survive the protected issuer-to-publisher handoff, and fail closed when
// the counts do not add up. Pure and source-level checks run locally; the
// authentic PostgreSQL reader contract is exercised by the PG16 CI job.
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 detachedPreNotIssuedReasons,detachedPreSweepUnverifiedReasons,detachedPreUnverifiedReasons,
 reconcileDetachedPreUnverifiedStages,DETACHED_PRE_NOT_ISSUED
} from "../server/collection/pre-attestation-reasons.mjs";
import {makePreAttestationHandoff,parsePreAttestationHandoff} from "../scripts/uv022-pre-attest-execution.mjs";

const code="b".repeat(40);
const src=(rel)=>readFileSync(new URL(rel,import.meta.url),"utf8");

test("reason vocabulary is closed, unique and secret-free", () => {
 assert.equal(new Set(detachedPreUnverifiedReasons).size, detachedPreUnverifiedReasons.length);
 assert.ok(Object.isFrozen(detachedPreUnverifiedReasons));
 for (const reason of detachedPreUnverifiedReasons) assert.match(reason, /^[A-Z][A-Z0-9_]{2,63}$/);
 assert.ok(detachedPreNotIssuedReasons.includes("OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH"));
 assert.ok(detachedPreSweepUnverifiedReasons.includes("NOT_EVALUATED"));
 assert.equal(DETACHED_PRE_NOT_ISSUED, "DETACHED_PRE_ATTESTATION_NOT_ISSUED");
 // The review tick admits at most 16 stage keys; keep headroom under that bound.
 assert.ok(detachedPreUnverifiedReasons.length <= 16);
});

test("every reader refusal is a reason-coded object, never a bare null", () => {
 const reader = src("../server/collection/pre-attestation.mjs");
 assert.doesNotMatch(reader, /return null/);
 const used = [...reader.matchAll(/notIssued\("([A-Z0-9_]+)"\)/g)].map((m) => m[1]);
 assert.ok(used.length >= 10, "expected the full set of reader refusal paths");
 for (const reason of new Set(used)) assert.ok(detachedPreNotIssuedReasons.includes(reason), reason);
});

test("sweep tallies only closed reasons and reconciles NOT_EVALUATED", () => {
 const sweep = src("../server/collection/signed-day.mjs");
 const tallied = [...sweep.matchAll(/tally\("([A-Z0-9_]+)"\)/g)].map((m) => m[1]);
 for (const reason of new Set(tallied)) assert.ok(detachedPreUnverifiedReasons.includes(reason), reason);
 assert.match(sweep, /stages\.NOT_EVALUATED=/);
 assert.match(sweep, /reconcileDetachedPreUnverifiedStages\(stages,out\.unverified\)/);
});

test("stage reconciliation is exact, closed and legacy-compatible", () => {
 assert.equal(reconcileDetachedPreUnverifiedStages(undefined, 5), undefined);
 assert.deepEqual({...reconcileDetachedPreUnverifiedStages({}, 0)}, {});
 assert.deepEqual({...reconcileDetachedPreUnverifiedStages({NOT_EVALUATED: 0, NO_COMMITTED_SCOPED_ROW: 2}, 2)}, {NO_COMMITTED_SCOPED_ROW: 2});
 assert.ok(Object.isFrozen(reconcileDetachedPreUnverifiedStages({ISSUER_REJECTED: 1}, 1)));
 // Mismatched totals, unknown keys, bad counts and non-plain containers fail closed.
 assert.throws(() => reconcileDetachedPreUnverifiedStages({NO_COMMITTED_SCOPED_ROW: 1}, 2), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => reconcileDetachedPreUnverifiedStages({MADE_UP: 1}, 1), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => reconcileDetachedPreUnverifiedStages({ISSUER_REJECTED: -1, NOT_EVALUATED: 1}, 0), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => reconcileDetachedPreUnverifiedStages({ISSUER_REJECTED: 1.5}, 1), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => reconcileDetachedPreUnverifiedStages(["ISSUER_REJECTED"], 1), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => reconcileDetachedPreUnverifiedStages(null, 0), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => reconcileDetachedPreUnverifiedStages({}, -1), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => reconcileDetachedPreUnverifiedStages(Object.assign(Object.create({inherited: 1}), {ISSUER_REJECTED: 1}), 1), /UV022_PRE_ATTEST_STAGES/);
});

const receipt = (overrides) =>
 Object.defineProperty({
  status: "DETACHED_PRE_ATTESTATION_BATCH_NO_GO", selected: 3, issued: 0, alreadyVerified: 0, unverified: 3,
  providerCalls: 0, databaseWrites: 0, physicalGateOutVerified: false, coverageComplete: true, heldShards: 0, ...overrides
 }, "privateWires", {value: [], enumerable: false});

test("S196 member-level reasons survive the protected handoff exactly", () => {
 const e = {GITHUB_RUN_ID: "51600000001", UV022_POST_ASSOCIATION_POLICY_SHA256: "9".repeat(64)};
 const t = {manifestSha256: "a".repeat(64), rightsSha256: "b".repeat(64)};
 const stages = {OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH: 2, NO_COMMITTED_SCOPED_ROW: 1};
 const parsed = parsePreAttestationHandoff(makePreAttestationHandoff(e, code, t, receipt({unverifiedStages: stages})), e, code, t);
 assert.equal(parsed.unverified, 3);
 assert.deepEqual({...parsed.unverifiedStages}, stages);
 // A legacy receipt without stage counts still parses, with no stage field.
 const legacy = parsePreAttestationHandoff(makePreAttestationHandoff(e, code, t, receipt({})), e, code, t);
 assert.equal(legacy.unverifiedStages, undefined);
 // Counts that do not reconcile, or an unknown reason, are never written.
 assert.throws(() => makePreAttestationHandoff(e, code, t, receipt({unverifiedStages: {NO_COMMITTED_SCOPED_ROW: 2}})), /UV022_PRE_ATTEST_STAGES/);
 assert.throws(() => makePreAttestationHandoff(e, code, t, receipt({unverifiedStages: {MADE_UP_REASON: 3}})), /UV022_PRE_ATTEST_STAGES/);
});

test("handoff rejects an unknown batch key, so stage counts cannot smuggle data", () => {
 const e = {GITHUB_RUN_ID: "51600000001", UV022_POST_ASSOCIATION_POLICY_SHA256: "9".repeat(64)};
 const t = {manifestSha256: "a".repeat(64), rightsSha256: "b".repeat(64)};
 const bytes = makePreAttestationHandoff(e, code, t, receipt({unverifiedStages: {NO_COMMITTED_SCOPED_ROW: 3}}));
 const tampered = JSON.parse(bytes.toString("utf8"));
 tampered.batch.extraNonSecretLooking = "x";
 assert.throws(() => parsePreAttestationHandoff(Buffer.from(JSON.stringify(tampered)), e, code, t), /HANDOFF_SCOPE/);
});
