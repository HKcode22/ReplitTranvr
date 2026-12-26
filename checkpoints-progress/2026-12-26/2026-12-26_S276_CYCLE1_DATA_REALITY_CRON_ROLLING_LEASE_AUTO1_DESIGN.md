# S276 — Cycle 1 data reality; rolling Cron lease live; AUTO-1 design (Dec 26 UTC)

- Owner read: Cycle 1 authorization `enabled = t`; tables hold real Cycle 1 data (population 61,782; PRE fragments 316;
  T24 witnesses 276; bound originals 938; physical attempts 1,338). Tail flag therefore correctly stays false until
  Cycle 1 ends 2026-12-27T04:00Z; the owner-abandoned path correctly refused. Waiting costs no Cycle 2 day (first run 2027-01-02).
- Relay Cron: leases capped by design to 32 days; old renewal was a one-shot hard-coded window; clock would have stopped
  2026-12-30T08:00Z. Built `cron-lease-rolling` (daily; renews only within 7 days of lapse; ceiling variable) on relay
  main `a5febdc`; 342/342 relay tests; live read-only dry run read both jobs (plan: renew to 2027-01-13).
  Incident: first fast-forward push failed after the pin variable had moved, so ticks may have skipped for about a minute;
  pin reverted, push retried, pin set to the new main; ticks succeeded at both heads (13:36:57Z, 13:38:20Z).
  Mistake noted: first relay commit used the owner's private email as author; GitHub refused; re-authored with the
  repository's existing no-reply identity before any push succeeded.
- AUTO-1 standing authorization design recorded in master plan section 15.
