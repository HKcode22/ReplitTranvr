# E05 — prespecified stronger correlated FAA-source outage training challenge

**Written:** 2026-12-30T04:33:43.908Z (Dec 29, 2026, 08:33 PM PST)  
**Branch:** pilot; **base:** `5a99bb68d9eff7c2aaadaa0c773cffc0ee135f53`  
**Status:** IMPLEMENTED/PREFIT. Native fit and model evidence are **PENDING** exact source-backed GitHub Actions. No model promoted or approved for TravelPlex.

## Question and distinction from completed E05

Does deliberately training the SAME 2025 source-rich LightGBM model with more **correlated family outages** improve calibrated probabilities and fixed advisor-review capture when FAA family features are missing, compared with existing standard 25%-each dropout, at the cost of clean-source performance? Previous E05 already compared clean, standard dropout, origin-only, peer-only and static specialists; this experiment is an **additional missingness severity contrast**, not a claim the baseline fits are novel.

## Frozen inputs and role boundaries

Reuse the original verified E05 15-month BTS/FAA source loader, original raw source hashes/census, exact same sampled 6-hub schedule population, source-only FAA event features, train-only categorical vocabularies, LightGBM `PARAMS` and native text reload/parity. January–December 2025 is training, January 2026 calibration, February–March 2026 exposed diagnosis, April 2024 and the blind/protected test remain inaccessible. Original FAA program plans are not features; archived sources are retrospective as-of proxies without actual receiver custody. No paid AeroDataBox or new METAR request.

## Prespecified candidates, masks and outcomes

For each of cancellation and composite Material60, refit the original **five** E05 modes as fixed controls (`CLEAN_FULL`, `DROPOUT_FULL`, `ORIGIN_SPECIALIST`, `PEER_SPECIALIST`, `STATIC`) plus exactly one **new** `STRESS_DROPOUT_FULL` mode: 6 native fits per target, 12 operations total if source support holds, of which only **2 are new challenger designs**, 10 are comparator refits. All modes use their respective original source feature schemas and the original unmodified labels and hyperparameters; no hyperparameter search.

Source outage assignment is deterministic, SHA256 from `travnr-e05-stress-v1|DATE|ORIGIN` and selected by a fixed modulo-eight bucket, with distribution nominal 2/8, origin missing 1/8, peer missing 1/8, all FAA missing 4/8. This is applied **only to training rows**, sharing the same outcome-independent daily origin state. Calibration and development inputs are not overwritten while preparing training; the four evaluation scenarios separately mask declared FAA families for ALL candidates on identical flights. The distribution is synthetic stress, **not** a real provider outage-rate estimate or a legal qualification for missing inputs.

For both targets, compare fixed January nominal-intercept calibrated predictions on the **same** Feb–Mar development rows and known-outcome subset, plus 5/10/20% all-scheduled advisor-review capacity with unknown outcomes retained. Report Brier, AUC, AP, ECE, daily paired Brier difference/interval and fixed capacity true/false/missed/unknown if supported by existing helpers. Key primary contrast is new stress dropout minus ordinary dropout in each source scenario; additionally compare to clean/full baseline, prevalence and compatible specialists. No outcome-dependent assignment, target leakage, retrospective scenario calibration selection or post hoc feature revisions.

## Decision and stopping rule

If original source/role checks or any of three role support counts fail, issue transparent `SOURCE_SUPPORT_HOLD_NO_FIT` and report **zero** new fits; never lower coverage floors after seeing results. Otherwise write native weights, original source receipt and exact fit model SHA/categorical dictionary, calibration maps, per-scenario metrics and cap audit. All comparisons are **retrospective descriptive**: do NOT pick a production winner, recalibrate on Feb–Mar, reuse protected outcomes or claim the stress model improves real live prediction. A robust successor needs earlier-fold validation and original lawful source availability. An inferior or unchanged result is a valid negative result.

**Non-release flags:** `historicalReceiverReceiptVerified=false`, `independentHoldoutEvaluated=false`, `developmentUsedForSelection=false`, `customerReady=false`, `promotionAllowed=false`. L0 research demonstration remains separate from authorized L1 human-only feasibility and L2 independently validated predictive operations. `LIVE_CUSTOMER_HOLD` remains.
