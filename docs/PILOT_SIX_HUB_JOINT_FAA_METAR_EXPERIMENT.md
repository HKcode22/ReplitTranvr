## New real cross-source experiment — FAA + IEM weather on identical flights

This is new production-isolated source-research engineering, not model advice. A full existing GitHub-hosted source workflow downloads the original 10-month BTS six-airport cohort, audits original FAA event and plan Parquet source, acquires 60 actual public IEM METAR airport-months, and refuses mismatched original flight SHA or future receiver timestamp claims BEFORE fitting. The Python four-group CatBoost comparison trains 2 static plus 12 FAA/METAR/joint models, comparing cancellation and material60 at T-6 and T-2 on identical flight identities. Nine, 21, 27, and 39 features are distinct per group, no fake 163-source parity. Model outputs include real fit seconds, raw and calibrated Brier/ROC AUC/AP, false reviews at fixed advisor capacities, actual feature importance, date-block uncertainty, individual Apr/May/Jun and each of six airports. Training CI is pending. Archived FAA signature and IEM time remain historical proxies, not original received airline data. No production/customer scoring or model promotion.


## First CI failure and correction

Exact original first joint source workflow [#50802443813](https://github.com/HKcode22/ReplitTranvr/actions/runs/50802443813) FAILED in source-free regression before downloading any flight records. The source correctly rejected an invalid 17-column weather matrix with a specific error; the test asserted an incorrect error-message regex. Corrected the assertion to the real source refusal without weakening source-quality checks. The new original-source CI must run before any model comparison can be called successful.


**Updated real outcome:** 14 genuine fits completed in [#50802719061](https://github.com/HKcode22/ReplitTranvr/actions/runs/50802719061), but job FAILED **only during postfit JSON verification** because it requested wrong receipt boolean. Exact field fixed and aggregate artifact retention enabled; see [full source audit](PILOT_SOURCE_BACKED_MODEL_AUDIT_2026_12_21.md). New original-source run is pending, no certified joint artifact yet.
