import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import * as gate from "../server/lib/disruption/phase6Day1LateRegistrationScope_v39.mjs";

// main's one-off late registration is carried unchanged but is tied to one past
// cycle's first day. These prove it cannot be used by any later cycle.
const hex = (x) => createHash("sha256").update(x).digest("hex");
const attempt = (observedDbUtc, calendarStart) => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const fingerprint = hex(publicKey.export({ type: "spki", format: "der" }));
  const same = { originalDayPlanSha256: "1".repeat(64), manifestSha256: "2".repeat(64), calendarSha256: "3".repeat(64),
    configSha256: "4".repeat(64), frameSha256: "5".repeat(64), reviewedCodeSha: "6".repeat(40) };
  const policyBytes = Buffer.from(JSON.stringify({ schema: "v39.phase6.day1-late-registration-policy.v1", runDayIndex: 1,
    incidentRunId: 45293307564, ...same, reviewerFingerprintSha256: fingerprint, allowLateFixedPairRegistration: true,
    allowPaidDispatch: false, allowBackdating: false, missingnessClass: "HONESTLY_UNOBSERVED_NOT_BACKFILLED",
    validFromUtc: observedDbUtc, validUntilUtc: new Date(Date.parse(observedDbUtc) + 60000).toISOString() }));
  return () => gate.verifyP6Day1LateRegistrationScope({ policyBytes,
    signatureBase64: sign(null, policyBytes, privateKey).toString("base64"),
    reviewerPublicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
    pins: { ...same, policySha256: hex(policyBytes), reviewerFingerprintSha256: fingerprint }, observedDbUtc,
    calendarDay: { runDayIndex: 1, scheduledStartUtc: calendarStart, drawType: "NEW_TEMPLATE" } });
};

test("a properly signed late-registration policy is refused for any later clock", () => {
  assert.throws(attempt("2027-01-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z"), /INCIDENT_WINDOW/);
});
test("and for any later calendar day, whatever clock is claimed", () => {
  assert.throws(attempt("2026-11-24T12:00:00.000Z", "2027-01-01T00:00:00.000Z"), /CALENDAR_OR_PAIR/);
});
test("no scope is accepted unless that verification issued it", () => {
  for (const scope of [undefined, null, {}, { runDayIndex: 1 }]) assert.equal(gate.isVerifiedP6Day1LateScope(scope), false);
});
