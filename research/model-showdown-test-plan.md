# Travnr model test plan (written before any scoring)

Written 2026-12-20, 07:40 UTC, before any model was run on the test month. Nothing below changes after scoring starts. Any later change gets its own dated note and the original stays.

## 1. What "99% accurate" can and can't mean

- On October-type traffic about 20 to 24% of US flights arrive 15+ minutes late, cancel or divert, and about 1 to 2% cancel.
- Plain accuracy rewards saying "fine" every time: "never cancels" is about 98.5% accurate, "never disrupted" about 77%. So plain accuracy is reported only next to that do-nothing baseline, never as the headline.
- Published work with honest, forecast-time inputs reports delayed-class precision around 0.6 to 0.7 with recall 0.4 to 0.5 (e.g. arXiv 2601.00875, 36 h ahead) or AUC near 0.7 a day out. Papers that report 90%+ accuracy usually use inputs known only after departure (actual weather, departure delay), which is leakage.
- What can honestly reach 99%: precision on a narrow slice. For example "flights rated 95%+ two hours out were disrupted 99% of the time". We report how big that slice is (share of all flights and share of all disruptions caught). A 99% slice that covers 0.1% of flights is reported as exactly that.

## 2. Outcomes (labels)

- Primary: disrupted = arrived 15+ minutes late, cancelled, or diverted (US DOT "not on time"). This is the label Murtada's model was built for.
- Secondary A: cancelled only.
- Secondary B: material = cancelled, or departed 60+ minutes late (Hamza's material target).
- Every model is scored on all three. No model is retrained on a label it wasn't built for in the head-to-head; that comes only in the combined model.

## 3. Data and the blind setup

- Source: official BTS Reporting Carrier On-Time Performance monthly files; past airport weather reports (METAR) and forecasts (TAF) from the Iowa State Mesonet archive. Both are what the two models were built on.
- Training window for both models: October 2025 to September 2026 (same months for both).
- Test month: October 2026, all flights (about 623,000). No published month is unseen by both models as shipped (Hamza's shipped models include October), so both are retrained from their own code on data ending September 30. Their shipped weights are not used for the head-to-head.
- Prediction times: 24 hours, 6 hours and 2 hours before scheduled departure.
- As-of rule: an input may use only flights whose outcome was knowable 15 minutes before the prediction time, weather reports issued before it, and forecasts issued before it.
- Blinding: the scoring step reads a copy of October with every outcome column removed (ArrDelay, DepDelay, Cancelled, Diverted, actual times, taxi, cause columns) except where an as-of input needs an earlier flight's outcome, which is computed from a time-filtered view. Scores are written and hashed (SHA-256) before the outcome file is joined.
- Leak checks before trusting any score:
  1. Day-out check: 24 hours before departure no same-day facts exist, so a model's 24 h score must be close to its schedule-only score. A big gap means it reads the future.
  2. Tail-chain guard: no feature from the recorded tail sequence itself (leg number, has-earlier-leg, turn time from the actual plane) unless it would be known from the schedule.
  3. Weather guard: METAR and TAF times compared with the as-of time for a sample of 1,000 rows.
  4. Murtada's TRAVNR_CHAIN_LAGS stays off (his own README flags it).

## 3b. Live-only rule (Karim, Dec 20): every input and when it would be known

At each prediction time T (24 h, 6 h, 2 h before scheduled departure), an input is allowed only if a live system could have had it at T.

| Input | Used by | Known live at T? | Test treatment |
|---|---|---|---|
| Carrier, airports, route, flight number, hour, day, month, distance | both | yes (schedule) | allowed |
| Historical rates by carrier, airport, route, flight number | both | yes, from training months only | fit on Oct 2025 to Sep 2026 only |
| Flight number's last 14 days | Murtada | yes, earlier days only | allowed, excludes the flight's own day |
| Airport and airline departures so far today, last hour | Murtada | yes, via airport boards | only flights scheduled 15+ min before T |
| Arrivals at both airports today, last hour | Murtada | yes, via airport boards | only arrivals scheduled 15+ min before T |
| Latest weather report (METAR) at both airports | Murtada | yes | only reports timed before T |
| Airport forecast (TAF) read at departure and arrival time | Murtada | yes | only forecasts issued before T (checked on a 1,000 row sample) |
| The plane's earlier flights today and the inbound flight | Murtada | partly: live feeds show the plane assigned at T, which can change later | BTS records the plane that really flew, after swaps. Scored two ways: with these inputs, and with them removed. Both numbers reported |
| Earlier flight's delay or cancellation | Murtada | only once it has left, or its departure time has passed | only if that happened before T |
| Delay causes, actual times, taxi times, final arrival, diversion | none | no | never an input; outcomes only |
| BTS schedule fields | both | mostly; BTS shows the final schedule, which can differ slightly from the one published a day earlier | allowed, noted as a small gap |
| FAA ground stops and delay programs | neither yet | yes, live | candidate for the combined model if the FAA advisory archive is reachable |

## 4. Metrics (decided now)

For each model, horizon and label, on identical flights:
- Top-10% hit rate (precision when the riskiest 10% are flagged) and recall at that same 10% (share of all disruptions caught). Primary metric.
- ROC AUC and average precision.
- Brier score and Brier skill against a constant training-rate baseline (calibration of the percentages).
- Calibration table by score band; expected calibration error.
- High-confidence slice: precision and coverage at scores 80%+, 90%+, 95%+.
- Plain accuracy at a 50% cut, shown with the do-nothing accuracy next to it.
- 95% intervals by bootstrap over days (flights on one day are not independent).

## 5. How a winner is decided

- Per horizon, the stronger model is the one with the higher top-10% hit rate on the primary label, where the day-bootstrap 95% interval of the difference excludes zero. If it doesn't, the result is called a tie.
- Brier skill below zero means the percentages are worse than a constant and is reported as such.

## 6. Combined model acceptance

The combined model is trained on the same October 2025 to September 2026 window and tested once on October 2026. It is called better only if, at every horizon, it beats both models on top-10% hit rate (interval excludes zero) and is no worse on Brier. If it fails, we report that and keep both originals as they are.

Because October is used for the head-to-head and again for the combined model, the combined model's October score is development evidence. A fresh check comes when BTS publishes November 2026 (about mid January 2027); the combined model gets frozen now and scored on November then without changes.

## 7. What this test can't show

- It replays history from BTS records, not live feeds. Live, the inbound-plane and airport-board inputs come from a paid feed (AeroDataBox) that may differ.
- Tail numbers in BTS are the plane that actually flew, after swaps.
- No live overnight check: no free flight-status source is reachable, and December outcomes aren't published until about February 2027.
