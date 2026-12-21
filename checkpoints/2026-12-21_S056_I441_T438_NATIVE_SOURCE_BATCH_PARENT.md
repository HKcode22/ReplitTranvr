# UV022 Phase 6B — S056 / I441 / T438, bounded branch-native SOURCE dispatch

**Date:** December 21, 2026 Pacific. **Branch exclusively:** `phase6b/uv022-clean-restart`. Reuse original signed scope, current reviewed Phase 5B/6B admission and existing source opportunity ledger. Stage A engineering candidate, **not** production or paid GO.

## Original deployment gap addressed
The protected branch's I438 single-due SOURCE child could select an original but needed a separate manual GitHub workflow dispatch per original. Existing 10-minute external relay targets `main` and does **not** currently dispatch UV022 clean branch. This means the previous one-child implementation was not a production automatic SOURCE chain. Additional copies of paid source schedulers, direct HTTP GET loops, new database roles or a replacement calendar were unnecessary.

## Implementation
**I441** creates one bounded **zero-provider parent** under the already registered `.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml` path, `inputs.confirm=UV022_DISPATCH_UP_TO_FOUR_SIGNED_SOURCE_NO_PROVIDER`. New `scripts/uv022-branch-source-batch.mjs` uses current existing `SOURCE_WRITE` restricted credential to execute **only read-only** `readProductionDueSourceCandidates` with exact manifest/release/rights/provider contract, original signed public trust, owned code/first-run pin, existing budget/STOP/rights/process arm and code-reviewed source limits. It authenticates the existing role/ACL/TLS before any GitHub child, then verifies maximum 96 original due query metadata with the already tested I438 duplicate/replay integrity predicate. It chooses by hard dispatch deadline, caps to **four distinct signed digests**, and closes the PG actor pools before dispatch. Parent has no provider API credential, cannot reserve or acquire an original and is not an additional workflow/scheduler. The exact signed one-GET child still independently admits each selected original and retains its live SQL STOP, budget, review window, atomic physical one-use reservation, provider HTTP custody, rights and retention.

A final authenticated GitHub branch SHA GET must equal the current reviewed executable before a POST. The only POSTs use the existing protected one-original `workflow_dispatch` with `ref=phase6b/uv022-clean-restart`, `confirm=UV022_ONE_SIGNED_SOURCE_<64hex>` and bounded child count <=4. Exact acknowledged 200/run-id is **dispatch evidence only**; missing 200, HTTP204, timeout or malformed ACK is UNKNOWN_NO_REPLAY, never an automatic retry or a claim the provider returned an original. Zero due is an ordinary no-GET idle. The parent GitHub token is step-local and used only for the existing same-repo Actions dispatch; it has `actions:write` on that job, no provider secret. There is no new cron or remote controller.

## Tests
**T438** covers exact host/branch/SHA/first attempt/rights/budget/STOP/role eligibility and forbidden provider credentials, due deadline sorting/four cap, malformed and duplicate physical digests, zero due, GitHub branch identity drift before any dispatch, exactly one attempted child per digest, mixed ACK/unknown/no replay, offline CLI refusal and workflow absence of schedule/provider. Original T425/T435 exact one-original guards remain in place.

## Next stages (not conflated)
- **Stage A:** finish exact-head CI (Node, disposable PG16, authentic SQL contracts, complete-main compatibility), resolve actual failures; implement remaining separate T−6 PRE and detached POST native execution.
- **Stage B:** connect the **already existing external relay** to the clean-branch current reviewed SOURCE/PREPARE/PRE/POST targets without modifying main/pilot, duplication of live paid schedulers or self-signing a policy; verify protected actor/rights/budget/current signed windows and STOP/retention at their actual operational boundaries. Existing external relay currently only targets main, so this work is **not yet deployed** and no authorized paid calls were made.
- **Stage C only after real deployment:** prospective source coverage, 16 authentic feature slots, physical gate-out labels, Packet B yields, eligible Phase7 datasets, retention deletion/longitudinal cadence. These are not pre-launch software gates.

## Related
Reuse C006/C007, existing F003/F048, S053. No new F/W/H. Related [native single-due SOURCE checkpoint](2026-12-21_0110_PST_S053_I438_T435_NATIVE_DUE_SOURCE_SELECTION.md) and [native PREPARE checkpoint](2026-12-21_S055_I440_T437_NATIVE_BRANCH_PREPARE_OWNER.md). CI link and exact HEAD to be recorded from run results; no claim of a green successor before the jobs finish.

## Exact-head run evidence and fail-closed result correction
Original four-job hosted verification for this source-batch implementation: [GitHub Actions #50772966253](https://github.com/HKcode22/ReplitTranvr/actions/runs/50772966253), triggered at `0081c076a2bd03ad979e82e9adb2fb2d43cd085b`. Node and disposable PG16 were observed green, remaining authentic SQL and complete-main were still running when logged. This is a *precursor*, not proof of the final successor SHA.

During review, I441/T438 additionally tightened `sourceBatchExitCode` so even the expected success status must have **exactly consistent selected/acknowledged/unknown child counts, zero provider/DB writes and explicit no-GO**, rather than returning 0 for a bare success label. Zero-work idle is green only with all counters zero. Ambiguous ACK, missing telemetry, invented paid GO or unexpected provider/write counts remain red. T438 regression extends the negative cases.

The updated executable must pass another exact-head four-job run. No production actor/relay cutover or paid requests have occurred under either commit.
