# Pilot Contract — public BTS disruption classifier
Effective 2026-12-16. Pilot-local engineering scope; not a signed new scientific study or a commercial SLA.

## Product objective
Help a travel advisor prioritize review of **scheduled US domestic flights**. At first, score historical-context risk, not a live delay. A human interprets the result alongside a separately permitted real-time provider and customer corporate/airline policy. First customer trial is 4–5 opt-in travelers in shadow mode. No ticket issuance, live alternatives, automatic booking or guaranteed prevention of stranding.

## One exact supervised target
Binary y=1 when the BTS record reports **Cancelled=1 OR DepDel15=1** (gate departure delay of >=15 minutes); otherwise y=0 when the record confirms neither event and departure label is observed. Unknown/invalid/censored labels are excluded with counts, never replaced by zero. BTS is retrospective; the target is not exact continuous gate-out delay, arrival delay, diversion, ETA or a status-change time. For cancelled services, departure-delay minutes may be unavailable and cannot be imputed. Cancellation and delay components should be reported separately when assessed.

## Features and scope
- v1 features are static attributes plausibly available before a scheduled flight: BTS reporting-carrier code, origin/destination IATA, route, flight date -> month and weekday, published scheduled local departure hour, and mileage bin.
- Never use actual departure, outcomes, arrival, cancellations, eventual weather, final aircraft turn, delay causes, post-cutoff record revisions, or later schedule snapshots as prediction inputs.
- Monthly BTS is not an archived T-6h snapshot. Live predictive lead-time/alert claims need true provider issued-at/observed-at timestamps at intended lead time.
- BTS carrier/airport coverage is domestic reporting-carrier coverage, not all airlines, international flights or customer itineraries. No fabricated feature parity against UV022's 16 fields.
- Flight identity and date groups must stay within a single partition; train/validation/test are chronological. The initial experimental 20:5:6 ratio does **not** reassign, replace or inherit the original UV022 20/5/6 calendar.

## Model and evaluation
- Simple deterministic feature-hashed logistic regression in Node 20+; no orchestration framework or dependency stack needed.
- Source file content SHA-256, date partition, sampling/unknown label counts, schema, features, code SHA in CI, metrics and modeling limitations must remain inspectable. No train/test contamination; no tuning on protected test. Keep one reserved final assessment.
- Validation metrics: Brier score, log loss, ROC AUC, average precision, prevalence, **training-prevalence constant baseline comparison (negative improvement must remain visible)**, confusion tradeoffs before live alerts, and coverage by airport/carrier/route when adequate. Assess uncertainty/calibration before presenting numbers as actionable probabilities.
- Initially the 0.35/0.55 review categories are **illustrative only**. Not deployable thresholds unless selected on validation data with documented cost of false positive and false negative alerts.
- Every trained model and input-data manifest must be versioned together; do not label a new artifact as an adopted 7B-UV release without a separate approval.
- No artificial label creation. Synthetic rows may prove executable tests only and must never appear in reported customer accuracy.

## Scientific-risk register
[SCIENTIFIC_RISKS.md](SCIENTIFIC_RISKS.md) maps the pilot's leakage, calibration, representation/selection bias, drift, false-alert, retention and scope risks to executable checks without importing the large UV022 TIERS machinery.

## Business outcome and measurable differentiation
A static BTS predictor is not different from the public flight-delay baselines many teams could train. The future value hypothesis is an *agency workflow*: a demonstrably earlier useful signal than a permitted existing status feed, policy-aware manually verified options, documented waiver/ticket/fare constraints, agent approval and transparent false alarms/misses. These are customer success hypotheses, **not features currently delivered**. Pilot success is defined by measured timestamps, eligibility, workflow savings and cost of mistakes, not a headline AUC or an assumed reduction in missed flights.

## Database compatibility
The existing Replit PostgreSQL instance and public.monitored_flights/public.risk_score_history application tables may be reuse candidates, but no compatibility is proven without actual schema/role/rights/retention readback. Neither public BTS source rows nor unlicensed live status, nor any pilot traveler PII, should be inserted into the protected clean.flight_snapshots/flight_outcomes 31-day signed AeroDataBox study. Current pilot uses only ephemeral runner CSV and model/manifest artifacts. A deployment requires an explicit bounded storage design, not a guessed DATABASE_URL write.

## Data source and latest-month policy
- Official BTS flight-level source: https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=b0-gvzr&gnoyr_VQ=FGJ
- Official direct monthly archives: https://transtats.bts.gov/PREZIP/
- Latest verified official file: https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_10.zip ; release history: https://transtats.bts.gov/releaseinfo.asp
- First successful cohort was 2026-06 through 2026-09. BTS's official release history and PREZIP directory show that **2026-10 was released December 15–16, 2026** (the older field-selection view temporarily lagged). Current workflow downloads 2026-06 through 2026-10. Do not assume November/December flight-level records exist. The dataset is **historical and published with a lag**, not live status.
- Download only from official domain; record file hash and source month. Review lawful redistribution and downstream use when sharing raw files or artifacts. No raw CSVs committed to GitHub.

## Operations, safety and isolation
- Independent pilot branch only: keep main and UV022 untouched, no paid provider calls, no SOURCE/PRE/POST workers, no production DB write or new database/role, no new migrations.
- Local anonymous preview: strict input allowlist, no passenger name, PNR, payment, email, booking confirmation, route price or personal identifier. Localhost/private token mode or explicitly authorized anonymous --public-demo mode. The latter has no customer records, APIs, database access or actions; never connect a real customer workflow to this public demo.
- Status, waivers, availability, fare differences, interline rules and corporate booking policies remain **unverified** until sourced and human-reviewed. Never suggest a bookable seat or a free change from a guessed waiver. Do not automate ticket modification.
- Public model training is a self-contained offline CI job. A later prospective shadow watcher needs customer permission, documented live source rights, source clocks, consent/data minimization, bounded retry and a small audited record of alert actions.
- Reuse existing Replit PostgreSQL only after scoped schema/privacy and retention reviews if the shadow pilot needs durable tracking. Existing Phase 6B database roles and signed study tables are not reusable by assumption.
- Private meeting notes and customer identifying information must not be placed in this public repository.

## Meaning of completion
Stage 0 success = branch only contains pilot files; download/normalize/train/score/demo scripts exist; offline CI passes; latest official available monthly data trains; split remains sealed; validation and basic baseline comparison are inspectable.
Stage 1 success = approved prospective shadow observations for 4–5 flights with correct timestamps and missingness. A tiny trial is **usability evaluation** not robust statistical proof.
Stage 2 success = larger held-out and prospective validation, justified alert thresholds, licensed live feed, measured comparison with customer's existing tools, and safe human-led workflows.

## Safe preview behavior
The model score and threshold bands are **research labels**, not live risk judgments. The preview always reports `EXPERIMENT_ONLY_NO_LIVE_ALERTS`; it never emits an automated customer-alert GO signal, and it cannot mark a waiver as verified from a checkbox or asserted boolean. The agency must verify a real waiver externally against exact carrier, date, route and ticket conditions. No fare-policy approval or live seat availability is implied.

## Extended seasonal baseline
The independent 34-month January 2024–October 2026 research, fixed train cutoff 2025-12-31, validation cutoff 2026-06-30, historical holdout and prior-result contamination caveat are governed by [PILOT_RESEARCH_PLAN.md](PILOT_RESEARCH_PLAN.md). The original 20/5/6 signed study does not determine these experimental fixed dates. Do not claim a pristine project-wide held-out October assessment after prior September/October validation exposure.

## Product and model direction
[PRODUCT_MODEL_GOAL.md](PRODUCT_MODEL_GOAL.md) governs the staged product/ML objective and acceptance evidence. The composite historical classifier is only the first research benchmark; cancellation, conditional departure severity, actual as-of horizon forecasting and policy-aware advisor decision support are separate future goals, not current capabilities.

## Seven-day sprint
Follow [SEVEN_DAY_PILOT.md](SEVEN_DAY_PILOT.md). Anonymous no-token demo mode is authorized only for schedule-only inputs, no customer information, no API or DB actions. Seven days is a target for research and demonstrable workflow, not automatic customer readiness. AeroDataBox is not a pilot dependency.

## Prediction-first follow-up
The initial composite model remains the reference; additional supervised targets and experimental CatBoost/LightGBM are permitted under [PREDICTION_FEATURE_PLAN.md](PREDICTION_FEATURE_PLAN.md). Static final schedule is a retrospective proxy. No live deployment or protected-holdout tuning. This supersedes the initial single-algorithm-only engineering preference, not scientific custody.


## Later binding joint-team historical aviation expansion — December 20, 2026

The initial one-target static BTS logistic research baseline above is **not the entirety of the pilot**. Under [newer product model goals](PRODUCT_MODEL_GOAL.md) and [joint governance](TEAM_COMBINED_MODEL_DIRECTION.md), the team has implemented **combined LightGBM v1/v2** with historical FAA ATCSCC programs, NWS/SPC storm warnings, TAF/METAR archive, aircraft/previous-leg/fleet and route/schedule features. This is **one team**; contributions merged by @mahidbma through PRs #1097/#1098 and earlier direct pilot source/algorithm work may be developed jointly. See [actual code, weights and CI/training proof](../docs/LIGHTGBM_TRAINING_PROOF_AND_TEAM_DIRECTIONS.md). Primary customer aims have expanded to separate **cancellation, conditional operated gate-out severity, and direct cancellation OR departure≥60 material**; historical combined DOT arrival≥15/cancelled/diverted is an **additional target, not a replacement**. Source issuance, actual receiver receipt/durable availability, operating-tail and original schedule at exact T−24/T−6/T−2/T−90 are still required for live qualification. Original v2 9 weights/Node parity exist, but original peer training elapsed time and full original multi-source CI replay are unverified; a separately verified 2024 official BTS LightGBM source fit is not the same as the combined peer v2. No paid provider, new production database writes or customer release authorized.
