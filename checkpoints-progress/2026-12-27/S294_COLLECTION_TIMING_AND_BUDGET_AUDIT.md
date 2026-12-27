# S294: collection timing defects fixed, automatic quota check (2026-12-27)

Parent: fc7a9f32fff08f9247b9dcff75c105093f827b56.

## Found

1. A source request is valid for 60 seconds after its planned time (50 to prearm). Both branch
   callers asked only for requests already due (lead 0), and the relay wakes about every ten
   minutes. Nearly every request would have been missed. The database already allows a prearm up
   to two hours early and the child already waits for its exact time.
2. Enrollment and PRE ran one check per wake, while PRE accepts only a few minutes before a
   cutoff and capture to cutoff is 15 minutes.

## Changed

- `config/phase6b/dispatch-timing.json`: lead 1500 s, session 720 s, tick 30 s.
- Source dispatcher and child ask ahead by the lead; requests of one instant share a child (at
  most four), each with its own verification, prearm and single GET.
- Source job timeout 40 minutes.
- Enrollment and PRE jobs run `scripts/uv022-session-loop.mjs`: fresh guarded ticks while a cycle
  is collecting, one tick otherwise, stop after five failures in a row.
- Free quota check (`scripts/uv022-budget-audit.mjs`), relay lane about every six hours. Off:
  variable `UV022_BUDGET_AUDIT_DISABLED=1`.
- New list: [UV022_GOVERNANCE_REMAINING_WORK.md](../UV022_GOVERNANCE_REMAINING_WORK.md).

## Proof and limits

Local tests: 1475 pass, 0 fail. A simulation over every committed request time misses none with
wakes up to 20 minutes apart and more than 90% with lead 0. No source request, enrollment or PRE
has run in production with this change. Attestation timing is not fixed (G-1, G-2).

## Reverse

Revert this commit. No database, secret or schedule change.
