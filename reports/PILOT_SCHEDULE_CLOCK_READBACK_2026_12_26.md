# Schedule-clock study and TravelPlex readiness — 26 December 2026

Evidence as of 14:05 UTC, 26 December. Parent pilot SHA `eda04291def2f5745c5f5df2907acbca2bee5e97`. **LIVE_CUSTOMER_HOLD; customerReady=false.** This is an evidence readback, not a deployment or model promotion.

## Verified work and limitations

[Schedule-clock workflow #51921470912](https://github.com/HKcode22/ReplitTranvr/actions/runs/51921470912) completed successfully on that SHA. Artifact 17901764694 was obtained through the GitHub connector; ZIP SHA-256 `d739ab1449fbba6df120dc7738949ebbcd5c2560a2a5596c6713bebbe2ebd8ea`, 88,196 bytes according to GitHub. Its report and two target reports match; each target's four partial receipts match the corresponding fit rows, duration and runner-only model hash in the report. Eight full fits are recorded, two algorithms × two feature variants × two targets. Models themselves were runner-only; these hashes do not constitute downloaded model-byte verification. The previous handoff reported 162 full historical fits plus four calibrators; these eight bring that reported cumulative count to 170, subject to the prior tally's own evidence. No additional fit was run during this readback.

Both variants used the same original BTS cohort SHA `0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac`: 104,438 training, 26,126 calibration and 51,878 development flights, with known labels for both targets on all these rows. Training is four 2025 months, calibration January 2026, development February–March 2026. The five additional schedule-clock features were evaluated retrospectively on an already exposed development cohort; no independent holdout, historical T-minus schedule version, receiver receipt, FAA or weather source qualification was established. Q2 outcomes were not used for fit or evaluation in this study.

The following comparisons are fixed equal-weight LightGBM/CatBoost ensembles, static nine features versus clock fourteen. ECE depends on the reported binning and is descriptive.

| Target | Positive/development rows | Variant | Brier | ROC AUC | Average precision | ECE | Caught / false reviews / missed at 10% daily capacity |
|---|---:|---|---:|---:|---:|---:|---:|
| Cancellation | 1,124 / 51,878 | Static | 0.021268 | 0.575867 | 0.026897 | 0.001108 | 194 / 5,021 / 930 |
| Cancellation | 1,124 / 51,878 | Clock | 0.021938 | 0.492105 | 0.023045 | 0.007962 | 176 / 5,039 / 948 |
| Material60 | 5,584 / 51,878 | Static | 0.095159 | 0.612011 | 0.151978 | 0.014513 | 917 / 4,298 / 4,667 |
| Material60 | 5,584 / 51,878 | Clock | 0.095291 | 0.611275 | 0.146939 | 0.010000 | 910 / 4,305 / 4,674 |

Capacity is 5,215 slots over 59 days from all 51,878 scheduled flights; unknown outcomes were zero. Cancellation mean clock-minus-static Brier was +0.000670, descriptive day-block 95% interval [+0.000343, +0.001056]. Material60 difference was +0.000132, interval [−0.001009, +0.001393]. Higher Brier is worse. Some individual model review captures improved, but the fixed ensemble results are mixed/negative and cannot justify promotion or post-hoc model selection. Both intervals are descriptive, not independent prospective confirmation.

[Exact-head offline workflow #51921470785](https://github.com/HKcode22/ReplitTranvr/actions/runs/51921470785) reports success. Local `npm test` passed 913/913 with no failures or skips. Repository audits, layout, lineage, names, teammate preservation and checkpoint index passed; 1,136 baseline paths, 314 original checkpoint blobs and 350 teammate PR path records remain accounted for. Local Python clock-study unittest failed to import because CatBoost is not installed; hosted study's feature-contract test step succeeded. Direct artifact and log transport through the local `gh` client was forbidden; the connector supplied the artifact. These are environment limitations, not a failed hosted fit.

## Release readiness and owner dependencies

| Area | Current evidence | Gap / next action |
|---|---|---|
| Engineering and integration | Offline tests and earlier synthetic same-booking integration/preview are green at their stated SHAs. | Verify eventual exact release SHA and deployment environment; synthetic evidence is not a customer trial. |
| Source and ML | Historical source-backed fits and retrospective comparison above exist. | Obtain lawful retained original as-of schedule/source receipts, rights, and independent prospective outcomes; evaluate calibration and advisor utility without selecting on exposed data. |
| TravelPlex | No evidence in this session of partner/traveler permission or actual customer acceptance. | Owner coordinates explicit partner and traveler permission and a human-supervised trial; Mahid and Almurtada coordinate AeroDataBox acquisition, rights and retention. No paid calls are authorized here. |
| Operations | Existing safeguards and offline recovery tests exist. | Owner commissions authorized hosting, persistent storage, retention and tested backup/recovery, and validates source access without exposing secrets. |
| Release decision | **LIVE_CUSTOMER_HOLD**. | Clear the real source, consent, operational and independent outcome gates before any real customer use. Do not equate historical fit count or test count with readiness. |

The owner directive sets experiment freeze 27 December 18:00 PST, code/evidence freeze 28 December 20:00 PST, and delivery deadline 28 December 23:59 PST. These deadlines do not create missing evidence. No new source acquisition, real traveler data, paid provider call, outbound communication, production deployment or booking action occurred in this readback.
