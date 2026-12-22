# v2 inputs: what each new field means and where a live system gets it

v2 takes every v1 input (see server/ml/combined/features.mjs) plus the fields below, passed as numbers in `input.extra` under the same names. A missing field is passed as null and the model treats it as unknown. Builders that define each field exactly: research/model-showdown/scripts/round2/build_extra_hist.py and build_extra_live.py. "T" is the prediction time (departure minus 2, 6 or 24 hours).

## FAA traffic programs (fly.faa.gov ATCSCC advisories, free; count an advisory only from its send time)

| Field | Meaning |
|---|---|
| z_o_gs, z_d_gs | Latest ground-stop advisory for the origin / destination sent before T covers the departure time (1), proposed (0.5), none or cancelled (0) |
| z_o_gs_avg, z_d_gs_avg | Average delay in that advisory, minutes |
| z_o_gs_age, z_d_gs_age | Hours since that advisory was sent (capped at 48) |
| z_o_gs_staff, z_d_gs_staff | The active program names staffing as the cause |
| z_o_gdp, z_d_gdp (+ _avg, _age, _staff) | Same for ground delay, airspace flow and CTOP programs, checked at departure (origin) or arrival (destination) time |
| z_o_dly, z_d_dly (+ _avg, _age) | Same for "arrival delays" and "scheduling delays" advisories |
| z_o_prog24, z_d_prog24 | Ground-stop and delay-program advisories for that airport in the 24 h before T |
| z_nas_prog3h | Ground-stop and delay-program advisories nationwide in the 3 h before T |
| z_o_plan, z_d_plan | Latest morning operations plan sent before T (within 18 h): 3 program expected, 2 possible, 1 named as a constraint, 0 not named |

## Weather products (NOAA / Iowa State archive, free)

| Field | Meaning |
|---|---|
| z_o_spc, z_d_spc | Highest SPC convective outlook category issued before T covering departure / arrival time (1 thunder, 2 marginal, 3 slight, 4 enhanced, 5 moderate, 6 high) |
| z_o_nws_winter, _wind, _fog, _trop, _svr, _flood, _heat (and z_d_...) | NWS watch (2), warning (3) or advisory (1) in effect within an hour of departure / arrival, counted from its start time and only once that start is before T |

## Plane (FAA aircraft registry, free monthly file; registration from AeroDataBox)

| Field | Meaning |
|---|---|
| z_seats, z_age, z_eng, z_mfr, z_model | Seats, years since built, engines, maker code, model code (top 80 models) for the assigned plane. 2 h and 6 h only |
| z_ftyp_seats, z_ftyp_age, z_ftyp_type60 | Average seats, age and model record of the planes this flight number flew over the past 28 days, up to 2 days back. Used at 24 h, when the exact plane is not firm |

## Recent outcomes (needs a daily store of outcomes; BTS is two months late)

A past flight counts only from the day after it surely landed (scheduled landing plus 3 h). "Lag" is 1 day when T falls on the flight's own date, else 2.

| Field | Meaning |
|---|---|
| z_tail30_rate, z_tail30_canc, z_tail30_n, z_tail7_rate | This plane's disrupted and cancelled share over 30 and 7 days (smoothed) and log flight count. 2 h and 6 h only |
| z_type60_rate, z_type60_canc | This airline's record on this plane model over 60 days. 2 h and 6 h only |
| z_prev_last_arrdelay, z_prev_last_arr_late, z_prev_legs, z_prev_any_canc | The plane's last leg the evening before: landing delay, landed after 11 pm, legs flown, any cancellation. Only when that leg surely landed before T |
| z_legs_today | Legs the plane is scheduled to fly today. 2 h and 6 h only |
| z_car_d1_rate, z_car_d1_canc, z_car_d3_rate, z_car_d3_canc | Airline-wide disrupted and cancelled share over the last 1 and 3 full days |
| z_org_d1_*, z_dst_d1_*, z_orgcar_d1_* | Same for the origin, the destination and the airline at the origin, last full day |
| z_pad, z_pad_ratio | Scheduled block time minus (and over) the typical actual block time for this airline and route, 60 days |
| z_org_taxiout30 | Average taxi-out at the origin, 30 days |

## Timetable (known in advance)

| Field | Meaning |
|---|---|
| z_org_hour_vs_typ, z_dst_arrhour_vs_typ | Departures this hour at the origin (arrivals at the destination) over the average of the same weekday hour in the 4 weeks before |
| z_org_day_vs_typ, z_car_day_vs_typ | Same for the airport's and the airline's whole day |
