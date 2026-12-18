# Multi-season historical BTS experiment — verified evidence (2026-12-17)

[Successful run #50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358), exact code 8a26a114d7ba2bd4fe0bade2995963ea1a7b0929. Artifact ID 17099900810, name travnr-pilot-bts-2024-2026-multiseason, 59,474-byte ZIP, expires January 16, 2027 UTC. Verified by actual workflow logs and downloaded artifact byte hashes.

- 34 monthly CSVs, 9,050,262,428 bytes extracted, 20,002,715 parsed, 2 excluded, 0 unlabeled, 2,400,207 preliminary sampling candidates, 300,000 final sampled, zero sampled duplicate/conflicting identities reported. This does not establish population-wide dedup or representativeness.
- Train 2024-01-01 to 2025-12-31: 210,674 rows (46,652 positives); validation 2026-01-01 to 2026-06-30: 52,778 rows (12,929 positives); sealed historical holdout Jul–Oct 2026: 36,548 rows. Prior Sep/Oct results were seen in earlier development; not pristine project-wide.
- Train step 08:57:35–09:20:13 UTC, ~22m38s including parsing, fitting and evaluation. CPU, five epochs. First 2024-01 download completed 08:50:43; final 2026-10 download completed 08:57:35.
- Model file 104,407 bytes, 8192 weights; exact hashes in [registry](../models/REGISTRY.json). Older artifact has no train-domain support metadata. [Observed monthly inventory](BTS_2024_2026_SOURCE_INVENTORY.csv).

| Validation metric | Model | Constant training-prevalence baseline |
|---|---:|---:|
| Prevalence | 0.244969 | 0.244969 |
| Brier score | 0.179467 | 0.185513 |
| Log loss | 0.542098 | 0.558308 |
| ROC AUC | 0.640245 | 0.500000 |
| Average precision | 0.338916 | 0.244969 |
| Accuracy at 0.5 | 0.747129 | 0.755031 (always negative) |

Brier improvement 0.006046; equal-width ECE 0.037449; 181-day block-bootstrap Brier interval 0.1724–0.1870 (descriptive).
| Hypothetical threshold | Precision | Recall | False alarms | Misses |
|---|---:|---:|---:|---:|
| 0.25 | 0.3365 | 0.5648 | 14,395 | 5,627 |
| 0.35 | 0.3705 | 0.3013 | 6,617 | 9,034 |
| 0.50 | 0.3994 | 0.0640 | 1,245 | 12,101 |
| 0.55 | 0.4108 | 0.0312 | 578 | 12,526 |

At threshold 0.35, 10,512/52,778 validation flights are flagged; almost 63% of flags are false and 70% of actual disruptions are missed. Not deployable. Longer history cannot be declared better or worse than the earlier 5-month model because validation dates differ. No real T-6h lead time, tail-chain, verified waiver or customer workflow evidence. No held-out outcome results or production approval.

Monthly validation: Jan 2026 8,261 flights, AUC .6119; Feb 7,832/.6219; Mar 9,275/.6359; Apr 8,983/.6363; May 9,241/.6404; Jun 9,186/.6758. These show temporal variation, not fairness certification. The actual artifact report contains carrier subgroups and the manifest holds additional calibration/threshold/coverage metrics. The source CSVs were ephemeral, not uploaded; this permanent compact report is not a replacement for controlled long-term model storage.
