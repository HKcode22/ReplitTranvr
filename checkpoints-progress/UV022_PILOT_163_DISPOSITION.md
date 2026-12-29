# Pilot's 163 saved model columns: what UV022 does with each

Names are read from `origin/pilot:docs/PILOT_ALL_163_SAVED_FEATURES.md`. No pilot column is copied: a
counterpart is UV022's own input, measured from its own source at its own receive time, with its formula
in the extra-input registry and its rights class in `config/phase6b/retention-policy.json`. A counterpart
measures a comparable thing and is not claimed to be numerically the same.

**163 columns: 27 have a UV022 counterpart, 136 are not taken.**

## Static schedule

| Pilot column | UV022 |
|---|---|
| `dep_min` | counterpart `departure_hour_local` |
| `dow` | counterpart `departure_weekday_local` |
| `enc_carrier` | not taken. Identity of airline, airport, route or flight is linkage only (item 96) |
| `enc_dest` | not taken. Identity of airline, airport, route or flight is linkage only (item 96) |
| `enc_flight` | not taken. Identity of airline, airport, route or flight is linkage only (item 96) |
| `enc_origin` | not taken. Identity of airline, airport, route or flight is linkage only (item 96) |
| `enc_route` | not taken. Identity of airline, airport, route or flight is linkage only (item 96) |
| `hour` | counterpart `departure_hour_local` |
| `log_distance` | counterpart `route_distance_band_250km` |
| `month` | counterpart `departure_month_local` |

## Prior flight history

| Pilot column | UV022 |
|---|---|
| `recent_log_n` | not taken. Needs longer kept outcomes (items 65, 84) |
| `recent_rate` | not taken. Needs longer kept outcomes (items 65, 84) |
| `z_car_d1_canc` | counterpart `carrier_network_history_cancelled_share_24h_pct` |
| `z_car_d1_rate` | counterpart `carrier_network_history_late_share_24h_pct` |
| `z_car_d3_canc` | counterpart `carrier_network_history_cancelled_share_72h_pct` |
| `z_car_d3_rate` | counterpart `carrier_network_history_late_share_72h_pct` |
| `z_dst_d1_canc` | not taken. Needs longer kept outcomes (items 65, 84) |
| `z_dst_d1_rate` | not taken. Needs longer kept outcomes (items 65, 84) |
| `z_org_d1_canc` | counterpart `airport_history_cancelled_share_24h_pct` |
| `z_org_d1_rate` | counterpart `airport_history_late_share_24h_pct` |
| `z_org_taxiout30` | not taken. Needs longer kept outcomes (items 65, 84) |
| `z_orgcar_d1_canc` | counterpart `airline_history_cancelled_share_24h_pct` |
| `z_orgcar_d1_rate` | counterpart `airline_history_late_share_24h_pct` |
| `z_pad` | not taken. Needs longer kept outcomes (items 65, 84) |
| `z_pad_ratio` | not taken. Needs longer kept outcomes (items 65, 84) |

## Same-day flight activity

| Pilot column | UV022 |
|---|---|
| `d_arr_hour_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `d_arr_hour_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `d_arr_today_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `d_arr_today_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `d_hour_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `d_hour_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `d_today_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `d_today_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `o_arr_hour_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `o_arr_hour_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `o_arr_today_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `o_arr_today_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `o_hour_log_n` | counterpart `departures_previous_hour` |
| `o_hour_rate` | counterpart `previous_hour_late_share_pct` |
| `o_today_log_n` | counterpart `departures_previous_three_hours` |
| `o_today_rate` | counterpart `earlier_late_share_pct` |
| `oc_today_log_n` | counterpart `same_operator_departures` |
| `oc_today_rate` | counterpart `same_operator_late_share_pct` |
| `x_d_canc_today` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `x_o_canc_today` | counterpart `previous_three_hours_cancelled_share_pct` |
| `x_oc_canc_today` | counterpart `same_operator_cancelled` |
| `x_up_hour_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `x_up_hour_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `x_up_today_log_n` | not taken. Needs arrival boards (item 94) or a per-destination departure board |
| `x_up_today_rate` | not taken. Needs arrival boards (item 94) or a per-destination departure board |

## Aircraft and previous flights

| Pilot column | UV022 |
|---|---|
| `chain_canc` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `inbound_bucket` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `log_chain_delay` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `log_inbound_est` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `slack_bucket` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_age` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_eng` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_legs_today` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_mfr` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_model` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_prev_any_canc` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_prev_last_arr_late` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_prev_last_arrdelay` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_prev_legs` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_seats` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_tail30_canc` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_tail30_n` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_tail30_rate` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_tail7_rate` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_type60_canc` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_type60_rate` | not taken. Needs arrival boards or tail history (items 61, 94) |

## v3 inbound aircraft core

| Pilot column | UV022 |
|---|---|
| `z_in_depdelay` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_in_late_vs_turn` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_in_left` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_in_overdue` | not taken. Needs arrival boards or tail history (items 61, 94) |
| `z_in_turn` | not taken. Needs arrival boards or tail history (items 61, 94) |

## FAA origin/destination

| Pilot column | UV022 |
|---|---|
| `z_d_dly` | counterpart `destination_faa_delay` |
| `z_d_dly_age` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_dly_avg` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_gdp` | counterpart `destination_faa_ground_delay` |
| `z_d_gdp_age` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_gdp_avg` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_gdp_staff` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_gs` | counterpart `destination_faa_ground_stop` |
| `z_d_gs_age` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_gs_avg` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_gs_staff` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_plan` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_d_prog24` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_nas_prog3h` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_dly` | counterpart `origin_faa_delay` |
| `z_o_dly_age` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_dly_avg` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_gdp` | counterpart `origin_faa_ground_delay` |
| `z_o_gdp_age` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_gdp_avg` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_gdp_staff` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_gs` | counterpart `origin_faa_ground_stop` |
| `z_o_gs_age` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_gs_avg` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_gs_staff` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_plan` | not taken. Advisory age, averages, staffing and plans are not parsed |
| `z_o_prog24` | not taken. Advisory age, averages, staffing and plans are not parsed |

## v3 inbound FAA

| Pilot column | UV022 |
|---|---|
| `z_in_o_dly` | not taken. Needs the inbound aircraft (items 62, 94) |
| `z_in_o_dly_avg` | not taken. Needs the inbound aircraft (items 62, 94) |
| `z_in_o_gdp` | not taken. Needs the inbound aircraft (items 62, 94) |
| `z_in_o_gs` | not taken. Needs the inbound aircraft (items 62, 94) |
| `z_in_o_plan` | not taken. Needs the inbound aircraft (items 62, 94) |
| `z_in_o_prog24` | not taken. Needs the inbound aircraft (items 62, 94) |

## Storm advisories

| Pilot column | UV022 |
|---|---|
| `z_d_nws_flood` | not taken. Source not built (US airports only) |
| `z_d_nws_fog` | not taken. Source not built (US airports only) |
| `z_d_nws_heat` | not taken. Source not built (US airports only) |
| `z_d_nws_svr` | not taken. Source not built (US airports only) |
| `z_d_nws_trop` | not taken. Source not built (US airports only) |
| `z_d_nws_wind` | not taken. Source not built (US airports only) |
| `z_d_nws_winter` | not taken. Source not built (US airports only) |
| `z_d_spc` | not taken. Source not built (US airports only) |
| `z_o_nws_flood` | not taken. Source not built (US airports only) |
| `z_o_nws_fog` | not taken. Source not built (US airports only) |
| `z_o_nws_heat` | not taken. Source not built (US airports only) |
| `z_o_nws_svr` | not taken. Source not built (US airports only) |
| `z_o_nws_trop` | not taken. Source not built (US airports only) |
| `z_o_nws_wind` | not taken. Source not built (US airports only) |
| `z_o_nws_winter` | not taken. Source not built (US airports only) |
| `z_o_spc` | not taken. Source not built (US airports only) |

## v3 inbound storm advisories

| Pilot column | UV022 |
|---|---|
| `z_in_o_nws_svr` | not taken. Needs the inbound aircraft |
| `z_in_o_nws_trop` | not taken. Needs the inbound aircraft |
| `z_in_o_nws_winter` | not taken. Needs the inbound aircraft |
| `z_in_o_spc` | not taken. Needs the inbound aircraft |

## Observed METAR weather

| Pilot column | UV022 |
|---|---|
| `wxd_cat` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |
| `wxd_fz` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |
| `wxd_ts` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |
| `wxd_windy` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |
| `wxo_cat` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |
| `wxo_fz` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |
| `wxo_ts` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |
| `wxo_windy` | not taken. NOAA weather inputs cover the report; this exact column is not reproduced |

## Forecast TAF weather

| Pilot column | UV022 |
|---|---|
| `wxfd_cat` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfd_fz` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfd_tifr` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfd_ts` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfd_tts` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfd_windy` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfo_cat` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfo_fz` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfo_tifr` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfo_ts` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfo_tts` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |
| `wxfo_windy` | not taken. NOAA forecast inputs cover the forecast; this exact column is not reproduced |

## Scheduled traffic/history

| Pilot column | UV022 |
|---|---|
| `h_carrier_origin_hour_deps` | not taken. Needs schedule history (item 65) |
| `h_days_to_holiday` | not taken. Needs schedule history (item 65) |
| `h_origin_hour_deps` | not taken. Needs schedule history (item 65) |
| `h_route_day_deps` | not taken. Needs schedule history (item 65) |
| `x_dest_arr_bank` | not taken. Needs schedule history (item 65) |
| `x_origin_bank` | not taken. Needs schedule history (item 65) |
| `x_origin_daily_deps` | not taken. Needs schedule history (item 65) |
| `z_car_day_vs_typ` | not taken. Needs schedule history (item 65) |
| `z_dst_arrhour_vs_typ` | not taken. Needs schedule history (item 65) |
| `z_org_day_vs_typ` | not taken. Needs schedule history (item 65) |
| `z_org_hour_vs_typ` | not taken. Needs schedule history (item 65) |

## Training-only fleet tendencies

| Pilot column | UV022 |
|---|---|
| `z_ftyp_age` | not taken. Needs aircraft history (item 61) |
| `z_ftyp_seats` | not taken. Needs aircraft history (item 61) |
| `z_ftyp_type60` | not taken. Needs aircraft history (item 61) |
