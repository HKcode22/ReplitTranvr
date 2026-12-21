# v3 inputs: the inbound plane's leg

v3 takes every v2 input plus these, passed in `input.extra` like the other round-2 inputs. The inbound leg is the same plane's
previous scheduled departure within 20 hours. T is the prediction time (scheduled departure minus 2 or 6 hours, in UTC).
Leave a value out (or null) when it is unknown; the scorer treats it as missing, as in training.

| Input | Meaning at T | Live source |
|---|---|---|
| z_in_turn | Minutes from the inbound's scheduled arrival to this flight's scheduled departure | Airline schedule |
| z_in_left | 1 if the inbound has departed by T, 0 if not | Flight-status feed (AeroDataBox) |
| z_in_depdelay | Inbound departure delay in minutes, only when it has departed | Flight-status feed |
| z_in_overdue | If the inbound was due out before T and hasn't left: minutes overdue (else 0) | Flight-status feed |
| z_in_late_vs_turn | Best known inbound delay (actual, or overdue) minus z_in_turn | Derived |
| z_in_o_gs, z_in_o_gdp, z_in_o_dly, z_in_o_dly_avg, z_in_o_prog24, z_in_o_plan | FAA programs at the inbound's origin, as v2 computes z_o_* for that leg | FAA ATCSCC advisories |
| z_in_o_spc, z_in_o_nws_svr, z_in_o_nws_winter, z_in_o_nws_trop | Storm outlook and warnings at the inbound's origin | NOAA SPC / NWS |

A cancelled inbound counts as not departed. Builder: research/model-showdown/scripts/round2/build_inbound.py.
24 h uses v2 unchanged, because the plane isn't firm a day out.
