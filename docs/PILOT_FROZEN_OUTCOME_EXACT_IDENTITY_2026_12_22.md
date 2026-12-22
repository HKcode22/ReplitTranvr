# Frozen outcome identity and observation-time safety — December 22, 2026

The existing shadow grader looked up an outcome by flight key alone. That key (operating number, origin and date) is not an immutable schedule version. A schedule moved by ten minutes could remain under the same key and be graded against a score issued for the original departure. A later provider receipt could also appear in a grading run with an earlier clock.

The new `matchedFrozenOutcome` in [feed.mjs](../server/live/feed.mjs) requires the original frozen departure, operating flight, origin and destination to match; observation time must be strictly after scoring and at or before grading. Actual event timestamps must not exceed the source observation. Missing legacy route metadata is withheld rather than interpreted as an on-time outcome. A mismatched record remains pending or becomes no-outcome after the existing grace period. A post-score cancellation observation can still be recorded as a provider proxy; no physical gate-out proof is claimed.

| Regression | Expected outcome |
|---|---|
| Same-key ten-minute revised schedule | No grade |
| Different route/flight or missing frozen input | No grade |
| Future receipt, pre-score receipt or future event | No grade |
| Exact matched subsequent observation | Existing provider-proxy labels preserved |
| Mismatched schedule past grace | Explicit no-outcome, zero grades |

Tests use synthetic in-memory sources only. No paid provider calls, customer data, model retraining, or historical model lift. Original outcome source authentication, true airline schedule identity and fresh T−2/T−6 evaluation remain outstanding. CI for this commit is pending at authoring.
