# Round 2 try log

Every try, in order. Hit rate = share of the riskiest 10% of flights each day that were disrupted (15+ min late, cancelled or diverted). "vs base" = points against the v1 recipe on the same month and horizon. Practice months only: Sep 2026, Jul 2025, Jan 2026.

| try_id | horizon | month | hit_rate | vs_base | auc | brier_skill | change |
|---|---|---|---|---|---|---|---|
| t00_base | 2 h | 2026-09 | 84.6% | +0.0 | 0.819 | 0.318 | v1 recipe, no new inputs |
| t00_base | 2 h | 2025-07 | 92.2% | +0.0 | 0.822 | 0.355 | v1 recipe, no new inputs |
| t01_all | 2 h | 2025-07 | 93.9% | +1.7 | 0.837 | 0.383 | all new inputs (history+plane+FAA+NWS) |
| t00_base | 2 h | 2026-01 | 89.4% | +0.0 | 0.840 | 0.360 | v1 recipe, no new inputs |
| t01_all | 2 h | 2026-01 | 90.7% | +1.3 | 0.856 | 0.392 | all new inputs (history+plane+FAA+NWS) |
| t01_all | 2 h | 2026-09 | 86.8% | +2.2 | 0.837 | 0.349 | all new inputs (history+plane+FAA+NWS) |
| t20_base | 6 h | 2026-09 | 63.3% | +0.0 | 0.743 | 0.159 | v1 6h recipe, no new inputs |
| t21_all | 6 h | 2026-09 | 67.9% | +4.6 | 0.769 | 0.192 | all new inputs |
| t20_base | 6 h | 2025-07 | 71.5% | +0.0 | 0.745 | 0.201 | v1 6h recipe, no new inputs |
| t21_all | 6 h | 2025-07 | 76.1% | +4.6 | 0.764 | 0.231 | all new inputs |
| t20_base | 6 h | 2026-01 | 73.0% | +0.0 | 0.745 | 0.193 | v1 6h recipe, no new inputs |
| t21_all | 6 h | 2026-01 | 78.3% | +5.3 | 0.790 | 0.255 | all new inputs |
| t30_base | 24 h | 2026-09 | 53.4% | +0.0 | 0.713 | 0.109 | v1 24h combined (holiday) component, no new inputs |
| t31_all_notail | 24 h | 2026-09 | 56.7% | +3.4 | 0.727 | 0.123 | new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept |
| t30_base | 24 h | 2025-07 | 62.7% | +0.0 | 0.717 | 0.157 | v1 24h combined (holiday) component, no new inputs |
| t31_all_notail | 24 h | 2025-07 | 64.7% | +2.0 | 0.722 | 0.165 | new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept |
| t30_base | 24 h | 2026-01 | 55.2% | +0.0 | 0.668 | 0.086 | v1 24h combined (holiday) component, no new inputs |
| t31_all_notail | 24 h | 2026-01 | 60.9% | +5.7 | 0.718 | 0.132 | new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept |
| t02_hist | 2 h | 2026-09 | 85.2% | +0.6 | 0.826 | 0.326 | history+plane inputs only |
| t03_live | 2 h | 2026-09 | 86.2% | +1.7 | 0.831 | 0.341 | FAA+NWS inputs only |
| t02_hist | 2 h | 2025-07 | 93.1% | +0.9 | 0.830 | 0.367 | history+plane inputs only |
| t03_live | 2 h | 2025-07 | 93.3% | +1.1 | 0.831 | 0.372 | FAA+NWS inputs only |
| t02_hist | 2 h | 2026-01 | 90.4% | +1.0 | 0.853 | 0.386 | history+plane inputs only |
| t03_live | 2 h | 2026-01 | 89.9% | +0.6 | 0.844 | 0.372 | FAA+NWS inputs only |
| t10_nofaa | 2 h | 2026-09 | 85.1% | +0.5 | 0.828 | 0.328 | all minus FAA programs |
| t11_nonws | 2 h | 2026-09 | 86.8% | +2.2 | 0.837 | 0.349 | all minus NWS outlooks/warnings |
| t04_noplane | 2 h | 2026-09 | 86.6% | +2.0 | 0.837 | 0.348 | all minus plane type/age/model record |
| t05_notail | 2 h | 2026-09 | 86.7% | +2.1 | 0.837 | 0.349 | all minus this plane's 7/30-day record |
| t06_noprev | 2 h | 2026-09 | 86.5% | +1.9 | 0.834 | 0.344 | all minus plane's evening before + legs today |
| t07_noyday | 2 h | 2026-09 | 86.9% | +2.3 | 0.837 | 0.350 | all minus airline/airport yesterday |
| t08_nopad | 2 h | 2026-09 | 86.5% | +1.9 | 0.836 | 0.346 | all minus schedule padding + taxi |
| t09_nobusy | 2 h | 2026-09 | 86.7% | +2.1 | 0.837 | 0.350 | all minus busier-than-usual |
| t10_nofaa | 2 h | 2025-07 | 93.4% | +1.2 | 0.832 | 0.371 | all minus FAA programs |
| t11_nonws | 2 h | 2025-07 | 93.9% | +1.7 | 0.836 | 0.380 | all minus NWS outlooks/warnings |
| t04_noplane | 2 h | 2025-07 | 93.9% | +1.7 | 0.837 | 0.383 | all minus plane type/age/model record |
| t05_notail | 2 h | 2025-07 | 94.1% | +1.9 | 0.837 | 0.384 | all minus this plane's 7/30-day record |
| t06_noprev | 2 h | 2025-07 | 93.9% | +1.7 | 0.833 | 0.378 | all minus plane's evening before + legs today |
| t07_noyday | 2 h | 2025-07 | 94.1% | +1.9 | 0.838 | 0.384 | all minus airline/airport yesterday |
| t08_nopad | 2 h | 2025-07 | 93.7% | +1.5 | 0.836 | 0.381 | all minus schedule padding + taxi |
| t09_nobusy | 2 h | 2025-07 | 94.0% | +1.8 | 0.837 | 0.384 | all minus busier-than-usual |
| t10_nofaa | 2 h | 2026-01 | 90.3% | +0.9 | 0.854 | 0.385 | all minus FAA programs |
| t11_nonws | 2 h | 2026-01 | 90.6% | +1.2 | 0.855 | 0.391 | all minus NWS outlooks/warnings |
| t04_noplane | 2 h | 2026-01 | 90.6% | +1.3 | 0.855 | 0.391 | all minus plane type/age/model record |
| t05_notail | 2 h | 2026-01 | 90.5% | +1.2 | 0.855 | 0.390 | all minus this plane's 7/30-day record |
| t07_noyday | 2 h | 2026-01 | 90.6% | +1.3 | 0.853 | 0.387 | all minus airline/airport yesterday |
| t50_inbound | 2 h | 2026-09 | 88.6% | +4.0 | 0.847 | 0.371 | all + inbound leg as of T (left yet, delay, overdue, turn, FAA/storm at its origin) |
| t50_inbound | 2 h | 2025-07 | 95.3% | +3.1 | 0.847 | 0.406 | all + inbound leg as of T (left yet, delay, overdue, turn, FAA/storm at its origin) |
| t50_inbound | 2 h | 2026-01 | 91.6% | +2.2 | 0.862 | 0.408 | all + inbound leg as of T (left yet, delay, overdue, turn, FAA/storm at its origin) |
| t52_now | 2 h | 2026-09 | 88.6% | +4.0 | 0.847 | 0.370 | all + inbound + system right now (airline/airport departures in last 2 h) |
| t52_now | 2 h | 2025-07 | 95.5% | +3.2 | 0.848 | 0.407 | all + inbound + system right now (airline/airport departures in last 2 h) |
| t52_now | 2 h | 2026-01 | 91.9% | +2.6 | 0.863 | 0.410 | all + inbound + system right now (airline/airport departures in last 2 h) |
| t51_inbound | 6 h | 2026-09 | 73.3% | +10.1 | 0.791 | 0.236 | all + inbound leg as of T |
| t51_inbound | 6 h | 2025-07 | 81.3% | +9.7 | 0.787 | 0.270 | all + inbound leg as of T |
| t51_inbound | 6 h | 2026-01 | 82.2% | +9.2 | 0.810 | 0.292 | all + inbound leg as of T |
| chk_lowmem | 2 h | 2026-09 | 88.6% | +4.0 | 0.847 | 0.371 | same as t50_inbound, column-at-a-time loader (must match 0.8864) |
| chk_f32 | 2 h | 2026-09 | 88.6% | +4.0 | 0.847 | 0.371 | same as t50_inbound, float32 frame (must match 0.8864) |
| chk_cat | 2 h | 2026-09 | 88.6% | +4.0 | 0.847 | 0.371 | same as t50_inbound, float32 + category frame (must match 0.8864) |
| t60_r3all | 2 h | 2026-09 | 88.7% | +4.1 | 0.848 | 0.373 | v3 + airline cause record + spare-plane cover + demand vs capacity |
| t60_r3all | 2 h | 2025-07 | 95.3% | +3.1 | 0.846 | 0.406 | v3 + airline cause record + spare-plane cover + demand vs capacity |
| t60_r3all | 2 h | 2026-01 | 91.6% | +2.2 | 0.863 | 0.408 | v3 + airline cause record + spare-plane cover + demand vs capacity |
| t71_now_r3 | 2 h | 2026-09 | 88.8% | +4.2 | 0.848 | 0.372 | v3 + system right now + round-3 inputs |
| t71_now_r3 | 2 h | 2025-07 | 95.3% | +3.1 | 0.847 | 0.406 | v3 + system right now + round-3 inputs |
| t72_slow | 2 h | 2026-09 | 88.6% | +4.0 | 0.847 | 0.370 | v3, 1600 rounds at learning rate 0.03 |
| t72_slow | 2 h | 2025-07 | 95.4% | +3.2 | 0.848 | 0.407 | v3, 1600 rounds at learning rate 0.03 |
| t72_slow | 2 h | 2026-01 | 91.6% | +2.2 | 0.863 | 0.408 | v3, 1600 rounds at learning rate 0.03 |
| t73_leaves | 2 h | 2026-09 | 88.6% | +4.0 | 0.847 | 0.370 | v3, 255 leaves, min 100 per leaf |
| t73_leaves | 2 h | 2025-07 | 95.4% | +3.1 | 0.847 | 0.406 | v3, 255 leaves, min 100 per leaf |
| t73_leaves | 2 h | 2026-01 | 91.4% | +2.1 | 0.862 | 0.407 | v3, 255 leaves, min 100 per leaf |
