# What Travnr scores, what the features mean, and what the team actually built
**Beginner-accessible joint-team engineering report · December 21, 2026.** This is a readable audit of existing code and December 20–21 commits, **not** a claim that any 2026 training data were recovered or that the model is production-ready. Scope is `pilot` only; see [Pilot 5B simplification](../governance/5B.md) and [scientific standard](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md).

**NEW PERMANENT ORIGINAL FEATURE DICTIONARY:** [Read all 163 exact saved model feature names with plain-English categories](PILOT_ALL_163_SAVED_FEATURES.md); [download full by-head atlas](https://github.com/HKcode22/ReplitTranvr/actions/runs/50761198156/artifacts/17420072389) generated from authentic 18 original metadata files, 3/3 CI tests green. This is distinct from the newer 26 FAA/TAF research proxy features.

## First: what is a "scoring check"? Is this last summer's hand-written formula?

There are **four different things** that should not be confused:

1. **Saved trained LightGBM inference (the actual risk probabilities):** `server/ml/combined/combined-model.mjs` loads `models/combined/v2` or `v3`, selects a horizon, turns flight information into numeric features using `server/ml/combined/features.mjs`, evaluates saved LightGBM trees, and applies saved isotonic calibration. It produces distinct **`dot`**, **`cancel`**, **`material`** probabilities. The learned decision trees are **not a hand-written weighted score**. Teammate v3 adds incoming-aircraft facts to 2h/6h model weights and reuses v2 at 24h.
2. **Support/applicability check:** `outOfSupport()` in that same module reads training-support thresholds for the carrier, origin, destination, and route. It marks rare/outside-training inputs with `abstain`. This does **not calculate probability** and does not prove a historical source was received on time.
3. **Research provenance envelope:** `scripts/research-score-combined-asof.mjs` was added in the December 20–21 pilot source research. It checks whether *self-declared* input evidence says issued/received/durable before a requested cutoff. This is a **research helper, not** the old scoring algorithm, and it does not authenticate a provider. It must not veto separate independent schedule-only baselines or prohibit data experiments.
4. **Advisor action bands — simple manually chosen thresholds:** `server/live/alerts.mjs` currently calls a score `act` or `watch` if it exceeds one of the hand-chosen thresholds below. That **is** a rule/heuristic on top of ML, **not** a trained probability model and not a validated advisor intervention policy. The live feed's `server/live/scoring.mjs` additionally chooses 24h/6h/2h opportunities and freezes scores for later grading. The paid/email live routes are not owner-authorized by a GitHub merge alone.

| Advisor status | Current hand-chosen rule in `alerts.mjs` |
|---|---|
| `act` | `material≥0.50` OR `cancel≥0.25` OR `dot≥0.80` |
| `watch` | `material≥0.30` OR `cancel≥0.12` OR `dot≥0.60` |
| `normal` | None of the above and score isn't abstained |
| `unscored` | Model says outside training support |

**Answer about the summer-2026 manual formula:** The currently inspected pilot LightGBM scorer is not just that summer's manual-math idea. There may be an earlier separate heuristic/prototype in historical branches, but the code inspected does not prove its exact author/date or formula. We should not call that earlier formula a validated ML model. Today, **trained tree probabilities, support checks, source-custody checks and advisor thresholds are separate layers**. A weak hand-weighted heuristic can still serve as a simple benchmark if its formula/inputs are documented and tested on identical flights. We do not delete it on the assumption that the newer model is automatically better.

## The beginner data journey: ten things in order

| Stage | Plain English | Inspect real code/evidence | Measured or missing |
|---|---|---|---|
| 1. Acquire | Download a public BTS flight-month, FAA advisories, original issued IEM weather | `scripts/download_bts.py`, `research/model-showdown/scripts/round2/faa_adv_scrape.py`, `scripts/probe_iem_taf_week.py` | April 2026 month: **597,919 BTS rows**, verified earlier CI #50723707403 |
| 2. Select | Select a specific time period and airports **before looking at outcomes** | `scripts/pilot_weekly_bts_schedule_cohort.py` | Apr 1–7 2026 ATL/ORD/STL: **14,764 source schedule rows**, NOT fitted ML training rows |
| 3. Match source | Find FAA ground-stop/delay-programs and TAF segments relevant to each origin/time | `scripts/pilot_weekly_aviation_source_census.py` | **25,225 FAA events**, **59,555 operations-plan airport rows**, **316 IEM TAF product groups**, earlier archived source receipts |
| 4. Check source missingness | For each proposed input, count how many flight cutoffs have a value versus missing | `scripts/pilot_source_feature_coverage_card.py` | **26 FAA/TAF engineered numeric fields** for 4 historical issue-time proxy horizons; real historical receiver clock NOT proven |
| 5. Engineer features | Convert text/conditions into numerical values so LightGBM can learn patterns | `scripts/materialize_pilot_multisource_proxy_features.py`, peer `build_extra_live.py` and `build_extra_hist.py` | The **853×4=3,412** research source vectors were generated in one earlier separate experiment, NOT trained weights |
| 6. Make model inputs | Produce the exact numerical vector names the saved model expects | `server/ml/combined/features.mjs`, `models/combined/v2/v3/*.meta.json.gz` | The **new exact feature atlas workflow** lists every original saved model input column by model/head/horizon |
| 7. Define correct future outcome | Separate cancelled, departure≥60 (or cancellation), DOT arrival≥15/cancel/divert | `governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md` | These are **not the same label**. The seven-day source card did not inspect them |
| 8. Train on past | Fit model tree weights to labeled, time-ordered historical flights | `research/model-showdown/scripts/round2/train_combined.py` and independent pilot comparison scripts | Peer combined v2/v3 original exact fit rows/runtime **not retained in GitHub**; 3m/2m are ceilings |
| 9. Calibrate/grade later | Check whether predicted probabilities match later actual frequencies; compute PR-AUC, Brier, top-10% precision/recall | `research/model-showdown/round2/results/`, `docs/PILOT_ML_DATA_TRAINING_HANDBOOK.md` | Published April/June v3 improvement is **DOT-only historical** and not fresh project-wide; independent cancellation/material grade and real as-of aircraft facts remain unknown |
| 10. Test with an advisor | Compare earlier actionable alerts against existing agency workflow in shadow mode | `server/live/alerts.mjs`, `server/advisor-server.mjs` | The operational live-feed design exists; actual customer-ready evidence and provider/consent permissions not established |

**What's a feature in practice?** For a fictional flight, the row `z_in_turn=42` means the scheduled aircraft turnaround time was 42 minutes; `z_in_left=0` means its predecessor flight has **not yet departed**; `z_in_overdue=0` means it is not yet overdue; `z_in_late_vs_turn=-42` is the derived overdue-minus-turn. In contrast, `z_o_gs` describes the origin airport's FAA ground-stop state and `wxo_cat` describes observed origin weather category. These are **illustrative numbers**, NOT actual recorded flight receipts. Exact column names and all 18 model/head usages are produced by the feature atlas CI.

## What do v1/v2/v3 contain?

- The original combined v1 and v2 reflect Mahid/Claude and Almurtada's as-of input concept, plus outcome heads/calibration/support machinery; v2 introduced richer FAA/NWS/weather/aircraft/airport-history inputs. `models/combined/v2` preserves nine original target/horizon heads. Independent metadata readback previously measured **144** input columns at T−2, **148** at T−6, and **118** at T−24 for each v2 target, CI #50714002674.
- **v3** was merged in [PR #1102](https://github.com/HKcode22/ReplitTranvr/pull/1102) on December 21 at 05:52 UTC. Adds **15 original inbound feature fields** per 2h/6h head (five scheduled/status, six FAA and four NWS) to a new weight bundle; 24h is identical to v2. Its April/June archived retrospective results reported DOT top-decile improvements on no-blank-tail historical flights, but these are not measured gains on real contemporaneous assigned-aircraft status or fresh cancellation/material targets. [Actual v3 archived model audit CI #50751760546](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751760546) verified weights/parity/score sensitivity, not original training recreation.
- There is **no separately fitted combined T−90 model**. A score using the 2h head when only 90 minutes remain is a nearest-model approximation, not a trained T−90 guarantee.

## New teammate changes — merged vs open

| Work | Author / PR | Current merge status | What code really adds | Limitation |
|---|---|---|---|---|
| Combined model v1 | Mahid + Claude [#1097](https://github.com/HKcode22/ReplitTranvr/pull/1097) | Merged | Initial combined research model | Not proof of 2026 live receiver clocks |
| Combined v2 | Mahid + Claude [#1098](https://github.com/HKcode22/ReplitTranvr/pull/1098) | Merged | FAA, NWS, aircraft and static features, saved LightGBM heads | Original full data matrices and exact fitting times unavailable in GitHub |
| Live feed and advisor alerts | Mahid + Claude [#1099](https://github.com/HKcode22/ReplitTranvr/pull/1099) | Merged | Advisor ranking, watching/frozen scores, provider adapter, local outcome logs and optional email flow | Requires separate real paid/email owner approval and factual grading before customer use |
| Combined v3 | Mahid + Claude [#1102](https://github.com/HKcode22/ReplitTranvr/pull/1102) | Merged | Incoming-aircraft previous-leg features, new 2h/6h models and archived DOT comparison | Final BTS tail assignment may be hindsight, unmeasured true at-issue performance |
| Rebooking rules review | Mahid + Claude [#1100](https://github.com/HKcode22/ReplitTranvr/pull/1100) | **Open, not merged** | Large rules-engine revisions and sourced agency policy review | Do not mark customer airline/refund policy verified or auto-merge a large change |
| Email mailbox itinerary adapter | Raya + Claude [#1101](https://github.com/HKcode22/ReplitTranvr/pull/1101) | **Open, not merged** | Local IMAP/MIME/email trip intake proposal and synthetic fixtures | Depends on genuine mailbox access, security/consent/PII review and integration; do not silently connect customer mail |

Both open PRs were inspected from the actual repository's pull-request list and changed files. **Our implementation has already been merged with the teammates' v3 and prior live-feed work** on `pilot`; we should extend it rather than fork or duplicate it. The rules/mailbox PRs have different scopes; leaving them open while validating and integrating their intended interface is not a claim they are broken.

## Model accuracy versus evidence: where we really stand

The archived v3 **DOT** results report higher top-decile precision versus v2 on April and June 2026 at T−2 and T−6. This is retrospective, partially previously inspected test history, and its aircraft predecessor linkage depends on the eventual operating tail. The 40-example stored parity probes establish that the saved JavaScript scorer agrees with archived Python decisions; **a parity test is not an accuracy test**, and missing-source masking sensitivity is not a fair model ablation without retraining.

The separate **seven-day April 2026 source experiment** is valuable because it really joins historical FAA/TAF fields to scheduled flights, measures 26 columns and detects source uncertainty. However it does not yet have a target label join, exact original airline schedule version, actual historical provider receipt, calibrated LightGBM fit or an independent future holdout. **More source coverage does not equal more accuracy**, but it gives us a concrete basis for a matched challenger.

### Concrete next work, without unnecessary gates

1. **Make original team features visible:** read the full v2/v3 feature atlas report for every named column, horizon and source; preserve the original model hashes, and crosswalk to 26 measured source feature fields.
2. **Grow verified training data:** extend three-airport/one-week source quality towards multiple airports/months only where original source rights/coverage allow; report duplicates, timezones, missingness and join rates, not a fake global rate.
3. **Train a fair data-aware challenger:** identical train/calibration/test flights for static-only, missingness-aware FAA/weather and the existing archived combined family where score-time source equivalence can be demonstrated. Report **cancel** and **material60** separately with PR-AUC, Brier, calibration, recall and false-advisor-review load; no tuning against previous exposed April/June grades.
4. **Preserve sensible baseline use:** a missing TAF, unverified tail or absent FAA data should not automatically stop all schedule-only research. A dynamic source may be omitted; a model needs to be trained for the resulting input mix before its score is advertised as accurate.
5. **Recover the peer's original fit evidence once:** only from the actual `/home/user/work` environment if it survives. `data/raw_all.parquet`, `feat/`, `out/prod_v2/c*/result.json` and v3 fit logs may be there, but GitHub's absence does **not** prove Claude deleted them. See [owner recovery guide](OWNER_PEER_WORKSPACE_RECOVERY.md).

**Current transparency contract:** Each completed experiment must say the genuine source population, what was filtered, exact train/validation/calibration/test rows when known, every feature group and missingness, original/fitted model weight hash, code SHA, CI link, measured before/after metrics, and anything not independently proven. Do not invent those fields.


## Advisor-action rules — do not confuse with ML learning

[Read the complete beginner advisor-threshold example and measured-evaluation design](PILOT_ADVISOR_THRESHOLD_AUDIT.md). The three LightGBM probability heads are trained estimates for different outcomes; the ACT/WATCH/UNSCORED bands are **hand-picked** rules over them. Source-time research checks examine claimed evidence cutoffs rather than compute disruption risk. We did not 'improve accuracy' by modifying the hand-picked thresholds: the new offline audit makes their tradeoffs testable on future separately labeled data; incomplete/nonfinite model results are now shown as UNSCORED rather than normal.

## New research-only model completeness instrumentation (December 21 Pacific)

The combined v2 saved models have three **different prediction heads**: DOT, cancellation and direct 60-minute material risk, each possibly using one or more separately saved fitted components. Previously the prototype's single `coverage.share` number measured only the first **DOT** model's numeric feature vector. That can falsely look reassuring when the cancellation or material model has unfilled numeric inputs.

The original scorer now preserves that old DOT-only field for compatibility but adds `coverageByHead.{dot,cancel,material}`, with numeric known/total/share **for every saved component**, and keeps those values with each frozen synthetic research score. The advisor's existing *missing-input caution* now checks all three heads, not DOT alone. New synthetic tests deliberately make a cancellation input absent while DOT looks complete and verify the cautious behavior. This is **visibility, not an accuracy improvement or model retraining**: a finite default zero or prefilled BTS historical rate can still be scientifically unavailable at a live cutoff, and none of these numbers proves original issued/received/durable timestamps, rights or a customer-ready T−2 model. No weights or predictions are changed.
