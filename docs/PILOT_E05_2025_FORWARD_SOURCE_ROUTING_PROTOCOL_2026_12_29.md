# E05/E06 — chronological source-compatible specialist vs dropout: 2025-only research protocol

**Frozen before first new CI model fit:** 2026-12-30T05:02:52.048Z (Dec 29, 2026, 09:02 PM PST).  
**Source parent:** `7fa667a3686741841c3362d548857407475a037d`; new experiment is implemented on `pilot` only; source-backed CI and saved weights **NOT YET VERIFIED**.

## Problem

Original E05 all-year 2025 fit/Jan2026 calibration/Feb–Mar exposed diagnostic proved standard dropout often beats the 50%-both-family stronger-dropout mode in synthetic missing FAA conditions. But those exposed February–March results CANNOT be used for candidate selection. Original E06 already assessed *hyperparameters* on two earlier 2025 folds; this new scientific question is **different**: do separately trained source-compatible specialists vs standard missing-family dropout consistently preserve raw risk discrimination, proper probabilities and fixed human review ranking on two pre-2026 chronological source conditions?

## Prespecified population, fixed data lineage, chronological split

Reuse the existing source hash-verified `pilot_e05_full_year_faa_robustness.py` original BTS/FAA loaders and saved source contract. Fetch only **Jan–Oct 2025** BTS monthly schedule-selected capped national sample filtered to six hubs; original FAA historical source `verify()` checks the existing permitted archive and only feature timestamps for those 2025 months are evaluated. **No 2026 BTS outcomes, January 2026 calibration, February/March 2026 exposed development, or protected April 2024 target labels** are loaded. The first fold trains Jan–Jun 2025 and diagnoses Jul–Aug 2025. The second trains Jan–Aug 2025 and diagnoses Sep–Oct 2025. No 2025 validation month appears as training in its own fold and the two validation sets are disjoint, while first-fold validation rows may become permitted training for the later fold, as standard in expanding chronological validation. Check actual per-fold train and validation positive/negative labels ≥100 and ≥100 original origin and peer FAA source observations; otherwise **SOURCE_SUPPORT_HOLD_NO_FIT** before any fit. No target-dependent source masking or sample selection; label integrity checks are mandatory.

## Predeclared models and resource bound

For each fold and each of cancellation and composite Material60, fit exactly five original E05 model variants using original LightGBM parameters and fit-only categorical dictionary: `CLEAN_FULL`, `DROPOUT_FULL` (fixed 25%-each training-only source-family stress), `ORIGIN_SPECIALIST`, `PEER_SPECIALIST`, `STATIC`. Two folds × two heads × five original variant modes = **20 native LightGBM fit executions** if support passes. These are 20 original-source chronological refits of **previously known model designs**, not 20 invented independent model architectures. No stronger-dropout retraining, no hyperparameter search, no final 2026 fit, no live serving change. Parallel max two independent target workers per fold; original native text weights must hash SHA256 and reload to reproduce all validation scores. Native and source receipts are uploaded for evidence.

## Fixed four simulated FAA source states and candidate routing

For each fold and head independently, apply the same four hypothetical evaluation masks on the same Jul–Aug or Sep–Oct *scheduled* flight roster: `NOMINAL`, `ORIGIN_UNAVAILABLE`, `PEER_UNAVAILABLE`, `ALL_FAA_UNAVAILABLE`. Original source-only feature values are preserved separately. A fixed **label-free** specialist mapping is chosen before looking at any score:

| Simulated source situation | Fixed routed specialist |
|---|---|
| No family removed | CLEAN_FULL |
| Origin FAA features removed | PEER_SPECIALIST |
| Peer FAA features removed | ORIGIN_SPECIALIST |
| All FAA families removed | STATIC |

Compare that fixed route on each scenario against `DROPOUT_FULL` and `CLEAN_FULL` on **identical 2025 validation flights** with raw probabilities. Verify the expert has no input features from the masked family and is invariant to source-null changes. Do NOT fit a post-hoc weighted mixture, use 2025 validation labels to route a specific flight, or assert absence means a real outage.

## Metrics and decision

Report by fold × target × scenario: original known-outcome counts; native SHA and categorical order; raw **Brier (primary descriptive proper loss), AUC, average precision, ECE**; paired bootstrap Brier with service date blocks (95% **descriptive** uncertainty); all-scheduled 5/10/20% daily advisor review capacity, missed known events, false reviews, and unknown-outcome reviews. No January 2026 calibration or exposed February/March 2026 for selection. A fixed route outperforming standard dropout in both validation folds is a descriptive candidate for **subsequent independent selection work only**, not a production model decision. Disagreement between folds or weaker Brier/capture is a valid negative finding. No prospective evaluation, original receiver custody, authentic schedule T-minus, provider rights, causal real outages, national generalization or partner/customer accuracy is established.

**Hard flags:** `protectedMonthsOpened=false`, `january2026Opened=false`, `febMarch2026Opened=false`, `originalSourceReceiptClocksVerified=false`, `independentHoldoutEvaluated=false`, `developmentUsedForSelection=false`, `januaryUsedForSelection=false`, `partnerApproved=false`, `customerReady=false`, `promotionAllowed=false`. `LIVE_CUSTOMER_HOLD` unchanged. L0 research preview separate from consented L1 limited human-only shadow and later L2 independently validated predictive release.
