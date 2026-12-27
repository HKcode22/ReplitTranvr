# Travnr ML explained: data, training sizes, feature examples, timing and where files live

**Beginner-friendly one-team reference · December 20, 2026.** Start here before reading Python/JavaScript. This is evidence about **the code we actually have**, not a claim that any missing 2026 training records have been recovered. Governing science: [SCIENTIFIC_DATA_AND_ML_STANDARD](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md). Technical source details: [AVIATION_DATA_PROVENANCE](../governance/AVIATION_DATA_PROVENANCE.md). Team code/proof map: [LightGBM training evidence](LIGHTGBM_TRAINING_PROOF_AND_TEAM_DIRECTIONS.md).

## 1. Five simple definitions

**Row**: one flight example, with its time/airline/origin/destination and usable facts. **Feature**: an input column the model may learn from, e.g., an FAA ground stop or predicted wind. **Label**: what really happened afterward, e.g., cancelled or delayed by ≥60 minutes. **Training**: the algorithm learns patterns from known features and labels. **Validation/calibration**: later observations are used to choose model settings and to align scores like 0.7 with observed frequencies. **Test/holdout**: a still-later population not used for fitting/tuning; measuring results repeatedly on the same test invalidates the claim it is untouched.

A 0.8 score means an estimated **80% probability**, not 80% of all flights classified correctly. AUC measures how well risky flights rank above safe flights; average precision and top-decile precision are different. A tree booster such as LightGBM learns many decision rules efficiently using numerical tables, not hours of neural-network GPU training. A small 29,000-row dataset may fit in under a second **for the fitting step alone**. See [LightGBM official training API](https://lightgbm.readthedocs.io/en/stable/pythonapi/lightgbm.train.html).

## 2. One team — three different studies that MUST NOT be mixed up

| Study | Train / calibration / validation | True **observed** size and what is missing | What was demonstrated |
| --- | --- | --- | --- |
| **Original combined team LightGBM v2** (Mahid/Claude merged PR [#1098](https://github.com/HKcode22/ReplitTranvr/pull/1098)) | [Queue code](../research/model-showdown/scripts/round2/queue_prod_v2.sh): **train Oct 2025–Aug 2026 (11 calendar months); calibrate Sep 2026; generate Oct 2026 predictions with outcomes hidden**. Three targets × 2h,6h,24h = **nine LightGBM heads**, configured **800 trees/head**. | `--max-fit-rows 3000000` is a **cap applied separately to each target's fit**, not proof that 3,000,000 flights were actually fitted per head, and NOT a total dataset count. **Actual per-head training rows, original September calibration rows, October blind prediction rows and original run seconds are not recorded in GitHub.** | Nine compressed trained weights/meta/parity fixtures exist. [Weights + parity CI #50698967012](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698967012) passed; **it didn't retrain those originals**. |
| **Separate public BTS static pilot comparison**, Oct 2025–Oct 2026 | [Actual saved source/model manifest](../research/model-showdown/results/head-to-head-oct2026/hamza_retrain_manifest.json): Oct 2025–Aug 2026 **253,334 training rows**; Sep 2026 **22,338 validation rows**; Oct 2026 **24,328 sealed test rows**; **300,000 sampled records total** from an originally parsed **7,680,733 historical BTS rows**. | These **are measured for this particular static public BTS model**, not the original multi-source nine-head v2. Static pilot label here is cancellation OR departure delay ≥15 minutes. Validation/test label access and the exact separate head matter. | Real source/model manifest retained. This is NOT the original team's FAA+NWS+aircraft LightGBM training population. |
| **Actually executed CPU LightGBM/CatBoost/XGBoost benchmark**, different original BTS **2024** sample | [CI #50698966940](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966940): Jan fit, Feb probability calibration, Mar development evaluation; April label period held out from that specific study. Cancellation fit **29,428 rows**; material60 fit **29,427 rows**. | Actual isolated LightGBM `clf.fit` elapsed **0.194719928 sec cancellation**, **0.197912512 sec material60**; whole Python post-cleaning comparison/evaluation (incl. other algorithms) **14.48953919 sec**. Package installation, downloading monthly BTS ZIPs and feature preparation are not part of the ~0.2-second fit timing. | [True weights/timing artifact #17395113471](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966940/artifacts/17395113471). **This is a small, fast, separately trained 2024 experiment, not the original team's full 2026 v2 fit**. |

**Why it feels inconsistent:** The previous 0.2-second number was from the **29k-row 2024 side experiment**, whereas the original team's **3m cap × nine 800-tree models** describes a much larger training recipe whose wall-clock was **not saved to this repository**. The largest possible model size, elapsed time, or hardware cannot be inferred from the frozen weight file. **There is no evidence in Git that the original 2026 models trained in 0.2 seconds.**

## 3. What counts as train, calibration, and blind evaluation?

```text
REAL ORIGINAL COMBINED V2, FROM queue_prod_v2.sh
Oct 2025 ----- Aug 2026 | Sep 2026          | Oct 2026
      TRAIN (11 months) | CALIBRATE (1 mo.) | BLIND PREDICTIONS (1 mo.)
      LightGBM trees    | isotonic mapping  | saved prediction Parquet
      cap 3m / head     | row count unknown | row count/outcome grade unknown in Git

SEPARATE STATIC BTS PILOT (actual saved manifest, different dataset/model)
Oct 2025 ----- Aug 2026 | Sep 2026 | Oct 2026
      253,334 train     | 22,338   | 24,328 sealed test

SEPARATE 2024 FASTER EXPERIMENT (actual CI, different dates/model)
Jan fit (~29k/head) | Feb calibrate | March development grade | April protected
```

The team's published **April and June 2026 DOT grades** used **separate rolling-origin experiments**, not the October 2026 blind predictions of the final trained v2. April 2026 DOT historical grade contains **597,919 flights** at T−2 on the full cohort and June similarly >600k; these numbers are **scored flight populations, not training or calibration counts**. April/June outcomes had been seen elsewhere in pilot research, so they are not pristine project-wide untouched tests. Their DOT label (arrival ≥15m OR cancellation OR diversion) is not the primary cancellation/material60 customer target. [Actual historical grade JSON](../research/model-showdown/round2/results/sealed-apr-jun-2026/grade.json).

## 4. What happened to the original downloads and 2026 fitting data?

Original scripts actually run from **`/home/user/work`**, an external working directory named in [queue_prod_v2.sh](../research/model-showdown/scripts/round2/queue_prod_v2.sh). The original machine type/owner is not proven from the scripts alone.

| Original relative working path | What it held | Status today |
| --- | --- | --- |
| `data/bts_early/*.zip` and `data/csv/bts_*.csv` | BTS raw flight ZIP/CSV | Original external files **not included** in complete Git checkout |
| `data/raw_all.parquet` | Parsed BTS history/cancel/delay cache | External original, Git presence not established |
| `data/faa_adv/YYYY-MM-DD.jsonl` | Scraped FAA advisory originals | External archive, not all Git-tracked |
| `data/faa_events.parquet`, `data/faa_plans.parquet` | Parsed original FAA operational messages | **Real copies of derived Parquets ARE in Git** under [round2/data](../research/model-showdown/round2/data/) |
| `data/nws/<airport>.json`, `data/faa/tails.parquet` | NWS/SPC historical warnings, aircraft registry | Original external working inputs, not fully Git-tracked |
| `feat/wx*.parquet`, `feat/zx_hist_*.parquet`, `feat/zx_live_*.parquet` | Intermediate merged features for each 2h/6h/24h | Not included as complete input matrices in Git |
| `out/prod_v2/c2/`, `out/prod_v2/c6/`, `out/prod_v2/c24/` | `model_*.txt`, `meta_*.json`, `pred_*.parquet`, **`result.json` with original wall `seconds`** | The saved [nine compact serialized weights](../models/combined/v2/) were committed, but the original `result.json` clocks, full prediction Parquets and source population audits are not all present |

**Did Claude delete it?** Unknown. Neither the hardcoded working path nor absence from GitHub proves deletion. It may still exist on the original machine, or may have been ephemeral. [Safe owner/teammate read-only inspection steps](OWNER_PEER_WORKSPACE_RECOVERY.md) check files and fit seconds without printing raw data or private customer information. Do **not** create a new Neon/database to look for these: original files were local Parquets, not necessarily Replit PostgreSQL tables.

## 5. What do feature-engineered records ACTUALLY look like?

These are **illustrative, explicitly fictional examples of the real implemented column schemas**, not real customer data and not rows extracted from the original uncommitted 3m training matrix.

**Original team v2 `input.extra` feature example at T−2:**

```json
{
  "z_o_gs": 1,
  "z_o_gdp_avg": 45,
  "z_d_spc": 3,
  "z_o_nws_wind": 2,
  "z_tail30_rate": 0.31,
  "z_prev_last_arrdelay": 28,
  "z_seats": 170,
  "z_pad": -8
}
```

An FAA ground stop, average GDP delay of 45 minutes, an issued convective-weather category, warning severity, historical tail disruption rate and preceding-aircraft arrival are examples of *different source types* the original algorithm combined. Their **actual historical timestamp qualification remains disputed**; these numbers are **not proof the airline or original receiver knew them at T−2**. [Original feature definitions](../research/model-showdown/round2/V2_INPUTS.md), [actual original builders](../research/model-showdown/scripts/round2/build_extra_live.py) and [aircraft builder](../research/model-showdown/scripts/round2/build_extra_hist.py).

**New shared team source-only FAA + TAF 853-flight research example (fictional values):**

```json
{
  "faa_gs_signed_active_proxy": 1,
  "faa_gs_bounds_unknown": 0,
  "faa_gdp_signed_active_proxy": null,
  "faa_gdp_bounds_unknown": 1,
  "faa_plan_named_origin_proxy": 1,
  "taf_wind_knots": 21,
  "taf_gust_knots": 37,
  "taf_visibility_miles_lower_bound": 4,
  "taf_ceiling_ft_proxy": 600
}
```

The new `null` is **important**: it means this feature couldn't be confirmed, **not that there was no delay or no FAA restriction**. Actual source code is [multi-source matrix materializer](../scripts/materialize_pilot_multisource_proxy_features.py) and [feature mapping regression tests](../scripts/test_materialize_pilot_multisource_proxy_features.py). The job **really generated 3,412 numerical research feature rows** from 853 official BTS sampled final schedules × four cutoffs, with real FAA archived programs and issued IEM TAF. Individual source rows were **job-local and not uploaded**; [actual CI #50704504413 and aggregate row-count, original SHA and missingness artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704504413), [artifact #17398175430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704504413/artifacts/17398175430). It does not mean a new LightGBM was fitted or that customer data is available.

[**Actual full nine-head saved LightGBM feature-schema audit**](../scripts/audit-pilot-original-training-lineage.mjs) now reads **the real `*.meta.json.gz` model files** and produces per-model number of columns, examples by FAA/NWS/TAF/METAR/aircraft/static historical provenance, train/calibration months, and null/unknown original training row counts. Its independent [GitHub Actions workflow](../.github/workflows/pilot-combined-lightgbm-evidence.yml) publishes this aggregate JSON, **never source flight rows**. Before actual CI verification, do not claim any particular original model has a specific feature count.

## 6. How could training data give the model an unfair advantage?

Suppose an airline flight departed at 3:00 PM. You want a real prediction at **1:00 PM**. Using its **actual 3:30 PM departure delay** or a final monthly BTS aircraft assignment as an input is cheating, even if the historical table contains that value later.

Another common case: the FAA warning says **issued 10:00 AM**, but your system only downloaded it at **2:00 PM**. It was **not available to your 1:00 PM model**, regardless of its source issue timestamp. The same caution applies to NWS VTEC event-start versus actual issued/received time.

A subtler case: when creating a “past 30 days carrier cancellation rate,” the monthly BTS source file with those cancellation outcomes may not have been published until weeks afterward. A one- or two-day lag by flight date is **not automatically enough** to prove a label was available.

The original team's trainer uses shuffled K-fold **training-only** target encodings. This avoids using *a row's own* label, but an older training row can still be encoded with **later training-month labels**. We preserve the original research and make this risk explicit rather than incorrectly calling it chronological. A new [publication-time-safe reference encoder](../scripts/pilot_causal_target_encoding.py) and [negative tests](../scripts/test_pilot_causal_target_encoding.py) refuse future labels and unverified publication clocks; it is a **future challenger building block**, not evidence of model improvement yet.

## 7. The shortest sequence that can actually improve customer predictions

1. **Preserve the original data and prove counts:** run the safe original-workspace audit on the actual teammate research machine. Recover only permitted source manifests, train/calibration/Oct prediction counts, the source identity/row SHA and `result.json.seconds`, never raw private provider/customer data in Git.
2. **Build trustworthy features** on a properly documented population: same originally issued airline flight-schedule version, FAA source admitted only with original signature+received+durable, issued/valid TAF/NWS, actual independently assigned tail or explicit UNKNOWN, no final BTS outcomes as predictors, no invented FAA program ends. Check source missingness and matching by flight and horizon.
3. **Train a new candidate with real frozen labels** on chronological groups. Keep old v2 as the comparison baseline; use static-only, static+weather/FAA, +genuine aircraft variants with explicit missingness and fair source-eligible denominators.
4. **Calibrate and evaluate** cancellation and material60 separately using Brier, average precision, AUC, top-decile review precision **and recall**, coverage, confidence intervals and actual advisor action cost. Never call model parity or source-only CI a performance gain.
5. **Hold the customer release** until authorized rights/consent, genuine prospective prediction-time evidence and independent shadow-trial benefit. The user-facing anonymous pilot remains synthetic/historical research.

We should not prematurely download another tens of millions of BTS records, launch UV022 paid collection for the pilot, or spend on GPUs before repairing source timing, labels and provenance. These are engineering priorities from the actual observed code, not a requirement that junior researchers already know how to implement them.



## Latest executable proof: exact real original feature counts (not invented training populations)

**Independent actual frozen model metadata CI [#50714002674](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674) PASS**, exact originating source SHA `0d10375ff7db93270e0bc072d335745ff66bd81b`, [downloadable human-readable per-head/source-group audit artifact #17401496540](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674/artifacts/17401496540). It parsed the **real compressed `*.meta.json.gz` files** for each combined v2 trained LightGBM head, rather than guessing from old training scripts:

| Real model prediction horizon | DOT target feature columns | Cancellation feature columns | Material60 feature columns | Training months stored in each model | Calibration months stored |
| --- | ---: | ---: | ---: | --- | --- |
| **T−2 hours** | **144** | **144** | **144** | Oct 2025–Aug 2026 (11) | Sep 2026 (1) |
| **T−6 hours** | **148** | **148** | **148** | Oct 2025–Aug 2026 (11) | Sep 2026 (1) |
| **T−24 hours** | **118** | **118** | **118** | Oct 2025–Aug 2026 (11) | Sep 2026 (1) |

These are **number of columns/features**, not rows/flights and not the number of raw sources. The CI lists real column names by static schedule, mature prior outcomes, original aircraft/tail/inbound, FAA advisories, NWS/SPC, historical TAF/METAR and schedule count groups. **Actual per-head 2026 fitting rows, actual September calibrated rows, October prediction rows and original peer fit time remain NULL/UNKNOWN even after the audit**: the saved metadata does not contain them, and the original external local `out/prod_v2/c*/result.json` and intermediate population census are not Git-tracked. The CI's **synthetic strict mature-publication-time encoding tests passed**, but this did **not re-train**, improve accuracy, or qualify the frozen 2026 model's actual past issue/receiver clocks. [Model source audit](../scripts/audit-pilot-original-training-lineage.mjs), [causal encoder](../scripts/pilot_causal_target_encoding.py), [original technical governance](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md).

**Historical CI failure handled transparently:** On the same substantive commit, [fast CI #50714002679](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002679) failed **only** the mandatory checkpoint heading/metadata, while the actual model/feature tests passed. The metadata was repaired in a **checkpoint-only** follow-up, and [exact-head fast CI #50714128355](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714128355) **PASSED**; original model weights and source code were unchanged by this formatting repair.


## New exact local original peer train/calibration/October row-date census — owner-only optional

A new **read-only actual Parquet date-column census** is implemented at [`scripts/audit_peer_original_training_population.py`](../scripts/audit_peer_original_training_population.py), with [tests](../scripts/test_audit_peer_original_training_population.py) and [same pilot owner-source-workspace workflow](../.github/workflows/pilot-peer-workspace-inventory.yml). It checks only the original external training command's expected `feat/wx2_2h.parquet`, `feat/wx2_6h.parquet`, and `feat/wx_24h.parquet` under `/home/user/work`. **If** these files actually exist on Mahid/Claude's original research workstation, it reads **only the Parquet `flight_date` column** in bounded batches (not actual outcomes, final tails, flight numbers, private travelers or protected test labels), reports SHA-256, file rows, Oct2025–Aug2026 train candidate rows, Sep2026 calibration candidate rows, Oct2026 blind date rows, and theoretical `min(train, 3_000_000)` train cap. The **exact original fitted per-head population remains UNKNOWN** unless those source versions can be tied to the original fitting run and label eligibility/row-selection proven. It does **not** recover original training `seconds`; the existing [metadata-only inventory](../scripts/inventory_pilot_peer_workspace.py) checks actual original local `out/prod_v2/c*/result.json.seconds` separately. The code explicitly marks missing files on Replit as **not proof Claude deleted another machine's originals**. It doesn't copy or expose any raw source row. Synthetic Parquet source CI validates three month partitions; **new CI pending** at authoring. An owner need not run this until the actual original research machine is identified; do not create new databases or providers for it.

For an authorized existing pilot checkout on that original machine, the one read-only command is `python3 scripts/audit_peer_original_training_population.py --root /home/user/work`. It needs `pyarrow` installed on that machine to read Parquet; the external original ML environment typically has Python Parquet support, but this is not assumed. Share only the aggregate stdout or result after reviewing for confidential metadata; never upload private original data or keys.



### Verified external-original training-population audit contract (does NOT recover absent originals)

[GitHub Actions #50714717705](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717705) **SUCCESS** on original exact commit `8c2da3116cf0cd07cfdcf91c23323c90169615b3`: actual Python3.12 + `pyarrow` synthetic three-Parquet tests confirmed the source-working-file scanner can read **only flight_date**, count the original train Oct2025–Aug2026 / calibration Sep2026 / blind October2026 date partitions, audit file SHA and refuse symlinks, missing external machine false-deletion claims and protected labels. **No teammate original external raw Parquet was available to that GitHub Actions runner**, so original 2026 row counts/time remain **UNKNOWN**, not 0 and not measured by the synthetic test. [Same exact SHA pilot offline CI #50714717704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717704) and [nine real head model/source + causal publishing-science CI #50714717779](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717779) both **SUCCESS**. [Owner command and accurate interpretation](../docs/OWNER_PEER_WORKSPACE_RECOVERY.md). No training performed, no production database, provider, source PNR or live customer qualification.


## A real source-cleaning lesson: two FAA messages with the same timestamp — deterministic as-of original integrity (2026-12-20 update)

**Why this matters:** The team's authentic `faa_events.parquet` retains airport, program family, kind, original source-claimed signed UTC minute, start/end, but **not a stable advisory ID**. Multiple rows for the same airport + program family + signed minute may correspond to separate amendments/actions. An earlier source-only matcher used `max(eligible, key=signature)`, which silently picked whichever row happened to be last in Parquet order when source-claimed signatures tied. Two contradictory same-minute events (e.g., ground stop **ON** and **CNX**) could therefore produce opposite model inputs for the identical historical flight depending on file order. This is **source conflict**, not a known normal airport, not a confirmed cancellation, and not merely an unknown program end time.

**Implemented rule:** In [original FAA horizon state](../scripts/bts_faa_horizon_join.py), first select the latest source-claimed signed minute **no later than the proxy cutoff**, then compare the full `(kind,start,end)` actions within that minute. Identical repeated actions are harmless; conflicting actions return `CONFLICTING_LATEST_SIGNED_ADVISORIES` independent of row order. [Numeric source-feature builder](../scripts/materialize_pilot_multisource_proxy_features.py) makes active and interval-bounds fields **NULL** on a contradiction and exposes `faa_<family>_same_signature_conflict=1` rather than fabricating a low-risk/no-ATC signal. The [full genuine FAA Parquet QA](../scripts/audit_faa_dataset_quality.py) separately counts distinct ambiguous signed-minute groups versus exact repeated actions, without releasing source text or flight data. All 4 horizon source/feature workflows and negative tests are wired to the same contract. This is **research-only archival feature consistency**, not evidence that claimed FAA signature equals actual received/durable cutoff, nor a measured improvement in model accuracy. Historical original advisory IDs and original bodies still need source-to-derived preservation for truly reproducible production use. Current exact-head genuine archive/flight-source CI outcome and empirical ambiguous group count are **pending** at writing; do not infer numbers from the earlier 12 repeated airport/family/kind/signature rows because those groups are different definitions.


### Why our next source experiment needs all April original rows (not first 120k) and seven-day full-source expansion (December 20 PST)

The corrected real peer FAA source CI [#50723155003](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003), [artifact #17404294958](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003/artifacts/17404294958), **PASSED** on exact SHA `e12380e08b1901f8bff3f56644db0af936fa38e7`: of **25,225 genuinely committed original-derived FAA event rows**, **7 airport+program+original claimed issue-minute groups** contained conflicting distinct (kind/start/end) actions, versus **6 exact repeated derived action rows**. The two counts are NOT interchangeable. The research pipeline now explicitly refuses ambiguous latest same-minute actions, even if a source's row order changes. The earlier 853-flight April 1–2 BTS/FAA/IEM sample had **zero conflicting latest-action flight proxies** at all four cutoffs, confirmed by [exact-source CI #50723155156](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155156), [aggregate-only artifact #17405536833](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155156/artifacts/17405536833); a zero in this narrow sample is not evidence it never happens elsewhere. [Offline pilot CI #50723154963](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723154963) and [original nine-head real LightGBM model parity CI #50723154985](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723154985) both passed. **No retrospective model uplift or original issue/receive rights asserted**.

**Next meaningful data improvement (new research CI not yet verified):** [complete seven-service-day three-airport BTS+team FAA+IEM source plan](../docs/PILOT_AVIATION_SEVEN_DAY_SOURCE_EXPANSION.md) streams the **entire official April 2026 BTS month**, selects **all eligible April 1–7 scheduled flights** at STL/ORD/ATL without the earlier 120k monthly source-row cap, and computes four independent 24h/6h/2h/90min original issuer-time *proxy* source coverage/missingness audits. It reads the team's unchanged actual FAA derived Parquets and a bounded expanded original IEM TAF archive (March 30–April 9); test-only JSONLs and raw monthly sources remain private on GitHub runner. Only aggregate date/airport/horizon/feature counts, original SHA and no-model/customer flags may be uploaded. This **does not** produce a new classifier, claim original schedule issued/received evidence or reuse the original separately authorized paid AeroDataBox data. Exact seven-day source population and coverage remain **UNKNOWN** until the new workflow's genuine GitHub source execution succeeds.

## Actually measured complete public BTS week and original team FAA × IEM source evidence (December 20 PST)

**Initial exact-head entire-week source CI [#50723707403](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723707403) PASSED**, job `156521577755`, SHA `d3c3f52c906396b03e8b9b203506d6b51fa63a3d`, [aggregate-only original source artifact #17406175085](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723707403/artifacts/17406175085). We actually read all **597,919** report rows of the official BTS original April 2026 month (verified original monthly downloader SHA), and selected **14,764 eligible seven-service-date, three-airport flight schedule rows**, not capped at the first 120,000 monthly rows: **ATL 6,082; ORD 7,475; STL 1,207**. Day totals for Apr 1–7 respectively: **2,076 / 2,190 / 2,197 / 1,862 / 2,173 / 2,192 / 2,074**. These are BTS published source rows, **not** proven independent unique flight-leg identities or original airline-issued T-minus schedules. Original weather archive `2026-03-30..2026-04-09` held **316 parsed issued TAF product groups**, 284,529 bytes, SHA `cb1eb159fdf5f05110d54882dd0612bf4498fa7d8c41f86024a222d4df947f1d`. Actual original team FAA events **25,225**, plans **59,555**, original Parquet unchanged. No actual cancellation/delay label was read or fitted, and no private row was uploaded.

**Research issue-time proxy source-density (denominator 14,764 schedule rows at each horizon):**

| Before final-published scheduled departure | Strict archived TAF valid-segment candidate | Explicit signed FAA origin program covering departure proxy | FAA original program bounds uncertain (may overlap FAA active from other family) | Positive FAA source but no strictly resolved TAF |
| --- | ---: | ---: | ---: | ---: |
| T−24h | **1,703 (11.5%)** | **0** | **3,062** | **0** |
| T−6h | **13,006 (88.1%)** | **177** | **2,934** | **153** |
| T−2h | **12,700 (86.0%)** | **397** | **2,928** | **152** |
| T−90m | **12,598 (85.3%)** | **438** | **2,982** | **213** |

FAA explicit program signals and FAA unknown bounds can overlap across **different** program families for the **same source schedule row**, so the columns are **not disjoint** and should never be added to infer a total number of disruptions. The only explicit FAA signed active signals in this 3-airport 7-day cohort occurred at **ORD**; this does **not** mean ATL or STL had no air traffic disruptions. At T−24 many valid issued TAF segments were deemed unknown due strict validity/overlay rules, **not** actual unavailability of every forecast. We now have a measured **17.3× increase** in audited BTS source rows versus the earlier 853-row two-day capped cohort (**14,764/853=17.31**), but a **larger source input population is NOT a measured higher prediction accuracy or 17× more independent training observations**.

### Additional performance/consistency engineering (no claims before exact CI)

The first full-week source join succeeded after several minutes of repeated original-source status checks. To scale to broader dates/airports, the next revision uses *two independent lossless source-only optimizations*. First, reuse selected original FAA/TAF research status for the same origin+actual UTC scheduled minute+horizon, **while counting all 14,764 original BTS report rows**. Second, index the **existing IEM archived original product-issue timestamps by station** and binary-search the latest issue before each cutoff instead of rescanning all products; preserve **conflicting same-minute products** and temporary weather overlays as unknown, never cherry-pick an arbitrary product. [Reference selector](../scripts/iem_taf_asof_candidates.py) still has a slow original path, and new tests demand bit-for-bit identical selected status and values across horizons, future source exclusion, no-forecast cases, contradictory products and overlays. [Full-week source census](../scripts/pilot_weekly_aviation_source_census.py) now uses the indexed path. **The new indexed source-run result and any measured speedup remain PENDING at this document's authoring**, with initial unindexed true source original run as the verified baseline.

**Scientific boundaries unchanged:** official BTS published final time is not an immutable original airline-issued schedule at T−24/6/2/90; FAA and IEM signed/issued are archive timestamps, not originally observed received/durable at historic cutoff or proof of commercial rights; original aircraft assignment and mature labels missing. Only deidentified aggregate original source SHA/coverage was uploaded. Do **not** train or release the customer model based on issuer-time proxies as if they were verified live data. We are building a trustworthy data foundation for future matched real model experiments.


### Interpretable, inspectable 26-column actual research-feature coverage card

New [original source aggregate audit script](../scripts/pilot_source_feature_coverage_card.py) and [negative tests](../scripts/test_pilot_source_feature_coverage_card.py) read **only** the final 7-day source quality aggregate (not any raw flight, tail, labels or individual vector) and generate a readable `aggregate/readable-feature-coverage.md` and machine-readable `aggregate/readable-feature-coverage.json`. The public [one-shot genuine original BTS+FAA+IEM source workflow](../.github/workflows/pilot-weekly-aviation-source.yml) will publish these with its **aggregate-only artifact**, verifying source SHA, full 14,764 original-report-row/horizon denominators, seven-date/three-airport source scope, exact same feature schema across 24h/6h/2h/90m, no PNR/outcomes, and all **per-feature** present+missing counts exactly equal the real source cohort at every cutoff. A source that is entirely unsupported must be reported as 0% feature availability, not falsely filled 0. This creates actual inspectable rows of **what features the team engineered and how many source records supported them**, in plain language, with no speculative model performance.

From the already verified original memoized full-week [CI 50724212704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212704) original-source aggregate (these are NOT predictions): `taf_wind_knots` present **11.5% / 85.8% / 84.9% / 84.5%** at T24/T6/T2/T90; `taf_ceiling_ft_proxy` present **8.6% / 59.2% / 54.1% / 52.6%**; `faa_gs_signed_active_proxy` has a **non-NULL state** for **37.9% / 34.5% / 32.7% / 32.7%**; `faa_gdp_signed_active_proxy` for **37.1% / 31.9% / 30.0% / 29.8%**; and `faa_sch_signed_active_proxy` **0% / 0% / 0% / 0%** in these *three airports during only these seven dates*. **Non-NULL state is not necessarily active restriction.** The full source cohort has exactly **14,764** selected BTS report rows, not 59,056 independent flights. Source status, TAF/FAA archived issuer clocks, airline original timetable and rights all remain research-only; no model was trained or validated by the report-card code. The new generated card's exact CI is pending at this document's authorship.


### Source evidence continuation — indexed weather verified; readable original feature card added

**Real indexed full original-source census:** [GitHub Actions #50724869177](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869177) **SUCCESS**, exact SHA `25f27643623dd7d9c11114a9ec29bf9b50d58536`, source job 156525287548, [aggregate artifact 17405838556](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869177/artifacts/17405838556). We downloaded the real seven-day original-source artifact and compared it to the earlier saved unindexed TAF source [#50724212704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212704), artifact #17406030570. **All original source SHA, actual 14,764 published BTS report rows, all four horizon source intersections, 26 numeric feature missingness aggregates, and 28,620 distinct source-clock/30,436 reused source decisions were IDENTICAL**; only the explicit indexed-issuance-parity evidence flag was new. Same original team FAA 25,225 events/59,555 plan rows and 316 archived IEM TAF product groups. [Real 853-original-source compatibility #50724869180](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869180), [actual historic TAF source schema #50724869198](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869198), [exact pilot offline #50724869181](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869181), [unchanged actual team nine trained v2 LightGBM heads #50724869184](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869184) and [immutable scientific ML/source CI verification #50724869185](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869185) **ALL SUCCESS**. These are **source engineering** or weight-parity checks, not a new fitted classifier or proof original FAA/TAF receiver/rights were known at original airline departure cutoff.

**Interpretability engineering:** New [aggregate-only source feature coverage-card generator](../scripts/pilot_source_feature_coverage_card.py) and [negative tests](../scripts/test_pilot_source_feature_coverage_card.py) now render a human-readable Markdown card plus JSON from the complete original source coverage audit. The established real public [seven-day GitHub source workflow](../.github/workflows/pilot-weekly-aviation-source.yml) publishes these alongside existing aggregate-only source SHA/denominator results, and never uploads per-flight raw, private, postflight or source training feature rows. A student can inspect **all 26 numeric FAA/TAF source feature columns** at T24/T6/T2/T90, each present/missing percentage out of the true 14,764 original report rows, 0%-supported fields and distinctions between missing/unknown original evidence and actual positive FAA programs. The research helper refuses postflight label/PNR-like fields and false live source eligibility, mismatched original SHA, changed cross-horizon source-field population or source denominator; **new card CI PENDING**, no released model or graded accuracy. Actual prior source observed input completeness includes T6 strict TAF **88.1%**, wind **85.8%**, ceiling **59.2%**, FAA ground-stop signed state availability **34.5%**, GDP active-status numeric availability **31.9%**, and FAA SCH active-status **0%** in these 3 airports ×7 dates. **Availability is not an airport-disruption rate**, not a forecast accuracy score, and not evidence rights/received/durable were validated.


## Owner requested clarification: 64 fit configurations vs 34-month training, with measured facts

[Read the complete owner guide](PILOT_34MONTH_OWNER_EXPLAINER.md) for the exact original 34-month `20,002,715 parsed → 300,000 sampled → 210,674 actual fitted` row chain, why 64 small 8,325-row research fits together took 9.964 **model.fit seconds** (not 64 big 20M-row experiments), the 9 static token families/26 numeric source fields/163 union saved teammates' features, correct UTC-to-Pacific checkpoint times and new separate cancel/material60 CPU experiment.


**Exact successfully finished larger-source CI (Dec 21):** [34-month 800k sampled 563k fitted-per-head study](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md) gives real source/fit/evaluation denominators, 68-minute source workflow vs 6s model fits, two independent risk targets, all original source SHA, 97,032 protected future schedules, true grade; also [21-month 1.14m train CatBoost+LGBM](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md) with 9 vs 23 actual feature columns, all 12 saved/evaluated candidate metrics and known uncertainties.
