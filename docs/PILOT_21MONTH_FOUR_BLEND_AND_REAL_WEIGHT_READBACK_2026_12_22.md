# 21-month genuine BTS model combinations and saved-weight CPU inference

## What actually ran

**Completed genuine four-fusion 21-month experiment:** [GitHub run #51031022842 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51031022842), both source/preflight and original BTS-model jobs passed at source SHA `5bac9040c9c267f85be9df4b7b5ad125dfba0d1c`. I downloaded the actual research model archive **artifact #17536882254** and verified its `report.json` SHA-256 `2072a20e064d18dcc2e4167a40cb8701a85bd342e08fa85153364a316f566988`. It contains eight genuine fitted static schedule models and their train-only vocabulary, with four fixed untrained blends scored per cancellation and material60 head, exactly 285,714 scheduled 2026Q2 flights (the one material label that was unknown stayed unknown). All measurements are from an already-examined retrospective period, not a future test or genuine original T−2/T−6 issued/received source.

**Mixed experiment result, not automatic model promotion:** Cancellation logistic+XGBoost equal-weight mixture captured **1,121** of 3,292 cancellations in 28,608 daily top-10% reviews, compared with **1,095** for XGBoost and **1,088** for logistic. Its AUC **0.7425** was slightly above logistic **0.7423**, but its Brier **0.0113302** and ECE **0.009034** were both worse than logistic's **0.0113260 / 0.008611**, so this is a rank/capture-only improvement on exposed data. For material60, the four-family equal mixture improved calibrated Brier **0.0787259** compared with best original single CatBoost **0.0788474** and AUC **0.6838** versus original logistic **0.6796**, but captured **5,403** material events versus logistic **5,453**. Logistic+CatBoost captured **5,462** with Brier **0.0787441**, but ECE **0.026530** was worse than CatBoost's **0.020167**. None establishes independent customer value or a deployable winner; all score data use nine static BTS schedule features without proven as-of issue/receipt clocks.

We are one team: the original Mahid/Almurtada/Claude saved V1/V2/V3 model files and training research are not overwritten or substituted. These are separate simple **static schedule** research fits, not new live airline information.

## Matched 2026 April–June actual scorecard, from eight original weights

All models used **1,142,856 original 2025 training flights** for cancellation, **285,714 2026Q1 calibrating flights**, **285,714 original 2026Q2 comparison schedules**; material60 had one unknown outcome. This was an equal-month-cap research sample, not the entire national population. All-scheduled daily top-10% selection uses **28,608** review slots, and unknown outcomes were not converted to on-time. Comparison observations had already been viewed in previous Travnr studies.

| Cancellation (3,292 known events) | Calibrated Brier ↓ | ROC AUC ↑ | AP ↑ | ECE ↓ | Caught at 10% | Known false reviews |
|---|---:|---:|---:|---:|---:|---:|
| 2025 prevalence constant | 0.0114001 | 0.5000 | — | — | 342 | 28,266 |
| Original logistic SGD | **0.0113260** | 0.7423 | 0.04104 | **0.008611** | 1,088 | 27,520 |
| Original XGBoost | 0.0113820 | 0.7345 | 0.03810 | 0.009458 | 1,095 | 27,513 |
| Logistic + XGBoost (fixed equal) | 0.0113302 | **0.7425** | **0.04125** | 0.009034 | **1,121** | **27,487** |
| Four families (fixed equal) | 0.0113990 | 0.7427 | 0.03944 | 0.012092 | 1,087 | 27,521 |

The four-family mixture achieved 0.7427 AUC, slightly better than 0.7425, but its Brier deteriorated to nearly the constant baseline; **ranking, calibration and advisor intervention burden are different objectives**. Even 1,121 captured implies 27,487 known noncancellation reviews and 2,171 missed cancellations.

| Material60 (25,375 known events) | Calibrated Brier ↓ | ROC AUC ↑ | AP ↑ | ECE ↓ | Caught at 10% | Known false reviews |
|---|---:|---:|---:|---:|---:|---:|
| Original logistic SGD | 0.0794061 | 0.6796 | **0.17062** | 0.032896 | 5,453 | 23,155 |
| Original CatBoost | 0.0788474 | 0.6752 | 0.15635 | **0.020167** | 5,400 | 23,208 |
| Logistic + CatBoost (fixed equal) | 0.0787441 | 0.6831 | 0.16821 | 0.026530 | **5,462** | **23,146** |
| Four families (fixed equal) | **0.0787259** | **0.6838** | 0.17011 | 0.027884 | 5,403 | 23,205 |

AUC/Brier gains on this old sample **do not imply better real partner decisions**; best captured count and best Brier are not the same candidate. These are not prospective T−2/T−6 forecasts with verified original issued/received sources, and no target was promoted.

## Actual new engineering and file inventory

**Actual new P0 inference engineering (I195/T202, CI pending):** A standalone original-saved-weight **research-only CPU readback** now verifies the authoritative report SHA and all eight serialized original model SHA-256 values, reconstructs the exact 2025 train-only one-hot category order, loads actual saved logistic/LightGBM/CatBoost/XGBoost weights, applies their pre-2026Q2 fitted calibration shifts and computes four fixed mixtures for each head. It rejects PNR, outcome, final tail, extra features, mismatched route/time bin, unknown ZIP paths and tampered weight bytes; it shows unseen training categories and any cancellation/material logical contradictions rather than silently suppressing them. This code is not wired to live customers, external mail, real waivers or the combined peer v2/v3 runtime. Source-backed local two synthetic schedule-row readback actually succeeded against artifact #17536882254, including exact original report SHA and all eight fitted original saved weights. New GitHub [genuine-weight readback workflow](https://github.com/HKcode22/ReplitTranvr/blob/pilot/.github/workflows/pilot-static-weight-readback.yml) and 4 negative source-free tests are pending new exact-head CI. The historical GitHub artifact expires according to GitHub retention; the report digest and readback instructions remain in the repo.

| Source code | Why it exists |
|---|---|
| `scripts/pilot_static_bundle_inference.py` | Genuine local original-weight inference for eight previously fitted model files; requires SHA-256 pin and strict nine-source static-token contract |
| `scripts/test_pilot_static_bundle_inference.py` | Adversarial fake ZIP/source pin, 8 model hash, preserved category vector order, invalid time bins, prohibited actual-tail/PNR/labels and calibration checks |
| `.github/workflows/pilot-static-weight-readback.yml` | Independent source-verified GitHub CI: installs pinned CPU libraries, downloads original completed research artifact, rechecks signed report/model hashes and actually scores two synthetic schedule examples, without BTS retraining |
| `examples/pilot-static-weights-two-synthetic-schedules.json` | Two invented static feature-token examples; no names, PNRs, real booking, waiver or actual flight outcomes |
| `.github/workflows/verify.yml` | Fast static Python compilation of both new files, canonical preservation and checkpoint verification |
| `checkpoints-progress/YYYY-MM-DD/` and live handoff/boards | Immutable UTC/Pacific implementation/evidence record, current model and partner-readiness status, next acceptance checks |

## Reproducing the genuine model readback without paid APIs

Only use this once the original GitHub archive is downloaded locally; no new BTS download is required. The 30-day GitHub Actions artifact may expire. The research workflow itself automatically downloads artifact #17536882254 from [#51031022842](https://github.com/HKcode22/ReplitTranvr/actions/runs/51031022842), reads its original ten model files and checks the exact pinned report SHA. Its verified original source HEAD is `5bac9040c9c267f85be9df4b7b5ad125dfba0d1c`.

```bash
PYTHONPATH=scripts python scripts/pilot_static_bundle_inference.py original-research.zip examples/pilot-static-weights-two-synthetic-schedules.json --expect-report-sha 2072a20e064d18dcc2e4167a40cb8701a85bd342e08fa85153364a316f566988
```

The run is a **local research-only saved-weight check**, not a TravelPlex live prediction or permission to contact travelers. Unknown training categories and contradictory nested risk heads are explicit warnings.

## Scientific decision

**NO MODEL PROMOTION.** Preserve original V1/V2/V3 plus new 2025 trained weight lineage. Pursue smaller actual false advisor review burden, independent truly future chronology and original issued/received schedule, FAA/TAF and assigned-aircraft evidence. For a real 4–5-person TravelPlex shadow trial, obtain separate partner approval, compliant private itinerary access and current authoritative waiver/fare/inventory policies; do not treat research-only software as permission to operate.
