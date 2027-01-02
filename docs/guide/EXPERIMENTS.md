# Every experiment

_Generated 2027-01-02 03:20 UTC. Captures mean: of all serious delays or cancellations, how many were in the 10% of flights an advisor would review each day (Jul-Aug 2025 / Sep-Dec 2025)._

**Two series.** E01-E12 are the planned work packages from the execution plan. X numbers are individual experiments. A gap in numbering means that number was a plan item or a tool, not a training run.

**Runs** counts automated CI runs whose title carries the ID, from Dec 23 (Pacific Dec 22) on, the GitHub query limit. A failed run is not a failed idea: many failed on code bugs and were rerun.

## Planned work packages (E)

| ID | First run | Question | What happened | Decision | Runs | Latest | Code |
|---|---|---|---|---|---|---|---|
| E01 | — | Do more training rows help? (12 fits, up to 3 million rows) | Ran, but included April 2024, which the data standard had sealed | Research only; owner decision open | — | — |  |
| E02 | — | Same question on 2025 only | Four new fits verified | Kept | — | — | [code](../../scripts/pilot_e02_2025_scale.py) |
| E03 | — | Does a model carry over to other airports? | Mixed results by airport | Research only | — | — | [code](../../scripts/pilot_e03_airport_transfer.py) |
| E04 | 2026-12-29 | Which source families add value (FAA, weather reports, forecasts)? | Source-rich 2025 data built; forecast-only addition did not help then | Led to later X22/X30 | 10 (9 ok, 1 failed) | [52668991821](https://github.com/HKcode22/ReplitTranvr/actions/runs/52668991821) | [code](../../scripts/pilot_e04_full_year_rich.py) |
| E05 | 2026-12-29 | What if a source is missing? | Mixed; no single routing rule wins in every fold | Refuse or use a simpler model | 8 (5 ok, 3 failed) | [52688510588](https://github.com/HKcode22/ReplitTranvr/actions/runs/52688510588) | [code](../../scripts/pilot_e05_2025_forward_source_routing.py) |
| E06 | 2026-12-29 | Small tuning and model-family comparison | CatBoost average lowered error in 15 of 16 comparisons | CatBoost kept as a member | 4 (4 ok) | [52697444370](https://github.com/HKcode22/ReplitTranvr/actions/runs/52697444370) | [code](../../scripts/pilot_e06_bounded_tuning.py) |
| E07 | 2026-12-29 | Are the percentages honest (calibration)? | Calibration lowers error; does not change ranking | Used in later work | 4 (4 ok) | [52714063560](https://github.com/HKcode22/ReplitTranvr/actions/runs/52714063560) | [code](../../scripts/pilot_e07_calibrator_challenge.py) |
| E08 | 2026-12-29 | Do cancel and delay outputs contradict each other? | Checked and fixed on tested cases; missing origin data can cause violations | Guard kept | 5 (5 ok) | [52881383175](https://github.com/HKcode22/ReplitTranvr/actions/runs/52881383175) | [code](../../scripts/pilot_e08_coherent_rich.py) |
| E09 | 2026-12-29 | Why do models fail? | Several audits; cancellation ranking is fragile | Fed X experiments | 10 (8 ok, 2 failed) | [52708936595](https://github.com/HKcode22/ReplitTranvr/actions/runs/52708936595) | [code](../../scripts/pilot_e09_artifact_diagnostics.py) |
| E10 | — | Neural network (MLP) | Worse | Rejected | — | — | [code](../../scripts/pilot_e10_cpu_mlp.py) |
| E11 | 2026-12-29 | Reuse the team's combined model (v1, v2, v3) | Original training tables are not available | Held | 3 (3 ok) | [52678468843](https://github.com/HKcode22/ReplitTranvr/actions/runs/52678468843) |  |
| E12 | — | Booking intake and advisor screen | Software tested on made-up data | Needs a real partner case | — | — |  |

## Experiments (X)

| ID | First run | Question | What happened | Decision | Runs | Latest | Code |
|---|---|---|---|---|---|---|---|
| X2 | 2026-12-31 | Better calibration method? | Isotonic and beta sometimes lower error; no clear winner | Not adopted | 2 (2 ok) | [53087181017](https://github.com/HKcode22/ReplitTranvr/actions/runs/53087181017) | [code](../../scripts/pilot_x2_frozen_calibration.py) |
| X3 | — | Can we measure whether we notify earlier than the agency's tool? | Measurement tool built | Needs real paired cases | — | — |  |
| X4 | 2026-12-31 | Skip flights where two models disagree? | Descriptive only | No policy | 3 (2 ok, 1 failed) | [53087181017](https://github.com/HKcode22/ReplitTranvr/actions/runs/53087181017) | [code](../../scripts/pilot_x4_novdec_replay.py) |
| X5 | 2026-12-31 | Booking intake in a Concur-like format | Made-up format works | Needs a real sample | 1 (1 ok) | [53088474381](https://github.com/HKcode22/ReplitTranvr/actions/runs/53088474381) |  |
| X6 | 2026-12-31 | Train to rank instead of to predict a percentage? | No overall gain | Not adopted | 3 (2 ok, 1 failed) | [53091015896](https://github.com/HKcode22/ReplitTranvr/actions/runs/53091015896) | [code](../../scripts/pilot_x6_daily_ranking.py) |
| X7 | 2026-12-31 | Train with sources randomly hidden? | No | Not adopted | 2 (2 ok) | [53091015896](https://github.com/HKcode22/ReplitTranvr/actions/runs/53091015896) | [code](../../scripts/pilot_x7_balanced_mask.py) |
| X8 | 2026-12-31 | Package saved models offline | Works | Done | 1 (1 ok) | [53088319086](https://github.com/HKcode22/ReplitTranvr/actions/runs/53088319086) | [code](../../scripts/pilot_x8_synthetic_prototype.py) |
| X9 | 2026-12-31 | Choose a ranker by which source is missing | Helps serious delay when origin FAA data is missing, Jul-Aug only | Watch only | 2 (2 ok) | [53103519272](https://github.com/HKcode22/ReplitTranvr/actions/runs/53103519272) | [code](../../scripts/pilot_x9_routed_ranker.py) |
| X10 | 2026-12-31 | CatBoost depth and learning-rate grid | No gain | Not adopted | 2 (2 ok) | [53103519272](https://github.com/HKcode22/ReplitTranvr/actions/runs/53103519272) | [code](../../scripts/pilot_x10_catboost_grid.py) |
| X11 | 2026-12-31 | Is the X9 gain real? | Confirmed on Jul-Aug only | Watch only | 2 (2 ok) | [53107747005](https://github.com/HKcode22/ReplitTranvr/actions/runs/53107747005) | [code](../../scripts/pilot_x11_capture_uncertainty.py) |
| X13 | 2026-12-31 | Does it hold on Nov-Dec? | Only the origin-missing blend (+169 caught) | Watch only | 2 (2 ok) | [53107747005](https://github.com/HKcode22/ReplitTranvr/actions/runs/53107747005) | [code](../../scripts/pilot_x13_later_period_confirmation.py) |
| X14 | 2026-12-31 | Does weather help? | Yes for serious delay; unclear for cancellation | Weather kept | 2 (2 ok) | [53109430533](https://github.com/HKcode22/ReplitTranvr/actions/runs/53109430533) | [code](../../scripts/pilot_x14_weather_ablation_audit.py) |
| X17 | 2026-12-31 | Can we warn earlier (6 h, 24 h)? | No useful day-ahead signal from observed data (1,879 caught at 2.5 h, 1,375 at 6 h, 1,286 at 24 h) | Added forecasts next | 2 (2 ok) | [53109430533](https://github.com/HKcode22/ReplitTranvr/actions/runs/53109430533) | [code](../../scripts/pilot_x17_notice_horizon.py) |
| X18 | 2026-12-31 | Other model families | Nothing beat CatBoost+LightGBM | Kept the average | 1 (1 ok) | [53109366927](https://github.com/HKcode22/ReplitTranvr/actions/runs/53109366927) |  |
| X22 | 2027-01-01 | Airport forecasts for early warning (3 airports) | Reader dropped part of each forecast | Replaced by X30 | 1 (1 ok) | [53113574884](https://github.com/HKcode22/ReplitTranvr/actions/runs/53113574884) | [code](../../scripts/pilot_x22_forecast_weather.py) |
| X23 | 2027-01-01 | How much would knowing the actual inbound aircraft help? | A lot (1,683 to 2,668), but uses hindsight | Led to X46 | 1 (1 ok) | [53119776146](https://github.com/HKcode22/ReplitTranvr/actions/runs/53119776146) | [code](../../scripts/pilot_x23_inbound_aircraft.py) |
| X26 | 2027-01-01 | Do earlier disruptions today help? | Looked good but leaked final cancellations | Superseded by X28 | 1 (1 ok) | [53114482452](https://github.com/HKcode22/ReplitTranvr/actions/runs/53114482452) | [code](../../scripts/pilot_x26_sameday_conditions.py) |
| X27 | 2027-01-01 | Same, with late status data | Signal survives older status | Informed X61 | 1 (1 ok) | [53114824253](https://github.com/HKcode22/ReplitTranvr/actions/runs/53114824253) | [code](../../scripts/pilot_x27_feed_delay.py) |
| X28 | 2027-01-01 | Same, using only what is visible at the time | Serious delay improves in both periods | Adopted | 1 (1 ok) | [53114897968](https://github.com/HKcode22/ReplitTranvr/actions/runs/53114897968) | [code](../../scripts/pilot_x28_observable_sameday.py) |
| X30 | 2027-01-01 | Forecasts, reading the whole forecast | Helps 6.5 hours ahead (1,375 to 1,516) | Adopted | 1 (1 ok) | [53119534711](https://github.com/HKcode22/ReplitTranvr/actions/runs/53119534711) | [code](../../scripts/pilot_x30_full_forecast.py) |
| X31 | 2027-01-01 | Spread advisor reviews over three times of day? | Catches fewer than one look at 2.5 hours | Not adopted | 1 (1 ok) | [53120087694](https://github.com/HKcode22/ReplitTranvr/actions/runs/53120087694) | [code](../../scripts/pilot_x31_warning_ladder.py) |
| X32 | — | What can a 4-5 traveler pilot measure? | Far too small to measure accuracy | Pilot is a workflow test | — | — | [code](../../scripts/pilot_x32_pilot_size.py) |
| X33 | 2027-01-01 | Do our labels match the raw government files? | No mismatches in cancellation or delay labels | Data trusted | 1 (1 ok) | [53119943813](https://github.com/HKcode22/ReplitTranvr/actions/runs/53119943813) | [code](../../scripts/pilot_x33_data_truth.py) |
| X36 | 2027-01-01 | Where does same-day status help, and what do alerts cost? | Alert table produced | Used in advisor notes | 1 (1 ok) | [53119943851](https://github.com/HKcode22/ReplitTranvr/actions/runs/53119943851) | [code](../../scripts/pilot_x36_alert_table.py) |
| X38 | 2027-01-01 | Adjust percentages using the last 7-30 days | Ranking unchanged; no rule pass | Not adopted | 1 (1 ok) | [53120156709](https://github.com/HKcode22/ReplitTranvr/actions/runs/53120156709) | [code](../../scripts/pilot_x38_rolling_recalibration.py) |
| X46 | 2027-01-01 | Use the flight that USUALLY feeds this departure | 1,879 to 2,222 caught | Adopted | 1 (1 ok) | [53121697609](https://github.com/HKcode22/ReplitTranvr/actions/runs/53121697609) | [code](../../scripts/pilot_x46_usual_inbound.py) |
| X47 | 2027-01-01 | Combine status, usual inbound and earlier inputs | 1,879 to 2,204 | First saved candidate | 3 (2 cancelled, 1 ok) | [53124077522](https://github.com/HKcode22/ReplitTranvr/actions/runs/53124077522) | [code](../../scripts/pilot_x47_candidate_model.py) |
| X52 | 2027-01-01 | All US airports, more history | Status helps everywhere. It also read sealed April 2024 data (incident) | With-2024 numbers unusable; replaced by X84 | 2 (1 ok, 1 cancelled) | [53133537969](https://github.com/HKcode22/ReplitTranvr/actions/runs/53133537969) | [code](../../scripts/pilot_x52_all_airports.py) |
| X53 | 2027-01-01 | Tests of the prediction service | Run on every serving change | Ongoing | 17 (17 ok) | [53167438072](https://github.com/HKcode22/ReplitTranvr/actions/runs/53167438072) |  |
| X56 | 2027-01-01 | Count same-day disruptions over every flight, as a live feed would | 2,248 / 2,899 caught | Saved model | 1 (1 ok) | [53126862741](https://github.com/HKcode22/ReplitTranvr/actions/runs/53126862741) | [code](../../scripts/pilot_x56_census_candidate.py) |
| X59 | 2027-01-01 | Forecasts plus live status together | 2,325 / 2,900 | Led to X71 | 1 (1 ok) | [53126862808](https://github.com/HKcode22/ReplitTranvr/actions/runs/53126862808) | [code](../../scripts/pilot_x59_early_warning.py) |
| X61 | 2027-01-01 | How old may flight status be? | Still helps at 90 minutes old | Feed requirement | 1 (1 ok) | [53129839902](https://github.com/HKcode22/ReplitTranvr/actions/runs/53129839902) | [code](../../scripts/pilot_x61_status_age.py) |
| X63 | 2027-01-01 | Alert quality and tuning check | At 10% review 42% / 27% of flags are real | Told advisors | 1 (1 ok) | [53133537994](https://github.com/HKcode22/ReplitTranvr/actions/runs/53133537994) | [code](../../scripts/pilot_x63_candidate_review.py) |
| X65 | 2027-01-01 | Connection risk table | Useful for 45-90 minute layovers, not 120 | Saved | 2 (2 ok) | [53135219375](https://github.com/HKcode22/ReplitTranvr/actions/runs/53135219375) |  |
| X71 | 2027-01-01 | Save the forecast model | Serious delay passes; cancellation fails | Saved model | 1 (1 ok) | [53133537968](https://github.com/HKcode22/ReplitTranvr/actions/runs/53133537968) | [code](../../scripts/pilot_x71_forecast_candidate.py) |
| X73 | 2027-01-01 | Do previous days' cancellations help? | Just short of the rule | Not adopted | 1 (1 ok) | [53134464982](https://github.com/HKcode22/ReplitTranvr/actions/runs/53134464982) | [code](../../scripts/pilot_x73_recent_cancellations.py) |
| X75 | 2027-01-01 | Replay past days through the real service | Failed twice, then passed; also replays X81 (X92) | Passed | 6 (5 ok, 1 failed) | [53155887008](https://github.com/HKcode22/ReplitTranvr/actions/runs/53155887008) | [code](../../scripts/pilot_x75_rehearsal.py) |
| X81 | 2027-01-01 | Model needing no FAA or weather | Passes for both targets against timetable-only | Saved backup models | 2 (1 cancelled, 1 ok) | [53136332423](https://github.com/HKcode22/ReplitTranvr/actions/runs/53136332423) | [code](../../scripts/pilot_x81_runnable_model.py) |
| X84 | 2027-01-01 | All-airport model, April 2024 excluded | Passes; 238 MB so kept as a CI file only | Not yet in the service | 2 (1 cancelled, 1 ok) | [53137367010](https://github.com/HKcode22/ReplitTranvr/actions/runs/53137367010) | [code](../../scripts/pilot_x84_portable_model.py) |
| X88 | 2027-01-01 | Clean repeat of a tuning choice | Tuned choice does not win | Not adopted | 1 (1 ok) | [53137476588](https://github.com/HKcode22/ReplitTranvr/actions/runs/53137476588) | [code](../../scripts/pilot_x88_clean_tuning.py) |
| X89 | 2027-01-01 | Retrain every month | Helps serious delay; not cancellation | Worth doing in operation | 1 (1 ok) | [53137476698](https://github.com/HKcode22/ReplitTranvr/actions/runs/53137476698) | [code](../../scripts/pilot_x89_rolling_retrain.py) |
| X94 | 2027-01-01 | X71 against X56, then replay X71 | X71 better; replay failed once (test bug), then passed | X71 is best | 3 (1 failed, 1 ok, 1 cancelled) | [53155887073](https://github.com/HKcode22/ReplitTranvr/actions/runs/53155887073) | [code](../../scripts/pilot_x94_forecast_replay.py) |
| X95 | 2027-01-01 | Scorecard for each saved model | Delay percentages close to reality; cancellation weak | Cancellation = ranking only | 2 (2 ok) | [53158185067](https://github.com/HKcode22/ReplitTranvr/actions/runs/53158185067) | [code](../../scripts/pilot_x95_candidate_audit.py) |
| X96 | 2027-01-01 | Re-adjust percentages on recent months | Helps one period only | Not adopted | 1 (1 ok) | [53158185234](https://github.com/HKcode22/ReplitTranvr/actions/runs/53158185234) | [code](../../scripts/pilot_x96_recalibration.py) |
| X97 | 2027-01-01 | Recent cancellation rates (largely repeated X73) | No gain for cancellation | Not adopted | 1 (1 ok) | [53167511560](https://github.com/HKcode22/ReplitTranvr/actions/runs/53167511560) | [code](../../scripts/pilot_x97_recent_cancellations.py) |
| X98 | — | Which live sources are really needed? | Running | Pending | — | — | [code](../../scripts/pilot_x98_source_requirements.py) |

