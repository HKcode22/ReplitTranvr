# Real official BTS 2024 same-cleaned-cohort CatBoost six-family benchmark

**Execution:** [GitHub Actions 50477543604 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604), exact code `1cb518d8343f5011ec8f9448602c6030cb26f650`. [Download six fitted .cbm research models and measured reports](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604/artifacts/17305403873) (GitHub Actions artifact retention 30 days). The preceding CatBoost CI attempts failed from an extra exporter bracket and subsequently a NumPy int8 accumulation overflow, both repaired before this successful run. The failed attempts are recorded in [CHECKPOINTS](../governance/CHECKPOINTS.md), not hidden or presented as a scientific failure.

## 1. Identical cleaned official-source cohort; no future-label leakage

Four official BTS January–April 2024 source months. **2,240,444** rows parsed, 120,000 schedule-first sampled. January **29,428** fitting examples, February **27,654** calibration, March **31,917** development, April **31,001 sealed/unexported**. All six target families use their **own** observed-label eligibility; one sampled January extreme departure-minute value was excluded from operated and direct material targets but not from independently known cancellation.

The new Python training bridge does **not** create a separate cleaning or target-label implementation: it uses the existing JavaScript `loadPublicCsv`, `normalizeFlight` and `familyLabel` to produce temporary Jan/Feb/March rows only. The recorded source SHA catalog and source-cleaning census must agree exactly with the Node model report, and **every per-head development Node probability** is reproduced exactly enough to assert a Brier difference under 1e-8. No April outcomes, PNR/passenger attributes, source hindsight feature or final tail were exported. The source/date/target parity and model artifacts are verified by CI. The temporary development JSONL is NOT included in uploaded artifacts.

Fixed candidate: **CatBoost 240 iterations, depth 6, learning rate .06, L2 leaf regularization 6**, seed 20261219, January categorical-statistic fit, *single-intercept only* adjustment using February labels, March comparison. Neither March nor April was used for hyperparameter search or early stopping. These are retrospective BTS final-schedule proxies, **not** authentic T−6 observations.

## 2. Actual matched March model-quality metrics

CatBoost and the existing nine-token Node logistic are evaluated on exactly the same known-label schedule records for each head. ECE is equal-width-bin **descriptive** expected calibration error, not proof of prospective calibration. Lower Brier/log loss/ECE is better; higher AUC/AP is better.

| Outcome | Node Brier | CatBoost Brier | Node AUC → CatBoost AUC | Node AP → CatBoost AP | Node ECE → CatBoost ECE |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cancellation | **.008567** | .008580 | .4609 → .4356 | .00726 → .0069 | **.0018 → .0022** |
| Operated >=15 min | .162046 | **.157893** | .6354 → .6617 | .2867 → .3214 | .0613 → **.0495** |
| Operated >=30 min | .117005 | **.114436** | .5974 → .6338 | .1688 → .1954 | .0477 → **.0370** |
| Operated >=60 min | .066059 | **.065299** | .5760 → .6060 | .0839 → .0934 | .0295 → **.0237** |
| Operated >=120 min | .025708 | **.025567** | .5664 → .5522 | .0305 → .0296 | .0077 → **.0071** |
| Direct material cancel OR operated >=60 | .074250 | **.073180** | **.5563 → .5467** | **.0871 → .0852** | .0416 → **.0332** |

**CatBoost improves March Brier for five of six heads**, including the material event. It improves AP/AUC substantially for operated >=15/30/60. Cancellation AUC becomes even worse than the already weak Node AUC, and material AUC/AP also deteriorate despite better Brier. The material CatBoost Brier of **.073180** beats the January-only constant of **.073544** by only **.000365**. The operated >=120 CatBoost Brier still does NOT beat its train-only constant (.025537). Therefore the models do **not** establish a generally reliable ranking or pass an across-family baseline gate.

Paired 31-service-date March bootstrap interval for **CatBoost minus Node** Brier on direct material is **[-.001384, -.000718]**, descriptively favoring CatBoost *on this development cohort*. This is not a future holdout or prospective confidence interval and cannot be used to authorize alerts. The other matched intervals and per-family reliability-bin tables are in the actual uploaded report.

## 3. Fixed 5/10/20% material-event review capacity

All 31 March service dates, the same **31,917** material-eligible flights and **2,492** observed material outcomes:

| Predeclared daily review capacity | Reviews | Node logistic captured | CatBoost captured | CatBoost recall | Uniform random daily expected captured |
| --- | ---: | ---: | ---: | ---: | ---: |
| 5% | 1,614 | 115 | **128** | 5.14% | 125.97 |
| 10% | 3,207 | 258 | **271** | 10.87% | 250.30 |
| 20% | 6,397 | **591** | 588 | 23.60% | 499.45 |

The research-only CatBoost material queue is still **near uniformly random capture at 5/10%** (128 vs 126, 271 vs 250), missing 2,221 material events at 10% with **2,936 false reviews**. It does not establish real agency advisor value, earlier availability than an incumbent live status feed, fewer customer problems or acceptable interventions. Do not cherry-pick a capacity based on favorable results.

## 4. Exact model artifact registry

These six **genuinely fitted** CBM model files are stored only in the run's 30-day artifact; each model's SHA256 came from the actual bytes after training (source repository not modified with binary assets). SHA binding proves local artifact identity, **not** external signing or production authorization.

| Model filename under artifact `catboost-cohort/models/` | SHA256 |
| --- | --- |
| `cancellation.cbm` | `76bca4df9f04a58cc019a459f29e4a9f975fd4a30d9ecb469ba310652beecdec` |
| `operated_15.cbm` | `4bf495d5c6224288a380cfd18b12da06a0fcf7bff3d2fd887a3079ca2888db5c` |
| `operated_30.cbm` | `e135cf543d5d8bbcdeecba8cb0a2722442654c36f2501f9058058a78dcf8ff85` |
| `operated_60.cbm` | `1df20d4c138f9458b4232c5e27f4e18b249aef8e69a4db143880475deb50ebd5` |
| `operated_120.cbm` | `4d6fcba0ae99f5ceeb0aeeae57a2844bed1ffae100b98299c676ea5bbb207152` |
| `material_60.cbm` | `73f11b80bfc7fed11f9a096544a86dfe090a0da6d380af23a0ee5524f91f2a08` |

The workflow does not publish an endpoint or replace the original registered 34-month anonymous historical model. No database was written. The artifacts are not a permanent model registry or customer-approved package.

## 5. Scientific decision for Sunday

**ML research pipeline and matched real-data model training: ENGINEERING VERIFIED. New customer risk model: NOT RELEASED.** The improved material Brier is real on the frozen March development sample, but material ranking/review utility is still weak, cancellation AUC is subchance, February-only calibration can shift with time, and April has not been evaluated. No independently issued T−24/T−6/T−90 inputs, actual source-availability receipts, independent true physical gate-out, real airline waivers, licensed itinerary data or independently accepted partner outcomes are present.

Next research decision is **a new genuinely time-separated external cohort and better validated dynamic source evidence**, not another round of tuning March or choosing only the winner head. The earlier 34-month CatBoost numbers [belong to a different temporal cohort and cannot be pooled as same-run proof](BTS_2024_2026_RICH_FEATURES.md). Sunday December 20 can accurately demonstrate the research results and synthetic advisor proof, not operational flight disruption alerts.
