# Round 3 try log (tries logged after the round-2 log was frozen)

Same columns as [the round-2 try log](round2-try-log.md). These tries include the v3 inbound-plane checks and round 3.

| try_id | horizon | month | hit_rate | vs_base | auc | brier_skill | change |
|---|---|---|---|---|---|---|---|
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
