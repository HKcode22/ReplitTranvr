# Conditional service identity: scope for T-6h and T-90m records

Adopted 2026-12-27 by an AI agent under the owner's written delegation of that day.
This is a technical review. It is not an independent human signature, a provider
licence or a legal opinion.

It restates, without a cycle or date in it, the scope adopted for Cycle 1 on
2026-11-27 (main branch, `data-collection/phase5b/reviews/2026-11-27_CONDITIONAL_PRE_TECHNICAL_SCOPE.md`,
SHA-256 `60964bee8169e357fa2409e0426450e76661e3155eb013fb1e28d8da75c18ee2`).

## What may be collected

A flight with no provider operating-leg identifier may be collected as a separately
reported tier, `CONDITIONAL_QUERY_FILTERED_SERVICE`, when all of these hold in the
original response:

- a positive operating flight number and a departure airport to a different arrival airport;
- a scheduled departure time in UTC from the provider;
- no sign that it is cargo, private, general aviation or charter;
- a unique operator, route and time composite in that response.

## Limits that do not change

- This is schedule-service evidence. It is not proof of a physical operating leg or gate-out.
- Uncertainty across different responses stays censored.
- The first reported departure time is frozen. A later revision is an outcome, not a correction.
- Every Amendment E feature keeps its meaning. A missing optional value stays missing.
- No redraw, paid replay, calendar, budget or stratum change.
- It applies only to sources prepared after adoption, under the provider-rights
  review named in `pre-capture.json`.
