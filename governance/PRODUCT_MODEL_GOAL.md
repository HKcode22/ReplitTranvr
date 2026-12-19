# Travnr pilot product and model goal — governing decision

Effective December 17, 2026. This is a binding product/research direction under [PILOT_CONTRACT.md](PILOT_CONTRACT.md), not approval for production or a replacement for signed UV022. All claims must match evidence.

## Product outcome
Travnr should be an advisor decision-support layer, not another flight-status tracker. On an eligible booked itinerary, identify whether a disruption is likely enough to justify action, quantify uncertainty and severity, show the earliest useful intervention window, and help an authorized advisor verify an action within ticket/waiver, corporate policy and connection constraints. Success is a better decision, not just a higher risk score.

Competitors already provide historical and live predictive aviation intelligence, including [FlightAware Foresight](https://www.flightaware.com/commercial/foresight/). Do not claim unique prediction technology or guaranteed earlier warnings. Our differentiation hypothesis is integration into a travel-agency workflow, evidence-backed uncertainty, policy-aware human intervention and measurable outcomes. This is unproven and requires head-to-head shadow evaluation. No automated rebooking, fare promise or customer alert.

## Model stages and precise outputs
| Stage | Input available at issue | Output / target | Current status |
|---|---|---|---|
| Historical baseline | BTS retrospective schedule-side fields | P(cancelled OR gate departure >=15m late) | trained; experimental |
| Historical challenger | identical source/splits, train-only historical rates and calibrated classifiers | compare composite risk, then separate P(cancel) and conditional departure severity | engineering open |
| Prospective early T-24 | clocked original schedule and approved as-of history | baseline risk, uncertainty | requires real approved data |
| Primary T-6 | independently timestamped schedule/status/TAF/aircraft history when qualified | conditional operated-flight gate-out delay distribution (q10/median/q90), nested >=15/30/60/120m risks, separate cancellation probability | UV022 scientific direction; pilot not validated |
| T-90 update | new genuinely available evidence | same target updated without rewriting earlier receipt | not implemented |
| Conditional connection / arrival | real opt-in itinerary, authorized evidence, MCT/connection and actual arrival labels | risk of missed connection; ETA and uncertainty separately | not implemented |
| Advisor decision | verified ticket, waiver, alternatives, corporate policy | prioritized human review and documented action, never automatic purchase | local experimental preview only |

Keep physical gate departure distinct from wheels-off, timetable revision and conditional arrival. Cancellations are not zero-minute delays; unknown outcome is not a negative. BTS labels can support reported historical delay and cancellation modeling but not prove the archived issue-time prediction claim. Do not use retrospective actual tail, cause-of-delay, actual arrival, eventual weather or changed schedule as historical prediction-time inputs. Flight-leg/tail receipt proof, arrival/forecast issue time and coverage/missingness are mandatory for live features. Use independently verified sources and predeclared cutoffs; no future leakage or repeated test tuning.

## Measurable milestones and owner-visible evidence
P0 (current): reproduce 34 official months, publish exact manifests and validation reports, verify code and model hashes, preserve test seal, document storage. Historical baseline is usable only as a research benchmark.
P1: same-date-grouped partition challenger: simple smoothed training-only rates, regularized logistic model and one conventional tree-based tabular candidate if warranted; use identical source/split, class and denominator. Compare Brier/log loss, AP/AUC, calibration, coverage/abstention, false alarms/misses per 100, time/carrier/airport/route slices and uncertainty. Report severe delays and cancellation separately; never claim improvement based on mismatched periods. A new candidate needs a fresh future assessment set.
P2: prospective shadow with permitted live source and approved consent/retention, freeze original departure T and capture T-24/T-6/T-90 independently. Record exact clocks, status receipts, matched outcomes and missingness, compare against existing agency alerts. Source-aware tail/rotation and weather qualify only when evidence supports them. Optional missing weather/tail must not block valid base evidence.
P3: prove useful earlier alert lead time, actionable alert precision, recall, advisor workload per 100 flights, time-to-action, verified policy/waiver correctness and actual outcomes. A tiny 4–5 flight test evaluates usability only, not general accuracy. Predeclare acceptance thresholds and customer decision cost before prospective evaluation. No promotion until adequate representative held-out and prospective evidence, rights, safe rollback and owner review.

## Governance and architecture
Adapt Phase 5B simplicity (no pointless queues, workflows or duplicated checks); Phase 7B provenance, grouped chronology, missingness, immutable datasets and model versions; Amendment E traveler-first timing and exact outcome distinctions. Refer to original Stage14 and C+D only for genuinely needed future clocked evidence and simple independent workers; original Packet A/B rights/retention and signed calendar stay with UV022. No paid calls, production DB writes, credentials, traveler records or private customer information in this public branch. One science protocol and one fresh pilot-only tier register using F/W/H/I/T/C/S; no inherited UV022 records or duplicate status ledgers. See [scientific protocol](PILOT_RESEARCH_PLAN.md), [risk register](SCIENTIFIC_RISKS.md), [feature parity](FEATURE_PARITY.md), [delivery](DELIVERY.md).

## Current sprint
See [SEVEN_DAY_PILOT.md](SEVEN_DAY_PILOT.md). Narrow first product to predeparture disruption decisions; airborne ETA and itinerary connection prediction are distinct later outputs. Demo anonymous mode remains research-only. No AeroDataBox acquisition is needed for this sprint.

Read [COMPETITIVE_STRATEGY.md](COMPETITIVE_STRATEGY.md) for the sourced FlightAware comparison, measurable buyer value and prospective paired protocol. Read [TIERS/REGISTER.md](TIERS/REGISTER.md) for actual status. The separate cancellation/severity experiments are now implemented but pending real-run results; no customer promotion.

## Differentiation as an engineering gate
Follow the expanded [competitive strategy](COMPETITIVE_STRATEGY.md). Existing vendors already offer predictions, uncertainty, trip monitoring, waiver automation and rebooking. We must prove incremental value per bounded advisor review, not claim unique capability. The decision lab is synthetic, no actual intervention. Separate target results are in [the empirical report](../reports/BTS_2024_2026_SEPARATE_TARGETS.md); rare outcomes need budget-based ranking rather than one threshold.

The paired notice evaluator and synthetic decision lab are distinct from flight-risk inference. Neither substitutes for actual vendor receipts, consent, verified policy, or customer impact data. Review-budget and weather research remain evidence-dependent.

## Prediction-first priority (Dec 18)
Primary forecast product: material predeparture disruption (cancelled or >=60-minute reported gate departure delay) plus separate cancellation/severity, first historical then genuine T-6. No claim to unique competitor feature. Gate A in [COMPETITIVE_STRATEGY.md](COMPETITIVE_STRATEGY.md) precedes more advisor UI. [PREDICTION_FEATURE_PLAN.md](PREDICTION_FEATURE_PLAN.md) controls additional feature families and same-cohort ablations.

## Locked research model count and true horizons
Exactly three prediction output families: cancellation, operated-delay severity/quantiles, and direct cancellation-or-≥60-minute gate departure disruption. Compare algorithms in one evaluation pipeline rather than create an individual platform for each target. T−24/T−6/T−90 are data-capture/prediction issue times and may require independently frozen features, not different outcome fields in BTS. A static monthly record never proves tail assignment or issued weather at a past horizon. Current material recall is ~21% at 10% review capacity, not a reliable customer alert. See [rich empirical ablation](../reports/BTS_2024_2026_RICH_FEATURES.md), [tail-chain study](TAIL_CHAIN_RESEARCH.md), [competitive requirements](COMPETITIVE_STRATEGY.md).

## Executable output-family coherence (Dec 19)
`server/ml/target-family-contract.mjs` and `tests/target-family-contract.test.mjs` now verify nested probabilities P(operated delay≥15/30/60/120), ordered quantiles, bounded cancellation probabilities, and the conditional composition P(C)+(1−P(C))×P(delay≥60|operated). They disclose disagreement between independently trained direct material and composed scores without silently selecting one, and abstain on missing components. `npm run targets:example` is explicitly SYNTHETIC and not trained evidence. A static `/research` page links actual CI runs and displays both favorable and unfavorable models; the old verified logistic reference remains the only served example. Prospective horizon and customer prediction gates remain OPEN.

## Current seven-day prospective minimum implementation
A small local research journal records actual system-clock observation times for manually provided anonymous flight schedules. It marks near-T−24/T−6/T−90 windows using bounded tolerances without promoting them as genuine airline/source receipts, proven assignment or predictive features. [Executable capture contract](../docs/PROSPECTIVE_HORIZON_CAPTURE.md). This is not a replacement for independently qualified T−6 forecast inputs or POST outcome labels.

## Backend-only actual model development checkpoint
An isolated Node CPU training implementation now fits and compares six schedule-only classifiers spanning exactly our three required target families. Each target excludes unknown/inapplicable rows rather than imputing zeros; holdout April 2024 remains sealed, while March is explicitly development. This is separate from the older full-34-month CatBoost/LightGBM comparisons and from the historical logistic artifact currently served by the website. [Implementation and empirical run](../docs/FAMILY_MODEL_RESEARCH.md). The smaller four-month run is scientific engineering evidence, not proof of an accurate operational T-6 model, so all prospective as-of data requirements stay OPEN.

## Empirical software release gate — negative four-month real BTS models
Real 2024 four-month portable six-head logistic experiment [50467857323](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467857323) successfully fitted six outcome heads and generated weights; all six March Brier scores were worse than a train-only constant risk model, and the direct material head recalled only 389/2492 material events at 10% daily review. Therefore these models are engineering proof and **NOT candidates for customer alerts**. [Full negative evidence](../reports/BTS_2024_FAMILY_MODEL_FIRST_RUN.md). Current experiment 50468181401 uses February for intercept-only calibration, March comparison, April sealed; its result must be evaluated before any further model claim. Avoid promoting due to a green CI badge alone.

## Verified calibration does not yet solve material-event forecasting
The independent Jan/Feb/March BTS model experiment 50468181401 was actually executed. Two heads now beat a January-only constant Brier reference; **material disruption still misses the baseline** (.073985 vs .073547) and captures only 11.04% of material outcomes at 10% advisor review. Cancellation AUC is below 0.5. Exact report: [BTS_2024_FAMILY_CALIBRATION.md](../reports/BTS_2024_FAMILY_CALIBRATION.md). No model promotion, threshold tuning on March or April holdout unsealing is authorized by these results. Prefer existing broader CatBoost comparison as next controlled research candidate and collect real as-of data before any live forecast.
