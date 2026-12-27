# Pilot supervised cycle receipt integrity and TravelPlex readiness — December 26, 2026

## Evidence scope

- Branch: `pilot`; starting commit: `6939c28b7918ae7e4657a58d13f48a740aab74ff`.
- Prior exact-head offline CI: [#51961413350](https://github.com/HKcode22/ReplitTranvr/actions/runs/51961413350), SUCCESS. This verified the preceding commit, **not this implementation**.
- Newly authored changes must pass their own exact-head CI. No new AeroDataBox calls, actual customer observations, production deployment, source rights, or historical model fits are evidenced by this report.

## Reproducible failure and root cause

In `scripts/live-experiment.mjs` the supervisor used `last && last.at !== before?.at ? last.errors ?? [] : []`. Therefore an absent, unreadable, unchanged, or malformed new cycle receipt silently became `errors=[]`. A child process returning exit code 0 could then be classified `ok` with `state.cycles++`, potentially advertising successful collection even though no durable flight-cycle output was proved. The existing terminal exit-code repair from the prior commit did not close this hole.

## Engineering implementation

- `server/live/experiment.mjs`: add `verifyCycleReceipt`, requiring valid supervisor clock bounds, a new persisted timestamp within subprocess execution, a strictly newer receipt than the prior report, integer nonnegative watched/scored/frozen/alerts/graded counters, and an explicit string-only error list. Reject missing or unqualified evidence.
- `scripts/live-experiment.mjs`: call the verifier after subprocess close and durable readback; on refusal, record `results.unverified`, an exact bounded failure category, and a terminal `PILOT_EXPERIMENT_CYCLE_RECEIPT_REFUSED` stop. Retention and eligible backup still run in finalization; the previous exit-code fix makes this terminal failure visible to a process supervisor.
- `tests/live-experiment.test.mjs`: positive fresh receipt and error receipt, negative missing, stale, future, non-integer timestamps, non-array/invalid errors, negative or non-integral counters, and invalid clock bounds. Pure offline fake evidence only.

## Accuracy and scientific development — unchanged

The prior schedule-clock eight-fit experiment increased the recorded historical total to 170 verified full fits plus four calibrators. Its retrospective 51,878-development-flight comparison failed to improve selected objectives: cancellation Brier static 0.021268 vs clock 0.021938; Material60 static 0.095159 vs clock 0.095291; fixed 10% review captures cancellation 194 vs 176, Material60 917 vs 910. These are exposed retrospective development metrics and provide **no** independently validated customer uplift. No new ML training or model promotion in this commit. Source-qualified airline status, aircraft assignment, and actual cutoff-qualified inputs remain valuable missing information, subject to rights.

## Customer-readiness and priority matrix

| P0 | Current assessment | Evidence still required |
|---|---|---|
| Schedule and operating identity | Implementation and synthetic tests, no complete real qualification | Original issued/received schedule versions and conflicts on authorized real flights |
| Airline status | Feed/adapter exists, no independently accepted live operational source | Genuine provider original, clocks and approved rights |
| Inbound aircraft | V3 historical research, safeguarded adapter | Actual as-of assigned aircraft and prior-leg evidence |
| FAA/weather | Public originals and historical research; not live flight-linked acceptance | Valid issue/receipt/durable clocks and airport/flight joins |
| Cancellation and Material60 | 170 historical full fits in preserved studies, not prospective acceptance | Frozen calibrated model, genuine cutoff inputs and non-exposed outcome validation |
| Independent evaluation | Guarded enrollment/grading implemented, no accepted prospective cohort | Pre-outcome roster, frozen scores, independent later outcomes |
| TravelPlex itinerary | Team synthetic integrations pass, not authorized real partner integration | Consent, real identity mapping, actual partner acceptance |
| Privacy/hosting | Safety code and protected-backup checks, commissioning outstanding | Approved access, host, retention/restore and incident runbook verification |
| Advisor trial | Human-only prototype and safety gates, no measured live advisor benefit | Named partner approval, 4–5 consenting users, actual review and utility evidence |

P1 model improvements and dynamic feature enrichment remain scientific research, **not** new release gates. No automatic booking, outbound advisor email, paid feed activation, or customer data access is implied.

## Failures, tests and release decision

New tests are authored but not represented as passed until native exact-head CI completes. In particular, do not classify a supervisor subprocess's exit code 0 as proof that it wrote a new valid collection receipt. Do not weaken the bound clock checks merely to pass an artificial fixture. Existing 10,000-unit experiment cap and six-day raw-provider cleanup still need actual authorized operational commissioning and source-rights verification.

**Release decision: `LIVE_CUSTOMER_HOLD`.** No approved customer shadow trial, prospective result, or measured TravelPlex benefit has been established. Owner-controlled next steps: approve source usage and budget only after a real source/retention contract review; verify storage and secrets with the authorized custodian; obtain actual TravelPlex/traveler opt-in before any client case. No routine Replit shell command is necessary to validate this code patch; use native GitHub Actions.
