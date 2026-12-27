# Pilot 5B — What the advisor risk thresholds mean and how to measure them

**Current status: research/shadow only, December 21, 2026.** This explains the actual team's `server/live/alerts.mjs` heuristic, not an independently certified live TravelPlex product. For the 163 original LightGBM input fields see [feature dictionary](PILOT_ALL_163_SAVED_FEATURES.md). For the original source availability research see [source guide](PILOT_AVIATION_SEVEN_DAY_SOURCE_EXPANSION.md).

## A concrete example without jargon

Suppose a model outputs for one flight: **12% cancellation**, **35% cancellation or departure 60+ minutes late**, and **65% broad DOT disruption**. These are three *different* learned probabilities, not percentages to add together.

The current rule says: show **WATCH** if *any* of the three crosses its respective watch threshold (12% cancellation / 30% material / 60% DOT). That does not mean the airline has confirmed a delay or an advisor should immediately buy a new ticket. It only means that this heuristic put the flight on a list for human review.

If a flight instead has `material=.52`, it appears in **ACT** because the manual 50% threshold was crossed. **ACT means review urgency, not authorized rebooking.** Even a high score could be wrong; all airlines, waivers, corporate policy, fare difference and inventory require independent advisor verification.

## What the two unfamiliar checks actually do

1. **Research source-time check:** A separate utility at `scripts/research-score-combined-asof.mjs` asks: 'If we are pretending to make a prediction two hours before takeoff, was this weather report or incoming-plane status supposedly known by then?' Weather published three hours after the flight cannot truthfully count as two-hour-ahead knowledge. A self-declared time field is a *research hypothesis*, not independently verified historical receipt. **This checker is not another model and does not apply universally to the static BTS schedule-only experiment.**
2. **Manual advisor thresholds:** The `levelOf()` function at `server/live/alerts.mjs` takes the three learned probabilities, compares them with hand-selected numbers, and assigns ACT/WATCH/NORMAL/UNSCORED. Those numbers were **not selected from an independently matched TravelPlex advisor validation experiment**. They are not automatically reliable just because saved LightGBM weights pass parity tests.

The original static BTS pilot may use different *illustrative* review thresholds. Do not conflate those with the current combined v2 LIVE-feed hand-selected thresholds.

## Why hand-picked thresholds may be weak

- A high absolute cutoff could miss many useful disruptions; a low cutoff could overwhelm a small advisor team with false alarms.
- **OR** across three partly overlapping outcomes can create many more review tickets than any individual outcome alone.
- A 60% DOT cutoff is for a **different event** than cancellation or gate-out delay ≥60m; precision for one target doesn't justify a threshold for another.
- Historical retrospective DOT top-decile metrics are not a prospective TravelPlex false-alert budget or independently calibrated cancellation probabilities.
- Missing score fields used to silently fall through as NORMAL. That defect is now fixed: incomplete, nonfinite or out-of-range scores are **UNSCORED** with a human review explanation.
- We deliberately did **not** silently retune the production/shadow thresholds from arbitrary examples.

## New code: evaluate the existing heuristic on actual labeled predictions

`server/ml/advisor-threshold-audit.mjs` computes full scheduled-cohort review counts and **separate precision, recall, false positives and missed known outcomes** for each of cancellation, material60 and DOT, both for ACT alone and ACT+WATCH, separately for T2/T6/T24. It reports unscored rows and unknown outcomes explicitly. One flight evaluated at three horizons is still **one flight**, not three independent training/test flights.

`scripts/audit-pilot-advisor-thresholds.mjs` consumes **private** JSONL of matched, already-frozen prediction-time model outputs and independently observed later outcomes. All data remain local; the CLI writes only aggregate counts to stdout:

```bash
node scripts/audit-pilot-advisor-thresholds.mjs /path/to/private-validation-predictions.jsonl validation
```

Each JSONL row must be a unique dated flight/horizon:

```json
{"identity":"EXAMPLE-NOT-REAL","flightDate":"2026-02-01","horizonHours":2,"score":{"dot":0.65,"material":0.35,"cancel":0.12},"outcomes":{"dot":1,"material":1,"cancel":0}}
```

**The example is synthetic. It is not training data, a measured outcome, an actual airline feed or a result we used to tune thresholds.** To claim that the current thresholds work for TravelPlex, we still need paired validation rows; no existing feature-count/source-quality CI provides those.

The script reports `customerReady:false` even if synthetic tests pass. We can assess better candidate thresholds on a **validation** period, choose a tolerable human workload, and then assess unchanged thresholds on independent future/prospective rows. Do not optimize after seeing a sealed test set.

## Tonight's realistic demo boundary

**Available now:** anonymous synthetic itinerary demonstration, model code/weights, documented original features and team source work, safe advisory-only actions, local offline threshold diagnostic and timestamped engineering reports. **Not established:** an independently proven real-time model at the actual T-minus cutoff, permitted customer data feeds, validated alert limits, real waiver/GDS/corporate rules, or confirmed partner consent. Do **not** switch on paid flight feeds, outbound email, live booking or claim a real completed 4–5-traveler pilot based on synthetic checks.

The goal is a **clear, honest TravelPlex research demonstration** that an advisor can critique today, not fabricated customer-ready accuracy.
