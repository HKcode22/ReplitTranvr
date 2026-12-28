# Travnr — data, scientific evidence and evaluation standard

**Effective December 27, 2026 Pacific. Binding pilot-only scientific standard.** Consolidates science, research protocol, source matrix, weather feasibility, feature parity and risks. [Execution plan](../COMBINED_PRODUCT/EXECUTION_PLAN.md) sets priorities; [product direction](../COMBINED_PRODUCT/PRODUCT_DIRECTION.md) sets customer scope; [ML methods](ML_METHODS.md) is reference. Stricter existing roles, rights and promotion requirements remain; no UV022 changes or additional paid AeroDataBox acquisition by owner/assistant. Historical source results do not establish customer qualification.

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
| `dep15_legacy` | cancelled OR `DepDel15=1` | Separate historical pilot-contract outcome | Preserve [PILOT_CONTRACT](../COMBINED_PRODUCT/PRODUCT_DIRECTION.md) original 15m target without passing it off as material60 |
| `dot` | arrived ≥15m late OR cancelled OR diverted | Distinct peer research population with valid DOT outcome | Original combined-v2 April/June reported headline; **not** cancellation/material60 |
| `operated_departure_severity` | numeric noncancelled delay, optional threshold/quantile | Operated flights with observed physical gate-departure label; exclude cancellations, diversions and missing labels as separately reported | Conditional operated delay, not unconditional flight severity |

Every grade publishes target SQL/code definition, eligible population, cancellation prevalence, invalid/unknown count, diversion scope, total denominator, and source/output hash. A prior benchmark for one target does not validate another.

## 3. Splits, training-time leakage, calibration and embargo

- **Chronological, flight-grouped** split, fixed before looking at outcomes; no identity or departure day across partitions. If route/carrier groups are reused chronologically, report this explicitly; use independent future months and clustered uncertainty by flight service date/airport. Compare candidates on an **identical source-eligible cohort** before measuring lifts; do not drop hard/missing-data flights only from the new challenger.
- Historical original peer production queue: **Oct 2025–Aug 2026 training (11 months), Sep 2026 isotonic calibration, Oct 2026 blind prediction**, max **3,000,000 sampled fit rows *per head***, not verified actual row counts and not a 3-million-row claim for calibration/testing. Nine trained heads at 2h/6h/24h. The saved metadata and original queue do not contain a complete per-head population census or original fitting times; [training audit](../../scripts/audit-pilot-original-training-lineage.mjs) must report these as UNKNOWN unless original source manifests/results exist. April/June DOT rolling grades are **separate exposed research exercises**, not pristine global unseen holdouts and not October outcomes.
- The original [peer trainer](../../scripts/combined-round2/train_combined.py) uses five-fold shuffled **within-training** target encoding. That is out-of-fold against the same row, but not **chronological out-of-time**: older training examples may be represented with label means computed from later training months. Do not silently call that publication-time safe. Original `build_extra_hist.py` uses a final BTS tail, actual previous-leg label, same-day tail legs, guessed completed outcome knowledge; original `build_extra_live.py` guesses missing FAA program ends and uses NWS event-start proxies. **Quarantine these claims** for live T-minus validation while preserving original research/weights.
- A newly developed [publication-time causal categorical encoding](../../scripts/pilot_causal_target_encoding.py) accepts **training labels only** with independent labelled `labelPublishedDurableUtc` strictly **after their own forecast cutoff**, and uses a training label to encode a future row only after it genuinely matured; the prior must be fixed independently, not fitted on full future rows. It refuses unknown publication dates, duplicates and validation labels. Its **unit tests** show correctness on synthetic clocks; actual 2026 BTS source-publication records and a multi-million training implementation have **not** been accepted. No claim of empirical model uplift from this utility.
- Fit imputers, encoders, normalizers, target priors, resampling, feature selection and hyperparameters on training only. Calibrate **only after base model fitting** on a separate later set. Do not tune after seeing sealed test. Reproducible randomized subsampling requires seed, method, row counts **before/after** every stage, time coverage and strata; max-row cap is not a count.
- Preserve genuinely fresh future months or prospective observations as untouched final evidence. Reset holdout status if repeated experimentation has already exposed its outcomes. Do not call an April/June 2026 historical comparison globally blind merely because one specific run hid labels during probability generation.

## 4. Minimum metrics and failure thresholds (scientific, not fabricated product SLA)

For **each** target/horizon, report raw class prevalence, rows entering/excluded per source/split; AUC-ROC, **average precision/PR-AUC** (especially rare cancellation), log loss or Brier score, calibration intercept/slope or ECE plus reliability intervals, precision and recall at a fixed human-advisor review budget (e.g. top 10% risk), sensitivity/specificity, false alert burden, subgroup counts (airport/airline/route/season), interval uncertainty clustered by date and airport, missingness by source group and no-score fraction. Report forecast lead-time independently with original observed/issued/received/durable source clocks. Compare to prevalence, static BTS-only, enhanced weather/FAA, missing-aircraft model and the frozen original combined heads under **matched denominators**, with threshold predeclared, not selected on sealed test.

For numeric conditional operated delays, add MAE, RMSE, error distribution/median absolute error, q10/q50/q90 pinball loss and interval coverage on operated flights only. Distinguish cancelled, diverted, unknown and operated outcomes.

Research acceptance: reproducible source hash/splits, leakage check and denominators, explanation of uncertainty. Customer release: real issue/receive/durable proof, rights, truthful no-score/fallback, independent future validation, consent and human advisor control, separately documented owner approval. **No general optional FAA/TAF peer missingness shall become a global blocker** for an independently valid static schedule-only research baseline.

## 5. Required ML run evidence — where did the data and time go?

Each real training run must persist, with immutable code SHA and rights-respecting local/artifact storage:
`train-run.json`: source manifest/hash/bytes/URLs and entitlement; original row count; schema and null/conflict/duplicate count; exact deidentified train/validation/calibration/test counts **per target**; dates and group grain; class rates; target definition; feature list/types and actual missingness; feature data snapshot/maturity ledger; random seed/cap and selected count; library version/thread/CPU/GPU; time spent downloading, cleaning, joining, feature engineering, model `fit`, calibration, prediction, grading and total workflow; fitted model SHA, calibration model SHA, full metrics and CI URL/artifact location. Never log raw flight/PNR, paid provider bytes or secrets. The **original peer v2** lacks part of this ledger in GitHub; a saved weight and a separate 2024 BTS fast fit are not substitutes.
 
Storage/retention: original external `/home/user/work/data/.../feat/.../out/prod_v2/.../result.json` is described by actual peer scripts. Missing files in Git do not prove Claude deleted them; owners can use [safe metadata-only workspace inventory](../../scripts/inventory_pilot_peer_workspace.py) on the actual environment. GitHub Actions artifacts are temporary, not a long-term original archive; do not claim permanent retained raw sources unless an authorized location is proven. Don't create a second database or silently use the UV022 protected Replit source.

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

Update [TIERS](../TIERS/REGISTER.md), the source and [training evidence handbook](../../docs/PILOT_ML_DATA_TRAINING_HANDBOOK.md), code/tests, source/maturity ledger and a new immutable [UTC checkpoint](../../checkpoints-progress/README.md) in one pilot-only non-force commit. Recheck both green CI and meaningful scientific status separately. Any contradictions in original evidence remain labeled **unverified**. This standard is binding for *future promotion claims* while preserving the original research history unchanged.

## Methodological references

- [scikit-learn: common pitfalls and data leakage](https://scikit-learn.org/stable/common_pitfalls)
- [scikit-learn: time-ordered cross-validation](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html)
- [LightGBM: Python training and boosting rounds](https://lightgbm.readthedocs.io/en/stable/pythonapi/lightgbm.train.html)
- [Google: training-serving skew and point-in-time consistency](https://developers.google.com/machine-learning/guides/rules-of-ml/)

## 8. Current data roles and protection — binding clarification

- Preserve stronger preexisting holdout restrictions. Earlier AGENTS and checkpoints seal April 2024; E01 included that month. Its role conflict remains unresolved; affected fits cannot certify independent selection or promotion. Preserve all results, no further affected label access before documented protocol reconciliation. Unaffected 2025-only research may continue. Do not assert seal intact because later script limits Apr26 onward.
- For new unaffected public research: eligible historical fit through Dec25, earlier inner chronological folds in 2025, January 2026 calibration and Feb–Mar exposed development. Recent Apr–Jun26 restricted and 34-month Jul–Oct26 protected remain label-closed for this program. Original peer October blind protocol separate, not pristine project-wide. Newly available months not automatically independent or authorized. UV022 calendar and Packet A/B remain separate.
- Prior 34-month study inspected ~20M physical rows, fitted far fewer. E01 run 52217491438 actually scanned 22,599,721, trained 12 native fits up to 3,000,000 cancel and 2,999,993 Material60 rows; 100k January calibration schedules, 200k Feb–Mar matched development schedules, nine static features. Preserve scale results, calibration tradeoffs, scope conflict, actual timings and source receipts. No true T-minus from static proxies.
- All eligible scheduled denominator first, then target-known, unknown, unsupported, source availability, score/no-score, reviewed, actual positives, misses, false reviews. Daily review budget 5/10/20% fixed before outcome, unknown outcomes not false reviews. Complete-case and all-scheduled separate. Paired date-block and appropriate airport/group intervals, support thresholds and real coverage required.

## 9. Source matrix and qualification

| Source | Can supply | Current access / caveat | Pilot decision |
|---|---|---|---|
| [BTS monthly ASQP](https://transtats.bts.gov/TableInfo.asp?QO_fu146_anzr=b0-gvzr&V0s1_b0yB=D&gnoyr_VQ=FGJ) | final departure/arrival/cancellation labels, scheduled times, final tail | Public historical monthly reporting. No original T−24/T−6/T−90 snapshot or source receipt. | Label/composite baseline and retrospective history features only. |
| [IEM archived TAF](https://mesonet.agron.iastate.edu/request/taf.php) | forecast issue/segment, weather | 3 airports acquired. Observed source uses Forecast/Temporary/Probability 30 types, no explicit Forecast segment end. 11843 bounded-next-start diagnostics are NOT validated features. | Continue small semantic eligibility test, no automatically qualified weather value. |
| [NOAA Aviation Weather Data API](https://aviationweather.gov/data/api/) | recent METAR/TAF issued aviation weather | Public API, historical limits and rate terms apply; prospectively record source receipt. | Near-term optional bounded prospective snapshots; no backwards-faked receipt. |
| [NOAA NWS API](https://www.weather.gov/documentation/services-web-api) | publicly issued US weather alerts/forecasts | Free access with rate limits; UTC/issuance must be checked. | Optional if adds evidence beyond TAF. |
| [FAA ASPM / OPSNET](https://www.aspm.faa.gov/) | historical airport demand/flight delays, ground delay programs and stops | Public aggregate reports; detailed/preliminary reports may require access; final data not as-of. | Candidate airport/congestion history after data-rights/clock qualification. |
| [ADS-B.lol historical archive](https://www.adsb.lol/docs/open-data/historical) | aircraft positions, callsign and hex, per-day traces | ODbL 1.0 share-alike; verify derived database obligations and data rights. Position does not prove assigned aircraft or physical gate-out. | Bounded retrospective prior-leg / aircraft-identity feasibility only, not global crawl by Sunday. |
| [OpenSky terms](https://opensky-network.org/about/terms-of-use) | historic aircraft trajectories | Default license for non-profit research and education. Commercial use needs separate permission. | No assumed commercial rights. |
| [Cirium historical flight status](https://developer.cirium.com/apis/cirium-sky-api/historical-flight-status) | historical flight operational data, statuses | Commercial access; historical final status ≠ archived 6h-ahead prediction. | Potential later contracted source or paired competitor benchmark. |
| [FlightAware AeroAPI](https://www.flightaware.com/commercial/aeroapi/faq.rvt) | tracking/status/historical tail and some predictive products | Subscription; no pilot authorization to query. | Potential existing agency feed/competitor benchmark after approval. |
| [Travelport TripServices](https://developer.travelport.com/docs/getting-started) | booked itinerary, operational booking identifier, air segments | Agency admin permission and provisioned credentials; production certification. | Sunday isolated email-file proof first, API track later. |

**Source-selection rule:** no data becomes a time-specific model feature without provider rights, original event/identity, source issue/receipt time, UTC conversion, validity, missingness denominator and successful matched ablation. More columns alone did not improve CatBoost Brier; better **legitimate** data is more important. In particular, the April retrospective tail-chain association is not proof that final tail was known six hours beforehand.

Additional source strategy: NWS alerts/SPC outlooks with actual issue/validity (not VTEC start as receipt); [FAA advisory query](https://www.fly.faa.gov/adv/advAdvisoryForm) for lawful historical investigation; retained notice census 16/39 requested months (partial Dec24, all 2025, Jan–Mar26), 216 event/147 plan airport identifiers, completeness unproved. Start full 2025 source-rich cohort; earlier weather-only when eligible. FAA plan quarantine until qualified. No guessed ends or absent notice=clear. ASPM/OPSNET revised aggregate only lagged context after publication proof.

[AWC current API](https://aviationweather.gov/data/api/) documents recent-data access (currently up to 30 days), not multiyear historical archive; [IEM TAF](https://mesonet.agron.iastate.edu/request/taf.php) describes archive from 1996, not proof of complete coverage or contemporaneous receipt. [IEM forecast-type correction](https://mesonet.agron.iastate.edu/onsite/news.phtml?id=1475) distinguishes forecast, observation, temporary and probability groups. Research official sources and original papers; document rights/terms, actual bytes/hash, schema, scope, clocks, coverage, rates, retention and supported inference before use. No paid/prohibited data assumed.

## 10. Weather-specific admission

A weather archive can improve the information available to a predeparture research model without AeroDataBox. This first probe is deliberately not a model and does not establish historical receipt time. The public [IEM TAF download API](https://mesonet.agron.iastate.edu/cgi-bin/request/taf.py?help=) documents station, issuance window, UTC, product IDs, interval and forecast-type fields; [archive format](https://mesonet.agron.iastate.edu/request/taf.php). [FAA airport identifiers](https://www.faa.gov/Air_traffic/publications/atpubs/aim_html/chap7_section_1.html) support explicit KSTL/KORD/KATL station identities; the three IANA timezone mappings are narrowly scoped, not a global airport mapping.

The executable probe acquires only the March 29–April 9 2026 issuance window for three stations, joins the April 1–7 retrospective BTS scheduled departure clock to latest eligible issuance plus an assumed 30-minute publication buffer, and counts coverage. It checks DST ambiguity by round trip. It refuses ambiguous product identity and requires explicit nonoverlapping FM segment validity at scheduled departure. It does not substitute later actual weather, older forecasts after a newer product fails, or final tail data. Initial/temporary/probability forecast segments are not interpreted. Missing coverage is a result, not a reason to silently remove flights. No final holdout labels read. Code scripts/weather_archive_probe.py, CI .github/workflows/weather-probe.yml.

Next after coverage: inspect exact source schema and measured missingness, validate amendment/interval handling against raw TAFs, preserve checksums and rights, then construct matched static vs weather experiments on predeclared training and development dates. Report BOTH complete-case gain and full-cohort performance with missingness. Real prospective receipt timestamps and frozen schedules remain mandatory for any T-6 deployment. No claim of actual archive availability at prediction time from issuance alone.

Original strict TAF probe 0/14,764, bounded-between-start diagnostic 11,843 not qualified; missing terminal validity, TEMPO/PROB, conflicting amendments remain unknown. Six NOAA probe outputs from one acquisition and fictional schedules were 6/6 bounded candidates, zero real qualified flight features or accuracy. Preserve internal regression/source evidence only. Later archived observation/forecast proxy fits use actual source times and explicit assumed lag, not proven historical receiver receipts. Distinguish METAR observation from future-valid issued TAF; origin/destination/peer station, amendment and validity; no later observed weather at earlier horizon. Report all-scheduled and complete-case coverage. No fictional deliverable.

## 11. Original UV022 feature-parity crosswalk — reference, not authorization

The 16-field scientific comparison comes from the [original UV022 field-parity audit (preserved at the pre-cleanup commit)](https://github.com/HKcode22/ReplitTranvr/blob/efdd3313c0daed09fe985904969712dad4b70799/CURRENT_GOVERNANCE/REFERENCE/FIELD_PARITY_AUDIT_NO_GO.md) and its frozen Phase 5/Amendment E source references. That document is deliberately **not present locally** in this pilot-only tree. This document is a **source substitution assessment only**; it does not rename a provider field, authorize a new scientific study or assert the original v3.9 protocol's model parity.

| Original as-of predictor | BTS pilot availability | Requirement for genuine Phase 6B equivalence |
|---|---|---|
| origin_icao | NOT EQUIVALENT: BTS Origin is IATA, not ICAO | Audited IATA/ICAO crosswalk with identity validity |
| destination_icao | NOT EQUIVALENT: BTS Dest is IATA | Audited crosswalk and directional identity |
| operating_carrier | PARTIAL: BTS Reporting_Airline may be reporting, not operating identity | Confirm actual operating carrier and codeshare |
| scheduled_arrival_utc | NO: CRSArrTime not UTC provenance | Timestamped as-of origin schedule with timezone and observed issue |
| provider_revised_departure_utc | NO | Versioned schedule revisions available at prediction cutoff |
| reported_pre_departure_status | NO | Actual published as-of status with issue and capture clocks |
| origin_metar_visibility_m | NO | Independent METAR observations with station and availability timestamp |
| origin_metar_wind_kt | NO | Same METAR timestamp and unit normalization |
| origin_taf_flight_category | NO | TAF forecast issued no later than cutoff; valid at departure |
| destination_taf_flight_category | NO | Destination TAF issue/validity plus correct destination station |
| prior_aircraft_turnaround_minutes | NO | Prior actual leg, verified tail identity and timely turnaround |
| prior_aircraft_adsb_not_ground_reported | NO | Authorized ADS-B state at cutoff, separate from physical gate-out |
| prior_aircraft_adsb_position_age_seconds | NO | As-of state-clock age and missingness |
| prior_route_departure_delay_median_minutes | NOT YET: historical BTS outcomes could enable past-only aggregate | Strict past-only, support-counted route history available before cutoff |
| prior_airport_departure_delay_median_minutes | NOT YET: BTS can enable past-only airport aggregate | Strict past-only, support counts and missingness |
| airport_congestion_1h | NO | Real-time or archived as-of congestion count, with exact window |

**Conclusion:** zero fields are presently *proven identical* to the original ADB-based 16-feature contract. The pilot deliberately uses a different static feature schema, including scheduled local hour, distance bin, month/day, route and reporting-carrier code, to test a smaller commercial hypothesis. Do not call it "our Phase 6B model," imply a six-hour alert, or merge its public-data labels with signed UV022 Packet B.

All original 16 fields retained above. No provider/feature equivalence asserted, no original-study authorization, signed identity, custody or dataset mixing. Prior route/airport outcome history needs publication/ingestion maturity and support; final tail not cutoff assignment; IATA not ICAO, CRS local time not verified UTC, reporting carrier not necessarily operating carrier.

## 12. Risk controls and checklists

| Risk | Actual engineering safeguard | Evidence still needed |
|---|---|---|
| Hindsight and leakage | Frozen static input allowlist, date-group chronological partitions, no outcome fields as predictors | True as-of snapshots and issue clocks before any six-hour claim |
| False labels and censoring | Unknown cancellation never becomes known negative; count rejected and missing rows; distinguish cancellations from departure delay | Independently validated live outcome and cutoff |
| Unreliable probability | Validation Brier/log loss vs naive prevalence baseline and calibration bins | Independent later-cohort calibration before customer risk statements |
| Poor alert precision and recall | Threshold tradeoff tables with false alarms and misses; thresholds labelled hypothetical | Cost of missed alerts vs advisor interruptions and fixed customer policy |
| Time and cohort selection bias | Monthly drift, date-block Brier uncertainty, chronological protected test | Further seasons, rare carriers and prospective distribution shift |
| Reporting/coverage bias | Carrier, origin, destination and route subgroup error audits (minimum support) | Evaluate exclusion of small airlines, international, corporate-travel population |
| Wrong scientific outcome | Exact BTS composite target plus documented UV022 16-feature mismatch | No pooling with original study or physical gate-out claims |
| Incorrect storage and rights | Official file hashes, code SHA, 30-day CI model artifact, no customer data or DB writes | Owner-managed persistent registry and customer-specific source rights |
| Failure cascades and CI overload | Small standalone JS classifier, no paid workers/DB, isolated CI checks | Keep tests scoped and do not add a new queue/system until live requirements justify |
| Unprovable customer benefit | Advisor-only preview; waiver, fare, GDS and booking states always unverified | Timestamped approved real feed, 4–5 opt-in shadow flights and workflow comparison |

Status: **HISTORICAL RESEARCH BASELINE, NOT VALIDATED CUSTOMER ALERT SYSTEM**. Regression pass, AUC or sample count alone must never promote this status. Maintain existing pilot risk register instead of creating new tier families; consult original Phase 5B S008/S009/S011/S012/S014/S024/S026 ideas as design references only.

- Validate schema, units, timezone/DST roundtrip, immutable original and derived hashes, exact service-date/operating-leg, revisions, cancellation/diversion/unknown labels, feature clocks/age and train-serving parity. No duplicates across roles, no late source in earlier cutoffs. Unknown not on-time. Report before/after sample and missing source per split.
- Original peer exact populations/timings not proven by weight files. Final BTS tail and shuffled target encoding not causal publication-time. Preserve originals, quarantine claims; successor qualified training only with lawful matrices. Distinguish fit/calibrate/grade; native model and calibrator SHA, exact loaded fingerprint/readback.
- Source engineering, derived data, as-of feature, fitted model, historical grade, prospective shadow, customer release have distinct evidence. Fail closed for stale/conflict/unknown/rights/coherence/support. No auto promotion or human action. Keep failed experiments and uncertainty; optional source not global blocker to independent static research.
- Proper scores vs training prevalence and static reference, AP/ROC, daily review capacity, captures/misses/false reviews, reliability intercept/slope/ECE with support, Brier skill, clustered paired intervals, severity only on eligible operated labels. Raw/calibrated separate; no choosing on exposed development. Actual partner/independent evidence for live claim.
- Rights-scoped storage, ephemeral artifacts not permanent retention, due-only deletion and restart, no PNR or paid bytes in Git, no production database write/schema/role without explicit scope; separate UV022. Existing authorized teammate work preserved; no broadened paid rights/spend.
- Independent blind protocol, owner/customer approval, real prospective outcomes and advisor acceptance govern release. Green software CI and synthetic fixtures not live evidence or deliverable.

## 13. Consolidated originals

- [EXTERNAL_SOURCE_MATRIX.md — exact original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/EXTERNAL_SOURCE_MATRIX.md)
- [FEATURE_PARITY.md — exact original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/FEATURE_PARITY.md)
- [PILOT_RESEARCH_PLAN.md — exact original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PILOT_RESEARCH_PLAN.md)
- [SCIENTIFIC_DATA_AND_ML_STANDARD.md — exact original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md)
- [SCIENTIFIC_RISKS.md — exact original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/SCIENTIFIC_RISKS.md)
- [WEATHER_SOURCE_FEASIBILITY.md — exact original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/WEATHER_SOURCE_FEASIBILITY.md)

Historical empirical appendices retained byte-identically in [archive](../../docs/archive/pilot-governance-2026-12-28/) and pinned source. Earlier figures and examples are not current approvals or permission to open protected labels.


## 14. Preflight, validation and artifact acceptance checklist

- [ ] Source selection allowlist checked before download, exact month/role and original official URL/hash; independent original bytes, schema, timezone/identity and duplicate audit. No protected month download, including April 2024 conflict; keep source logs and negative results. No raw flight identity/PII/paid records uploaded.
- [ ] Explicit feature field dictionary, type/unit, origin, cutoff/availability and missingness semantics. Source timestamp ordered and valid for forecasted interval; original receipt unknown -> retrospective proxy only. Validate no label-derived leakage, cross-role duplicate, invalid target, unknown-to-zero, future source, post-cutoff revision, inferred tail.
- [ ] Source coverage by actual schedule role/month/airport/horizon; complete-case and all-scheduled denominators, known/unknown outcomes, sparse support and excluded rows. Freeze same roster and target definition across candidates. Count scanned, sampled, selected, known and fitted separately.
- [ ] Separate fit, earlier inner selection, calibration, exposed diagnosis and independent final role. Fit transformations, weighting, feature selection and early stop only in allowed training roles. E07 January 1–15 map fit, January 16–31 choose, all January refit, Feb–Mar exposed diagnostic. Do not declare independent efficacy. Exact protected split approval needed for future holdout.
- [ ] Metric audit: Brier/log loss/AP/ROC, reliability ECE/bins/intercept/slope, prevalence comparison, precision/recall, fixed 5/10/20% daily capacity with unknown separate, group/date paired intervals and sparse subgroup flags; conditional severity quantile and MAE only with valid label. Separate raw/calibrated and candidate choice. No threshold selected on sealed or exposed comparison.
- [ ] Actual native fit elapsed time and full workflow time separately, trained head/target, exact eligible rows/events/date range, algorithm/library/config/seed, source and feature SHA, weight/calibrator SHA and reload parity. Save all maps and model receipts; model file is not exact original training proof. Verify artifact metadata and actual bytes separately; temporary CI artifacts not permanent storage.
- [ ] Source eligibility, missingness routing, model coherence, exact model/horizon/target binding, fallback/no-score and serving parity before use. Independent real prospective receipt, grade and partner permission before commercial claim. No artificial labels or fictional output. Report failures and HOLD precisely, not suppressed.
- [ ] New source or feature candidate: official documentation/paper, lawful rights and actual original schema sample; time/validity QA; bounded extraction; matched ablation; operational availability/latency; decision with uncertainty. Sources such as traffic management, weather forecast, airspace, public schedule, airport network, historical demand and verified aircraft are options, not a guarantee of access or value.

## 15. Evidence inventory and reproducibility

[Current model census](../../checkpoints-progress/CURRENT_MODEL_INVENTORY.md) distinguishes model families, saved artifacts, fit counts, target/horizon and evidence strength; [CI ledger](../ML_CI_EVIDENCE.md) and [current status](../../checkpoints-progress/CURRENT_STATUS.md) preserve actual progress. Maintain precise per-study counts and deduplicate by immutable run/job/target/config/artifact identity; don't add registered weights to cumulative fits, count calibrators as base models, or infer an unknown original training run from saved weights.
