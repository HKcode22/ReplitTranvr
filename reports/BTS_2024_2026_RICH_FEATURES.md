# Rich schedule and model family experiment — verified December 18, 2026 Pacific

[Successful run 50433523105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105). Source SHA 11e4734298b8290a18be17fda2bce1787d021ddc; artifact 17289428902; ZIP SHA256 9bf2355cc89faf73efb49b31b626d53e526df8cf71d95aed79e614523edbc8a7. Inspected the actual artifact rich-model-report.json and cohort.json. 34 months, 20,002,715 raw reported rows; 1,000,000 sampled; 704,018 fit, 83,307 Jan–Mar calibration reserve, 90,629 Apr–Jun comparison; 122,046 historical holdout rows not exported or evaluated. Inventory includes all observed column names per month, only first 1,000 structurally valid records per development month for limited nonblank sampling. The rich train sample had one missing scheduled elapsed time.

| Model | Brier (lower) | AUC (higher) | AP (higher) |
|---|---:|---:|---:|
| CatBoost base 9 tokens | 0.163130 | 0.705194 | 0.422587 |
| CatBoost richer schedule | 0.163220 | 0.705456 | 0.420455 |
| LightGBM base | 0.165299 | 0.695101 | 0.404449 |
| LightGBM richer schedule | 0.167366 | 0.685560 | 0.390262 |
| Direct material >=60 CatBoost | 0.078222 | 0.681940 | 0.164361 |
| Direct material LightGBM | 0.080040 | 0.654548 | 0.146621 |
| Matched CatBoost, no historical rates | 0.166464 | 0.693191 | 0.403624 |
| Matched CatBoost, frozen 2024 historical rates | 0.165002 | 0.699404 | 0.408173 |

**Interpretation:** more schedule columns did NOT improve CatBoost probability accuracy or AP, and made LightGBM worse. The frozen earlier-year history helped modestly in an ablation restricted to matched fit rows; the 120-day archive-publication buffer is an assumption, not a verified source receipt. At a same-day 10% review budget on 90,629 comparison flights containing 8,021 material events, direct CatBoost captured 1,713 material events: 21.36% recall, 18.99% precision, 7,306 false reviews and 6,308 missed events. This is not an adequate commercial prediction service and not a valid claim of superiority over FlightAware.

No live original schedule revision, actual T−6 prediction receipt, independently assigned tail or qualified weather feature was included. The July–Oct historical holdout remains unevaluated in this run, but past related analyses mean the overall project requires a fresh independent future assessment.
