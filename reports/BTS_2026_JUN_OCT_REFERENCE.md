# Reference pilot model — June–October 2026 BTS

**Verified GitHub Actions run**: [49982604383](https://github.com/HKcode22/ReplitTranvr/actions/runs/49982604383). This historical result is **not** the new multi-season result, and it was trained from earlier source code commit \`09bc4d8a99561e52c4c92cff255dd06b1952333f\` (later engineering changes are not retroactively verified).

**What was executed:** 5 official BTS monthly CSVs, June–October 2026. 3,041,239 flight records parsed; uniform capped 150,000-row sample. 96,744 training rows (through Sep 6), 23,579 validation rows (Sep 7–Oct 1), 29,677 sealed historical test rows (Oct 2 onward). The preceding five-month experiment used a **fractional chronological split** and is not the predeclared multi-season study.

| Validation-only metric | Model | Constant training-prevalence baseline |
|---|---:|---:|
| Positive prevalence | 0.2361 | same |
| Brier (lower better) | 0.16948 | 0.18326 |
| Log loss (lower better) | 0.51581 | 0.55388 |
| ROC AUC | 0.68536 | 0.50000 |
| Average precision | 0.39789 | 0.23614 |
| Equal-width expected calibration error | 0.0417 | not measured |

At hypothetical 0.35 threshold: precision 0.3923, recall 0.4704, 4,057 false alarms and 2,949 misses in validation. **No operational threshold approved; no T−6h or prospective outcome verified.** These numbers cannot be claimed as real customer accuracy. Validation temporal drift is material: early October and September subgroups differ, and older unobserved operational regimes are not represented.

## Exact BTS extracted CSV source digests — observed in run (SHA-256)
| Monthly CSV | Source rows | SHA-256 |
|---|---:|---|
| \`bts_2026_06.csv\` | 607,577 | \`caf8ac533822bc40c11a3c56501ae95dfcba6aa0dde377637b8724cba5cb2aab\` |
| \`bts_2026_07.csv\` | 631,970 | \`8bfb524f10ae2c30048e91f4cf1e4910dadca217eb68b9b12b5ac16ab3bf4c34\` |
| \`bts_2026_08.csv\` | 608,389 | \`a5e1f6db4d53d5c924edc4e75d0b5615e101bf7b8dfc64ba832e4901968bd2e6\` |
| \`bts_2026_09.csv\` | 570,266 | \`9bcf78608eb40b96a91385903183184bdd07aef5ffe233ea83bf286e7aa59253\` |
| \`bts_2026_10.csv\` | 623,037 | \`49e1a4d7aaa61d283aa4061954f854a41e5b88c457401df5257a95618eab00b4\` |

Source URL pattern: \`https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_<month>.zip\`. Individual CSVs live only on GitHub's ephemeral runner or Replit's local \`pilot-data/\` if downloaded. The model weights \`model.json\` and exact \`manifest.json\` are in the GitHub Actions artifact, **not in the Git repository or PostgreSQL**. Artifact retention is bounded and no long-term registry is commissioned.

For detailed calibration/carrier/error slices: [original GitHub run](https://github.com/HKcode22/ReplitTranvr/actions/runs/49982604383). This fixed report allows a software/data engineer to inspect actual results directly in the branch without an Actions download.

**Validity limit:** only retrospective US domestic data; no verified as-of source issuance, tail-chain reliability, agency/GDS outcomes, exact physical departure labels or customer benefit. Earlier tests and analysis looked at some Sep/Oct validation metrics, so a later July–Oct historical "test" is not pristine across all the pilot's prior iterative development.
