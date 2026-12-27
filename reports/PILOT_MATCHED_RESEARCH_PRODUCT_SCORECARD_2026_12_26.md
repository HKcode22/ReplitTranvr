# Pilot — actual matched model evidence delivered into research UI

**UTC:** 2026-12-27T00:10:37.145Z  
**Pacific:** Dec 26, 2026, 4:10:37 PM PST  
**Base:** `b59a52a4ed34e35130c0a9f56d0537351de9da17`

## New actual measured training result

[Schedule matrix job 160866695065 in run 52027779428](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779428/job/160866695065) completed SUCCESS. Eight ACTUAL_ML_FIT receipts observed directly in successful job log (2 learners × 2 targets × 2 variants), 104438 train rows per model, 26126 January calibration and 51878 February–March exposed development flights; 59 days, 5215 fixed daily-budgeted review positions, all known, 1124 cancellation and 5584 Material60 events. [Aggregate artifact 17942693603](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779428/artifacts/17942693603) reported uploaded 81872 bytes in successful log; no independent ZIP byte download in this session. Fixed mean 9→21 features:
| Target | Brier | AUC | AP | ECE | Caught / same 5215 |
|---|---|---|---|---|---|
| Cancellation | .021267752 → .021303825 | .575866932 → .582563738 | .026896683 → .027830266 | .001108175 → .004335720 | 194 → 175 |
| Material60 | .095158554 → .094992754 | .612011338 → .618250775 | .151977680 → .154651562 | .014513297 → .015142253 | 917 → 924 |

Descriptive paired day bootstrap mean cancellation +.000036073281 interval [-.000083189172,.000136418368]; material -.000165800008 [-.000324259372,-.000037037634]. Fixed ensemble M60 slight improvement; cancellation captures/quality worsened despite AUC rising. Preserve M60 challenger; no model promotion or further exposed tuning based on this. Count eight new fits only; prior 170 historical fits plus four calibrators reported, now 178 plus four, other 24 intended pending.

## Actual product engineering

Added strict whitelisted aggregate scorecard JSON plus validator and safe server-side HTML renderer, exposed in existing research page and read-only /api/research/matched-scorecard. New matched BTS schedule result and previous documented same-cohort 57/69 FAA/METAR study are separately labeled and sourced; model precision, recall, false/missed events and deltas are computed from real measured counts, not fabricated or cross-study mixed. Includes case-specific research decisions, linked original CI and artifacts, training/calibration/development periods, known-label counts. Refuses invalid scope, unknown/extra fields, protected dates, impossible metrics, denominator mismatch and attempted promotion. Corrected stale claim of zero retrospective weather features; archive weather proxies actually trained, distinct from original receiver qualification. Existing historical scoring demo remains unchanged. No private/customer data, provider requests, paid calls or model changes. Tests cover scorecard validation, HTML escaping, existing product integration and public aggregate API.

Parent offline [#52028731443](https://github.com/HKcode22/ReplitTranvr/actions/runs/52028731443) SUCCESS 922/922, checkpoint 573; peer weather tests passed, source reconstruction running; joint reference source reconstruction ongoing. New exact CI pending. No owner intervention required. Research freeze Dec 27 18:00 PST, code/evidence freeze Dec 28 20:00 PST, hard delivery Dec 28 23:59 PST. Research evidence UI is implemented, not an approved TravelPlex deployment; LIVE_CUSTOMER_HOLD.
