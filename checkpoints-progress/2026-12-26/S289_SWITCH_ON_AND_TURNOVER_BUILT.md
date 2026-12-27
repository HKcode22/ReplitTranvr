# S289: switch-on and turnover steps built (2026-12-26)

No production write, no provider call, no secret or variable changed.

## Built

- `server/collection/cycle-switch.mjs`: switch a staged cycle on and off, and a read-only check.
- Staging job modes `check-turnover`, `turnover`, `turnover-restore`, `check-enable`, `enable`, `disable`.
- `scripts/uv022-owner-calendar-approve.mjs`: one owner command to sign a cycle's calendar.
- Brought from `main` unchanged: `migrations/staged/V0104__phase5_physical_rest_live_authority_retention_guard_v39.sql`
  (blob `578c76e0`). Nothing removed.

## Rule changes

- Cost, readback and switch-on steps rebuild the package with the commit stored in the staged row, so
  a code fix no longer forces a new stage. A changed package still has another digest and is refused.
- The package is refused unless its calendar digest is the one in the cycle's settings.

## Guards

Switch-on keeps the same physical-request guard check as `main`'s enable step. It does not use
`main`'s dated bridge or approval ledger. It requires: the exact disabled staged row, the owner's
signature over that calendar and manifest, no open incident, budget day, batch or subscription, the
installed guard, a matching independent readback, and time left before Day 1's T-24h.

## Checks

Local: `node --test` 1463 pass, 0 fail; producer tests 290 pass; release audit, operator audit and
governance check pass; two-cycle PostgreSQL 14 test passes (cost steps need PostgreSQL 16 and run in
CI).
