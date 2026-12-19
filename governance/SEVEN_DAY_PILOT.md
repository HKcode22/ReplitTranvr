## Immediate failure-repair checkpoint — Replit preview is P0 before any additional ML work
The owner's `git pull` aborted because the existing Replit root has an untracked `.replit`, and its old saved Run workflow starts missing `tsx`. The old Node historical model itself started successfully on 8799 but no browser verification occurred. **Priority:** preserve/relocate untracked config, fast-forward only pilot, select default Replit Node Run, check health/model/score/browser independently, then prove CI. [Root recovery](../docs/REPLIT_PREVIEW_RECOVERY.md), [checkpoint ledger](CHECKPOINTS.md). No release or production code change. Existing ML training results are enough for Sunday's research prototype; do not use CI queue as a pretext to pause other independent work.

## Sunday December 20 partner demonstration — highest priority
The original December 18–24 research sprint remains evidence of model exploration, but the **Sunday delivery checkpoint** is now the first operational showcase. Do NOT delay the Sunday review for more GPU or full 34-month training, vendor certification or an unapproved email mailbox. Deliver (1) verified anonymous historical model on port 8799, (2) synthetic agency dashboard at /agency-preview inspired by main branch's navigation/card/table structure, (3) private loopback booking .eml import and schedule-only dashboard, (4) exact ML training code/CI evidence, (5) source availability and T-minus limitations, (6) Travelport agency-admin/API path and explicit partner dependencies. See [Sunday checklist](../docs/SUNDAY_ACCEPTANCE.md), [Travelport](TRAVELPORT_CONNECTION.md), [ML code](../docs/ML_TRAINING_MAP.md). No real traveler data goes into public preview. Automatic mailbox fetching remains unimplemented pending receiving address/permission and one approved source template.

# Seven-day pilot engineering and scientific completion plan

**Owner-directed sprint: December 18–24, 2026 Pacific.** Day 1 begins Dec 18; preliminary code work Dec 17. Execute independent tasks concurrently where practical; internal engineering target December 22, outer review deadline December 24. Do not wait for a calendar day to begin an eligible task. Binding pilot delivery priorities under the contract and product goal. Seven days means a demonstrable, reproducible research/decision-support prototype with documented limitations, NOT a guaranteed commercially validated T-6h predictor or production launch. No AeroDataBox dependency, paid calls, external agents, main/UV022 mutation, production DB writes or customer PII. No private customer documents in this public repo.

## Outcome and scope
An agency wants earlier useful disruption awareness, fewer manual searches and safe advisor-controlled actions. Customer discovery supports checking every ~30 minutes as a desired workflow, prioritizing flights with weather/route/inbound context, verifying per-itinerary airline waivers, separate ticket/fare costs and client rules, and a small initial shadow trial. It does not require an airborne ETA product on day one. FlightAware and competing vendors already have live and predictive models. Travnr's defensible hypothesis is **agency-specific decision quality and measurable warning lead time**, not uniqueness of predicting delays. No claim of competitive superiority without prospective comparison.

| Output | Sprint priority | Exact scientific meaning |
|---|---|---|
| Composite historical baseline | P0 | P(cancelled OR reported gate-out >=15 min late); already trained |
| Better benchmark and calibration | P0 | same cleaned rows and date boundaries; compare constant, smoothed route, sparse logistic, tree, calibrated variants |
| Cancellation model | P1 | separate P(cancelled) on observed eligible cancellation labels |
| Delay severity model | P1 | conditional on operated flight, report quantiles and nested >=15/30/60/120 risks on qualified BTS departure-minute labels, evaluate separate MAE/pinball/coverage |
| Live update | P1 feasibility | independent frozen T-24/T-6/T-90 issue receipts, only truly available source values; cannot certify in one week |
| Arrival/connection/airborne ETA | P2 after sprint | separate outcome, only eligible actual itinerary/trajectory; no fake ETA or connection result |
| Advisor workbench | P0 | visible model evidence, anonymous sample, confidence limitations and unverified policy/ticket/waiver/availability gates; no auto rebooking |

## Daily deliverables and acceptance
| Day | Deliverable | Evidence required |
|---|---|---|
| 1 · Dec 18 | Anonymous demo and engineering comprehension | clean pilot checkout, no-token anonymous mode, registered artifact verification, real metrics, scenario scoring, math explanations, manual review checklist, tests and teammate walkthrough |
| 2 · Dec 19 | Data quality and reproducibility | exact 34-month SHA inventory; inspect raw sample; source schema, width, missingness, identity and contradictory-label audit; population vs sampled duplicate limitation; add per-source exclusions, date membership and operating/carrier coverage; no test-outcome reporting |
| 3 · Dec 20 | Compare conventional ML on larger same cohort | up to 1m sampled records; nested fit sizes; constant/route/JS/sklearn logistic/gradient boosting; Jan-Mar calibration, Apr-Jun comparison, explicit failure if classes missing; version/manifest, Brier/AP/AUC/log loss and false alert/miss table, no promotion |
| 4 · Dec 21 | Refine targets and data availability | cancellation + conditional continuous delay severity design and executable research candidates if labels qualify; severity/time/carrier/route and missingness evidence; no cancelled=0-min or future actual data as predictors |
| 5 · Dec 22 | Bounded weather/aircraft alternative source prototype | verified airport UTC/timezone and forecast issue/valid window; limited archived TAF/METAR feasibility for selected airports, missingness and rights audit; optional prior-leg only with legitimate as-of evidence; compare static vs weather on matched eligible cohort AND coverage |
| 6 · Dec 23 | Agency scenario workflow | anonymous controlled test of advisor review, different-carrier ticket and policy checks, no fabricated waiver/fare availability; explicit manual data intake and future status feed rights; define alert workload, lead time, precision and missed severity acceptance with advisor |
| 7 · Dec 24 | Sprint review and model evidence pack | reproducible build/demo/CI, frozen source/model hashes, same-cohort science report, unresolved failures and next experimental cohort, no automatic release; prospective evaluation remains OPEN until real permissioned data and sufficient evidence |

## Engineering execution rules
One source catalog, one shared cleaning pipeline, one baseline+challenger workflow (explicit manual rerun; do not retrain just because docs changed), and one local anonymous demo. All work on pilot. No copying the UV022 full TIERS/C+D/Packet A/B machinery. Adapt Phase 5B simplicity and optional-source isolation; Phase 7B dataset/label/feature/split provenance; Amendment E target and clock distinctions. Use tests for actual changed behavior, not redundant approvals. Separate engineering pass, empirical result, prospective validity and customer release. Publish real reports including weak/negative findings.

## Acquisition without AeroDataBox
| Candidate | Use | Scientific constraint | Sprint decision |
|---|---|---|---|
| [BTS reporting carrier data](https://transtats.bts.gov/TableInfo.asp?QO_fu146_anzr=b0-gvzr&V0s1_b0yB=D&gnoyr_VQ=FGJ) | 2024–Oct 2026 historical schedules and reported outcomes | retrospective only; domestic reporting-carrier coverage; no original as-of snapshots | use verified 34-month catalog |
| [IEM ASOS/METAR](https://mesonet.agron.iastate.edu/request/download.phtml) | archived airport observations | timestamp <= prediction issue; corrections/availability; stations and UTC join | prototype small bounded subset, no wholesale bulk download |
| [IEM TAF archive](https://mesonet.agron.iastate.edu/apps.php) | historical issued terminal forecasts | issue <= issue cutoff; validity interval covers schedule; exclude ambiguous amendments or unavailable forecast, preserve NULL | prefer for true future-window weather |
| [NOAA HRRR](https://registry.opendata.aws/noaa-hrrr-pds/) | archived forecast runs/grid weather | preserve initialization + forecast hour + publication lag, no later analysis; larger extraction workload | defer until TAF experiment justified |
| [NOAA AWC data API](https://aviationweather.gov/data/api/) | recent live aviation weather (limited history) | source-issued/received timestamps and missingness, rate limits | candidate future no-ADB dynamic weather |
| [ADS-B.lol archive](https://www.adsb.lol/docs/open-data/historical) | aircraft positions and trajectories | ODbL obligations, receiver coverage, exact flight/tail linkage; no gate-out proof | rights/engineering feasibility only |
| [OpenSky](https://opensky-network.org/data/) | historical trajectories | commercial entities need license; university research access does not grant startup rights | no automatic commercial use |
| agency-provided or independently licensed status feed | genuine prospective status and schedule receipts | consent, rights, timestamped original schedule, actual provider response, monitor gaps | no provider selected/activated; scope small shadow trial |

Weather joins: establish service-date+local HHMM and airport timezone (including DST and ambiguity), then frozen schedule UTC, issue cutoff UTC = schedule minus horizon. Station mapping must be checked; choose most recent issued eligible forecast with validity covering relevant airport forecast time. Observation timestamps before issue are not the same as proof of receipt; retrospective archive is weaker than actual prospective receipts. No future actual weather/ERA5 reanalysis used as forecast features. Freeze train/validation/test partitions before joining. Compare missingness and coverage before/after; do not drop rows just because optional weather unavailable. Tail: final BTS Tail_Number can support historical outcome analysis but is not assigned tail known at T-6. Only use verified operating leg and explicit timestamped assignment/previous-leg receipts. AirTime is not a trajectory or current ETA.

## Science gates for customer readiness (outside seven-day guarantee)
- data rights, privacy, robust full-population identity/label/source audit, fresh untouched final cohort, as-of feature availability and enough prospective outcomes.
- calibrated severity and cancellation/alert utility with proper denominators, subgroup uncertainty, comparison against real existing alerts, pre-agreed decision budget, no false waiver/policy approval.
- no live customer notices from a static model; no autonomous purchases. A 4–5 traveler shadow validates workflow, not statistically robust accuracy. 7-day sprint may ship demo + research results; customer readiness is a separate decision.

## Current evidence and next actions (Dec 17)
34 months / 20,002,715 parsed / 300,000 sample / 210,674 training: completed reference run 50011607358. Validation Brier 0.17947 vs 0.18551, AUC 0.6402; insufficient action accuracy. New anonymous demo and data cleaning committed; newer challenger run must complete and be checked before interpreting. No weather/ADS-B archive has been acquired and no live status/ETA model exists. See [beginner walkthrough](../docs/LEARN_THE_PIPELINE.md) and [scientific risk register](SCIENTIFIC_RISKS.md).

## Tracking and competitive acceptance
Follow the fresh [pilot tier register](TIERS/REGISTER.md), not the original UV022 register. [Competitive strategy](COMPETITIVE_STRATEGY.md) defines evidence-based differentiation and paired evaluation; do not make claims of uniquely available features or superior prediction before evidence. The new challenger run is complete; see [actual same-cohort results](../reports/BTS_2024_2026_CHALLENGERS.md). Separate-target engineering started early; empirical run pending. The internal earlier completion target is a prototype target, not automatic live release.

## Earlier completion checkpoint — Dec 18
Separate targets empirically completed in run 50272965698. Research evidence is [here](../reports/BTS_2024_2026_SEPARATE_TARGETS.md). Next priority equal-budget material-risk ranking and stronger portable model candidate, bounded archived forecast coverage, and actual advisor workflow evidence. Competitive strategy includes explicit stop/pivot criteria. No more broad tracking/ETA feature duplication merely to add capability.

Bounded independent weather coverage workflow implemented, see [weather source feasibility](WEATHER_SOURCE_FEASIBILITY.md). It is not proof of receipt or a trained weather model. Material-event review budgets and portable candidate inference parity now included in the single challenger workflow; no promotion before results.

## Prediction-first re-prioritization
Complete actual column inventory, richer schedule and historical feature ablation, direct material-event CatBoost/LightGBM and matched review-budget comparison before further decision UI. Weather archive coverage result is zero under the first strict rule; diagnose source semantics, do not mark weather usable. December 22 internal target / December 24 outer review unchanged. Source availability, calibration and prospective validation remain independent gates.

## Seven-day bounded completion scope and current priority
The internal December 22 completion target is for a reproducible research prototype; December 24 outer review. Verified real 50433523105 CatBoost/LightGBM/extra feature results show mixed or negative gains for extra schedule columns and a modest frozen-history gain. Finish independent one-month tail-chain and archived TAF source investigations, then re-evaluate three exact output families and decide research champion. Do not build extra aircraft tracking platforms, GDS/waiver production automation, airborne ETA, redundant tier ledgers or paid collection this sprint. A fresh prospective T−6 assessment, assignment feed and full customer integration are blocked by genuine time/data dependencies and cannot be guaranteed within seven days.

## Real Dec 18 bounded source experiments — verified
Independent April aircraft rotation audit run 50455001973 and forecast diagnostic 50455002018 passed. Scientific evidence [here](../reports/BTS_TAIL_WEATHER_RESEARCH.md). Both remain **retrospective**; actual T−6 aircraft assignment, true TAF validity and receipt are open, so neither may be used as a live model feature. The 7-day goal is a credible bounded research system and demo, not a completed commercial multi-provider observation system.
