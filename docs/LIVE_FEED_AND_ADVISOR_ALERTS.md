> **December 25 current instructions supersede historical setup below.** Read [owner live-test walkthrough](PILOT_LIVE_TEST_OWNER_GUIDE.md). Dry-run is synthetic memory-only; actual model V2 artifact digest shown, no accuracy. Current freeze window 15 minutes, loop sleeps after processing. Paid, original-retention and email gates remain off; email cannot send even with flags. Distributed object storage mutations refused. Never blindly commit dirty private Repl state; use isolated checkout. No assumed Replit secret/deployment access. Eight-day science trial requires predeclared enrollment/independent labels and is not a customer acceptance guarantee.

# Live flight feed and advisor alerts (TravelPlex shadow pilot)

**December 22 advisor source-to-policy hardening (I191/T198):** Historical combined V2/V3 FAA/NWS/aircraft model inputs are never treated as an independently established airline disruption cause for actual ticket/waiver rules. `suggestedCause` may still describe a possible research signal, but a new pure `researchOnlyAdvisorCard` strips any automatic `weather`, `air_traffic_control`, `airline_controllable` or `confirmed` claims from the rules check. The actual authenticated advisor server applies this both when displaying *older saved cards* and immediately before `/api/rules-check`; stored historical snapshots remain unchanged. Manual advisor verification is still required for every waiver/fare, and this change does not connect live source receipts, select a model or allow outbound contact. Dedicated tests cover fresh FAA/weather/inbound hints and adversarial stale cards.


**December 22 research-only safety correction:** Earlier proposed send-mode setup below is NOT current delivery authority. Current advisor signal reasons are explicitly unverified historical source indicators (not confirmed FAA stops, active airline events or assigned aircraft). A NORMAL score with missing inputs requests manual verification rather than saying no action is needed. Existing research drafts ALWAYS remain in the local outbox even when `ALERT_EMAIL_MODE=send` is requested; a new reviewed implementation and real source/partner approvals would be required for external delivery. Email previews carry the historical research disclaimer. No source acquisition, paid deployment, PNR processing or real email is authorized by this code.

> **PILOT SAFETY STATUS — RESEARCH ONLY / NO PAID COLLECTION OR OUTBOUND EMAIL AUTHORIZED:** This merged team live-feed code is currently only synthetic/tested. The script's existence and an existing Replit AeroDataBox secret are **not authorization** to pay for requests, schedule a live loop, deploy an advisor page, send real email or treat DOT/cancellation/material v2 probabilities as operationally calibrated. The CLI now refuses any real feed cycle/loop without the explicit separately approved `PILOT_LIVE_PAID_AUTHORIZED=YES` commissioning control. It separately refuses `ALERT_EMAIL_MODE=send` without `PILOT_ADVISOR_EMAIL_SEND_AUTHORIZED=YES`, even if paid collection is approved. **Do not set either flag before the actual owner, provider-rights, partner scope, original schedule/aircraft/source receipt, alert/PII and budget review is documented.** The `--dry-run` synthetic mode and read-only `--status` remain usable without any authorization. No paid/live action was taken by the science team. Original live source/input adaptation has not yet been scientifically proven equivalent to training as-of features; strict research T−2/T−6 aircraft abstention and separate 90-minute untrained horizon remain.

Written 2026-12-21. Owner request: Karim (Travnr), Dec 20, 2026: build the live feed for model v2 and design how TravelPlex advisors get alerts. New files only; nothing existing was changed.

## What it does

Every 15 minutes `scripts/live-feed.mjs --loop`:

1. Reads the watched flights: the private booking index (`pilot-private/booking-index.json`, filled by the existing booking import) plus an optional schedule-only file named by `LIVE_WATCHLIST` (format: `examples/live-watchlist-synthetic.json`). Only flights leaving in the next 26 hours are worked on.
2. Pulls AeroDataBox airport boards (departures and arrivals, both ends of every leg) for the watched flight's origin and destination, the plane's legs today and last night, the flight number's last 29 days, and the plane's facts. Every board is merged into the **daily outcome log** (`boards/<date>/<airport>-<half>.json`), which keeps actual departure, arrival, cancellation and diversion for each leg.
3. Reads the free sources the training data used: FAA ATCSCC advisories (fly.faa.gov), SPC outlooks and NWS warnings (Iowa State IEM), and METAR and TAF (aviationweather.gov).
4. Builds the v2 input as of that moment (`server/live/inputs.mjs`; each rule names the training code it mirrors) and scores it with `models/combined/v2`.
5. **Freezes** the 24, 6 and 2 hour scores when each is due (a 45 minute window before each mark). Frozen scores are append-only and hash-chained (`scores/*.jsonl`); `--status` checks the chain.
6. Updates the advisor alert for each watched flight (`alerts/current.json`) and records level changes.
7. After a flight lands, pulls the destination board once more and **grades** the frozen scores (`grades/summary.json`: hit rate at 0.6, Brier skill, AUC, top-10% hit rate once there are 30 or more flights).

Nothing is sent to a traveler, and nothing books, holds or changes a ticket.

## What an advisor sees (`node server/advisor-server.mjs`)

A private page, one card per watched flight, riskiest first:

| Level | When | What the card asks of the advisor |
|---|---|---|
| Act now | cancelled or 60+ min late at 50% or more, or cancelled at 25% or more, or 15+ min late at 80% or more | Check the airline status and any waiver now, run the rules check, decide with the client policy whether to rebook early, hold a backup or wait |
| Watch | 15+ min late at 60% or more, or 60+ min at 30% or more, or cancelled at 12% or more | Keep an eye on it; it is scored again before departure |
| Normal | below those | Nothing |
| Not scored | route, airport or airline too rare in training (the model abstains) | Check by hand |

Each card shows the three chances in plain words, up to four reasons taken from the inputs (for example "The plane's previous flight is running about 40 minutes late", "FAA delay program at STL, average delay 55 minutes", "NWS winter weather warning near STL"), which scores were saved before departure, and a note when live inputs were missing.

The cut-offs are starting points, not validated alert thresholds (PILOT_CONTRACT.md). One reference point: in the sealed April and June 2026 check, flights v2 scored 0.6 or higher for "15+ minutes late, cancelled or diverted" were disrupted about 84% of the time at 2 h, 70% at 6 h and 65% at 24 h. The cancelled and 60+ minute cut-offs should be reset after the first two weeks of graded shadow scores.

**Hand-off to the rules engine.** "Open rules check" on an Act or Watch card opens a form with the disruption already filled in (`predicted_disruption`, the flight on the trip, and a suggested cause: weather when the weather inputs point to it, air traffic control for an FAA program, otherwise unknown). The advisor adds the ticket facts and two or three options from the GDS; the page calls `rulesCheck` from `server/booking/rules-engine.mjs` as it stands and shows the answer through the same `publicResult` wrapper the booking review uses. It works for trips in the private booking index.

**How advisors are told.**

- Screen: always. The page refreshes every minute.
- Email: one message when a flight first reaches Act now (and again only if it is still Act now 6 hours later). Off by default (`ALERT_EMAIL_MODE=shadow` writes each email to `outbox/` without sending). Setting `ALERT_EMAIL_MODE=send` posts `{to, subject, text}` to `ALERT_EMAIL_WEBHOOK_URL` for the addresses in `ALERT_EMAIL_TO`, so the team can use any mail hook (Zapier, Make or a mail service). The email holds the flight, times, chances, reasons and steps; no traveler details.
- Text messages: designed, not built. They need a paid SMS account and TravelPlex's say on who gets texts; email plus the screen covers the 4 to 5 traveler pilot.

## What is still unknown live (and why scores say so)

Each score carries `coverage` (share of the model's inputs that were known) and `missingInputs`. These v2 inputs stay unknown in this build, so live scores are expected to be weaker than the history test until the log fills in:

- Airline-wide records (`z_car_*`) and the plane's 30-day record (`z_tail*`, `z_type60_*`): they need a national feed, which a 4 to 5 traveler pilot does not pull.
- Airport records from yesterday, schedule padding, taxi-out and "busier than usual": filled in from the outcome log once it covers those airports (yesterday's full day, then 2 to 8 weeks).
- Plane model code (`z_model`): the training list of the top 80 models is not in the repo; seats, age, engines and maker come from AeroDataBox.
- Regional flights: AeroDataBox lists the marketing number; the operator comes from the call sign when AeroDataBox has one (for example JIA to OH), otherwise the flight is scored under the marketing airline.
- Departure "gate-out" is AeroDataBox's revised time once the flight has left (take-off time when that is all there is), while BTS uses the gate. Small differences are expected.

## AeroDataBox units

A watched flight uses about 60 to 100 units on its travel day the first time (boards at both ends, the plane, the flight number's history, plane facts), less once airports and planes are cached. `AERODATABOX_DAILY_UNIT_CAP` (default 1,200 a day, about 36,000 a month) stops calls for the rest of the UTC day once reached; scores then use what is already logged. The Ultra plan (50,000 units a month on the api.market listing, Dec 2026) covers the pilot; Pro2 (15,000) covers about 5 watched flights a day.

## Replit setup (Karim)

1. In Replit, open the Travnr pilot Repl and pull the `pilot` branch.
2. Tools, then Secrets. Add:
   - `AERODATABOX_API_KEY`: the key from api.market (or set `AERODATABOX_PROVIDER=rapidapi` if the key is from RapidAPI). Never paste it in chat, code or Git.
   - `ADVISOR_TOKEN`: any 24+ character password for the advisor page (user name `advisor`).
3. Try it with no key first: Shell, `node scripts/live-feed.mjs --dry-run` (made-up flights, no calls).
4. Then one real cycle: `node scripts/live-feed.mjs`, then `node scripts/live-feed.mjs --status` to see units spent.
5. Keep it running: Deployments, Reserved VM (Scheduled jobs and Autoscale lose files between runs). Run command:
   `node scripts/live-feed.mjs --loop & ADVISOR_HOST=0.0.0.0 node server/advisor-server.mjs`
   Turn on Object Storage for the Repl and add `LIVE_STORE=replit` so the outcome log survives restarts; add `npm install --no-save @replit/object-storage` as the build command.
6. Open the deployment URL, sign in as `advisor` with `ADVISOR_TOKEN`.

Optional settings: `LIVE_WATCHLIST` (schedule-only watch file), `LIVE_CYCLE_MINUTES` (15), `LIVE_BOARD_REFRESH_MINUTES` (30), `LIVE_ROLLING_REFRESH_MINUTES` (120), `LIVE_DATA_DIR` (pilot-private/live), `ALERT_EMAIL_MODE`, `ALERT_EMAIL_TO`, `ALERT_EMAIL_WEBHOOK_URL`, `ADVISOR_PUBLIC_URL`.

## Files

`server/live/` (feed, sources, inputs, scoring, alerts, grading, advisor page), `server/advisor-server.mjs`, `scripts/live-feed.mjs`, `tests/live-feed.test.mjs`, `examples/live-watchlist-synthetic.json`. Data stays in `pilot-private/live` (git-ignored) or Replit Object Storage: public flight facts and scores only, no traveler names, PNRs, ticket numbers or contact details.


## December 21, 2026 — policy audit, not new paid activation

Original advisor ACT/WATCH probability numbers are unvalidated, manually selected **research queue bands**, not an empirical TravelPlex recommendation algorithm. [Beginner-readable evaluation guide and offline script](PILOT_ADVISOR_THRESHOLD_AUDIT.md) separates three trained outcome heads from manual intervention tiers; incomplete or NaN probability outputs now surface **UNSCORED**, not silently NORMAL. This change leaves all thresholds, source rights, safety controls and send/paid authorization flags unchanged. Independent labeled future validation and permitted source qualification remain open.


### TravelPlex five-case combined research demo proof

[Read the full learner/customer-demo walkthrough](PILOT_TRAVELPLEX_SHADOW_DEMO_READINESS.md). The current registered historical model/preview selftest now exercises fictional five-flight advisor triage, actual pure rules-engine verification, plus synthetic email import and no-message/no-booking behavior. A PASS means a **synthetic-only verified research demonstration**, not a prospective live warning or authorized customer pilot. Real provider/waiver/fare/seat/partner consent still open.


## Owner clarification: independent pilot feed vs UV022 (December 21 Pacific)

The existing live feed still loads `models/combined/v2` in `server/live/scoring.mjs`. PR #1102's v3 inbound-aircraft models exist in Git, but simply setting a key does **not** activate v3. The v3 research scorer requires a contemporaneous operating-tail assignment and inbound status; do not substitute final BTS tail. PR #1099 polls airport boards, flight number/status, registration rotations, recent flight-number history and aircraft metadata, not the UV022 webhook/Packet A/B workflow. FAA, IEM/NWS and aviation weather are separate inputs. The registered historical model remains separate.

Before any paid test, confirm the existing RapidAPI account's actual available units and rights; the default client points to API.Market instead, so a RapidAPI key needs `AERODATABOX_PROVIDER=rapidapi`. Do not buy a second subscription or duplicate a running collector. The default local cap of 1,200/day would be 36,000 in 30 days and does not account for UV022's usage. RapidAPI public pricing lists 14-day history pages on the 50k plan, but the feed requests 29 days; provider-specific paging and actual costs require qualification. See https://rapidapi.com/aedbx-aedbx/api/AeroDataBox/pricing and https://aerodatabox.com/pricing. Retention and derived-work/commercial rights are plan-specific; indefinite provider-derived logs are not authorized by a configured key.

The client now conservatively reserves estimated units **before every attempt**, including 429/5xx retries and uncertain transport failures. Invalid caps/ledgers fail closed and concurrent calls in one client share serialized reservations. This is an estimated pilot-local ledger, not provider-confirmed billing, a monthly quota, or a cross-process reservation shared with UV022. No live calls were made. A paid run still requires the existing commissioning controls.

The existing nominal T2 freeze window is 2h down to 1h15 before scheduled departure; a cycle timestamp is not an independently witnessed original receipt time. Do not label all of these predictions strict two-hour forecasts. Current normalization may substitute revised departure or runway time for actual gate-out; do not equate those labels to verified BTS gate-delay truth. The local hash chain is not externally timestamped and does not alone establish immutable external evidence. Eight days may provide early feasibility observations, not statistically validated cancellation/calibration performance. Report distinct flights, eligible opportunities, missing outcomes, abstentions, lead time and target-specific uncertainty. No live customer alert, mailbox, paid call, or model promotion is enabled by this audit.


## Follow-up: nominal horizon and outcome denominators

The previous 45-minute late freeze window is superseded by a 15-minute late tolerance, checked again at actual model completion, with unchanged booking/provider scheduled departure. A late completion or schedule disagreement is skipped, not backdated. Actual lead and cycle start are separate; this is not strict exactly-two-hours or independent source-receipt proof. Existing historical records are not re-timestamped. Outcome grading now excludes uncertain cancellations and leaves missing departure delay labels unknown, deduplicates repeated flight-horizon records, excludes conflicts, reports per-target known support and false reviews, and withholds mixed-version pooled metrics. ADB revised/runway time remains a proxy, not physical gate-out. No paid collection enabled.


### Pilot-local concurrent paid loop protection (December 21 Pacific)

The budget ledger is a local read/add/write JSON counter: without a process lease, two independent `node scripts/live-feed.mjs --loop` workers using one directory can both read the same old units and spend beyond the local cap. The CLI now takes an exclusive `.pilot-feed-exclusive.lock` through an atomic local filesystem create before any provider client call, holds it through one cycle/loop or `--grade`, and refuses a second worker. The lock contains only PID/start time, mode 0600, in the private data directory. A crash may leave it stale; it is **never automatically stolen**. Owner must independently verify no running paid worker before carefully clearing it. Read-only `--status` and fake `--dry-run` work without a lease.

`LIVE_STORE=replit` object storage has no cross-process compare-and-swap in this implementation; until an atomic account-wide coordinator exists, the paid CLI refuses that backend rather than pretend its JSON read/add writes enforce budget. Fixed local path-prefix traversal and refuse existing symlink components; this does not make local volatile data durable across deployment restarts and does not coordinate UV022's Replit database, RapidAPI shared entitlement or any independently imported direct API client. Existing authorization controls remain mandatory; no paid calls performed.


### Physical gate-out target correction (December 21 Pacific)

The provider's departure `revisedTime` or `runwayTime` cannot certify BTS actual gate-out. The feed's `outcomeOf` no longer assigns **operated departure material60 or dep15** labels of 0/1 based on those proxies, even if the flight landed or its apparent departure-delay proxy was 90 minutes. Those targets remain **NULL/unknown** until an independently qualified same-leg physical gate-out source exists. A confirmed cancellation can still establish a positive cancellation-or-material event; `CanceledUncertain` remains unknown. `depDelayMin` is an unqualified provider **proxy** for diagnostics, not a verified gate-out or customer accuracy label. `dot` also uses provider arrival proxies and is not an independently verified BTS gate-in outcome. This protects the new shadow grader from incorrectly treating missing real departure labels as reliable negatives. A customer-facing material60 claim remains unvalidated.


## As-of availability repair for dynamic features (December 21 Pacific)

Archived board rows can contain an actual departure event timestamp before T even when the source row was first captured after T. An event clock is NOT a receiver clock. The live research feature builder now uses the local first-seen timestamp as a necessary availability bound in departure/arrival states, inbound tail/chain features, airport activity, completed prior-day outcome aggregates, route taxi/padding, yesterday rotations and prior flight-number history. Missing seenAt is treated as unavailable. No zero-risk substitute for zero received outcomes; no fabricated original source issuance or proof of independent receiver custody. This is a necessary anti-hindsight fix, not a complete qualification of original published/received/durable clocks or licensed live provider data.


## Shadow outcome denominator and censorship report

New [pure frozen-outcome coverage audit](../server/live/grading.mjs) and [gradeAll integration](../server/live/feed.mjs) report **all unique frozen flight-horizon pairs**, including pending outcomes, unavailable outcomes after the existing 3-day grading grace and conflicting duplicate traveler receipts. A score with no later outcome is no longer invisible merely because no grader wrote a success row; the summary JSON is written even when the only change was a censored outcome. Per-horizon observed-outcome share is labelled as a share of **frozen** pairs only. Never treat it as all eligible scheduled flights or qualified physical gate-out measurements. The existing 3-day local outcome deadline is preserved, not extended or used to fabricate later source retention rights. No live paid call or customer alert is enabled.


## Provider latency source-clock correction

An earlier implementation stamped AeroDataBox airport board, direct flight and aircraft rotation responses with the cycle timestamp **before** awaiting the remote response. That falsely makes post-cutoff sources appear known at prediction time. The live research worker now stamps the actual local time after each HTTP response and computes each flight's feature vector at a later per-flight `sourceSnapshotAt` after all source reads, never at cycle start. Frozen rows preserve cycle start, source snapshot and actual score completion clocks. Responses completing after departure do not produce predeparture scores. Two synthetic intentionally slow provider tests confirm behavior. These are local observation clocks, **not authenticated original provider issue/publish/receive/durable receipts**, and neither paid polling nor v3 source validation was activated.


**Late-horizon cutoff regression clarification:** An initial synthetic slow-HTTP test used one simulated minute per requested board/rotation and crossed the 15-minute freeze tolerance, so the scientific freeze was correctly skipped. That earlier exact-head CI [50978676842](https://github.com/HKcode22/ReplitTranvr/actions/runs/50978676842) failed only the test's outdated expectation (413/414 Node cases passed); the implementation was correctly fail-closed. The test now uses realistic synthetic 10-second response increments to test source timestamp propagation **inside** the cutoff window, and a separate one-minute-per-response case explicitly requires no backdated freeze when the window expires. No relaxed science gate.


## Booking/source schedule-version mismatch is a scoring refusal

An operating provider may revise its scheduled departure while the client's imported itinerary still contains the earlier booking issue version. The pilot previously built the model's `depMin` feature from the provider's revised scheduled time but computed `hoursLeft` from the booking schedule, potentially giving a nonsensical T−2/T−6 horizon and an advisor alert even though the freeze correctly refused to save a changed schedule. It now refuses **both rolling advisor inference and frozen scores** whenever the two schedule timestamps disagree, records `scheduleMismatchSkipped` and requires independent operator/source-version reconciliation. Source-unchanged fictional flights still score. Two fake-provider tests cover both cases. This is a conservative hold, not proof that the imported PNR was verified or that the airline's earliest published schedule was preserved.


## Overnight destination activity source date

The live feature builder used the **destination's local date at departure** to count both destination airport departures and arrivals, even when an overnight flight arrived the next day. It could therefore feed an unrelated previous-day destination arrival into the T−2 prediction as if it belonged to the flight's arrival service day, and mark missing next-day destination board coverage as complete. The corrected builder calculates destination arrival counts and their coverage from the flight's actual scheduled **arrival** date, while retaining the existing departure-day destination departure-bank research comparator. Two no-network cross-midnight source regressions verify no previous-day operational leakage and that missing next-day coverage remains visible. This does not trigger an additional paid board pull or claim that the independent destination boarding source was actually acquired.


## TAF forecast validity and simultaneous source conflict

The merged live TAF adapter previously selected the most recently started base `fcsts` segment even when its explicit `timeTo` had already passed, or no end was provided. That can turn stale overnight weather into a confident T−2 forecast. It also selected the last same-minute product and only one overlapping TEMPO group based on provider ordering. The corrected reader requires a bounded `[timeFrom,timeTo)` interval containing the target instant, refuses unknown/unbounded segments, quarantines conflicting latest same-minute products or same-start prevailing forecasts, and combines simultaneous explicitly bounded TEMPO thunderstorm/low-visibility hazards. Six synthetic original-time tests prove expired, missing, conflicting and valid cases. Original issued time still is not verified independent receive/durable evidence, and this change does not alter trained model weights.
