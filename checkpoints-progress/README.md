# UV022 checkpoints-progress — authoritative engineering and operational progress

The entire original `checkpoints/` directory has been **renamed** to `checkpoints-progress/` on the sole authorized `phase6b/uv022-clean-restart` branch. The 106 original files were moved as their original Git blobs (same content SHA); none were deleted from history or fabricated. The old directory is not a competing current checkpoint location. Historical links pinned to prior Git commits remain historical. The old checkpoint index's original exact blob was retained as [HISTORY_ORIGINAL_CHECKPOINTS_README.md](HISTORY_ORIGINAL_CHECKPOINTS_README.md) because the active `README.md` is now the current progress entrypoint.

**Read in this order:**

1. [PREDEPLOYMENT_CLOSURE_BOARD.md](PREDEPLOYMENT_CLOSURE_BOARD.md) — living list of what truly must be finished *before* deployment, and what only becomes measurable afterward.
2. [LATEST_UV022_HANDOFF.md](LATEST_UV022_HANDOFF.md) — single cross-conversation continuation, newest section first.
3. [S076 relocation and release acceptance](2026-12-21_S076_PREDEPLOYMENT_CLOSURE_AND_CHECKPOINT_MIGRATION.md) — dated immutable engineering evidence.
4. [S075 actor admission, six real roles, named holds](2026-12-21_S075_PROTECTED_ADMISSION_REAL_READBACK_AND_NAMED_HOLDS.md).
5. [S074 live relay/ROOT protected-worker boundary](2026-12-21_S074_NONPRIVILEGED_BRANCH_DISPATCH_PROTECTED_CHILD_BOUNDARY.md).
6. [S070 62-family frozen Tier F closure](2026-12-21_S070_ENGINEERING_SCOPE_FREEZE_AND_PIN_DRIFT.md).

## Update policy
After consequential work: update the **live board** and **single handoff**, and add one dated immutable progress checkpoint covering exact commit, tests, CI run/job IDs, production evidence, Stage A/B/C scope, and truly necessary owner action. Avoid circular commit churn for a code pin or a CI status: immutable checkpoint may state successor CI pending; use a GitHub issue comment with final CI links without making a second code SHA. Never reopen an accepted engineering repair simply because a future source response, temporal label, Packet B record or expiry observation does not yet exist.

## Release discipline
One clean branch only; do not edit main/pilot, merge wholesale, create a second clock or database, mint signer reviews, replay uncertain provider calls, overwrite SQL rights/STOP or relax original retention. Real signed code/role admission remains required for each relevant actor. Preserve original-main independent primary retention.
