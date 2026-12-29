# Usual-inbound 2 h inputs (shadow, Dec 29 2026)

**Why.** The 2 h and 6 h models read the plane's day (inbound leg, turn time). AeroDataBox names the plane for only about 5-20% of flights 3 h or more ahead, and the name is often yesterday's plane. Without the plane the 2 h top-10% delay hit rate drops from 82.5% to 61.3% (held-out Oct 2025). No free or low-cost source names the plane reliably 2-6 h ahead (research: project files `plane-source-research/REPORT.md`).

**What.** For flight X at cutoff T, `server/live/usual-inbound.mjs` gives 17 inputs from data the run already stores:

- `ui1_*`, `ui2_*`: the two flights that most often brought X's plane in over the last 28 days (same weekday first), learned from departed legs with a named plane: share, found today, left by T, delay so far (min), slack to X's departure (min).
- `uip_*`: the carrier's flights due into X's origin 30-240 min before X: count, count left, mean and max delay so far, tightest slack, count with slack under 30 min.
- `ui_has_pairs`.

Every value comes from a real, time-stamped provider row seen by T. Nothing is filled in and no plane is claimed; a flight with no pairing history has unknown (null) pairing inputs, as in training. A cancelled inbound counts as not left, because training cannot know when a cancel was announced.

**Training.** `scripts/build_usual_inbound_features.py` builds the same inputs from BTS (keyed like the `zx_hist` add-ons). Parity: 1,500 random Oct 2025 flights, all 17 inputs equal between the Python builder and the feed module. On BTS, a simple 2 h model went from 54.7% to 72.8% top-10% hit rate with these inputs (Oct 2025; exact plane 85.8%) and from 50.8% to 64.8% (Oct 2026; exact plane 81.8%). A full candidate model has not been trained yet.

**Live.** `LIVE_USUAL_INBOUND=on` writes `shadow-ui/<date>/<flight>-<origin>-2h.json` at each 2 h point, scored or refused. Pairs come from `uiindex/<D>/pairs.json`, built at the end of a cycle (after scoring and grading, so it never delays a point) from the stored boards of D-1 and D once D's boards are final (03:00 Pacific on D+1), `LIVE_USUAL_INBOUND_BUILD_DAYS` days per cycle (default 3). A 2 h point reads only cached days; its record says how many it had. No provider call, and no change to any live score, input or frozen record (test `tests/live-usual-inbound.test.mjs`). Off by default.
