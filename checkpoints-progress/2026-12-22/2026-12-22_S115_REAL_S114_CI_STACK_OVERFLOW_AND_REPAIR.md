# S115 — actual new automation CI failure, repaired exact call stack

**Date:** 2026-12-22 Pacific / 2026-12-23 UTC. Only `phase6b/uv022-clean-restart` was changed. No main, pilot, Cron, production PostgreSQL, provider, actor approval, rights or STOP mutation.

## Real test incident from new S114 code

The owner-required isolated UV022 CI `uv022-offline.yml` was **actually triggered on S114 new code SHA `19d3412033da80bcef57eeb8488169f32bc63148`**, [run **51281800355**](https://github.com/HKcode22/ReplitTranvr/actions/runs/51281800355), **regression job 158411030113 FAILED**. Logs show exactly two new S114 persistent-primary test failures: `S114 armed primary refuses missing durable ledger BEFORE reading plans or GitHub dispatch` and `S114 exact private 0700 ledger is recognized and insecure 0750 is refused`. Both failed with **`RangeError: Maximum call stack size exceeded`** in the new `verifyDurableIntentDirectory` at source line 62. **Root cause:** source patch accidentally replaced the validator’s own SQL-independent directory check with `verifyDurableIntentDirectory(directory)`, resulting in immediate recursion. This is real introduced software regression, **not** failure of old signed SOURCE/PRE/roles or existing non-UV022 main tests. At observation, the remaining PG16 jobs were still running, so do not invent their conclusion.

## Actual repair and permanent negative guard

1. Edited **`scripts/uv022-primary-cycle-intent-scheduler.mjs`** directly on the canonical clean branch; `verifyDurableIntentDirectory` now actually calls `lstatSync(directory)`, verifies directory, non-symlink, proper ownership, no group/world access (`0700`), `realpathSync(directory)` equality, and returns only after genuine validation. The original `claimDurableWakeSlot` retains the same strict validation and physically keyed `wx`/fsync attempt marker.
2. Added an explicit **S115 recursion regression test** in `tests/uv022-primary-durable-intent.test.mjs` checking the exact function body contains `lstatSync` and `realpathSync` and does not directly recursively call itself. Existing explicit runtime fail-fast tests already reproduce the exact problem, ensuring recurrence would fail CI.
3. Existing G06 prior exact-head four-job `#51280244270` at S113 SHA `f1c79c8111470b1568a416de5aff0585ea62e703` **remains historically CLOSED CL-003**. New S114/S115 executables must pass a NEW exact-head 4/4 at G12. No signed or protected startup is asserted, G08 remains OPEN.

## Remaining next action

After dated checkpoint and canonical handoff updates are committed, issue **one** new `.github/uv022-run-batch.trigger` push on `phase6b/uv022-clean-restart`. Confirm all four hosted jobs successful for that final SHA. Only then use the already authored owner-safe protected manual-only UV022 probe and legal no-provider expiry helper. Do not re-enable original main paid fanout to make a green test. Single living [G01–G13 ledger](../../CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md) still has **G02/G03/G06 CLOSED**, **ten OPEN**, with the original Cycle1 science unchanged.

**This is an immutable engineering regression checkpoint. Do not edit past checkpoints, flip G06 back to OPEN or call CI green without actual job IDs.**
