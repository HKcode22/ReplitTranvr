# Pilot frozen review integrity — operating identity and cutoff-time guard

**Scope:** research-only `pilot`. Parent SHA: `e45706565011b49a21283341bab0cfc509f0442e`. Created 2026-12-23T05:03:35.154Z UTC (Tuesday, December 22, 2026 at 9:03:35 PM PST).

## The specific observed code issue

The previous fixed-capacity research evaluator grouped frozen score copies by model version, horizon and `flightKey`. It already compared probabilities, departure and outcome receipt metadata, but did **not** verify that the original operating route and flight inside `input` agreed across copies, or that the copies came from one frozen scoring instant. Identical probabilities do not prove identical underlying flight evidence.

Example: two fictional traveler copies may use the same lookup key, departure and 0.9 cancellation probability, while one input says STL–DEN and another STL–LAS. If both grade records also say "cancelled", the old summary could count that review as a known catch rather than disclosing a source-identity conflict. Or the scores may have been frozen minutes apart, providing two different time-varying inputs for one review-day slot.

## Implemented engineering

`server/live/frozen-review-capacity.mjs` now checks original frozen `input.origin`, `input.dest`, `input.flight`, and agreement of `scoredAt` across all same-key copies; a clock must be finite and precede the frozen scheduled departure. Missing original operating identity is not invented for older records. A conflicting or unqualified group still consumes its dated review-day denominator, but is unrankable, has unknown outcome for this specific aggregate, and its slot remains unfilled. New `identityUnqualifiedGroups` and `scoringTimeConflictGroups` disclose why. The original persistent score/grade records are not modified.

Three adversarial tests use fictional data: conflicting route, conflicting scoring instant, missing/postdeparture scoring clock, and single-copy legacy route missing. These are **source-free tests**, not true prediction validation. Both model/horizon separation and historical unknown-outcome denominators are preserved.

## Science and customer-readiness boundary

This repair prevents a misleading matched review metric; it does not improve a flight forecast's actual accuracy. The 21-month fixed-recency source rerun must be independently inspected once artifacts become available. No actual travel agency, booking, paid provider or external live source is accessed here. The pilot remains synthetic-only, `customerReady=false`, pending original T−2/T−6 source/aircraft/schedule clocks, independent labeled evaluation, permitted commercial rights, and TravelPlex approval.
