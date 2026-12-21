# Travnr Pilot — Scientific Data, Leakage Prevention and Model Evidence Standard

**Binding pilot-only scientific governance — 2026-12-20.** Applies equally to every team contributor, to all historical source acquisition, feature engineering, labels, calibration, evaluation, saved model artifacts, customer shadow and future training. Read [PILOT_CONTRACT](PILOT_CONTRACT.md), [TEAM_COMBINED_MODEL_DIRECTION](TEAM_COMBINED_MODEL_DIRECTION.md), [PILOT_RESEARCH_PLAN](PILOT_RESEARCH_PLAN.md), [AVIATION_DATA_PROVENANCE](AVIATION_DATA_PROVENANCE.md), and the [beginner-readable training evidence handbook](../docs/PILOT_ML_DATA_TRAINING_HANDBOOK.md). Does not silently modify the preexisting pilot contract, authorize paid providers, or promote a model. Research-only static baselines remain valid research without every optional live feature.

## 0. One project, one team, multiple scientific candidates

Contributions merged by Mahid/Claude (original combined v1/v2 LightGBM), the pilot's original public BTS static models, CatBoost/XGBoost, weather and FAA source work, new same-flight NOAA/FAA/BTS source joins and agency preview belong to **one Travnr research project**. Model versions/targets are compared objectively; people are **not** competing model owners. Original training artifacts and study scripts must remain unchanged for reproducibility. A new candidate should have its own uniquely named code, split, evidence and saved model; neither improved data quality nor a source-only CI run proves improved prediction accuracy.

## 1. Source-to-model chain, with explicit evidence at every stage

**Acquire originals → verify rights/schema/fingerprint → validate identity & timestamps → select information actually available at decision cutoff → engineer features with explicit NULL → freeze chronological train/calibrate/test partitions → train → calibrate → evaluate honestly on a future unseen population → prospective advisor-only shadow → separately authorized release.** Each arrow needs evidence; no stage may inherit the word VERIFIED from an earlier stage with different meaning.

- **Original:** URL/provider, exact product/airport/leg, fetched body content hash and immutable original version, source scope/rights, observed_at, source_issued_at or provider_published_at, receiver_received_at, durable_at. Keep derived Parquet hash + transformation/code commit; do not paste original PNR, paid provider content, secret or multi-GB raw file into Git.
- **Actual cutoff:** prediction decision time is the **actual originally issued airline schedule snapshot minus 24h / 6h / 2h / 90m**; BTS monthly *final-published* scheduled time is only a research proxy. Use correct airport timezone and ambiguous DST handling, with source exact-identity pairing rather than guessing from flight number/date alone.
- **As-of eligibility:** an external dynamic record is eligible only when each documented clock/source right is known and **observed/issued ≤ published ≤ received ≤ durably held ≤ prediction cutoff**, and the record's validity interval covers the claimed airport/flight time. No invented receipt from FAA advisory signature, IEM forecast issuance, NWS VTEC event start or retrospective file mtime. Do not mark a real original as available at old T−2 because it can be downloaded today.
- **Missingness:** `NULL/UNKNOWN` ≠ confirmed false, zero, on-time or no FAA restriction. Distinguish absent coverage, invalid interval, conflicting original version, explicitly cancelled advisory, not-applicable time, stale product, missing rights, unknown aircraft assignment and production outage. A missing FAA start/end must not silently become an original three-hour active program. NWS/TAF temporary/probability groups and final unknown forecast end must not silently become clear weather.
- **Same-aircraft:** final BTS tail/arrival delay is an outcome-side retrospective field. It cannot be used at T−2/T−6/T−24 without independent contemporaneous assigned-tail plus preceding-leg original status and timestamp. Historic registry type/aircraft age are valid only when actual assignment is proven for that cutoff. Separate explicitly fitted missing-aircraft fallback; never publish a reweighted unsupported score by simply imputing an unknown final tail.
- **Historical labels:** monthly BTS outcomes should enter prior-flight target-rate history only after verifiable **publication + ingestion/durable** timing, *not* the physical flight date or an assumed 1–2-day lag. Never use later labels or actual taxi-out/arrival/revised schedule in a past prediction feature.

## 2. Exact target registry — never swap outcomes silently

| Head | Positives | Denominator | Interpretation |
| --- | --- | --- | --- |
| `cancel` | BTS `Cancelled=1` | All eligible labelled scheduled flights, unknown outcomes excluded and counted | Cancellation probability |
| `material60` | cancelled **OR** noncancelled observed gate departure ≥60 minutes late | All eligible flights with a known cancellation flag and applicable observed departure label; exclusions counted | Primary material intervention research |
| `dep15_legacy` | cancelled OR `DepDel15=1` | Separate historical pilot-contract outcome | Preserve [PILOT_CONTRACT](PILOT_CONTRACT.md) original 15m target without passing it off as material60 |
| `dot` | arrived ≥15m late OR cancelled OR diverted | Distinct peer research population with valid DOT outcome | Original combined-v2 April/June reported headline; **not** cancellation/material60 |
| `operated_departure_severity` | numeric noncancelled delay, optional threshold/quantile | Operated flights with observed physical gate-departure label; exclude cancellations, diversions and missing labels as separately reported | Conditional operated delay, not unconditional flight severity |

Every grade publishes target SQL/code definition, eligible population, cancellation prevalence, invalid/unknown count, diversion scope, total denominator, and source/output hash. A prior benchmark for one target does not validate another.

## 3. Splits, training-time leakage, calibration and embargo

- **Chronological, flight-grouped** split, fixed before looking at outcomes; no identity or departure day across partitions. If route/carrier groups are reused chronologically, report this explicitly; use independent future months and clustered uncertainty by flight service date/airport. Compare candidates on an **identical source-eligible cohort** before measuring lifts; do not drop hard/missing-data flights only from the new challenger.
- Historical original peer production queue: **Oct 2025–Aug 2026 training (11 months), Sep 2026 isotonic calibration, Oct 2026 blind prediction**, max **3,000,000 sampled fit rows *per head***, not verified actual row counts and not a 3-million-row claim for calibration/testing. Nine trained heads at 2h/6h/24h. The saved metadata and original queue do not contain a complete per-head population census or original fitting times; [training audit](../scripts/audit-pilot-original-training-lineage.mjs) must report these as UNKNOWN unless original source manifests/results exist. April/June DOT rolling grades are **separate exposed research exercises**, not pristine global unseen holdouts and not October outcomes.
- The original [peer trainer](../research/model-showdown/scripts/round2/train_combined.py) uses five-fold shuffled **within-training** target encoding. That is out-of-fold against the same row, but not **chronological out-of-time**: older training examples may be represented with label means computed from later training months. Do not silently call that publication-time safe. Original `build_extra_hist.py` uses a final BTS tail, actual previous-leg label, same-day tail legs, guessed completed outcome knowledge; original `build_extra_live.py` guesses missing FAA program ends and uses NWS event-start proxies. **Quarantine these claims** for live T-minus validation while preserving original research/weights.
- A newly developed [publication-time causal categorical encoding](../scripts/pilot_causal_target_encoding.py) accepts **training labels only** with independent labelled `labelPublishedDurableUtc` strictly **after their own forecast cutoff**, and uses a training label to encode a future row only after it genuinely matured; the prior must be fixed independently, not fitted on full future rows. It refuses unknown publication dates, duplicates and validation labels. Its **unit tests** show correctness on synthetic clocks; actual 2026 BTS source-publication records and a multi-million training implementation have **not** been accepted. No claim of empirical model uplift from this utility.
- Fit imputers, encoders, normalizers, target priors, resampling, feature selection and hyperparameters on training only. Calibrate **only after base model fitting** on a separate later set. Do not tune after seeing sealed test. Reproducible randomized subsampling requires seed, method, row counts **before/after** every stage, time coverage and strata; max-row cap is not a count.
- Preserve genuinely fresh future months or prospective observations as untouched final evidence. Reset holdout status if repeated experimentation has already exposed its outcomes. Do not call an April/June 2026 historical comparison globally blind merely because one specific run hid labels during probability generation.

## 4. Minimum metrics and failure thresholds (scientific, not fabricated product SLA)

For **each** target/horizon, report raw class prevalence, rows entering/excluded per source/split; AUC-ROC, **average precision/PR-AUC** (especially rare cancellation), log loss or Brier score, calibration intercept/slope or ECE plus reliability intervals, precision and recall at a fixed human-advisor review budget (e.g. top 10% risk), sensitivity/specificity, false alert burden, subgroup counts (airport/airline/route/season), interval uncertainty clustered by date and airport, missingness by source group and no-score fraction. Report forecast lead-time independently with original observed/issued/received/durable source clocks. Compare to prevalence, static BTS-only, enhanced weather/FAA, missing-aircraft model and the frozen original combined heads under **matched denominators**, with threshold predeclared, not selected on sealed test.

For numeric conditional operated delays, add MAE, RMSE, error distribution/median absolute error, q10/q50/q90 pinball loss and interval coverage on operated flights only. Distinguish cancelled, diverted, unknown and operated outcomes.

Research acceptance: reproducible source hash/splits, leakage check and denominators, explanation of uncertainty. Customer release: real issue/receive/durable proof, rights, truthful no-score/fallback, independent future validation, consent and human advisor control, separately documented owner approval. **No general optional FAA/TAF peer missingness shall become a global blocker** for an independently valid static schedule-only research baseline.

## 5. Required ML run evidence — where did the data and time go?

Each real training run must persist, with immutable code SHA and rights-respecting local/artifact storage:
`train-run.json`: source manifest/hash/bytes/URLs and entitlement; original row count; schema and null/conflict/duplicate count; exact deidentified train/validation/calibration/test counts **per target**; dates and group grain; class rates; target definition; feature list/types and actual missingness; feature data snapshot/maturity ledger; random seed/cap and selected count; library version/thread/CPU/GPU; time spent downloading, cleaning, joining, feature engineering, model `fit`, calibration, prediction, grading and total workflow; fitted model SHA, calibration model SHA, full metrics and CI URL/artifact location. Never log raw flight/PNR, paid provider bytes or secrets. The **original peer v2** lacks part of this ledger in GitHub; a saved weight and a separate 2024 BTS fast fit are not substitutes.
 
Storage/retention: original external `/home/user/work/data/.../feat/.../out/prod_v2/.../result.json` is described by actual peer scripts. Missing files in Git do not prove Claude deleted them; owners can use [safe metadata-only workspace inventory](../scripts/inventory_pilot_peer_workspace.py) on the actual environment. GitHub Actions artifacts are temporary, not a long-term original archive; do not claim permanent retained raw sources unless an authorized location is proven. Don't create a second database or silently use the UV022 protected Replit source.

## 6. Scientifically meaningful gates and blockers

| Gate | What counts as demonstrated | What does not |
| --- | --- | --- |
| Source ORIGINAL | Real signed FAA/NOAA/BTS bytes, provenance and source SHA, recognized schema | A promise to download data |
| Derived DATA | Verified transformations, row totals, null/unknown classes, same-flight join, hash, source rights | Source presence implies lawful/commercial use |
| As-of FEATURE | Authenticated past issue+receive+durable and original schedule/flight identity at intended cutoff | FAA signature or final BTS tail alone |
| Fitted MODEL | Actual training log with counts/time/model SHA and frozen sample | 800-tree weight parity or a different fast toy training run |
| Historical GRADE | Matched label/denominator, calibrated probabilities, uncertainty and full frozen replay | DOT score substituted for material60, or 40-row fixture parity called accuracy |
| Prospective SHADOW | Future real-time receipts, airline flight truth, advisor workload and outcomes | Synthetic preview or historical analysis |
| Customer RELEASE | Rights/consent, human advisor, measured operational benefit, separate owner approval | CI green or no missingness in archived data |

**Current December 20 facts:** 25,225 original-derived FAA events and 59,555 plans audited; 1,418 FAA event rows lack original program bounds; 853 source-hash-verified public BTS final schedule proxies crossmatched to IEM TAF + FAA with four horizon proxies; 3,412 research feature rows actually generated **ephemerally** and only aggregate SHA/missingness published. Nine frozen original LightGBM v2 heads exist with saved train/calibration months and historic DOT grades. Original 2026 full-source train/cal/test exact populations, original fit elapsed time, true T-minus operating-tail/source receivers, commercial source rights and prospective material60 customer performance remain **UNVERIFIED**, not quietly filled in.

## 7. Mandatory review after each consequential change

Update [TIERS](TIERS/REGISTER.md), the source and [training evidence handbook](../docs/PILOT_ML_DATA_TRAINING_HANDBOOK.md), code/tests, source/maturity ledger and a new immutable [UTC checkpoint](../checkpoints/README.md) in one pilot-only non-force commit. Recheck both green CI and meaningful scientific status separately. Any contradictions in original evidence remain labeled **unverified**. This standard is binding for *future promotion claims* while preserving the original research history unchanged.

## Methodological references

- [scikit-learn: common pitfalls and data leakage](https://scikit-learn.org/stable/common_pitfalls)
- [scikit-learn: time-ordered cross-validation](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html)
- [LightGBM: Python training and boosting rounds](https://lightgbm.readthedocs.io/en/stable/pythonapi/lightgbm.train.html)
- [Google: training-serving skew and point-in-time consistency](https://developers.google.com/machine-learning/guides/rules-of-ml/)



## Latest executable proof: exact real original feature counts (not invented training populations)

**Independent actual frozen model metadata CI [#50714002674](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674) PASS**, exact originating source SHA `0d10375ff7db93270e0bc072d335745ff66bd81b`, [downloadable human-readable per-head/source-group audit artifact #17401496540](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674/artifacts/17401496540). It parsed the **real compressed `*.meta.json.gz` files** for each combined v2 trained LightGBM head, rather than guessing from old training scripts:

| Real model prediction horizon | DOT target feature columns | Cancellation feature columns | Material60 feature columns | Training months stored in each model | Calibration months stored |
| --- | ---: | ---: | ---: | --- | --- |
| **T−2 hours** | **144** | **144** | **144** | Oct 2025–Aug 2026 (11) | Sep 2026 (1) |
| **T−6 hours** | **148** | **148** | **148** | Oct 2025–Aug 2026 (11) | Sep 2026 (1) |
| **T−24 hours** | **118** | **118** | **118** | Oct 2025–Aug 2026 (11) | Sep 2026 (1) |

These are **number of columns/features**, not rows/flights and not the number of raw sources. The CI lists real column names by static schedule, mature prior outcomes, original aircraft/tail/inbound, FAA advisories, NWS/SPC, historical TAF/METAR and schedule count groups. **Actual per-head 2026 fitting rows, actual September calibrated rows, October prediction rows and original peer fit time remain NULL/UNKNOWN even after the audit**: the saved metadata does not contain them, and the original external local `out/prod_v2/c*/result.json` and intermediate population census are not Git-tracked. The CI's **synthetic strict mature-publication-time encoding tests passed**, but this did **not re-train**, improve accuracy, or qualify the frozen 2026 model's actual past issue/receiver clocks. [Model source audit](../scripts/audit-pilot-original-training-lineage.mjs), [causal encoder](../scripts/pilot_causal_target_encoding.py), [original technical governance](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md).

**Historical CI failure handled transparently:** On the same substantive commit, [fast CI #50714002679](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002679) failed **only** the mandatory checkpoint heading/metadata, while the actual model/feature tests passed. The metadata was repaired in a **checkpoint-only** follow-up, and [exact-head fast CI #50714128355](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714128355) **PASSED**; original model weights and source code were unchanged by this formatting repair.
