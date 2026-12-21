# Original saved 163-feature source readiness and before-fit checklist

The original combined LightGBM v2/v3 18 saved model heads contain 163 distinct saved feature names, but **their archived schema is NOT a 20-million-row genuine 163-column historical training dataset**. Some input groups are postflight airplane assignments, original FAA/NWS issued advisories, archived METAR/TAF weather, airline historical group rates, same-day activities, and static final BTS schedules. Without original issue/observed-at plus received-at at a flight's cutoff, simply adding all 163 to new training would introduce future information or fabricated nonmissingness.

The **[generated full source qualification report](../scripts/audit-pilot-feature-readiness.mjs)** reads and SHA-verifies the exact 18 archived v2/v3 original feature metadata heads. [Source-only offline CI](../.github/workflows/pilot-source-feature-readiness.yml) produces the 163-row feature table with all model head memberships, original source category, why real T−2 is not proven and explicit before-fit source evidence needed. This is a *readiness audit*, not new model training or a live customer release.

| Real peer saved source group | Actual metadata features | Current source evidence |
|---|---:|---|
| Flight schedule/old identity | 10 | BTS final public schedule/route original available; no original airline issue snapshot |
| Earlier flight outcome history | 15 | 2024/25 original BTS outcomes source exists; publication cutoff must be correct |
| Same-day airport/operator activities | 25 | Need original event receiver times, never BTS hindsight |
| Aircraft/tail/previous leg | 21 | Do not treat final BTS aircraft tail as assigned at T−2 |
| v3 inbound active aircraft | 5 | Needs qualified same-plane predecessor and cutoff |
| FAA origin/destination | 27 | 7-day 14,764 selected original flights shared FAA+IEM source, no nationwide coverage proof |
| v3 inbound FAA | 6 | Requires aircraft pairing plus FAA qualified notice |
| NWS/SPC airport advisories | 16 | Peer source builder exists, original receipt/validity on all training rows unverified |
| v3 inbound NWS/SPC | 4 | Requires qualified predecessor origin and weather |
| Original METAR observed conditions | 8 | 3-airport original weather study; six-airport expansion source CI pending |
| Original TAF issued forecasts | 12 | 3-airport 7-day original source/clock proxy; no all-20m coverage |
| Historical schedule/bank/calendar | 11 | Can derive purely static older source; final schedule version still retrospective |
| Fleet historical aggregate | 3 | May be old tendency, not current assigned plane |
| **Total** | **163** | Original column *names*, not 163 receiver-qualified features for each flight |

**Scientific before-fit decision:** (1) original provider/bytes SHA and source rights; (2) known flight/airport/version/time pairing; (3) original issue/observed, published, received, durable times before cutoff; (4) actual nonmissing coverage for that exact training cohort by feature/airport/horizon; (5) no postflight/future outcome as predictor; (6) chronological train/calibration/future tests and realistic advisor review errors. Without the above, use the valid schedule/frozen historical subset and keep the questionable source feature **unknown**, not zero.

New actual experiments build **28** outcome-blind older-schedule/public-calendar definitions on the matched 21-month 1.14M source train and **18** METAR-derived observed-weather numeric definitions on six hubs and 10 months. Those are *new experimental feature columns*, not automatically newly filled cells for all the old original 163 LightGBM feature names. Their exact source coverage and model AUC/Brier must be established by separate real-source CI, not asserted.

[Owner's simple four-step 5B execution plan](../governance/PILOT_FOUR_STEP_TRAVELPLEX_EXECUTION.md) · [All 163 saved feature names](PILOT_ALL_163_SAVED_FEATURES.md) · [Actual real 34/21-month model results](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md) · [Most recent timestamped checkpoints](../checkpoints/README.md).


## Actual archived metadata verification completed (not historical source fulfillment)

[Full original 18-head / 163 saved field source-readiness CI #50796551312 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796551312), [aggregate 163 source-field artifact 17434284478](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796551312/artifacts/17434284478) examined. Exact saved group counts 10 schedule +15 old outcome+25 same-day+21 aircraft+5 inbound+27 FAA airport+6 inbound FAA+16 NWS+4 inbound NWS+8 METAR+12 TAF+11 bank+3 fleet = **163**. All source receiver qualified fields across 20m remain unverified. An actual original [FAA Parquet source date/airport audit](PILOT_REAL_FAA_SOURCE_CENSUS.md) is being run before adding all-month FAA training fields; no invented nationwide joined dataset.
