import test from "node:test";
import assert from "node:assert/strict";
import * as gate from "../server/lib/disruption/phase6Day1LateRegistrationScope_v39.mjs";

// main's one-off late registration was tied to one past cycle's dates.
test("no late-registration scope can be issued or accepted", () => {
  for (const scope of [undefined, null, {}, { runDayIndex: 1 }]) assert.equal(gate.isVerifiedP6Day1LateScope(scope), false);
  for (const issue of [gate.verifyP6Day1LateRegistrationScope, gate.verifyP6Day1CommittedLateScope, gate.readVerifiedP6Day1Projection]) {
    assert.throws(() => issue({}), /LATE_REGISTRATION_EXCEPTION_NOT_CARRIED/);
  }
});
