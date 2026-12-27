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

## Exact-head CI verified

On exact engineering SHA `048abfcf8d3a78c116b624b1e94fdd31dbd55eae`, [offline #51073686194](https://github.com/HKcode22/ReplitTranvr/actions/runs/51073686194) SUCCESS, job 157700510045, **504 Node tests passed, 0 failed**, including the three new tests, prior synthetic end-to-end grade and teammate/checkpoint preservation. [Team integration #51073686120](https://github.com/HKcode22/ReplitTranvr/actions/runs/51073686120) SUCCESS, job 157700509661, **61 tests passed**, exact-head genuine merged Raya + Mahid source code exercised using fictional traveler and provider inputs; artifact [17554035303](https://github.com/HKcode22/ReplitTranvr/actions/runs/51073686120/artifacts/17554035303), reported ZIP SHA256 `659ae1f4be87c5525d1db9e1660c50dd9891d539cfaeaddf88ee40f079c6dcad` from CI upload log. No paid source, no real customer, no newly fitted models or independently verified physical gate-out labels.
