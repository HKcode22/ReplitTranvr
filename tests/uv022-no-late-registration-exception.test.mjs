import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import * as gate from "../server/lib/disruption/phase6Day1LateRegistrationScope_v39.mjs";

// Branch tree only: the complete-main overlay keeps main's own gate file.
const OVERLAY = existsSync(new URL("../server/lib/disruption/adbCollectionController_v3.ts", import.meta.url));

// main's one-off late registration was tied to one past cycle's dates.
test("no late-registration scope can be issued or accepted", { skip: OVERLAY && "complete-main overlay" }, () => {
  for (const scope of [undefined, null, {}, { runDayIndex: 1 }]) assert.equal(gate.isVerifiedP6Day1LateScope(scope), false);
  for (const issue of [gate.verifyP6Day1LateRegistrationScope, gate.verifyP6Day1CommittedLateScope, gate.readVerifiedP6Day1Projection]) {
    assert.throws(() => issue({}), /LATE_REGISTRATION_EXCEPTION_NOT_CARRIED/);
  }
});
