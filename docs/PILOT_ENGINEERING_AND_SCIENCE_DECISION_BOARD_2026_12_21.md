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
