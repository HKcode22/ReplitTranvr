# Phase 6B automation and finite cycles — S109 clean release truth

## S109 — ACTUAL REGISTERED MANUAL-ONLY EXECUTION PATH ON THIS CLEAN BRANCH

The 31 genuine original Cycle 1 day-plan JSON files remain at `cycle-01/`, and nine real execution/expiry lanes are listed in [automation-lanes.json](automation-lanes.json), including the actual new registered manual-only workflow ID **418997269** and UV022-only offline CI ID **454313106**. The old protected workflow ID **417935834** has a native main schedule and MUST remain **disabled**.

The full exact protected workflow, all jobs, auth/rights/STOP checks and original role controls have been copied without any `schedule` trigger to `.github/workflows/phase6-private-transport-two-login-readonly-manual.yml` on the same canonical `phase6b/uv022-clean-restart` branch. Its registered identity is present on main only as a manual-only workflow; main's copy has no native schedule. All outbound UV022 primary/root/SOURCE_BATCH dispatches use only this manual registration and send a deliberately inert `approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL`, not a real main approval. The original code-host identity remains accepted for prior regression evidence but its workflow stays disabled. Both manual workflow and UV022-only offline CI are **not enabled yet**, so this is code ready for a protected nonpaid test, NOT a deployed daemon or paid original.

The owner shell helper `scripts/uv022-owner-enable-branch-only-offline-ci.sh` checks main lacks `uv022-offline.yml`, enables only its ID 454313106 and commits one explicit marker to initiate the four real offline jobs. After exact-head 4/4 success, `scripts/uv022-owner-enable-manual-protected-probe.sh` can enable **only** registered manual ID 418997269 and request a nonpaid branch probe. Never enable old shared ID 417935834 to wake `main`.

The actual Cron admin disable request #51261770028 was REJECTED: GitHub readback is `completed/failure`, no pending environment approvals. The previous Replit Shell displayed a wrong response-shape jq error **after** the rejection. Its corrected helper is `scripts/uv022-owner-reject-pending-cron-disable.sh`; no further rejection needed if that result is unchanged. Keep the original Cron service managed jobs as backup; independently verify their actual enabled/lease flags and target delivery. Main retention APPLY is disabled and UV022 has only observational retention, so legal independent primary/private due-only APPLY remains an unresolved P0.

Cycle 2 remains a **prospective unsigned candidate only**. Do not fabricate a second signed manifest, inherit Cycle 1 study scope, or launch C2 until independent reviewed original scientific and rights/budget, 31-day prospective day plans and distinct cycle ledger/retention identity are in place.

See [S109 immutable checkpoint](../../checkpoints-progress/2026-12-22/2026-12-22_2317_PST_S109_DIRECT_CLEAN_BRANCH_AUTOMATION_CI_RECOVERY.md). All ongoing UV022 engineering is committed **directly** on the clean branch; UV023 is only a genuine later release-failure successor, never a routine coding branch.



## S106 actual wiring and deployment prerequisites (latest)

The nine-lane primary/backup/Cycle 1/Cycle 2 code inventory is now maintained in [automation-lanes.json](automation-lanes.json). Run `npm run phase6b:automation:audit` to verify every referenced current executable exists and the full original Cycle 1 31-day bytes and split still match the immutable index. Run `npm run test:cycle-automation` for positive/negative tests. **Neither command starts a scheduler nor proves protected GitHub runtime/managed Cron is enabled.** The data are original reviewed plan bytes; original 11-field signed scientific trust and per-child signed due authorization remain separately necessary.

Retention is a real additional automation gap: the clean-branch primary retention entrypoint is currently **read-only inventory**; its `uv022-retention-runtime.mjs` requires the legacy main host identity. After disabling old main's primary FIDS expiry workflow, no proof of a substitute branch-owned independently guarded due-only APPLY job exists. Complete and verify one before calling Cron a functioning retention backup.

Cron remains the independent backup. **Never re-run S102's Cron-disable helper or approve relay Cron admin disable run #51261770028.** Even if managed Cron calls reach GitHub, recent skipped relay jobs are not verified target execution. Reject pending disable, prove managed Cron service jobs are enabled, then fix routing to the one intended UV022 target only under exact-SHA, rights/budget, one-use and STOP gates. Preserve pilot automation. Do not route to disabled main.

Cycle 2 **cannot start automatically at the end of Cycle 1** until a distinct approved/signed prospective calendar/manifest and its own run-day/epoch namespace, reviewed rights/budget and cutover are installed. `scripts/uv022-cycle2-proposal-preflight.mjs` is an unsigned structural preflight, not a new signing authority. See [S106 permanent checkpoint](../../checkpoints-progress/2026-12-22/2026-12-22_S106_FULL_CYCLE_WIRING_AND_CRON_BACKUP_RECOVERY.md).



The baseline `phase6b/uv022-clean-restart` is a **stripped engineering collector** (13 root entries, no `.replit` and no published primary daemon) and its protected GitHub workflow uses **`workflow_dispatch` only**. This is a real automation/infrastructure integration gap, not evidence that schedules never existed. See [S105 checkpoint](../../checkpoints-progress/2026-12-22/2026-12-22_2223_PST_S105_PRIMARY_CYCLE_CONTROLLER_AND_CYCLE2_PREFLIGHT.md).

## Cycle 1 — frozen first study, full original plans visible here

`cycle-01/phase6-source-day-01.json` through `-31.json`: 31 byte-identical reviewed original plan Git blobs from pinned historical main commit `7c17d960b1188ae5ef48dc0cb3021007d9402016`. `cycle-01/index.json` maps original Git SHA1 blob identities to 20 train / 5 validation / 6 test parent days. The 31 plan files describe **6,144 scheduled template opportunities**, *not 6,144 paid requests approved for execution*. Original signed trust and authenticated production database records remain sole legal/scientific admission, and no elapsed window may be replayed.

Run `npm run phase6b:cycle1:audit` for the actual file-integrity/chronology/horizon audit, or `npm run test:cycle-automation` for positive and negative offline unit cases.

## Primary automation: new STOP-default intent-only local controller

`scripts/uv022-primary-cycle-intent-scheduler.mjs` reads the immutable C1 schedule, computes nonpaid early/due wake moments and would issue `UV022_BRANCH_ONE_WAKE_NO_PROVIDER` to the existing protected GitHub workflow on the UV022 clean branch. Exact ref/SHA/token required, with no direct provider call, SQL access, paid permission or scientific signature. It has a bounded per-wake in-process duplicate fence and stops after C1, **without automatically rolling into C2**. Existing protected SOURCE/PREPARE/PRE child workers, original signed scope/STOP/budget/role/cutoff and DB one-use reservations remain the admission authority.

The primary is **not running**. It would require an existing reviewed long-lived Replit runtime process (no new DB/provider), scoped GitHub Actions dispatch credential and explicit `UV022_AUTO_INTENTS_ARMED=1` plus `UV022_AUTO_APPROVED_BRANCH_SHA` before launch. The existing external managed Cron relay remains the independent backup; both must avoid dispatching old main acquisition. We have **not** created a duplicate standing Cron job or published a Replit service. GitHub Actions cannot autonomously schedule development branch files just by adding `schedule:` there; schedules run from the default branch.

## Cycle 2 — proposal parser implemented, but no signed successor

`scripts/uv022-cycle2-proposal-preflight.mjs` refuses an unsigned/malformed/overlapping C2 draft and can accept a nominal 31 distinct future windows (20/5/6) as **planning-only**. `cycle-02/README.md` documents missing evidence. The owner-approved prospective transition requires actual original-reviewed calendar solver output, independent signed successor dates/manifest, rights/budget and cycle-scoped database identities/retention. None is synthesized from Cycle 1, so C2 cannot be automatically commissioned until those substantive items are implemented.

## Maintenance and live status

The owner's partial S102 script disabled root `main` workflows and mistakenly started a protected Cron-disable action #51261770028 that remained WAITING. **Do not approve it or rerun the old S102 script.** Use `scripts/uv022-owner-preserve-cron-clock.sh` in Replit Shell after interrupting any still-running old script to cancel/reconcile that request and retain existing clocks in non-forwarding CLOCK_ONLY mode. CLOCK_ONLY confirms neither live Cron-job state nor due-only expiry backup; verify with real protected readback before claiming recovery.

**Not yet verified or deployed:** standalone primary Replit process, repaired functioning backup retention delivery, independently signed Cycle2, full POST actor roles, positive source/POST outcome, integration acceptance. Stage C actual scientific results are not engineering-predeployment blockers.
