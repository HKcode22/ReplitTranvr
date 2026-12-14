# Trained flight disruption model (v0.6)

Predicts the chance a flight is disrupted (arrival 15+ minutes late, cancelled or
diverted, the US DOT "not on time" definition) at five points before departure.
Trained on the free US DOT / BTS Reporting Carrier On-Time Performance files,
October 2025 to August 2026, and tested on September 2026, a month it never saw
(570,266 flights, 23.8% disrupted). v0.4 adds airport weather: the latest
weather report at both airports, and the airport forecast (TAF) for the
scheduled departure and arrival times. v0.5 adds the same plane's earlier
flights today: how late the most recent one that has already left departed,
and whether an earlier one was cancelled (30 minutes to 6 hours out; the
day-out model is unchanged from v0.4). v0.6 adds how flights arriving at both
airports have done today so far and in the last hour (same windows).

`riskScorer.ts` now uses the tree models (see "Wiring" below). Its callers
in the monitors (monitor, agency rescore) have been switched off on main since
2026-08-06 for the webhook migration, so today the change shows wherever
`scoreFlightRisk` is still called directly. `TRAVNR_TRAINED_MODEL=off` goes
back to the rule-based score alone.

## Wiring

`trainedModel/liveTrainedScore.ts` loads the five tree models once
(`TRAVNR_MODEL_FAMILY=logreg` for the logistic ones, `TRAVNR_MODEL_DIR` to
move them), picks the one for the time left, and builds its inputs from:
- the flight and its last 14 days (the `historicalOtpCache` the scorer is given);
- the current weather report and the forecast at departure and arrival times, as the scorer already fetches them;
- within a day of departure, the live airport boards (`airportBoard.ts`) and the plane lookup by registration (`aircraftDay.ts`), which gives both the plane's earlier flights today and the flight right before this one (landed, in the air, late or cancelled, and the scheduled turn).

The score is then the model's chance of disruption in percent, plus the
FAA ground stop and ground delay points (the model has no FAA history),
capped at 100. Tiers: red at 60%+ (disruption more likely than not), amber
at 40%+; a cancelled flight stays red at 75+. `signals` adds `scoreSource`,
`trainedProbability`, `trainedModelVersion`, `trainedHorizonHours`,
`trainedLiveInputs`, and `ruleScore` / `ruleTier` for comparison. Missing
live inputs (no key, no registration yet, a failed call) are left empty and
the model scores on the rest; if the model files can't be read, the
rule-based score is used.

Tiers on September 2026 flights (`tier_check.py`; the rule-based score as in
the table above, without FAA points). Share of flights, then share of those
really disrupted:

| When | Red now | Red, model | Amber now | Amber, model | Green now | Green, model |
|---|---|---|---|---|---|---|
| A day out | 0% | 1.1%, 69% | 10.3%, 40% | 9.8%, 50% | 89.7%, 22% | 89.1%, 20% |
| 6 hours | 0.0%, 69% | 4.2%, 73% | 13.1%, 43% | 8.9%, 50% | 86.9%, 21% | 86.8%, 19% |
| 2 hours | 0.6%, 85% | 9.8%, 83% | 15.3%, 52% | 7.1%, 50% | 84.1%, 18% | 83.1%, 15% |
| 1 hour | 0.8%, 89% | 10.7%, 86% | 16.7%, 55% | 6.8%, 50% | 82.5%, 17% | 82.5%, 14% |
| 30 minutes | 0.8%, 89% | 12.3%, 86% | 16.5%, 57% | 6.1%, 49% | 82.8%, 17% | 81.7%, 13% |

About as many flights are flagged as now, but most flagged flights move to
red, and green flights are disrupted less often. The models are calibrated:
of flights given 80%+, 93% were disrupted 2 hours out.

To try one real flight with the live services (about 7 AeroDataBox calls),
from the repo root where `AERODATABOX_API_KEY` is set:

    npx tsx ml/disruption-model/try_live.ts AA100 JFK LAX 2026-12-13 08:00

## Results on September 2026

"Hit rate": of the 10% of flights each method rates riskiest, the share that were really disrupted.
The rule-based score is `riskScorer.ts` reproduced point for point at that
horizon's weights, now including its weather points from the historical
weather report; its FAA points are 0 because the historical files have no FAA data.

| When | Rule-based score | Tree model (default) | Logistic model | Tree, v0.5 | Tree, v0.4 | AUC rule / tree |
|---|---|---|---|---|---|---|
| A day or more out | 39.6% | 52.9% | 50.0% | 52.9% | 52.9% | 0.642 / 0.714 |
| 6 hours out | 43.7% | 61.7% | 58.4% | 61.3% | 60.2% | 0.667 / 0.739 |
| 2 hours out | 62.8% | 82.7% | 80.0% | 82.3% | 81.4% | 0.708 / 0.812 |
| 1 hour out | 71.5% | 87.1% | 84.3% | 86.6% | 86.1% | 0.730 / 0.831 |
| 30 minutes out | 72.9% | 90.3% | 87.4% | 89.8% | 89.2% | 0.737 / 0.845 |

Larger tree models were tried at 6 hours (up to 1,500 trees of 127 leaves,
chosen on held-back training flights): at most 0.2 points better, for model
files 4 to 8 times larger, so the size is unchanged.

The forecast is what helps far out: with only the current weather report, the
tree model scored 58.9% at 6 hours and 50.6% a day out.

One finding about the current scorer: a day or more out, adding its weather
points from the current report makes it worse (hit rate 44.6% without weather,
39.6% with), because today's weather says little about tomorrow's flight. Its
weather points should apply only close to departure, or come from the forecast.

## Inputs
- Carrier, origin, destination, route and flight number: smoothed historical disruption rates
- The flight number's last 14 days (what `historicalOtp.ts` already fetches)
- Departure hour, day of week, month, distance
- Inside 24 hours, once known: the inbound plane's state (landed and how late,
  left and how late, not left yet and how late so far, or cancelled) and the
  turn slack left after that delay
- Same-day disruption at origin and destination (share of departures scheduled
  15+ minutes before now that left 15+ late or were cancelled), today so far and
  in the last hour, and for this airline at the origin today
- Weather now at both airports (`originWeather`, `destinationWeather`): flight
  category, thunderstorm, freezing, strong wind, decoded the way
  `weatherSignal.ts` already decodes the live report
- Airport forecast (`originForecast`, `destinationForecast`): the latest TAF
  issued before now, read at the scheduled departure (origin) and arrival
  (destination) time: prevailing category and flags, plus whether a TEMPO or
  PROB group covering that time forecasts thunderstorms or IFR
- Arrivals at both airports (`originArrivalsToday`, `originArrivalsLastHour`,
  `destinationArrivalsToday`, `destinationArrivalsLastHour`, models up to 6
  hours out): flights scheduled to arrive 15+ minutes before now (destination
  in its own local time), today so far and in the last 60 minutes of that, and
  how many arrived 15+ minutes late, were cancelled or diverted
- The same plane's earlier flights today (`aircraftEarlier`, models up to 6
  hours out): the departure delay of the most recent earlier flight that has
  already left, up to six flights back along an unbroken chain (each flight
  landed where the next leaves from), and whether an earlier flight today was
  cancelled once its departure time had passed

## Leak guard
BTS tail numbers record the plane that actually flew, after swaps. Features from
the tail sequence itself (has an earlier leg, turn time, leg of the day) leak the
outcome: a 24-hour test where nothing live is known scored 57% before the fix.
They were removed; the 24-hour test now matches the static model exactly.

v0.5 checked its plane-history inputs the same way, on two months at 6 hours
(riskiest-10% hit rate, logistic model): without plane history 57.7%; with the
delay, cancellation and how many flights back 59.2%; the same with the delays
set to zero 58.3%; and a fake version that marks earlier flights as left from
the schedule alone, with no real outcomes, 58.0%. So "how many flights back"
partly reflects the recorded plane sequence, not what was known at the time.
It is off by default (`TRAVNR_CHAIN_LAGS=1` turns it on); the shipped models use
only the delay and the cancellation (58.5% in the same test). With it on, the
full-year tree model scored 91.3 / 88.3 / 83.7 / 62.1% at 30 min / 1 / 2 / 6
hours, but part of that would not hold up live.

## Files
- `server/lib/disruption/trainedModel/trainedRiskModel.ts`: dependency-free scorer for both model kinds (`predictDisruptionProbability`, `pickModel`, `modelRiskPoints`)
- `server/lib/disruption/trainedModel/models/gbm-*.json`: tree models (scikit-learn gradient boosting, exported as plain arrays), about 3 MB each
- `server/lib/disruption/trainedModel/models/logreg/*.json`: smaller logistic models, a little less accurate
- `ml/disruption-model/train_model.py`: v0.1 a-day-or-more-out logistic model (kept for reference; its model file is replaced by `logreg/24h.json`)
- `ml/disruption-model/weather_fetch.py`, `taf_fetch.py`: download past weather reports and forecasts from the Iowa State Mesonet archive
- `ml/disruption-model/train_horizon.py`, `train_horizon_v3.py`: horizon models
- `ml/disruption-model/check_parity.ts`: TypeScript vs Python check for every shipped model
- `server/lib/disruption/trainedModel/forecastSignal.ts`: live airport forecast reader (`fetchAirportTaf`, `parseTaf`, `forecastAt`), which turns a TAF into the model's `originForecast` / `destinationForecast` input the same way the training data was built
- `server/lib/disruption/trainedModel/airportBoard.ts`: live airport board reader (`liveBoardInputs`). Reads AeroDataBox's airport board (arrivals and departures in one call, two half-day calls per airport) at origin and destination and fills `originArrivalsToday`, `originArrivalsLastHour`, `destinationArrivalsToday`, `destinationArrivalsLastHour`, `originToday`, `originLastHour`, `destinationToday`, `destinationLastHour` and `carrierAtOriginToday`, counted the way the trainers count them
- `server/lib/disruption/trainedModel/aircraftDay.ts`: the plane's earlier flights today and the flight right before (`livePlaneInputs`). Looks the plane up by registration on AeroDataBox (one call per plane and day, cached) and builds `aircraftEarlier` the way `add_chain` does and `inbound` the way `add_dynamic` / `add_landed` do
- `ml/disruption-model/plane_fixture.py`, `check_plane.ts`: replay BTS planes through it and compare with the trainer (499 of 500 for the earlier flights, 500 of 500 for the flight before)
- `server/lib/disruption/trainedModel/liveTrainedScore.ts`: loads the models and scores one flight with live inputs, for `riskScorer.ts`
- `ml/disruption-model/tier_check.py`: tiers of the model and the rule-based score on a past month
- `ml/disruption-model/try_live.ts`: scores one real flight end to end with the live services
- `ml/disruption-model/retrain.py`, `compare_models.py`: monthly retrain, replacing a shipped model only when the new one does better on the newest month
- `ml/disruption-model/export_tracked.ts`, `tracked.py`, `server/lib/disruption/trainedModel/trackedOutcome.ts`: travnr's own scored flights as training rows
- `ml/disruption-model/board_fixture.py`, `check_board.ts`: replay a BTS month through the board reader and compare every count with the trainer's
- `server/lib/disruption/trainedModel/airportIcao.ts`: airport code to weather station code for all 361 airports in the training data
- `ml/disruption-model/check_forecast.ts`: checks the reader against 3,000 past forecasts decoded by the archive (`parity/forecast-cases.json`, weighted toward bad weather)
- `ml/disruption-model/report-*.md`: full results per window

Load one family (tree or logistic) and let `pickModel` choose by hours left.

## Retrain
Once a month, after BTS publishes a new month (usually 2 to 3 months after it ends):

    pip install numpy pandas scikit-learn
    python3 -I ml/disruption-model/retrain.py --bts-dir BTS_DIR --wx-dir WX_DIR --work WORK_DIR

`retrain.py` downloads any missing month of the last 12, adds the new days of
weather reports and forecasts to WX_DIR, trains every window with the newest
month held out for testing, scores that month with the shipped model and the
new one (`compare_models.py`), and replaces a shipped file only when the new
model has a higher hit rate in the riskiest 10% and an AUC no more than 0.002
lower. It keeps the old files, runs `check_parity.ts` (and puts the old files
back if it fails) and writes `retrain-report-YYYY-MM.md` in WORK_DIR. Replaced
models get `-rYYYY-MM` (data through that month) added to their version. It
never commits. `--dry-run` does everything but replace files. About two hours
and 12 GB of memory.

### Learning from travnr's own flights
Every score now keeps the model's exact input in `signals.trainedInput`, so a
saved score can become a training row whose inputs come from the live feeds,
the way the model sees them in use. On Replit:

    npx tsx ml/disruption-model/export_tracked.ts tracked.jsonl --count-only   # how many there are
    npx tsx ml/disruption-model/export_tracked.ts tracked.jsonl                # one AeroDataBox call per flight, up to --max-lookups 300

It reads non-test agency flights from `risk_score_history` that departed at
least two days ago, looks up once how each ended (`trackedOutcome.ts`: arrived
15+ minutes late by gate time, cancelled or diverted, the training label; the
`resolvedDelayMinutes` the monitor saves is the departure delay, so it isn't
used) and writes flight details only, no traveler or agency data. Then:

    python3 -I ml/disruption-model/retrain.py ... --tracked tracked.jsonl

Each window gets the tracked scores made in its own range of hours left (one
per flight, the one closest to the window), weighted 5 times a government row
(`TRAVNR_TRACKED_WEIGHT`). Tracked flights from the test month are held out
and scored for both models; once there are 1,000 or more, a new model that
does more than 0.005 AUC worse on them is not swapped in. `tracked.py` turns an
input into the trainer's columns exactly as the TypeScript scorer does (all
parity rows of every shipped model, and 6,000 past flights, match).
`make_tracked_sample.py` builds test files of this kind from BTS flights.

### Flight tracking (TRAVNR_TRACKING=on)
Adding agency flights, scoring them and saving scores were switched off on
August 6, 2026 for the move to webhooks. `server/lib/disruption/tracker.ts`
brings back the scoring part, and only when `TRAVNR_TRACKING=on`:

- Agencies can add flights again (`POST /api/agency/flights`); a new flight
  gets a first score for the dashboard.
- Every 5 minutes it scores each active flight once as it enters each model
  window, just after 24, 6, 2, 1 and 0.5 hours before departure
  (`trackSchedule.ts`). A flight without a departure time is looked up first to
  learn it (local scheduled time), since a score that assumed noon would be
  filed under the wrong window.
- Every score is saved to `risk_score_history` with all its signals, the
  model's input (`trainedInput`) and the window included, and the flight's
  current score goes to `monitored_flights` for the dashboard.
- Every 6 hours, flights that left in the last three days get their outcome
  saved as the v1 job saved it.
- It sends no emails and searches no alternatives; the v1 monitor and its
  traveler alerts stay off.
- The server's database login (`DATABASE_RUNTIME_URL`, the least-privilege
  one) was set up without `risk_score_history` and `monitored_flights`, so
  saving scores, and carrier health, fail with "permission denied". Tracking
  checks this when it starts and stays off with a message if anything is
  missing. `npx tsx ml/disruption-model/grant_tracking_access.ts` shows what
  is missing; add `--apply` to grant exactly that (read and add scores; read,
  add and update monitored flights; add flight travelers) with the owner login
  in `DATABASE_URL`. Replit's workspace and published app use separate
  databases, so run it for each one that tracks.

- Replit's "Start application" workflow and the published app run the
  callback-only server (`server/phase2gCallbackOnly.ts`), which never loads
  `server/index.ts`, its routes or the tracker, so `TRAVNR_TRACKING=on` does
  nothing there. `ml/disruption-model/run_tracking.ts` runs just the tracker
  beside it (no web server, port or boot migrations):
  `TRAVNR_TRACKING=on npx tsx ml/disruption-model/run_tracking.ts --once` for
  one check, or without `--once` to keep going every 5 minutes. It scores
  flights already in `monitored_flights`; adding flights through the app needs
  the full app server, which the callback-only setup doesn't run. The
  published build is pinned to a reviewed commit and refuses changed server
  code, so tracking there needs a change to that setup.

- `ml/disruption-model/track_flight.ts` adds a flight to track from the Shell,
  without the agency screen: `add AA1 JFK LAX 2026-12-15 09:00 --agency 1`
  shows the row and `--apply` adds it (time is local at the origin and can be
  left out; `--test` keeps it out of retraining); `list` shows tracked flights
  with their last score and how many scores were saved; `remove ID --apply`
  stops tracking one (sets it archived, keeps its scores). Flight details only.

- `HISTORICAL_OTP_DEBUG=1` prints each flight the recent-history lookup used
  (status, scheduled, revised and takeoff times), at no extra AeroDataBox cost.

### Live tracking for agencies
With `TRAVNR_TRACKING=on`, the full app (`server/index.ts`) lets agencies add
flights again: search by flight number (one AeroDataBox call, 3 units,
counted under the day's cap; search by route stays off), pick the flight,
and it is scored at once and then 24, 6, 2, 1 and 0.5 hours before departure.
Scores show on the dashboard; no traveler or agency emails are sent. The
tracker runs on a 5-minute timer inside the server, so it needs a server that
stays on (a Reserved VM deployment); an autoscale deployment sleeps when idle
and the timer stops with it.

A flight costs at most about 100 AeroDataBox units (a time lookup, five
scores of up to 18 units, the flight's recent history once, the outcome
check); flights from the same airport share airport boards. The day's cap
is `TRAVNR_TRACKING_MAX_UNITS` (default 1,000, about 10 flights a day).

To train on the published app's flights, put a login to the published
database in the workspace's `TRACKED_DATABASE_URL` secret and add
`--export-tracked` to the monthly retrain; the export only reads, in a
read-only transaction, and only non-test flights.

Before publishing the full app on a database, `check_live_db.ts` reads it
(read-only) and says whether the app's start-up database step would go
ahead or refuse, how many agency accounts and flights it holds, whether the
research data is in it, and whether the limited login has tracking's rights:
`CHECK_DATABASE_URL=... CHECK_RUNTIME_URL=... npx tsx ml/disruption-model/check_live_db.ts`
(both from Secrets; it prints host and database names only).

### Recent history (historicalOtp.ts)
The flight number's record over the 14 days before the flight, from
AeroDataBox's flight history range (`/flights/number/{n}/{from}/{to}`, 6
units). Each flight that left or was cancelled counts once; on time means not
cancelled and left under 15 minutes late (actual departure minus scheduled),
the same as the model's training. For a flight more than a day away the range
ends yesterday. If the plan refuses 14 days in one call it asks in two 7-day
pieces from then on. (It used to call `/history/recent`, which AeroDataBox
doesn't have, so it always fell back to 75%.)
- AeroDataBox units are counted per day in `aerodataboxLimiter.ts` (6 for a
  flight's recent history, 3 for anything else, as the v2 limiter counted).
  Tracking stops for the day once the server's count reaches
  `TRAVNR_TRACKING_MAX_UNITS` (default 1,000); the nearest departures go
  first. A flight costs at most about 90 units: five scores of up to 18 (status
  3, plane 3, airport boards up to 12, shared between flights at the same
  airports), its recent history 6 once, and its outcome 3; the export's lookup
  adds 3 more.

The same steps by hand:

    # download monthly zips from TranStats (curl needs --http1.1 --tlsv1.2) into BTS_DIR
    python3 -I ml/disruption-model/weather_fetch.py --bts BTS_DIR --out WX_DIR --start YYYY-MM-DD --end YYYY-MM-DD --pause 6
    python3 -I ml/disruption-model/taf_fetch.py --wx WX_DIR --start YYYY-MM-DD --end YYYY-MM-DD --pause 6
    for h in 0.5 1 2 6; do
      TRAVNR_ARRIVALS=1 TRAVNR_CHAIN=1 TRAVNR_WEATHER=WX_DIR TRAVNR_TAF=1 TRAVNR_LANDED=1 TRAVNR_EXPORT_GBM=1 python3 -I ml/disruption-model/train_horizon_v3.py \
        --data BTS_DIR/*.zip --out run_$h --horizon-hours $h --test-month YYYY-MM --max-fit-rows 1500000
    done
    # a day out: same command without TRAVNR_ARRIVALS=1 TRAVNR_CHAIN=1 (nothing of the day has happened yet)
    node --experimental-strip-types ml/disruption-model/check_parity.ts
    node --experimental-strip-types ml/disruption-model/check_forecast.ts
Peak memory is about 12 GB for a full year. The weather archive limits request
speed, so the two downloads take about an hour each for all airports.

## Known limits
- BTS files key flights by operating airline; regional flights sold under a mainline number fall back to route and airport averages.
- Live use needs the inbound plane's status and today's departures and arrivals at both airports, which `airportBoard.ts` and `aircraftDay.ts` read from AeroDataBox (needs `AERODATABOX_API_KEY`). Both match the training definitions when replayed on past flights, but neither has been tried against the live service yet (`try_live.ts` does that).
- Distance isn't passed live yet (the model uses the median); it matters little next to the other inputs.
- `aircraftEarlier` and `inbound` come from `aircraftDay.ts`, which needs the plane's registration (flight status `tailNumber`). Airlines may not assign the plane until close to departure; until then both stay empty. Note that flight status `inboundDelayMinutes` is the flight's own arrival delay, not the previous flight's.
- The same-day counts treat a cancellation as known once the flight is past its scheduled time; airlines sometimes cancel later than that.
- Swaps made after the scoring moment can still differ from the recorded plane.
- Live weather inputs: `weatherSignal.ts` used to know only 31 airports, so most US airports came back UNKNOWN live. It now falls back to `airportIcao.ts`, which lists every airport in the training data (still no guessing for airports outside it). - `riskScorer.ts` now takes its weather points from the airport forecast for the flight's time (destination at arrival when `arrivalTime` is passed, otherwise at departure). Without a forecast covering that time it uses the current report only within 4 hours of departure, else no weather points. `signals.originWeatherSource` / `destinationWeatherSource` say which. On September 2026 flights, riskiest-10% hit rate (no weather / current report / forecast): 30 min 72.7 / 72.9 / 73.0, 1 h 71.3 / 71.5 / 71.8, 2 h 62.9 / 62.8 / 63.0, 6 h 43.6 / 43.7 / 44.5, a day out 44.6 / 39.6 / 44.3.
- `riskScorer.ts` now reads a bare departure time like "14:30" as local time at the origin airport (`trainedModel/airportTimeZones.ts`, all 361 training airports), and takes time-of-day points from the local hour even when it gets a UTC timestamp. Before, a bare time was read as UTC, which put hours to departure 4 to 10 hours off and could pick the wrong horizon. Airports outside the table still fall back to UTC.
- The forecast reader matches the archive's decoding on 99.8% of the test forecasts. The few misses are archive quirks (it sometimes takes wind-shear wind as surface wind). Wind shear groups are ignored.
- `fetchAirportTaf` has only been tested with recorded forecasts, not against aviationweather.gov itself. Check one live call when it is wired in.
- A few airports have no weather station or no forecast in the archive (PBI forecasts, PPG, SPN and a few small fields); for those the inputs are UNKNOWN, as they would be live.
- Retrain monthly.
