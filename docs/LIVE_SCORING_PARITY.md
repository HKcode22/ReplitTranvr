# Live scoring parity with the simulations (Dec 27, 2026)

Question: does the live feed give the combined v3 heads (DOT, cancel, material at 24, 6
and 2 hours) the same inputs the simulations gave them, and if not, how far do the
scores move?

Model inputs: 159 at 2 h, 163 at 6 h, 118 at 24 h (24 h is the v2 head).

## Input by input

| Family | Inputs | Live before Dec 27 | Live after Dec 27 | Source |
|---|---|---|---|---|
| Flight identity and calendar | enc_*, log_distance, hour, dow, month, dep_min, h_days_to_holiday | filled | filled | AeroDataBox flight, model encodings |
| Flight number record | recent_rate, recent_log_n, z_ftyp_seats, z_ftyp_age | filled when AeroDataBox history answers | same | AeroDataBox flight history |
| Inbound plane (v1/v2) | log_inbound_est, inbound_bucket, slack_bucket, log_chain_delay, chain_canc | filled when the plane's legs answer, else "none known" | same | AeroDataBox legs by registration |
| Airport and carrier counts today | o_/d_/oc_ today and hour, arrival counts, x_*, h_* | filled from STL and ORD boards; other airports unknown | same | AeroDataBox boards |
| Weather | wxo_*, wxfo_*, wxd_*, wxfd_* | filled | filled | METAR and TAF |
| FAA programs at origin and destination | z_o_*, z_d_*, z_nas_prog3h | filled | filled | FAA advisories, signed before scoring time |
| FAA plan | z_o_plan, z_d_plan, z_in_o_plan | null (official policy) | null (official policy) | see below |
| NWS and SPC | z_o_nws_*, z_d_nws_*, z_o_spc, z_d_spc | filled | filled | NWS alerts, SPC outlook |
| Plane facts | z_seats, z_age, z_eng, z_mfr, z_prev_*, z_legs_today | filled when the registration answers | same | AeroDataBox aircraft and legs |
| v3 inbound core | z_in_turn, z_in_left, z_in_depdelay, z_in_overdue, z_in_late_vs_turn | filled when the inbound is known | same | AeroDataBox legs |
| v3 inbound origin FAA | z_in_o_gs, z_in_o_gdp, z_in_o_dly, z_in_o_dly_avg, z_in_o_prog24 | **never filled** | **filled** at the inbound's own cutoff | FAA advisories |
| v3 inbound origin NWS | z_in_o_spc, z_in_o_nws_svr, z_in_o_nws_winter, z_in_o_nws_trop | never filled | still unknown | no inbound-origin NWS history kept |
| National feed | z_car_d1/d3, z_car_day_vs_typ, z_tail30_*, z_tail7_rate, z_type60_* | **null** | **saved median** | no national feed live |
| Weeks of our own log | z_pad, z_pad_ratio, *_vs_typ, z_org/dst/orgcar_d1_*, z_org_taxiout30 | null until enough log | **saved median** until our log has a value | our outcome log |
| Category codes | z_model, z_ftyp_type60 | null | null | z_ftyp_type60 is often missing in training too |

## What the missing inputs did to the scores

Test: the 360 saved parity rows (40 per head, from the simulation data). Score each row
as saved, then again with every input that live cannot know set to unknown, the way the
live feed sends it. "Before" is the live feed through PR 1113. "After" is this change.

| Head | Simulation mean | Before: mean | Before: rank match | After: mean | After: rank match |
|---|---|---|---|---|---|
| 2 h DOT | 0.237 | 0.516 | 0.87 | 0.247 | 0.94 |
| 2 h cancel | 0.002 | 0.218 | 0.76 | 0.002 | 0.86 |
| 2 h material | 0.116 | 0.404 | 0.81 | 0.120 | 0.98 |
| 6 h DOT | 0.248 | 0.780 | 0.57 | 0.239 | 0.92 |
| 6 h cancel | 0.003 | 0.368 | 0.68 | 0.005 | 0.83 |
| 6 h material | 0.097 | 0.764 | 0.70 | 0.089 | 0.96 |
| 24 h DOT | 0.208 | 0.146 | 0.90 | 0.223 | 0.95 |
| 24 h cancel | 0.004 | 0.006 | 0.35 | 0.003 | 0.63 |
| 24 h material | 0.072 | 0.107 | 0.71 | 0.079 | 0.91 |

Rank match is the Spearman correlation with the simulation scores on the same rows.

Before this change, every 2 h and 6 h live score ran far too high. A 6 h DOT score
averaged 0.78 against 0.25 in the simulation, and a 6 h cancel score averaged 0.37
against 0.003. Almost every flight would have looked high risk. The cause: the national
inputs (carrier network record, the plane's 30-day record, its type's 60-day record)
were null on every live flight, and the saved models almost never saw them missing in
training, so a null sent each tree down an untrained branch.

After this change, means land within 0.01 to 0.02 of the simulation and rank matches
rise to 0.83 to 0.98, except 24 h cancel (0.63, with scores near 0.003 where ranks are
noisy).

## Limits of this estimate

- 40 rows per head is a check of score drift, not of hit rate. The sealed backtest
  tables (BTS, weather, FAA per flight) are not in this repository, and rebuilding them
  takes hours. The top-10% hit rate on a sealed month with these inputs withheld is
  still unmeasured.
- A saved median is a typical value, not the real one. The live score now treats every
  plane as having a typical 30-day record and every airline as having a typical day.
  It cannot see a plane with a bad month or an airline melting down network-wide.
  The simulation could. Expect live to miss some of what the simulation caught on
  those days.
- The medians come from the saved parity rows, not the full training set. A test
  recomputes them from parity.json.gz so they cannot drift from that file.

## How the defaults work

- `server/live/scoring.mjs` `LIVE_UNKNOWN_INPUT_DEFAULTS`: a real live value always wins.
  A missing one takes the saved median. The score lists every defaulted input in
  `defaultedInputs`, keeps `scoreWithoutDefaults`, and records
  `unknownInputPolicy: parity-row-median-v1`. Frozen score rows carry all three.
- Coverage numbers are computed before the defaults go in, so they still show how much
  the live feed knew.
- The official policy name and the model artifacts are unchanged.

## Inbound origin FAA inputs

Training (`scripts/combined-round2/build_inbound.py`) copies the inbound leg's own
origin FAA row at the same horizon: its cutoff is the inbound's scheduled departure
minus H. Live now does the same. H is the time from scoring to this flight's
departure, the inbound cutoff is the inbound's scheduled departure minus H, and only
advisories signed by that cutoff count. The FAA fetch itself must finish before the
scoring time, so nothing posted after scoring reaches the score.
(`server/live/inputs.mjs` `v3InboundOriginFaa`.)

## FAA plan inputs (for Hamza)

The official policy (`travnr-combined-v3.1-faa-plan`) sets z_o_plan, z_d_plan and
z_in_o_plan to unknown because the FAA parser keeps no posting clock for plans. In the
live feed the posting clock is known: each plan carries its FAA signature time, the
feed counts only plans signed by the scoring time, and the fetch finishes before the
score. A plan the live feed holds was public before the score, so live use would not
leak. The leakage concern holds for backfilled history, where a page fetched later can
carry plans signed later.

On the parity rows, nulling the plan inputs moves scores by 0.001 to 0.014 (rank match
0.97 to 0.99). This change leaves the policy as Hamza set it. Turning plan inputs on
for the live feed only, with the posting-clock check, is a call for Hamza.

## Independent reliability review (Dec 27)

The packaging scripts explicitly generate V2 and V3 parity fixtures from **October 2026**, after the manifest's September calibration month. These medians are not training-set medians. They were selected and checked on the same small fixture archive, potentially repeated across heads. The fixed constants do not use a new flight's outcome, but this does not establish generalization. Treat the change as a shadow candidate; evaluate the stored paired predictions (`scoreWithoutDefaults` versus filled score) against the exact same later grade. Do not treat a fixture drift check as accuracy. The unchanged artifact hash and policy name do not uniquely identify pre/post imputation behavior. The verified read-only experiment report now separates them and withholds pooled metrics when mixed. Existing scoring and runtime are not changed by this review. FAA plan quarantine remains in place. Inbound FAA lookup fetches current and prior UTC day only; completeness for that fetch is not proof of a full 24h notice window at an earlier inbound cutoff. A live-only original-source review and a separately versioned policy are needed before changing those predictors. No automatic backup resume or fresh-prefix spend reset approved.

## Dec 27 (later): no fill-ins

Karim's rule for the live test: every input is real live data, each score records where its inputs came
from and when, and a flight with any input missing is not scored.

- The parity-row medians are no longer applied (policy `strict-all-inputs-v1`). The constants stay in
  `scoring.mjs` only so frozen records from the prefix -6 run can still be read.
- A supervised live run (or `LIVE_INPUT_POLICY=strict`) does not score, freeze or alert a flight whose
  input sources did not all arrive. It logs `incomplete: <flight> missing <sources>` instead.
  A NaN the saved model also saw in training (for example, no FAA program in force, so no program
  length) is a real value, not a gap.
- Each frozen score carries `inputProvenance`: per input family, the source, the endpoint, when the
  feed received it and the time the data describes (`server/live/provenance.mjs`).
- An unknown distance now stays unknown, or comes from the great-circle distance between the two
  airports' coordinates, never a silent zero.
- Until the national feed, the FAA plan times and the inbound-origin weather are built, every flight
  in a strict run is incomplete. The log lists the gaps.

## Dec 27 (later): FAA plan inputs on, with posting times

- The FAA advisory list (fly.faa.gov, free) shows each advisory's send time. The live feed now keeps,
  for every operations-plan row: the signature time, the list send time (FAA posting time) and the
  first time our feed received the page.
- A plan input counts only when every plan in the 18 hours before the cutoff has
  signature <= posted <= received, and the plan was posted by the cutoff (`faa.mjs planClockQualified`).
  Otherwise the plan input stays unknown and a strict run logs `FAA plan posting times` as a gap.
- The live feed reads three UTC days of advisories, so an inbound leg's earlier cutoff still has its
  18 hours. Other callers keep two days.
- `faaPlanStatus` on a score reads `POSTED_BY_CUTOFF` when the plan inputs were used.

## Dec 27 (later): inbound-origin weather alerts

- When the inbound plane is known, the feed reads the free Iowa State IEM point service (SPC outlooks
  and NWS VTEC events) for the airport it left from, plus one AeroDataBox airport lookup (1 unit,
  cached) if that airport is new.
- `inputs.mjs v3InboundOriginNws` computes z_in_o_spc, z_in_o_nws_svr, z_in_o_nws_winter and
  z_in_o_nws_trop at the inbound cutoff, as training did. The point must arrive before scoring; a row
  counts only once issued by the inbound cutoff.
