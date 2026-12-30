# FAA operations-plan UNTIL lines (Dec 30, off by default)

The FAA operations plan lists planned programs under TERMINAL PLANNED. Lines that start with
`AFTER HHMM` (a program possible later) have always been read. Lines that start with `UNTIL HHMM`
(a program possible or in force now, until HHMM UTC) were dropped by both the training parser and
the live parser. In 34 sampled plans (Oct 2025 and Oct 2026) they were 18 of 145 planned-program lines.

Switch (off by default; with it off every output is byte-identical to before):
- Training: `python3 scripts/combined-round2/faa_until_parse.py` writes `data/faa_plans_until.parquet`
  (sig, apt, lvl, end) from the same `data/faa_adv/*.jsonl`. `faa_adv_parse.py` is a preserved team original
  and is not changed, so `faa_plans.parquet` and `faa_events.parquet` do not change.
  `scripts/combined-round2/build_plan_now.py KEYS.parquet OUT.parquet` adds `z_o_plan_now` and `z_d_plan_now`.
- Live: `LIVE_FAA_UNTIL=on` makes `server/live/faa.mjs` read UNTIL lines and adds `z_o_plan_now` and
  `z_d_plan_now` to the FAA inputs. `z_o_plan`, `z_d_plan` and `z_in_o_plan` are computed exactly as before.

Input definition (same on both sides): take the latest operations plan sent by T (any planned or
constraint line), at most 18 h old; value = 1 + level (1 possible, 2 expected/probable/likely) of an
UNTIL program at the airport whose end is at or after T, else 0; unknown when no fresh plan. Live also
needs the FAA posting time by T, as for the other plan inputs. The end time is the next HHMM UTC at or
after the plan's signature.

Turn the live switch on only with a model retrained on these two inputs; current models do not read them.
Tests: `tests/live-faa-until-plans.test.mjs`. Synthetic parity Python vs JS: same values on all 5 cases.
