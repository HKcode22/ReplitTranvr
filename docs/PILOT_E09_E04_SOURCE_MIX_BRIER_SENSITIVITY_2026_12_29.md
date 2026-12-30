# E09 / E07 — source-mixture sensitivity of E04 exposed historical model errors

**December 29, 2026 Pacific / December 30 UTC. Research-only. Exact archived-source CI, offline tests and blind guard VERIFIED; no customer GO.** Canonical `pilot` branch. Do not interpret any number here as a fresh independent evaluation, score intended for a customer, or permission to reweight a fitted model.

## Question and original evidence

Does the reported E04 JOINT-vs-FAA or JOINT-vs-STATIC Brier advantage on the *sampled* February–March 2026 six-hub retrospective development roster change appreciably if its **airport margin** or **month margin** is replaced by the original unfiltered BTS six-origin source population's schedule-identity counts?

The [original E04 rich-source run #52518563368](https://github.com/HKcode22/ReplitTranvr/actions/runs/52518563368) produced exact archive artifact `18148758218` with SHA-256 `c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63`. Its immutable eight LightGBM retrospective fits (`STATIC`, `FAA`, `METAR`, `JOINT` for cancellation and Material60), all-original 15-month BTS CSV SHA receipt roster, and per-target `errorSlices` have **one-way aggregate subgroup metrics** by origin, month and carrier. Existing E04 sampling/audit logic separately pinned the original full 15-month six-origin BTS source-population census to ZIP SHA-256 `218b43f84195208ba6fe78845c67d9155c8cf8d2911990758f4f01c792821fad`. Its durable [original source-count JSON](../reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json) describes original source IDs, not origin/carrier outcome labels.

The existing full audit `scripts/audit_pilot_e04_sample_transport.py` already SHA-verifies original experiment ZIP, original CSV receipts across all 15 months, population counts, label-independent before-hub national reservoir selection, and 90 genuine original source origin-month cells. This new study **reuses that exact gate** and additionally requires exact E04 root plus per-target nested report parity, eight original fit identities, both target 51,878 known exposed development labels, cancellation 1,124 events and Material60 5,584 events, exact subgroup event/row conservation and reconstruction of each archived global Brier score. There is no provider call, no new label read, no retraining and no opening the protected April 2024 data.

## First separately standardized results, before new CI verification

All Brier scores are *smaller-is-better*, historical **observed dev subgroup averages** combined under two separate schedule-count weighting schemes. These are **not the measured original-population forecast errors**. Original source dev population: **244,425** BTS normalized six-origin schedule identities in February–March 2026; retained labeled development: **51,878**, with exactly both targets known.

| Exposed development target/model | E04 retained sample Brier | Six-origin original source mix only | Feb–Mar original source month mix only |
|---|---:|---:|---:|
| Cancellation STATIC | 0.021212 | 0.021241 | 0.021940 |
| Cancellation FAA | 0.019813 | 0.019833 | 0.020412 |
| Cancellation METAR | 0.020352 | 0.020378 | 0.021006 |
| Cancellation JOINT | 0.019633 | 0.019653 | 0.020221 |
| Material60 STATIC | 0.094317 | 0.094441 | 0.096152 |
| Material60 FAA | 0.084742 | 0.084825 | 0.085873 |
| Material60 METAR | 0.086910 | 0.087013 | 0.088356 |
| Material60 JOINT | 0.082948 | 0.083034 | 0.084078 |

Source population dev group counts: ATL 49,693; DEN 50,135; DFW 48,027; LAX 29,775; ORD 56,911; STL 9,884; 2026-Feb 111,798, 2026-Mar 132,627. Selected historical development six-origin known rows: ATL 10,615; DEN 10,582; DFW 10,119; LAX 6,400; ORD 11,977; STL 2,185; 2026-Feb 25,889, 2026-Mar 25,989. Original March share is **54.26%** of two-month source IDs, while retained March share **50.09%**. The larger change in absolute month-adjusted Brier is largely attributable to this original-source seasonal composition; the *true* original-label distribution and off-sample conditional model error are unknown.

- **JOINT minus FAA cancellation Brier:** retained **−0.0001803**, origin-only **−0.0001792**, month-only **about −0.0001909**. The average remains favorable to JOINT under either separate mix, but the margin is very small. Original subgroup summaries show JOINT worse than FAA at **LAX and ORD**, better in the other four sampled origins; do not claim uniform improvement.
- **JOINT minus FAA Material60 Brier:** retained **−0.0017937**, origin-only **−0.0017906**, month-only **about −0.0017942**. All six *sampled* origin subgroups have lower JOINT Brier, but these are retrospective descriptive comparisons without paired date-group confidence intervals or legitimate original as-of clocks.
- Stronger interpretation prohibited: we do not have the **2×6 joint origin×month outcome-error cross-tabulation** or individual original population predictions/outcomes. We cannot simultaneously adjust origin and month (or carrier), cannot infer original-population errors under within-group selection, cannot quantify paired uncertainty from aggregate metrics, cannot select/post-hoc promote JOINT, and cannot claim the live candidate/teammate `ui2h-2026-10` is validated by this E04 study.

## Exact SHA-pinned successor acceptance

Corrected original-research replay `abcfb9fa79fce3807b25427c43f2f9358edd61de` has all exact-hosted **SUCCESS**: [archive model + source-mix auditor and adversarial suite 52644363350](https://github.com/HKcode22/ReplitTranvr/actions/runs/52644363350), [full offline regression 52644363286](https://github.com/HKcode22/ReplitTranvr/actions/runs/52644363286), [blind model-promotion 52644363314](https://github.com/HKcode22/ReplitTranvr/actions/runs/52644363314). Downloaded and independently inspected the source-only output artifact `18196686532` (`pilot-e04-exposed-original-source-mix-audit`), which contains only frozen subgroup aggregate Brier, original BTS source counts, model/source receipts and NO-GO flags. The 90 original BTS month×origin cells, eight archived model variants and all original-source train/calibration/development count conservation passed, including previously missed 2025 train-month count/role/expansion tamper rejection.

Exact artifact one-way source count standardization:
- Cancellation JOINT: retained **0.019633026289**, origin-only **0.019653452**, month-only **0.020221488**. JOINT−FAA: origin-only **−0.000179236**; month-only **−0.000190849**.
- Material60 JOINT: retained **0.082948193647**, origin-only **0.083034017**, month-only **0.084078428**. JOINT−FAA: origin-only **−0.001790557**; month-only **−0.001794213**.
- The output declares `sourceMixEstimatesAreObservedOriginalPopulationMetrics:false`, `twoAxisJointOutcomeAdjustmentAvailable:false`, `pairedRowOrDateUncertaintyComputed:false`, `developmentLabelsUsedForSelection:false`, `modelWeightsChanged:false`, `independentProspectiveValidation:false`, `customerReady:false`, `promotionAllowed:false`. This is scientific evidence of a **source-mix sensitivity calculation**, not proof of future usable performance.

The initial [source replay 52643890299](https://github.com/HKcode22/ReplitTranvr/actions/runs/52643890299) failure and its nested 2025 source tamper repair remain archived; no earlier checkpoint rewritten. Both governing plans now check off only this **bounded historical aggregate source mix** task.

## First hosted CI and strengthened complete-source frame guard

The first original-source replay commit [db50a92](https://github.com/HKcode22/ReplitTranvr/commit/db50a92a12ce0df61de8b20d9cd55b86931d65d3) passed [full offline 52643890237](https://github.com/HKcode22/ReplitTranvr/actions/runs/52643890237), [model governance 52643890115](https://github.com/HKcode22/ReplitTranvr/actions/runs/52643890115) and [blind promotion guard 52643890307](https://github.com/HKcode22/ReplitTranvr/actions/runs/52643890307). Its new [source-mix replay CI 52643890299](https://github.com/HKcode22/ReplitTranvr/actions/runs/52643890299) failed **one adversarial test of four**; the other three real-source positive/negative tests passed. The failed test mutated an **earlier 2025 training-month** original-population count without changing the frozen development samples. The original archive import function already validates all 15 source months, but the nested source-mix `reconcile()` had checked only the 12 development cells, so it incorrectly accepted that synthetic 2025 tamper if called separately. This was a genuine *local validation completeness gap*, not a failed positive scientific observation or an excuse to weaken a test.

Strengthened the nested `validate_frame()`: require the complete **90 unique original month×origin cells** (15 months × six airports), each train/calibration/development role, positive original/retained counts, exact per-cell retention fraction and expansion factor and whole 1,892,037 / 392,054 count conservation, **before** computing the two separate 2026 development standardizations. Extended adversarial tests for falsified 2025 role, count, source retention share and expansion weight. Original source/native model files, outcomes, no-GO flags and all scientific computations remain byte-for-byte unchanged. The stricter successor exact CI is PENDING and the scoped task remains unchecked until that completes.

## Exact reproducible code and acceptance

`scripts/audit_pilot_e04_source_mix_model_sensitivity.py` reads the original E04 ZIP and durable original-source six-origin census using the existing pinned 15-month source verifier. It joins the original source **development** counts with archived `errorSlices['origin']` and `errorSlices['month']` separately, checks full 51,878 row and 1,124 / 5,584 known event conservation, requires all four model variant subgroup metrics to reconstruct each exact original global development Brier, computes one-way source-count standardized Brier and JOINT/FAA/STATIC differences, and expressly sets `twoAxisJointOutcomeAdjustmentAvailable:false`, `sourceMixEstimatesAreObservedOriginalPopulationMetrics:false`, `pairedRowOrDateUncertaintyComputed:false`, `modelWeightsChanged:false`, `promotionAllowed:false`.

Adversarial tests mutate original group counts, exposed event totals, fitted metrics, source/role/trust flags and formerly locked original model results. The standalone `.github/workflows/pilot-e04-exposed-source-mix-sensitivity.yml` only downloads **the already generated GitHub E04 source ZIP** and creates a tiny aggregate-only output artifact; no raw data/provider purchases/ML fit in CI. Mark this scoped task [x] only after its exact source-bearing CI and independent new output readback pass.

**Still open:** Original airline/FAA/NOAA issued-at-cutoff clock; source licenses; genuine prospectively saved predictions and independent arrived outcomes; original combined v1–v3.1 and new peer candidate exact training-feature provenance; partner-authorized traveler/agency booking, current GDS ticket/waiver/fare/inventory and private-hosted advisor acceptance. April 2024 protected holdout remains SEALED; `LIVE_CUSTOMER_HOLD` remains mandatory.
