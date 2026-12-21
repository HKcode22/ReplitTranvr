# Travnr pilot — permanent 163-feature dictionary (from REAL saved combined models)

**Source-verified at GitHub CI #50761198156 on 2026-12-21 UTC, exact SHA `44249f593fd27d68ac9e9cad5269354eb3aacd78`.** The dedicated feature atlas job passed **3/3 tests**, read and SHA-256-fingerprinted the actual **18 archived v2/v3 LightGBM metadata heads**, and generated [complete downloadable 70 KB per-head feature table + structured JSON (artifact #17420072389)](https://github.com/HKcode22/ReplitTranvr/actions/runs/50761198156/artifacts/17420072389). This is the **permanent concise index** in GitHub; regenerate the full by-head original-metadata table any time from [the script](../scripts/report-combined-feature-atlas.mjs). The artifact itself expires after 30 days.

**Why this matters:** The team saved **163 distinct numeric model feature column names** across all model versions and horizons. A model does **not** use all 163 at the same time. The exact metadata readback is:

| Frozen original model | 2 hours, each of DOT/cancel/material | 6 hours, each of DOT/cancel/material | 24 hours, each of DOT/cancel/material |
|---|---:|---:|---:|
| v2 | 144 | 148 | 118 |
| v3 | 159 (**+15 inbound**) | 163 (**+15 inbound**) | 118 (exactly v2) |

**These numbers count columns, NOT flight rows, original training examples, model accuracy or hours of training.** Actual original 2026 model fitting sample counts and elapsed seconds are not in the saved metadata. A 90-minute trained v3 head does not exist.

## Exact actual column names, grouped by aviation meaning

Each field name below comes from the CI's real saved-model metadata, not a brainstorm. The names describe **original peer's LightGBM input vectors**. Their exact model head memberships and metadata hashes are recorded in the generated artifact. Every category is research provenance; it does not certify actual original source receipt, per-feature historical missingness or rights.

### Static schedule — 10 features

**What this family tells the model:** Schedule/carrier/date/distance and train-only encoded airline/route identity.

**Exact saved column names:** `dep_min`, `dow`, `enc_carrier`, `enc_dest`, `enc_flight`, `enc_origin`, `enc_route`, `hour`, `log_distance`, `month`.

**Technical source group:** `STATIC_SCHEDULE_NEEDS_ISSUED_VERSION`.

### Prior flight history — 15 features

**What this family tells the model:** Aggregated prior flight disruption rates and airport/carrier history; require source publication timing for live use.

**Exact saved column names:** `recent_log_n`, `recent_rate`, `z_car_d1_canc`, `z_car_d1_rate`, `z_car_d3_canc`, `z_car_d3_rate`, `z_dst_d1_canc`, `z_dst_d1_rate`, `z_org_d1_canc`, `z_org_d1_rate`, `z_org_taxiout30`, `z_orgcar_d1_canc`, `z_orgcar_d1_rate`, `z_pad`, `z_pad_ratio`.

**Technical source group:** `PAST_OUTCOME_SOURCE_NEEDS_PUBLICATION_CUTOFF`.

### Same-day flight activity — 25 features

**What this family tells the model:** Today's flight activity; based on historical/source-reported count and delay ratios rather than future flights.

**Exact saved column names:** `d_arr_hour_log_n`, `d_arr_hour_rate`, `d_arr_today_log_n`, `d_arr_today_rate`, `d_hour_log_n`, `d_hour_rate`, `d_today_log_n`, `d_today_rate`, `o_arr_hour_log_n`, `o_arr_hour_rate`, `o_arr_today_log_n`, `o_arr_today_rate`, `o_hour_log_n`, `o_hour_rate`, `o_today_log_n`, `o_today_rate`, `oc_today_log_n`, `oc_today_rate`, `x_d_canc_today`, `x_o_canc_today`, `x_oc_canc_today`, `x_up_hour_log_n`, `x_up_hour_rate`, `x_up_today_log_n`, `x_up_today_rate`.

**Technical source group:** `SAME_DAY_OPERATOR_EVENTS_NEED_RECEIPTS`.

### Aircraft and previous flights — 21 features

**What this family tells the model:** Aircraft attributes, previous flights and turnaround; historical final BTS tail may not be the tail assigned before departure.

**Exact saved column names:** `chain_canc`, `inbound_bucket`, `log_chain_delay`, `log_inbound_est`, `slack_bucket`, `z_age`, `z_eng`, `z_legs_today`, `z_mfr`, `z_model`, `z_prev_any_canc`, `z_prev_last_arr_late`, `z_prev_last_arrdelay`, `z_prev_legs`, `z_seats`, `z_tail30_canc`, `z_tail30_n`, `z_tail30_rate`, `z_tail7_rate`, `z_type60_canc`, `z_type60_rate`.

**Technical source group:** `AIRCRAFT_ASSIGNMENT_AND_PREV_LEG_NEEDS_ASOF`.

### v3 inbound aircraft core — 5 features

**What this family tells the model:** Five new incoming-aircraft previous-leg timing/status features, added at 2/6 hours only.

**Exact saved column names:** `z_in_depdelay`, `z_in_late_vs_turn`, `z_in_left`, `z_in_overdue`, `z_in_turn`.

**Technical source group:** `INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF`.

### FAA origin/destination — 27 features

**What this family tells the model:** FAA ATCSCC ground stops, delay programs, plan records and related age/delay indicators.

**Exact saved column names:** `z_d_dly`, `z_d_dly_age`, `z_d_dly_avg`, `z_d_gdp`, `z_d_gdp_age`, `z_d_gdp_avg`, `z_d_gdp_staff`, `z_d_gs`, `z_d_gs_age`, `z_d_gs_avg`, `z_d_gs_staff`, `z_d_plan`, `z_d_prog24`, `z_nas_prog3h`, `z_o_dly`, `z_o_dly_age`, `z_o_dly_avg`, `z_o_gdp`, `z_o_gdp_age`, `z_o_gdp_avg`, `z_o_gdp_staff`, `z_o_gs`, `z_o_gs_age`, `z_o_gs_avg`, `z_o_gs_staff`, `z_o_plan`, `z_o_prog24`.

**Technical source group:** `FAA_ISSUED_ADVISORY_NEEDS_RECEIPT`.

### v3 inbound FAA — 6 features

**What this family tells the model:** The previous aircraft leg's origin FAA advisory context; optional peer source to its core aircraft status.

**Exact saved column names:** `z_in_o_dly`, `z_in_o_dly_avg`, `z_in_o_gdp`, `z_in_o_gs`, `z_in_o_plan`, `z_in_o_prog24`.

**Technical source group:** `FAA_INBOUND_ORIGIN_ISSUED_ADVISORY_NEEDS_RECEIPT`.

### Storm advisories — 16 features

**What this family tells the model:** NOAA NWS/SPC watches, warnings and storm outlooks affecting flight airports.

**Exact saved column names:** `z_d_nws_flood`, `z_d_nws_fog`, `z_d_nws_heat`, `z_d_nws_svr`, `z_d_nws_trop`, `z_d_nws_wind`, `z_d_nws_winter`, `z_d_spc`, `z_o_nws_flood`, `z_o_nws_fog`, `z_o_nws_heat`, `z_o_nws_svr`, `z_o_nws_trop`, `z_o_nws_wind`, `z_o_nws_winter`, `z_o_spc`.

**Technical source group:** `NWS_SPC_ISSUED_SOURCE_NEEDS_RECEIPT`.

### v3 inbound storm advisories — 4 features

**What this family tells the model:** The predecessor origin's NWS/SPC weather signals; optional peer source.

**Exact saved column names:** `z_in_o_nws_svr`, `z_in_o_nws_trop`, `z_in_o_nws_winter`, `z_in_o_spc`.

**Technical source group:** `NWS_SPC_INBOUND_ORIGIN_ISSUED_SOURCE_NEEDS_RECEIPT`.

### Observed METAR weather — 8 features

**What this family tells the model:** Airport observation category, thunderstorm, freezing or wind flags for origin/destination.

**Exact saved column names:** `wxd_cat`, `wxd_fz`, `wxd_ts`, `wxd_windy`, `wxo_cat`, `wxo_fz`, `wxo_ts`, `wxo_windy`.

**Technical source group:** `METAR_OBSERVATION_RECEIPT`.

### Forecast TAF weather — 12 features

**What this family tells the model:** Airport aviation forecast category and hazards for origin/destination; source issuance must precede claimed cutoff.

**Exact saved column names:** `wxfd_cat`, `wxfd_fz`, `wxfd_tifr`, `wxfd_ts`, `wxfd_tts`, `wxfd_windy`, `wxfo_cat`, `wxfo_fz`, `wxfo_tifr`, `wxfo_ts`, `wxfo_tts`, `wxfo_windy`.

**Technical source group:** `TAF_ISSUANCE_VALIDITY_AND_RECEIPT`.

### Scheduled traffic/history — 11 features

**What this family tells the model:** Schedule banks, time-of-day congestion, holiday/flight-history proxies.

**Exact saved column names:** `h_carrier_origin_hour_deps`, `h_days_to_holiday`, `h_origin_hour_deps`, `h_route_day_deps`, `x_dest_arr_bank`, `x_origin_bank`, `x_origin_daily_deps`, `z_car_day_vs_typ`, `z_dst_arrhour_vs_typ`, `z_org_day_vs_typ`, `z_org_hour_vs_typ`.

**Technical source group:** `SCHEDULE_SNAPSHOT_OR_TRAIN_HISTORY_PROXY`.

### Training-only fleet tendencies — 3 features

**What this family tells the model:** Train-derived aircraft-family statistics; must not be confused with a confirmed live aircraft assignment.

**Exact saved column names:** `z_ftyp_age`, `z_ftyp_seats`, `z_ftyp_type60`.

**Technical source group:** `TRAIN_ONLY_HISTORICAL_FLEET_PROXY`.


## Worked fictional flight example for a new ML researcher

Suppose a flight from ORD to LAX is scheduled at 15:00 local time. At T−2 hours an inbound aircraft is believed to operate it, with scheduled turn `z_in_turn=42` minutes. If the inbound has **not departed**, `z_in_left=0`, the observed overdue floor may be `z_in_overdue=0` (not yet late) and the derived `z_in_late_vs_turn=-42`. **These are made-up explanatory values**, not a real historical flight or source receipt. An origin ground-stop field `z_o_gs` and TAF fields such as `wxfo_cat` are **different kinds of information** with their own source issue times and missingness.

The original `server/ml/combined/features.mjs` converts the input object to these numeric fields, and the trained LightGBM trees (read from compressed weight files) output head-specific raw probabilities, later adjusted by saved isotonic calibration. The advisor's `act`/`watch` thresholds are **simple human-selected decision rules applied afterward**, not the model's learned weights.

## The 26 newer FAA/TAF proxy features are a DIFFERENT research dataset

The fresh seven-day `scripts/pilot_weekly_aviation_source_census.py` and `scripts/pilot_source_feature_coverage_card.py` measured **26 other research-friendly numeric FAA/weather proxy columns** across 14,764 selected BTS schedule source rows × four times. Names such as `faa_gs_signed_active_proxy` and `taf_wind_knots` do **not** automatically exist in the frozen 163-feature trained model. Their value is that they preserve missing/unknown bounds more honestly. They have **not yet been reconciled into a retrained, matched-feature challenger**. Never mistake original training weights for evidence that these 26 revised columns were fitted or that either source was genuinely received by Travnr at a historic prediction cutoff.

## What we measured, what remains unknown

- **Measured and reproducible:** 18 real saved feature metadata heads, 163 distinct names, v3 +15 original inbound columns at 2/6h, v3 24h same original v2, model and metadata source SHA fingerprints, three source-free positive tests, exact GitHub run #50761198156. [Read full source/feature/team scoring report](PILOT_TEAM_SCORING_FEATURES_AND_PEER_CHANGES.md).
- **Unknown/unfinished:** original peer actual per-head training/calibration/test row counts and wall-clock, complete original `/home/user/work/feat/` datasets; source-receipt availability at historical cutoffs, original predeparture aircraft assignment, commercial dynamic source rights, matched cancellation/material60 held-out calibration, and actual live customer results.
- **No new strictness:** A missing optional source does not invalidate a legitimate static-schedule-only baseline or offline source experiment. Preserve real leakage correctness for claims about a T-minus live forecast; report missingness rather than invent zero delay/no storm. See [pilot-only Phase 5B](../governance/PHASE_5B_PILOT.md).

**Next actual data engineering decision:** Map these original model feature names to the new 26-field FAA/TAF source-availability values where mathematically comparable, retain original model as a baseline, and train a new model only after an independently labelled chronological train/calibration/eval cohort exists. Don't overwrite teammates' saved weights or claim customer readiness from a metadata audit.

*Model metadata source: `models/combined/v2/`, `models/combined/v3/`; producer `scripts/report-combined-feature-atlas.mjs`; complete source report run #50761198156, job #156640768898; scientific standards [here](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md).*
