# December 3 S009/T217 retention job evidence readback

**Status:** `ENG_CLOSED scoped` for this narrow S009/T217 verifier repair at exact draft PR #1005 head `64d81d5df1975a87911104d42762d81ad0cd7085`; 10/10 hosted checks and 47/47 focused local tests passed. Deployment and broad F015/F041 operational acceptance remain open.

## Observed failure

The exact-current-main no-provider full-retention run [47246178635](https://github.com/HKcode22/ReplitTranvr/actions/runs/47246178635) completed on main `0cc61dc1b15331b8bdf325f91ea9928ccd32df8f`. Its two required jobs both completed successfully on attempt 1:

- `primary-fids-expiry`, job `144749918437`
- `phase7-expiry`, job `144749918938`

GitHub's Jobs API returned `steps: []` for both jobs. The owner helper then required named per-step entries and returned `HOLD_FULL_RETENTION_BASELINE_EXACT_DUAL_JOB_EVIDENCE`, although the run's immutable logs show the exact bounded primary FIDS and Phase 7 commands ran and succeeded.

## Repair

The existing verifier now requires exactly two jobs with the exact existing names, exact head SHA and run ID, first attempt, and completed success. It no longer requires optional per-step details. It still fails closed on missing or extra jobs, another run/head, retries, incomplete status or failed conclusions. The regression reuses T217 and tests both omitted and empty step arrays without adding a workflow, API family, ID or verification layer.

The first exact-head candidate run at `01a5b0d0c7f9fb0a21e057d0e999ac3b0c086f1a` exposed a stale companion assertion: T147 compared the current helper against bytes pinned by the historical #985 owner path. That path actually pins immutable blob `acc63bb430cb57426a3c751b42df952a2678e531`; T147 asserts that exact immutable blob ID without fetching old history, while the current postmerge coordinator pins the updated helper bytes `9bc4bb025830c0e83602a6ced8005e443b5710c5`. The same first run correctly held the callback-only build because the approved V6 source pin requires any changed `scripts/` bytes to be included in an exact source pin. The guard stays intact. The draft candidate now points `.replit` at exact source ancestor `55317fd62b88639d8c54f7a959ab847ce119687a` so `--verify-only` can check byte equivalence; this is a candidate pin only, pending owner review and exact-head CI. No Replit build or publication was run. The corrected exact-head workflow is recorded below.

The existing owner helper was rerun read-only against the already completed run and returned:

`CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED main=0cc61dc1b15331b8bdf325f91ea9928ccd32df8f run=47246178635`

The successor exact-head run `47249293357` confirmed the T147 assertion depended on the historical blob being present in the runner's local Git object store. That workflow intentionally uses a shallow checkout. The regression now compares the exact immutable helper blob ID embedded in the #985 deployment script and continues hashing the two current companion files; it no longer requires unreachable historical objects in the local clone.

No second retention dispatch was made. The runner logs report zero due primary originals, zero due private packets/indexes, zero deletions, zero provider calls and zero possible database writes. They explicitly report `backupOrPitrVerified:false`, `completeRetentionDeploymentVerified:false` and `phase6PaidGo:false`; this is evidence of the bounded successful readback, not deletion or deadline-guarantee proof.

## Exact-head hosted CI

Draft PR [#1005](https://github.com/HKcode22/ReplitTranvr/pull/1005) is based on main `0cc61dc1b15331b8bdf325f91ea9928ccd32df8f` and exact head `64d81d5df1975a87911104d42762d81ad0cd7085`. All 10 hosted checks passed with zero failures or pending checks:

- Actual PostgreSQL: [47249757700](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757700)
- Conditional owner PG16 and fixed metadata: [47249757711](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757711)
- Focused guard: [47249757761](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757761)
- Hosted public GET: [47249757696](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757696)
- Offline safety: [47249757756](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757756)
- Phase 5B runtime compatibility: [47249757625](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757625)
- Public repository private-data hold: [47249757624](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757624)
- Role admission: [47249757882](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757882)
- V6 source-equivalence verify-only: [47249757584](https://github.com/HKcode22/ReplitTranvr/actions/runs/47249757584)

The PR stays draft. Its `.replit` pin is a candidate source pin only; no Replit build, publication, merge, deployment, paid operation, provider call, or production data mutation occurred.

## Verification and remaining boundary

- `node --test tests/phase5b_cutover_quiet_v39.test.mjs tests/phase5b_retention_recovery_owner_v39.test.mjs`: 47/47 passed locally.
- `bash -n scripts/v39_phase5b_full_retention_baseline_owner.sh`: passed.
- `git diff --check`: passed.
- The separate current-main heartbeat [47246613534](https://github.com/HKcode22/ReplitTranvr/actions/runs/47246613534) still truthfully reports `NO_SCHEDULE_RUN_ON_CURRENT_MAIN` and stale independent schedule observations. This verifier repair does not suppress that alert.
- Exact candidate hosted CI, production recurrence, nonempty-deletion/backup/PITR proof, and scientific acceptance remain separate and open where previously tracked. No paid/provider operation, Replit action, deployment or data mutation occurred.
