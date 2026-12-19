# Tail-chain and forecast archive — measured bounded research, December 18, 2026 Pacific

## Aircraft rotation association (NOT an as-of prediction feature)
Corrected [successful run 50455001973](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455001973) after the first invalid decimal-flag analysis. Artifact 17296476013, ZIP SHA256 276aeae2679e8d33959dc221e669d6238fd6d010149cbd0922334a879f219d33. Public BTS April 2026 597,919 raw records, 131,301 rows with qualified schedules at both endpoints among 21 mapped US airports; April 1–7 target window 30,275 eligible rows, 30,168 with a final reported tail and 107 without one. These figures describe reported retrospective data and restricted airport coverage, not live tail availability. The previous run 50454805387 is **invalid**, because decimal-formatted cancellation flags were mishandled; its counts must not be used.

| Retrospective cutoff-like filter | Unique same-final-tail prior-leg matches | Prior-arrival delay <60: current material | Prior-arrival delay >=60: current material |
|---|---:|---:|---:|
| T−24 | 4,665 | 369 / 4,314 = 8.55% | 36 / 351 = 10.26% |
| T−6 | 8,336 | 581 / 7,607 = 7.64% | 81 / 729 = 11.11% |
| T−90 | 10,485 | 636 / 9,632 = 6.60% | 91 / 853 = 10.67% |

A higher material-event rate after the previous aircraft arrived >=60 minutes late is **an association in selected linked retrospective records, not a causal effect or model improvement**. Final BTS tail assignments, prior flight actual gate arrival and actual delay are hindsight records. They do NOT prove that the tail was assigned before the nominal T−24, T−6 or T−90 issue time. Selection bias: cancellation and early tail reassignments often have missing/different final aircraft identity. Do not feed these columns into a valid preflight predictor until real issue/receipt evidence and aircraft assignment exist. This study neither trains nor evaluates a tail-enhanced classifier.

## Forecast archive availability investigation
[Successful bounded weather run 50455002018](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455002018), artifact 17295924346, ZIP SHA256 e73057ee530389443cca5389fb9fbdb89323b324174d83885ca311e3fed63f71. Three airports, April 1–7 2026, 14,764 scheduled flights. Strict explicit-FM interval qualification remains **0** because the source uses Forecast segments without an explicit end. Bounded diagnostic counts for a scheduled time between two Forecast segment start timestamps within the latest eligible issued product:

| Airport | Diagnostic between two start times | Total departures | Explicitly qualified model features |
|---|---:|---:|---:|
| STL | 921 | 1,207 | 0 |
| ORD | 5,869 | 7,475 | 0 |
| ATL | 5,053 | 6,082 | 0 |
| **Total** | **11,843** | **14,764** | **0** |

These 11,843 cases are **NOT validated weather features or original archive receipt evidence**. An inferred interval end from the next start does not establish validity of the previous prevailing forecast through that time, nor availability at a real prediction cutoff. The unbounded final segment, product amendments/issuance and TAF source semantics still require documentation before using forecast values as ML predictors. Never silently replace forecasts with actual later weather.

## Scientific next gates
- Determine if a permitted aircraft assignment/rotation feed can supply actual issue-time tail changes, previous-leg operational identity, arrival/ETA and rights. Otherwise retain tail as explanatory research only.
- Validate TAF amendment, prevailing and validity semantics with archived full raw products; compare eligible coverage after verified issue/receipt and timezone checks; preserve missingness on all flights.
- Use a **single matched cohort**, include optional-feature missingness indicators, compare Brier/AP/AUC and material recall at fixed advisor workload; no simulated late observations or frozen-tail leakage.
- Current priority is these source facts, not adding new GPU/neural models or claiming competitive uniqueness.
