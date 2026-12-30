# E04 — original BTS source-origin mix sensitivity of matched model loss

**Prespecified:** December 29, 2026 Pacific / December 30 UTC, before this new outcome readback workflow runs.
**Branch:** `pilot`; **base:** `fb96f770c5e52d6819bc3148daefecd81f22627d`.
**Research aim:** Determine whether the model ranking and calibrated Brier scores from the already-exposed February–March 2026 **sampled six-hub BTS cohort** are sensitive to the difference between sampled ORIGIN distribution and the independently verified **full original BTS six-origin identity source population**.

## Why this is new and not another existing census

The pinned source-only E04 transport study already verified 90 origin-month sampling cells, original 1,892,037 BTS six-origin source identities, retained 392,054 BTS-source schedules (20.72%), and original month/origin inclusion skew. **It explicitly did not inspect model labels or loss.** The pinned E04 model artifact independently verified eight retrospective native fits, 51,878 exposed development schedules, per-origin/outcome subgroup losses and native model-weight SHAs. This study combines those *two completed evidence streams* to assess **Brier-score fragility to the observed source-origin mix**; it does not re-run an original source fetch, refit a model, or infer actual live accuracy.

## Prespecified calculation

1. Download exact prior E04 full-year rich artifact **18148758218**, verify ZIP SHA-256 `c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63`, complete 15 original BTS / 90 METAR receipts, eight native LightGBM weight/model hashes, role receipt, sample frame, original target nestedness, origin subgroup row/event conservation and all-scheduled review receipt through the existing `audit_pilot_e04_artifact.audit_zip` function. No source downloads.
2. Verify the same archive's 90 original sample monthly-origin receipts against tracked independently audited original census `reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json` with `audit_pilot_e04_sample_transport.audit_archives`. Refuse source SHA/role/origin frame drift, missing cells or unsafe permissions.
3. For the **exposed Feb+Mar 2026 source population ONLY**, sum the original census per-origin denominators: expected **244,425** BTS-source schedule identities. Sum retained sampled per-origin denominator: **51,878**. Require exact match to all six origin groups in both original model target reports, including 1,124 cancellations and 5,584 Material60 events. Require ≥20 events and ≥20 nonevents per origin; do not extrapolate sparse cells.
4. For every prespecified original variant `STATIC`, `FAA`, `METAR`, `JOINT` and both binary targets, reconstruct the **exact original global calibrated Brier** as sum of six original *sample share × sampled origin-group Brier*. Require absolute parity within 1e−10. Only after parity pass, calculate the *descriptive original BTS-source-origin mix Brier proxy* as sum of six independent `original-source population origin share × observed sampled origin Brier`. Report its difference versus the unweighted sampled score, and paired candidate-vs-STATIC and JOINT-vs-FAA directional change. Report six exact origin shares, total variation, and nominal Kish ESS for this **origin-only** reweighting.
5. Do not vary groups or decide thresholds based on Feb–Mar outcomes. No post-hoc alternative weighting, model selection, intervention policy, review budget change, or automatic promotion. This tests only *airport-origin composition*. It **cannot** correct within-origin inclusion, within-month selection, airline/service mix, source-missingness, outcomes/publication clocks, or non-BTS customer population. It does not produce paired-day uncertainty without individual labeled predictions, nor prospective confidence bounds; report only descriptive point sensitivity.

## Fail closed and document negative results

Reject changed model ZIP SHA, wrong original census, model/origin group missingness, unbalanced or inconsistent known outcome counts, model loss outside [0,1], inexact weighted recomposition, or any source receipt changing `historicalScheduleAsOfVerified`, `originalReceiverReceiptVerified`, `customerReady` or `promotionAllowed` to true. Preserve `LIVE_CUSTOMER_HOLD`. If origin-mix reweighting barely changes Brier, report **no meaningful compositional shift** instead of proposing arbitrary further tuning. If sign flips, flag **descriptive instability** without automatically changing model. This job fits **zero** new models and reads **no** protected April2024, paid AeroDataBox, customer data or provider original source.

## Evidence

- `scripts/audit_pilot_e04_origin_mix_brier.py`: source-bound aggregate weighted-loss comparison.
- `scripts/test_audit_pilot_e04_origin_mix_brier.py`: independent synthetic positive/negative source-count, receipt and loss-conservation tests.
- `.github/workflows/pilot-e04-origin-mix-brier.yml`: read-only GitHub artifact retrieval, exact SHA audit, pinned 8-weight and 90-stratum checks, bounded JSON upload.
- Actual run ID, original sampled/weighted Brier and directional result: **PENDING**, not an existing result.
