# NOAA GFS-LAMP forecasts as inputs (Dec 30, not wired into scoring)

LAMP is NOAA's hourly station forecast: ceiling and visibility categories, wind and gust, and the
probabilities of lightning, convection, precipitation, freezing rain and snow, per airport, out to 25 h
(lightning, convection) or 38 h (ceiling, visibility, wind). Iowa Environmental Mesonet keeps every
00/06/12/18 UTC run since Jul 2020 and serves the current ones. It is free and uses no API.market units.

- Training: `AIRPORT_TZ_FILE=... LAMP_DIR=... python3 scripts/build_lamp_features.py <BTS month csv> <H> <out.parquet>`
  gives 22 inputs, `z_o_lamp_*` at the scheduled departure hour and `z_d_lamp_*` at the scheduled arrival hour
  (cig, vis, wsp, gst, lp1, cp1, p01, poz, pos, and the max lightning and convection within 2 h).
- Live: `server/live/lamp.mjs`. `fetchLampRuns(airports, T)` reads the 00/06/12/18 UTC run usable at T
  (runtime at or before T - 60 min), and `lampFeatures` gives the same 22 inputs. Unknown is null, never zero.
  Training and live agree on 10,851 cases (0 mismatches).
- `LIVE_LAMP=on` is reserved for shadow scoring once a model is retrained with these inputs. Nothing reads it yet.

Public-data test (BTS Oct 2025, model with no other weather): 24 h top-10% 49.9 -> 54.4, top-1% 56 -> 78;
6 h top-10% 53.9 -> 57.9. The gain over the combined model, which already reads TAF, SPC and NWS, is pending a retrain.
