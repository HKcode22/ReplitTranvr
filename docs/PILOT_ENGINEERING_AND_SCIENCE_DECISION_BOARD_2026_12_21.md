# Travnr pilot — actual verified engineering and scientific decision board

**Evidence updated December 21, 2026, Pacific.** This page separates real original-source ML outcomes from code/CI health, teammate integration and operational/customer release. It is not a claim of live TravelPlex readiness.

## Now established by exact GitHub Actions evidence

| Area | Actual verified evidence | Scientific/partner limit |
|---|---|---|
| Real six-hub original FAA + IEM historical ML | [18 original CatBoost fits #50976047103](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976047103), [aggregate artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976047103/artifacts/17514845541) | Original source issued/received clocks and airline departure schedule as-of were not independently proven. |
| Independent model metric and reviewer false-alert readback | [#50980273729 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50980273729), [download 16-row artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50980273729/artifacts/17514371524) | April–June previously exposed retrospective study; no customer model release. |
| Full original fit duration | **266.8311 seconds measured in 18 model fitting calls** vs substantially longer original workflow lifecycle | CI includes original BTS download and 60 archived IEM weather source acquisitions; do not confuse CPU fit time with complete workflow. |
| Probability improvement under complete FAA + METAR | Static Brier cancellation T2 0.016062; JOINT 0.014676. Material60 T2 static 0.090725; JOINT 0.080713 | Historical source-proxy comparison, not actual as-of licensed live prediction. |
| Source-outage study | 16 matched target/horizon/outage scenarios, 8 robust lower Brier and 8 independently fitted fallbacks lower Brier | Paired day bootstrap: 2 robust-favored, 2 fallback-favored, 12 inconclusive; no universal winner. |
| Combined Raya + Mahid + live-source regression | [Exact-head synthetic integration #50980422873 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50980422873), [SHA-pinned artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50980422873/artifacts/17514403051) | Fictional itinerary/mailbox, no real partner policy, GDS, waiver, rebooking or traveler notice. |
| Latest original source-clock and cancellation safety | [Full offline #50979734015 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50979734015), [#50978832160 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50978832160) | Code validates local response time and marks unknown outcomes, not independent provider custody. |
| CI failure and long-training audit | [715-run actual history #50977764383 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50977764383), [original report](PILOT_CI_ALL_RUNS_AND_LONG_TRAINING_AUDIT_2026_12_21.md) | Red older jobs were genuine failures; cannot assert every historical workflow succeeded. |
| Expensive duplicate training prevention | [No-download Python feature preflight #50978138798 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50978138798) | The full 25-month retrospective retraining is still available when a new research question requires it. |

## Model research decision

No one model is automatically being chosen against Mahid's saved LightGBM or our combined work. The current original source study confirms FAA and IEM weather provide meaningful historical signal on matched flights, **but missing-source-robust CatBoost is not uniformly better**. Keep the saved v2/v3 work and source-specific fallbacks intact; do not select a live switching policy using the exposed Apr–Jun comparison outcomes. The [matched scenario/10% review audit](PILOT_18FIT_SOURCE_ROBUST_VS_FALLBACK_DECISION.md) contains testable evidence, measured missingness and operational review counts.

## Concrete scientific and release work that remains

1. **Actual data available at prediction T:** independently preserve issued/published, received, durable and versioned schedule and aircraft assignment evidence for each operational source; no retrospective BTS final schedule or FAA signed advisory signature should substitute.
2. **Representative original source coverage:** qualify issued TAF forecasts, NWS/SPC, real airport/route population and source outages beyond the six-hub experimental cohort. Do not fill missing with false zero risk.
3. **A later unexposed chronological comparison:** lock feature definitions, training/calibration, source availability model/routing policy and review thresholds **before** grading new outcomes. Measure cancellation and material60 at T−2 and T−6 with Brier, AUROC, AUPRC, calibration, per-airport missingness, false reviews and coverage.
4. **Operational safety:** reconcile pilot and UV022 monthly AeroDataBox entitlements, rights, shared reservation ownership and private customer itinerary consent before any paid or partner-facing source collection. No extra Replit/Neon DB needed or authorized.
5. **TravelPlex customer workflow:** real mailbox/GDS/waiver/policy/alternative-flight integrations, human advisor approval, privacy controls and prospective shadow-run evidence remain absent; synthetic booking integration cannot substitute.

The user does **not** need to run a Replit Shell command to understand or inspect these verified CI results. Current GitHub changes were implemented exclusively on `pilot`; no paid provider or customer actions were started.


## December 21 source-as-of and advisor operating integrity engineering — verified

**Latest exact-head `pilot` source SHA `abc4d4bc7f19b8542f1818f0781534fbfe66f137`: [offline 443/443 passed #50982490336](https://github.com/HKcode22/ReplitTranvr/actions/runs/50982490336); [Raya/Mahid/fake-provider 56/56 passed #50982490326](https://github.com/HKcode22/ReplitTranvr/actions/runs/50982490326).** Neither CI is a live commercial data connection.

| Production-adjacent research area | Verified source-code behavior | Inspect exact-head source/tests |
|---|---|---|
| NOAA/IEM SPC versus NWS VTEC | Partial separate feed outage cannot silently look like zero hazard; each unavailable family becomes null. | [NWS adapter](../server/live/nws.mjs), [five tests](../tests/live-nws-partial-source.test.mjs) |
| FAA advisories | No synthetic three-hour validity for missing signed program interval; failed/limited retrieval and conflicting same-signature action become unknown. | [FAA adapter](../server/live/faa.mjs), [five tests](../tests/live-faa-source-integrity.test.mjs) |
| Operating flight identity and aircraft | Same-key destination or material scheduled-time conflict cannot merge actual arrival/departure or tail across unrelated source versions. | [flight merge](../server/live/normalize.mjs), [four tests](../tests/live-identity-source-conflict.test.mjs) |
| Traveler's enrolled versus provider schedule | If booking/source schedule disagree, do not freeze horizon prediction **or** issue a confidence-looking advisor score. | [live feeder](../server/live/feed.mjs), [two tests](../tests/live-booking-schedule-version.test.mjs) |
| Overnight arrival features | Destination arrival service date and completeness cannot be inferred from the prior day's destination board. | [feature builder](../server/live/inputs.mjs), [two tests](../tests/live-overnight-destination-source.test.mjs) |
| Issued forecast weather TAF | A base/temporary forecast must have explicit active segment bounds; conflicting same-issued products are unknown; valid overlapping TEMPO hazards combine. | [weather adapter](../server/live/weather.mjs), [six tests](../tests/live-taf-original-segment-validity.test.mjs) |
| Combined teammate booking and advisor rules | Original Raya fictional email itinerary and Mahid real advisor rules execute alongside source grading/clock checks, all fake/no paid provider. | [combined team #50982490326](https://github.com/HKcode22/ReplitTranvr/actions/runs/50982490326) |

The previous two offline red [#50981495322](https://github.com/HKcode22/ReplitTranvr/actions/runs/50981495322) and [#50981666963](https://github.com/HKcode22/ReplitTranvr/actions/runs/50981666963) had **424/424 and 429/429 underlying Node tests passing**, respectively, but failed canonical timestamped checkpoint *format* validation. That separate metadata error was repaired, with [#50981765036](https://github.com/HKcode22/ReplitTranvr/actions/runs/50981765036) passing the full 429-test/checkpoint gate. Later 433, 435, 437 and 443-test runs passed progressively. Do not relabel earlier red runs green; they are superseded by subsequently proven exact-head success.

**Actual remaining engineering/scientific boundaries:** a live authoritative airline schedule/version and operating-leg identity, provider-issued versus observed/durable provenance, account-wide pilot/UV022 quota coordination, real paid/licensing rights, new fully unexposed future matched flight evaluation, customer approval, waiver/policy provider checks and real Trip/PNR integration. These cannot be conjured from synthetic CI or older BTS retrospective models. Next model selection must be predeclared and validated on independent future data, not the April–June 2026 previously exposed comparison. No new paid API calls, customer actions or model release were performed here.


## Original 64 real models — source-backed advisor utility (new independent analysis)

Actual original [64-fit full seven-day public source artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366/artifacts/17428552401) was downloaded and independently audited from its immutable aggregate evidence. 597,919 original April BTS monthly rows, 14,764 genuinely enumerated ATL/ORD/STL service rows; four source groups × four algorithms × T−2/T−6 × cancellation/material produced 64 **original** fits, not 64 new training jobs here. The April 5 validation-Brier winner at **T−6 cancellation caught 0/52 events among 428 top-10% daily advisor reviews**, compared with random expected 5.22. At **T−2 cancellation**, 5/52; at T−2 material, **41/256** with 387 known false reviews. T−6 material captured 21/256 with 407 false reviews. This directly exposes why promising Brier does not equal useful customer action on rare events. [Complete 64-algorithm/four-source actual evaluation, provenance, and 5/10/20% capacity report](PILOT_ORIGINAL_64_MODEL_ADVISOR_DECISION_2026_12_21.md). All April 6–7 evaluation outcomes had prior development exposure; future-sample qualification and true issue/receipt/durable clocks remain OPEN. New independent GitHub artifact audit CI pending on report commit, with no raw data/refit/paid provider.


## True original 34-month BTS calendar/seasonality diagnostics (not 20m fitted rows)

Additional **source-backed train-only temporal baseline** [original 34-month genuine historical seasonal prior report](PILOT_ORIGINAL_34MONTH_SEASONAL_PRIOR_DRIFT_2026_12_21.md) reused published source artifact [#50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) (20,002,715 actual original source rows **scanned**, 800k schedule-selected) without new BTS download. For each of two targets 139,710 original already-exposed Jan–Jun2026 known-label development rows: calendar-month prior fitted only with 2024/25 training and pseudocount chosen on 2024→2025. Cancellation Brier: global .021327 / calendar .021237 / original 8192-feature static ML .021137. Material60: global .089176 / calendar .089068 / static ML .088460. Both negative model-replacement results. Source-backed January 2026 cancellations 1026/22021 **4.66%**, trained January monthly prior **2.69%**; March observed **2.90%**, forecast **1.19%**, revealing meaningful post-training rate drift. Original historical Jul–Oct2026 outcomes remain sealed; original airline schedule at cutoff unverified. Seven source-free falsification tests locally passed; immutable artifact GitHub readback CI pending, no commercial release.
