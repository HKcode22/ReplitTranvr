# Travnr Pilot Phase 5B — practical simplification and data-first engineering

**Pilot-only governing adaptation, December 21, 2026.** This file is deliberately **not** the separate UV022 `CURRENT_GOVERNANCE/PHASE_5B.md` and does not supersede it. The original source study retains its authority on its branch. This pilot applies the same *simplification aim* to publicly sourced aviation ML, research demonstrations and teammate integration. Read together with [pilot contract](PILOT_CONTRACT.md), [science standard](SCIENTIFIC_DATA_AND_ML_STANDARD.md), [pilot research plan](PILOT_RESEARCH_PLAN.md), and [TIERS](TIERS/REGISTER.md).

## 1. What the owner means by Phase 5B here

**Get useful data, scientifically credible features, tested fitted models, and an understandable advisor demo without unnecessary ceremony.** The pilot is *not* a collection of more complex approval gates. Correctness matters where a violation would make a model cheat or cause a real financial/privacy/customer action; a missing optional source should otherwise be ordinary missingness or a clearly labelled baseline/fallback.

This is a research engineering direction, **not** a new training population, owner authorization for paid provider calls, false promise of live predictive accuracy, or an independent release approval.

## 2. Priority order: real data improvement over more strictness

1. **Inventory what teammates built.** Preserve original v1/v2/v3, peer Python source builders, public BTS static models, CatBoost/XGBoost work, true saved trained weights and distinct historical grades; create an approachable source/feature/model map. Never silently rewrite another contributor's research.
2. **Measure data quality and joins.** Start from actual original BTS flight-month, real team FAA events/plans, issued IEM TAF source and model metadata. Record de-identified population counts, origins, date and time zones, join eligibility, conflicts, uncertainty and missingness with exact source hashes. Do not mix proxy schedule and authentic provider receipt claims.
3. **Improve useful features.** Test FAA origin/destination restrictions, weather forecast segments, fleet/route bank, historical published carrier-route rates, independently known inbound status and missingness by 24/6/2/90-minute horizon. Use a static schedule-only baseline when dynamic inputs aren't available; train missing-input fallbacks instead of forcing untrained weights.
4. **Train and compare on identical cohorts.** Cancellation, departure delay ≥60 minutes and DOT are three separate labels. Train LightGBM/CatBoost/simple baselines on documented chronological splits, calibrate on later observations and evaluate on genuinely future observations, with metrics appropriate to a rare event and advisor false-alert budget. Do not optimize on an exposed test month.
5. **Show how and why.** Every substantive change supplies usable docs, actual feature names, data/row counts where measured, known unknowns, before/after experiments, code paths, CI links and a timestamped checkpoint. A feature-integrity test is not model uplift.

## 3. Classify requirements; don't turn useful options into universal blockers

| Requirement | Pilot decision |
|---|---|
| No future outcome or post-cutoff input used in a purported historical T-minus forecast | **Keep.** Fundamental scientific validity, not bureaucracy. |
| Correct target/cancelled/missing labels, reproducible splits, source rights, no private passenger data | **Keep.** Needed for meaningful research and ethical operation. |
| FAA or weather product absent for a flight | **Not a global blocker.** Report missing; use independently valid training baseline or qualified source subset. |
| Aircraft assignment not proven by T−2/T−6 | **Do not claim aircraft-backed live prediction.** Continue independent schedule/FAA/weather studies; don't prohibit unrelated static or airport forecasts. |
| Full UV022 Phase 6B Packet A/B, signed draw calendar, protected worker deployment and role ceremony | **Do not import.** Not part of this independent BTS research pilot. |
| 90-minute horizon | **Research source features may exist.** Do not call 2h weights a separately trained/validated 90-minute model. |
| More workflows, a new database, a second scheduler, redundant status ledgers | **Avoid**, unless a measured need justifies them. Use existing GitHub Actions + reports, and the one TIERS register. |
| Teammate live feed and advisor thresholds | **Preserve research contribution, don't activate paid or outbound operations automatically.** Distinguish hand-tuned advisor alert thresholds from model probabilities. |

For research, retain science statements as limitations **instead of refusing every row or requiring another approval ritual**. For live customer action, do not turn a hand-tuned research alert into an authorized payment, booking, reissue or traveler email.

## 4. Engineering implementation boundaries

One-team work belongs on `pilot`, without force-push or inadvertent edits to `main` or `phase6b/uv022-clean-restart`. Optional non-paid source experiments can be local/CI and ephemeral. Keep old models immutable for paired comparisons. Preserve legitimate source rights and privacy limitations; no unapproved paid AeroDataBox collection or real-customer emails. A merged teammate PR does not prove later performance or a production deployment.

**This is a simplification program, not a ban on scientific checks.** The point is to remove redundant refusal ceremonies, avoid confusing out-of-support/alert UI heuristics with machine-learned scoring, and spend the work on better source data, feature engineering and measurable predictive value.

## 5. Living research evidence

- [Full feature atlas generator](../scripts/report-combined-feature-atlas.mjs) prints the exact archived nine v2 + nine v3 metadata-head columns and how they are sourced; GitHub [feature atlas CI workflow](../.github/workflows/pilot-feature-atlas.yml) publishes its report as an aggregate-only artifact. This is **not** full original training-time source-level missingness.
- [Beginner model and source guide](../docs/PILOT_TEAM_SCORING_FEATURES_AND_PEER_CHANGES.md) explains exactly how scores, manual advisor thresholds, existing model heads, teammate PRs and historical training interact.
- [BTS/FAA/TAF seven-day source report](../docs/PILOT_AVIATION_SEVEN_DAY_SOURCE_EXPANSION.md) quantifies real multi-source feature availability; source fields still need a genuinely as-of live provenance before customer use.
- [Timestamped progress checkpoints](../checkpoints/README.md) and [actual training evidence](ML_CI_EVIDENCE.md) separate tests, source extraction, model fits, grades and operational commissioning.

**Phase 5B pilot completion is progressive:** a readably documented existing feature inventory and original source cohort, reproducible matched training/validation experiment, source-missingness-aware challenger and tested synthetic advisor flow. Future independent prospective validation and real partner/provider rights remain separate empirical work rather than unnecessary engineering preconditions for legitimate offline experiments.


## Actual complete 163-column model inventory verified

[Permanent beginner-readable list of every actual saved v2/v3 feature name](../docs/PILOT_ALL_163_SAVED_FEATURES.md), source CI [#50761198156](https://github.com/HKcode22/ReplitTranvr/actions/runs/50761198156) **PASSED** at `44249f593fd27d68ac9e9cad5269354eb3aacd78` (3/3). Three targets × 3 horizons × 2 versions = 18 original metadata heads; v2 144/148/118 and v3 159/163/118 columns at T2/T6/T24; 163 unique across the bundles. This is transparency and source-data work, **not** a new release gate, retrained dataset or new accuracy claim.
