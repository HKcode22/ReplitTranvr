# S295: S294 released; watch sessions and quota check ran in production (2026-12-27)

Released commit: 202139e31e5f52b9d7a7682588df843d079120bc (all five CI jobs, run 52088423458).

## Production, no provider request that costs units

| Check | Run | Result |
|---|---|---|
| Database actors and catalog | 52088997111 | pass, roles unchanged |
| Quota check (free endpoint) | 52089104049 | 57,995 of 60,000 units left, 2,005 used; renews 2027-01-04 02:21 UTC; 920 units planned before renewal; covered |
| PRE watch session | 52090166472 | 22 ticks, all NO_DUE_WORK |
| Enrollment watch session | 52090184576 | 24 ticks, all NO_DUE_WORK |

A whole cycle's plan needs 12,288 units. The API key already stored in the protected GitHub
environment works; no new secret was needed.

## Watch

- The relay timer lease ended at Dec 30 08:00 UTC in the last read (dry run, Dec 26 14:27). The
  daily 09:23 UTC renewal had not started by 09:58 UTC on Dec 27. Read it back.
- Sessions keep watching for one day after the last planned request of any committed cycle, so they
  also ran today for Cycle 1.

## Not proven

No source request, enrollment or PRE record with due work has run. G-1 to G-5 in
[the governance list](../UV022_GOVERNANCE_REMAINING_WORK.md) are open.
