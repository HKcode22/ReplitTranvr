# Travnr independent public-data ML pilot — non-AeroDataBox baseline

**Status: engineered research prototype, NOT customer-ready flight alerts or Phase 6B scientific acceptance.** Branch: pilot. No changes to production, Phase 6B schedules/roles, paid collection or customer bookings.

## Customer-oriented scope
Start with a tiny, explicitly authorized, opt-in shadow test. Advisors need earlier risk awareness and conservative ticket/waiver/corporate-policy checks. This prototype reports *risk + advisor-review requirement*. It cannot claim to outperform a customer's current status-feed workflow, detect a specific cancellation early, or find actually bookable replacement seats. A historical-model output does not itself monitor flights.

## Data and model
Primary historical source: U.S. DOT Bureau of Transportation Statistics (BTS), Reporting Carrier On-Time Performance monthly CSV. Official archives: https://transtats.bts.gov/PREZIP/ . This US domestic retrospective dataset includes scheduled fields and observed delay/cancellation outcomes. It is **not** an as-of T-6h/T-90 snapshot and will NOT recreate all 16 UV022 features or the physical flight gate-out continuous outcome. The model estimates a *different task*: cancellation OR a departure delay of at least 15 minutes.

The first model uses only static, predeparture-plausible attributes: operating/reporting airline, origin, destination, route, day of week, month, scheduled local departure hour and distance bucket. It excludes actual departure, future weather, disruption outcomes and all postdeparture observations from input features. Note that even the BTS scheduled fields are retrospective monthly records; genuine prospective forecast verification must capture the actual schedule as known at alert time.

Implementation: dependency-free Node 20+ feature hashing + logistic regression. Training uses a deterministic, bounded reservoir sample across all input months, distinct flight-date chronological partitions in a 20:5:6 *ratio*, and reports validation Brier/log loss, ROC AUC and average precision. This public-data split is **not** the original frozen 31-day Phase 6B study. The test partition is reserved unless --unseal-test is explicitly passed once for the predeclared final assessment. The manifest includes input SHA-256 and missingness/sampling audit. No synthetic labels are accepted as real model training results.

## Run
From the repository root in an internet-enabled Replit shell with Python 3 and Node 20+:

    python3 pilot/fetch_bts.py --year 2026 --months 7 8 9 10 --out pilot-data
    node --test pilot/test-pilot.mjs
    node pilot/train.mjs --out pilot-artifacts --sample 0.2 pilot-data/bts_2026_07.csv pilot-data/bts_2026_08.csv pilot-data/bts_2026_09.csv pilot-data/bts_2026_10.csv
    node pilot/score.mjs pilot-artifacts/model.json pilot/example-flight.json
    node pilot/demo-server.mjs --model pilot-artifacts/model.json

Then open http://127.0.0.1:8787 for an **offline, local-only** advisor preview. To expose the demo outside localhost, set a strong `PILOT_DEMO_TOKEN` (24+ characters), then start with `--host 0.0.0.0` and enter that token in the preview. The server accepts **only anonymous schedule fields**, stores no requests and makes no airline/GDS calls.

The output will write pilot-artifacts/model.json and pilot-artifacts/manifest.json locally; do **not** commit raw CSVs, traveler data or the binary/sensitive artifact to GitHub. To evaluate protected test one time, use --unseal-test with the same inputs only after acceptance criteria and model configuration are frozen. No provider or paid calls are made by these tools.

## Mapping back to current governance
- Reuse: phase 5B simplicity, source provenance/rights, missingness/censoring, train/validation/test isolation, no time leakage, scientific honesty and immutable model release manifests.
- Different scope: this public BTS experiment is **not** a replacement for original v3.9 f.8, Phase 6B signed T24/T6/T90, Packet A/B AeroDataBox classifications, the exact 16-feature frozen contract, the Amendment E continuous physical gate-out target, or scientific approvals. Do not pool datasets or report scientific parity without independent review.
- Database: keep Replit's existing PostgreSQL deployment. This prototype reads files and stores artifacts locally. No new Neon account, production table, schema, worker, clock or database role is created. Optional later adapter can put approved pilot itinerary metadata in a separate logical schema of existing PostgreSQL after access, consent and retention rules are agreed.
- Pilot customer: manually supplied consented itinerary input only initially. Real alerts require a permitted, independently commissioned live status/schedule feed and a two-hour-or-earlier watcher. Weather/ADSB can be added only with lawful timestamped data. Waiver lookup and GDS/Concur ingestion require licensed customer/vendor integration. Never describe unverified waiver or inventory as bookable; prohibit automatic ticket issuance.
- Initial deliverable: adviser can see offline **experimental** risk score, explicit limitations and conservative policy checks. A real 4–5 traveler pilot requires prospective timestamps, monitored delivery, alert logs, permissions, and customer-approved SOP.
- Keep independent customer data isolated; do not log names, PNRs, payment cards or passenger info in training/artifacts. Obtain agreement and data-handling scope before receiving itinerary exports.

## Known current limitations
No BTS files have been downloaded or model trained by this commit; actual training requires running the download in a network-enabled environment. Not calibrated or validated for any particular customer. Missing real-time sources, inbound aircraft link, weather issue times, waiver status, availability/pricing, GDS permissions, customer-specific policies and any real prospective alert lead-time measurement. The simple model supports US domestic flights; no claims for international travel or the full 16-feature contract.
