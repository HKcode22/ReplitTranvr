# December 3 S009/T217 retention job evidence readback

**Status:** `CODE_COMPLETE_TEST_PENDING` for this narrow verifier repair; exact-head candidate CI is pending. Existing F015/F041 operational acceptance remains open.

## Observed failure

The exact-current-main no-provider full-retention run [47246178635](https://github.com/HKcode22/ReplitTranvr/actions/runs/47246178635) completed on main `0cc61dc1b15331b8bdf325f91ea9928ccd32df8f`. Its two required jobs both completed successfully on attempt 1:

- `primary-fids-expiry`, job `144749918437`
- `phase7-expiry`, job `144749918938`

GitHub's Jobs API returned `steps: []` for both jobs. The owner helper then required named per-step entries and returned `HOLD_FULL_RETENTION_BASELINE_EXACT_DUAL_JOB_EVIDENCE`, although the run's immutable logs show the exact bounded primary FIDS and Phase 7 commands ran and succeeded.

## Repair

The existing verifier now requires exactly two jobs with the exact existing names, exact head SHA and run ID, first attempt, and completed success. It no longer requires optional per-step details. It still fails closed on missing or extra jobs, another run/head, retries, incomplete status or failed conclusions. The regression reuses T217 and tests both omitted and empty step arrays without adding a workflow, API family, ID or verification layer.

The existing owner helper was rerun read-only against the already completed run and returned:

`CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED main=0cc61dc1b15331b8bdf325f91ea9928ccd32df8f run=47246178635`

No second retention dispatch was made. The runner logs report zero due primary originals, zero due private packets/indexes, zero deletions, zero provider calls and zero possible database writes. They explicitly report `backupOrPitrVerified:false`, `completeRetentionDeploymentVerified:false` and `phase6PaidGo:false`; this is evidence of the bounded successful readback, not deletion or deadline-guarantee proof.

## Verification and remaining boundary

- `node --test tests/phase5b_cutover_quiet_v39.test.mjs`: 40/40 passed locally.
- `bash -n scripts/v39_phase5b_full_retention_baseline_owner.sh`: passed.
- `git diff --check`: passed.
- The separate current-main heartbeat [47246613534](https://github.com/HKcode22/ReplitTranvr/actions/runs/47246613534) still truthfully reports `NO_SCHEDULE_RUN_ON_CURRENT_MAIN` and stale independent schedule observations. This verifier repair does not suppress that alert.
- Exact candidate hosted CI, production recurrence, nonempty-deletion/backup/PITR proof, and scientific acceptance remain separate and open where previously tracked. No paid/provider operation, Replit action, deployment or data mutation occurred.
