# Actual pilot ML: files, where the training ran and verified metrics

**Fast npm test is NOT model training.** It executes isolated regressions and fixtures. The expensive CPU training ran in GitHub Actions on the pilot branch. Open the exact run → comparison job → expand the training step to inspect commands, elapsed time and evaluation output.

| Research task | Executed source files | Actual GitHub Actions training run |
|---|---|---|
| Original 300k-sample historical feature-hashed JS logistic | server/ml/model.mjs; scripts/train.mjs; scripts/run-multiseason-local.sh; .github/workflows/train-multiseason.yml | https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358 |
| Download 34 monthly BTS sources and clean/extract 1m shared cohort | scripts/download_bts.py; scripts/prepare-challenger.mjs; .github/workflows/research-challengers.yml | https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105 |
| Logistic learning curve 150k/300k/704k, calibration and histogram gradient boosting | scripts/compare_models.py ; actual step Train sklearn challengers | https://github.com/HKcode22/ReplitTranvr/actions/runs/50224640333 |
| Cancellation and operated-delay classification, threshold probabilities and q10/q50/q90 quantile regression | scripts/separate_targets.py ; actual step Separate cancellation and conditional operated-delay models | https://github.com/HKcode22/ReplitTranvr/actions/runs/50272965698 |
| CatBoost vs LightGBM on baseline/rich schedule, 2024 historical-rate ablation, direct serious event model | scripts/compare_rich_models.py ; actual step Rich schedule, frozen historical rates and CatBoost/LightGBM challengers | https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105 |
| Equal daily material-event review budget | scripts/review_budget.py, scripts/separate_targets.py | https://github.com/HKcode22/ReplitTranvr/actions/runs/50300751124 |
| Portable trained sparse-logistic research candidate and Node parity | scripts/export_candidate.py, server/ml/portable-candidate.mjs, scripts/verify-candidate.mjs | https://github.com/HKcode22/ReplitTranvr/actions/runs/50300751124 |
| Tail-chain coverage/association, NOT an ML training run | scripts/tail_chain_audit.py | https://github.com/HKcode22/ReplitTranvr/actions/runs/50455001973 |
| IEM TAF source coverage, NOT an ML training run | scripts/weather_archive_probe.py | https://github.com/HKcode22/ReplitTranvr/actions/runs/50455002018 |

**Measured reality:** 20,002,715 historical BTS records in 34 months, sampled down to 1m; 704,018 fit, 83,307 Jan–Mar calibration reserve, 90,629 Apr–Jun development evaluation. CatBoost base Brier .163130/AUC .705194; adding all richer schedule fields did not improve Brier/AP; frozen 2024 history improved a matched comparison slightly. Direct serious-disruption CatBoost at a 10%-daily review budget identified 1713 of 8021 serious cases (21.36% recall), with many misses. These are retrospective development statistics, not live T−6 proof.

The reference demo loads the **older** JS model.json, SHA256 71aaaaa759f1e12363bb4878824d9ced5c64e2dfe9d2f72cefcb2b96a0d36a4b; it does NOT silently serve trained CatBoost. Python model candidate JSON is research-only, and the full CatBoost/LightGBM trees have not been promoted as a serving artifact. The GitHub Actions artifact storage is temporary: no 9GB CSVs were added to Git or PostgreSQL. Report links: reports/BTS_2024_2026_CHALLENGERS.md, reports/BTS_2024_2026_SEPARATE_TARGETS.md, reports/BTS_2024_2026_RICH_FEATURES.md.

**Why not recategorize BTS timestamps as T−24/T−6/T−90?** Reported actual departure/arrival, eventual delay and tail, scheduled time, and cause codes can describe when an event eventually occurred. They do not tell us which schedule version, weather forecast, prior-aircraft assignment or status message the agency knew 24h/6h/90m before flight. A final observed outcome can label real previously captured prediction-time observations; it cannot manufacture missing input snapshots. See server/ml/temporal-evidence.mjs for the fail-closed issuance/receipt/available-at-cutoff contract. Sorting postflight events into horizon buckets is useful retrospective association, not genuine past-horizon prediction.

**GPU/Colab:** not needed for current 1m-row tabular CatBoost/LightGBM; CPU GitHub Actions already completed the heavy jobs. A GPU cannot fix unknown as-of flight features. Avoid re-downloading 9GB for email/UI/docs-only edits before Sunday.

## Accessible website evidence screen
The anonymous pilot server now serves `/research`: a dated, static and source-linked table of actual rich CatBoost/LightGBM experiments, all three research output families, and explicit **not deployed/not T-minus-qualified** caveats. The homepage remains the earlier registry-verified logistic reference. The screen is documentation, not a runtime endpoint for newer trained model weights. The new three-family reconciliation module and `npm run targets:example` are mathematical/fixture correctness checks, not a new historical fit or market success.
