# I419/T416 — independent bounded PREPARE after a restricted roster-read exception

December 19, 2026 Pacific. Branch `phase6b/uv022-clean-restart`; parent `156a1bd7bd435a1170d91ad051a1f230d41d4e79`.

## Actual engineering

The selected-day read-only exception path recorded the unavailable day for PRE execution but not for PREPARE enrollment. Consequently the bounded enrollment wrapper received no observed page, broke before the independently eligible next day, and could repeat that outcome on every fresh scheduled invocation.

I419 shares the already existing day-local failure disposition across both purposes. If a day has been selected, preserve its hold and explicit nullable shard identity. A shared clock failure before day selection remains unscoped and stops the wake. The four-read bound, signed packet authentication, original cutoff, STOP, role separation and no-replay safeguards remain unchanged.

T416 injects a thrown restricted roster-read exception for the first active day, requires the next independent signed day to produce two authenticated entries, preserves the unavailable-day hold, refuses changed packet bytes and scope, and requires no invented selected shard.

Files: `server/collection/signed-day.mjs`, `tests/signed-day.test.mjs`, four canonical TIERS registers and manifest pins. F026/F048, C001/C002, W219/H219, S019/S044. No new scheduler, provider, schema, role or production mutation.

## Verification

Predecessor [I418 CI #50581992021](https://github.com/HKcode22/ReplitTranvr/actions/runs/50581992021) was running during implementation. No local full-suite execution is available in this editing session. Successor exact-head CI must verify this repair. Do not cancel the preceding required run or claim its result as successor evidence.

## Exact-head CI failure and compatibility correction

[Run 50582296820](https://github.com/HKcode22/ReplitTranvr/actions/runs/50582296820), regression job 156077919285: 957 passed, 1 failed, 5 skipped. The new bounded PREPARE test passed; the existing single-page retry-before-rotation regression failed because the initial implementation changed both reader contracts. Keep that existing test unchanged, and scope isolation to the internal bounded multi-day owner. PRE execution retains its prior independent rotation behavior. No changed scientific policy or live action. Full corrected CI required; the previous batch is not cancelled.
