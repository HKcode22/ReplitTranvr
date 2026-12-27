# S288: Cycle staging and the airport draw built (2026-12-26)

## Built
- Calendar and cost staging for any cycle from its package: `scripts/uv022-cycle-stage.mjs`,
  `server/collection/cycle-stage-input.mjs`, `config/phase6b/cycle-02/stage-settings.json`. Dispatched
  from the branch workflow with `confirm=UV022_CYCLE_STAGE_NO_PROVIDER`; commits need the exact digest.
- Airport draw, unattended: `scripts/uv022-cycle-draw.mjs`, started by the relay wake.

## Three faults that would have stopped Cycle 2 (all guard rules changed; owner should know)
1. Calendar writer accepted only Cycle 1's 3/2 treatment-order direction. Now 3/2 either way.
2. Cost writer and readback counted all cycles' ledger rows. Now per manifest.
3. Draw washout could not bound an earlier cycle's window after turnover. Now 6 h, only for picks
   older than the cycle's Day 1 start.

## Brought from `main`
Unchanged: rotation and calendar-draft libraries, V0082 cost draft, two-login readback script.
Changed: cost writer and post-stage readback (fault 2). Already present: early draw runner.

## Not done
No production database write. Production logins not exercised. No enable step (P-10). The
remaining-work list is `checkpoints-progress/UV022_REMAINING_WORK_TO_GO_LIVE.md`.
