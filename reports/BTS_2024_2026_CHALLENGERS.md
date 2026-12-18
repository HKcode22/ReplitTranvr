# One-million-record challenger experiment — verified December 18, 2026 UTC

Exact [successful run 50224640333](https://github.com/HKcode22/ReplitTranvr/actions/runs/50224640333), code 9111f4d88ae80519b9a5137ab868f33e063c8986, [artifact 17196956211](https://github.com/HKcode22/ReplitTranvr/actions/runs/50224640333/artifacts/17196956211). Downloaded actual ZIP and inspected comparison.md, cohort.json, challenger-report.json. Artifact ZIP SHA-256 5aca5d97671d41c9c31bc39357b3486122f3ffc0b631f4b97a16ba4b5b826712; expires Jan 17, 2027. This run exports aggregate evidence only, NOT candidate weights or a serving model.

34 official months acquired; 20,002,715 parsed, 3 excluded, 20,002,712 eligible observed labels, 1,000,000 sampled, no sampled duplicates/conflicts reported. 704,018 train (2024–25), 83,307 calibration (Jan–Mar 2026), 90,629 comparison (Apr–Jun 2026), 122,046 held out (Jul–Oct, not exported/evaluated). Comparison has 21,501 positives. These are the same rows for all compared candidates, with nested training-only subsets for sklearn learning curve. This run predates the later per-month QA revision; it does not certify that revision on the whole population.

| Model | Brier ↓ | Log loss ↓ | AUC ↑ | AP ↑ | False flags at .35 | Misses at .35 |
|---|---:|---:|---:|---:|---:|---:|
| Constant training prevalence | .18115 | .54843 | .50000 | .23724 | 0 | 21501 |
| JS hashed logistic | .16950 | .51746 | .67536 | .37385 | 7914 | 15775 |
| JS calibrated | .16989 | .51732 | .67536 | .37385 | 6228 | 16759 |
| Smoothed route rate | .17876 | .54168 | .57591 | .28726 | 205 | 21365 |
| sklearn logistic 150k | .17104 | .52152 | .66996 | .37314 | 12780 | 13151 |
| sklearn logistic 150k calibrated | .17061 | .52006 | .66996 | .37314 | 9129 | 14943 |
| sklearn logistic 300k | .16834 | .51367 | .68055 | .38378 | 11772 | 13325 |
| sklearn logistic 300k calibrated | .16920 | .51625 | .68055 | .38378 | 10175 | 14129 |
| sklearn logistic 704018 | .16621 | .50755 | .69070 | .39587 | 11178 | 13224 |
| sklearn logistic 704018 calibrated | .16768 | .51219 | .69070 | .39587 | 11153 | 13238 |
| Histogram gradient boosting | .16398 | .50102 | .70166 | .41427 | 10531 | 13261 |
| Histogram gradient boosting calibrated | .16531 | .50544 | .70166 | .41427 | 13960 | 11520 |

**Interpretation:** larger nested training samples improved this logistic learning curve. Uncalibrated gradient boosting is the strongest candidate on these aggregate loss/ranking measures, not an approved winner for customer use. At .35, 8,240 correct flags / 18,771 total flags = 43.9% precision; recall 38.3%. About 61.7% of positives missed. Calibration did not universally improve Brier or log loss, and changes the alert burden. No final test selection, live data or flight-specific time-aware validation. The demo still uses the older verified 34-month JavaScript artifact, not these candidates.

Observed warning: sklearn 1.6.1 with later SciPy 1.18.1 produced OptimizeWarning for iprint solver option; workflow succeeded. The next experiment pins SciPy 1.15.3 and will recheck; do not describe warning as a failed fit. The next run also adds separate cancellation and conditional delay >=15/30/60/120-minute models and quantile regression; these have not yet been empirically verified at this checkpoint.
