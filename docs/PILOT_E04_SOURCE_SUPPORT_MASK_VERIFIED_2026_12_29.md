# E04/E05 — verified six-source-mask native ablation: four real fits, zero incremental value

**Scientific status:** completed source-backed retrospective experiment, no model selection or promotion.  
**Date:** December 29, 2026 Pacific / December 30 UTC. **Branch:** `pilot`.  
**Precommitted protocol:** [E04/E05 source-support masks](PILOT_E04_SOURCE_SUPPORT_ABLATION_PROTOCOL_2026_12_29.md).  
**Actual implementation source commit:** `a05c32308371579d72e2b03928358264b8a7c78f`.  
**Full source-backed research GitHub Actions:** [run **52661821987**](https://github.com/HKcode22/ReplitTranvr/actions/runs/52661821987), **SUCCESS**, both prespecified Python preflight and real original-source reconstruction + fit + post-fit no-release scope checks.  
**Actual original research artifact:** **18206423232**, name `pilot-e04-source-support-matched-ablation`, ZIP SHA-256 **`e5f0bd9d47c39566903f72d10ad3839dbc52df09ef1ffe266f7110e22b34eedd`**. The ZIP contains `report.json`, 15 original BTS month receipts, 90 METAR station-month receipts, both head reports and partial fit receipts, and four actual original saved LightGBM native text weights with separately verified SHA-256.

## Scientific question

Do six added, strictly retrospective source-only presence indicators help a LightGBM joint FAA + METAR flight-disruption model beyond the original joint source features and LightGBM's native NaN splits? Variants were fixed *before* accessing the exposed development results: `JOINT_NATIVE_NAN` (76 columns) versus `JOINT_EXPLICIT_SUPPORT` (same 76 + six binary columns, total 82). Fixed original LightGBM parameters, exactly the same selected six-hub schedule roster, same 2025 fit, January2026 calibration, February–March2026 exposed descriptive evaluation, no protected April2024, no model promotion.

### Real original-source and class support

- **Original source months:** Jan–Dec2025 model fitting, Jan2026 intercept calibration, Feb–Mar2026 exposed development; 15 BTS original months, 90 IEM METAR station-month receipts, actual original FAA original retained-event source verification and SHA evidence. Original E06 exact model cohort commitment `75f3a84d764c5230b2800314397009bfb4a93504e606754a177be52880e1f968` matched.
- **Same actual scheduled flights:** 314,050 train, 26,126 January calibration, 51,878 February–March descriptive development (59 UTC service dates). National source reservoir sampling capped at 120,000/month **before** six-origin filter, not a complete six-origin census or independently valid original as-issued T-minus population.
- **Train class positives:** 4,799 cancellation and 32,728 Material60, each of 314,050 train. Development positives: 1,124 cancellation and 5,584 Material60 of 51,878. Target nestedness and the fixed support guard passed.
- **Prespecified 250 present + 250 absent per role source-family contrast:** eligible `origin_faa_present_proxy`, `peer_faa_present_proxy`, `destination_metar_present_proxy` (three families, ≥2 required). Origin METAR and peer METAR were almost always present so their binary "presence" flags add little variation.

| Retrospective source observation presence | 2025 train | Jan2026 calibration | Feb–Mar2026 development |
|---|---:|---:|---:|
| Origin FAA retained proxy | 96,531 / 314,050 | 4,961 / 26,126 | 10,094 / 51,878 |
| Peer FAA retained proxy | 231,183 / 314,050 | 14,034 / 26,126 | 26,644 / 51,878 |
| Origin METAR observed proxy | 314,049 / 314,050 | 26,126 / 26,126 | 51,878 / 51,878 |
| Peer METAR observed proxy | 314,049 / 314,050 | 26,126 / 26,126 | 51,878 / 51,878 |
| Destination METAR observed proxy | 31,912 / 314,050 | 2,536 / 26,126 | 4,990 / 51,878 |

The Boolean source indicators certify only *presence of a constructed retrospective numerical feature*, not FAA restriction absence, original provider event issue/reception/durability or commercial entitlement. The combined `origin_faa_and_metar_proxy` was redundant with origin FAA presence on this historical cohort (origin METAR effectively always present where origin FAA was present).

## Verified four native model fits and held-out descriptive comparison

The worker logged **four genuine `LGBMClassifier.fit` operations and saved four independently hashed weights**, each fitted on 314,050 2025 rows:
- Cancellation `JOINT_NATIVE_NAN` native SHA **`175faf2cd29a2d4344ea86e066d038c4ca384dcefade5bb82e2f8206b4155539`**, and `JOINT_EXPLICIT_SUPPORT` SHA **`6ed2dec146212064595d9f1e4ff009dd0bb51fded4ba15d6f902e38f7cf6f213`**.
- Material60 `JOINT_NATIVE_NAN` native SHA **`b5b0b6ac8bc19f83599ea28ed7ce51c8937e09a8f88f6a670a52a1a3e0342492`**, and `JOINT_EXPLICIT_SUPPORT` SHA **`38e9f8107abf27bc5d82ac64150c20e887524f2ede0d4283ddea523d28e4947c`**.

All four native reload parity receipts passed. The fixed January calibration intercept was **1.0236052923** for cancellation and **0.3899628255** for Material60 in both variants. The scores below are identical (not merely overlapping confidence intervals):

| Already-exposed Feb–Mar 2026 metric | Native NaN | + six source indicators | Difference |
|---|---:|---:|---:|
| Cancellation calibrated Brier ↓ | 0.019633026289 | 0.019633026289 | **0** |
| Cancellation ROC AUC ↑ | 0.7971371960 | 0.7971371960 | **0** |
| Cancellation average precision ↑ | 0.1725351910 | 0.1725351910 | **0** |
| Cancellation ECE ↓ | 0.0047056297 | 0.0047056297 | **0** |
| Material60 calibrated Brier ↓ | 0.082948193647 | 0.082948193647 | **0** |
| Material60 ROC AUC ↑ | 0.7400199085 | 0.7400199085 | **0** |
| Material60 average precision ↑ | 0.3562251883 | 0.3562251883 | **0** |
| Material60 ECE ↓ | 0.0024693620 | 0.0024693620 | **0** |

A 59-day paired-date/320-replicate Brier comparison reported **zero difference, interval [0,0]** for both targets. Fixed all-scheduled reviewer capacity also remained precisely equal across variants:

| Review capacity | Same scheduled review slots | Cancellation known events caught (both) | Material60 known events caught (both) |
|---|---:|---:|---:|
| 5% | 2,625 | 195 | 743 |
| 10% | 5,215 | 341 | 1,331 |
| 20% | 10,400 | 526 | 2,239 |

No source features were selected post hoc. The historical reported scores do **not** imply current valid forecasting accuracy or prospective customer gains.

## Why the added columns did nothing in this fitted study

Independent direct ZIP inspection of the four saved native LightGBM text weights found 300 trees in **each** file. For *both* cancellation and Material60: native baseline and added-mask challenger had identical every-tree **split-feature indexes, thresholds, leaf values, internal values, split gains, and shrinkages** across all 300 trees. The underlying original 76-feature roster and split indexes were identical; the six new flags appeared only in the augmented file's feature metadata, **zero tree splits** selected any added flag. Saved-weight hashes differ because the feature metadata has 76 versus 82 columns, not because these fitted decision paths changed. This explains the exact equality of all original predictions and metrics.

Independent read-only native-weight verifier `scripts/audit_pilot_e04_source_support_archive.py`, adverse tamper/mask-split tests and the `pilot-e04-source-support-readback.yml` workflow are **verified SUCCESS** in [exact GitHub CI #52668991821](https://github.com/HKcode22/ReplitTranvr/actions/runs/52668991821) at `7b484cbc11552994706f774564281c766303e35e`, published original-source-free proof artifact **18205229695**. It checked the original 4-weight ZIP SHA, four distinct weight hashes, every native 300-tree split/threshold/leaf, no new-mask splits, identical calibrated metrics and 5/10/20% advisor review capture, original scientific source receipts and hold flags. This is a source-free replay of the original completed source-backed research [#52661821987](https://github.com/HKcode22/ReplitTranvr/actions/runs/52661821987), **zero extra model fits**, independent of the direct ZIP inspection. The same exact commit passed [offline #52668991605](https://github.com/HKcode22/ReplitTranvr/actions/runs/52668991605), [ML governance #52668991626](https://github.com/HKcode22/ReplitTranvr/actions/runs/52668991626) and [blind #52668991708](https://github.com/HKcode22/ReplitTranvr/actions/runs/52668991708). [Verification checkpoint](../checkpoints-progress/2026-12-30/2026-12-30T03-13-38-259Z-7b484cbc1155.md).

## Decision and next work

**Close only the finite E04/E05 source-indicator comparison as a verified negative experiment**, not overall E04/E05 source readiness: four model fits are real, six explicit indicators create **no measured incremental prediction/capture value** on the identical historical cohort and frozen LightGBM settings. **Do not promote** the challenger and do not blindly expand the production feature list. Next independent research should target truly incremental permitted signal, independent source identity/issue/receive clocks, source/feature ablation, geographic/temporal transport and real eligible prospective outcome evidence—not repeat this exact six-flag experiment.

**Hard boundaries:** no protected April2024 outcome exposure, new paid AeroDataBox calls, customer data, model weight promotion, original approved T-minus custody, airline verified status, operational authorizations, GDS fare/seat/waiver verification or automatic booking. `customerReady=false`, `promotionAllowed=false`. L0 historical/synthetic demonstration is separate; real partner-approved L1 human-only shadow and L2 validated predictive release remain independently gated.
