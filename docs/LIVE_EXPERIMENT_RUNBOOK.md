# Eight-day live shadow experiment: runbook and switch-on checklist

**Verified outcome readback:** `--report` now rebuilds from the captured immutable score chain and exactly matched grade receipts rather than trusting a cached summary. Missing/mismatched state binding withholds pooled model metrics; pending and censored frozen outcomes remain in the denominator. No provider calls or writes. If a concurrent cycle changes the chain or grade pointer, retry after that cycle. [Actual implementation map and limitations](../reports/PILOT_V31_SOURCE_MAP_AND_VERIFIED_EXPERIMENT_REPORT_2026_12_26.md).

**V3.1 handoff (2026-12-26):** [Engineering handoff and owner preflight](../reports/PILOT_V31_SHADOW_TEST_ENGINEERING_HANDOFF_2026_12_26.md). The supervisor scores the pinned V3 artifact under the V3.1 FAA policy. Never resume a different or unbound prior experiment. Do not start until exact CI and actual Replit readiness pass.

**December 26 preflight/STOP correction:** `--run` refuses the same estimated budget-cap and mandatory Object Storage backup violations reported by `--check`, including a paid workspace-shell launch (not only a deployment). It executes retention BEFORE the first paid sample and refuses startup if retention fails; after a cycle, retention or active backup failures stop further paid cycles and record the error in state. This does not independently authorize paid-provider calls, rights or customer use, and the original feed reservation ledger is still the ultimate per-call STOP. The owner must review actual RapidAPI shared-account usage and provider retention rights before switching on anything.

**Dec 26 operational integrity update:** never interpret a malformed/missing/negative/fractional ledger unit amount as zero spend. The supervisor must refuse continuation until repaired and independently accounted. `LIVE_RETENTION_DAYS` is restricted to whole 1–6; a provider-original receipt with missing, malformed or future receive timestamp cannot use filesystem mtime as its legal age, and is scheduled for immediate purge. These are software safeguards, not activation/rights grants. Paid experiment remains unrun and owner/partner permissions remain open.

Status: **research only, not customer ready.** This adds a supervisor around the existing paid feed
(`scripts/live-feed.mjs`). It changes no feed, model, lock or grading code. Every paid lock stays with
Karim and Hamza.

New files: `scripts/live-experiment.mjs`, `server/live/experiment.mjs`, `server/live/retention.mjs`,
`server/live/sample.mjs`, `server/live/experiment-report.mjs`, `tests/live-experiment.test.mjs`.

## Commands

| Command | What it does | Paid calls |
|---|---|---|
| `node scripts/live-experiment.mjs --check` | Read-only readiness report: commit, model, secrets present (yes/no only), flights, unit estimate, caps, storage, backup, retention. Exit 1 if anything blocks. | 0 |
| `node scripts/live-experiment.mjs --run` | The supervisor. Runs the experiment until it ends or a stop rule fires. | yes |
| `node scripts/live-experiment.mjs --report` | Prints experiment state, the feed's graded summary and the calibration readout. | 0 |

Run `--check` first, every time.

## The switch-on checklist

### 1. Data from AeroDataBox
Unchanged feed code (Hamza's hardened version). Per flight: airport boards (schedule, status, aircraft reg,
model), flight-number pulls (status, revised and actual times, history), aircraft lookups (age, type), inbound
aircraft chain. Every raw answer is also written to `provider-originals/receipt-*/` with its receive time.

### 2. Weather and FAA
Unchanged: NWS METAR and TAF (as-of), SPC outlooks and NWS warnings, FAA NAS status and ATCSCC advisories.
Each score records which inputs were present.

### 3. Feature availability, parity and leakage
Inputs at 24, 6 and 2 hours mirror the training builders (`server/live/inputs.mjs`), with Hamza's as-of
guards (rows first seen after the cut-off are excluded, TAF validity windows, FAA false zeros). Each frozen
score lists `missing` inputs and a coverage share. The dry run showed about 78% coverage. Inputs that stay
missing: national airline records, tail history older than the retention window, model code for some
aircraft, and log-based inputs that need 28 to 60 days of our own logs (see Retention).
Live vs training parity is checked by the existing feed tests; the experiment adds no new inputs.

### 4. Model
The intended eight-day shadow candidate is **travnr-combined-v3.1-faa-plan**: the exact pinned V3 saved weights (24/6/2 h, three heads per horizon) with conservative FAA plan quarantine. The supervisor and feed must report the same policy and artifact set; an existing unbound or differently bound experiment refuses resume. Do not delete old state or reset spend. T24 retains the V2-derived head already included in V3. V3 numerical inbound fields use the existing qualified rotation where available; predecessor-origin FAA/NWS from its historical cutoff are unknown. The original live-source receipt/feature parity is incomplete: scores remain research-only, not independently qualified live predictions. No blind-month win or commercial approval is claimed. Use the no-paid dry run and --check before Mahid considers activation.

### 5. Airports, airlines and flight count
Before this change no flights were configured: the feed scores only the booking index plus
`LIVE_WATCHLIST`. The supervisor now picks departures once every 20 hours, for the next local day:

- Airports: `LIVE_EXPERIMENT_AIRPORTS` (default `STL,ORD`).
- Flights: `LIVE_EXPERIMENT_FLIGHTS_PER_AIRPORT` per airport per day (default 10), spread over the day,
  at least 24 h 20 min ahead, not cancelled, only airlines and routes the model supports.
- The pick goes to `experiment/watchlist.json` (mode 600) in the feed's own watchlist format. No traveler data.

Default: 20 flights a day, 160 over 8 days.

### 6. Units, cost and caps
- Estimate: per day = flights x 48 + airports x 52 units. Default 20 flights and 2 airports: about
  **1,064 units a day, 8,512 for 8 days**, about 17% of the Ultra plan's 50,000 units a month.
- Daily cap: the feed's own reservation ledger, `AERODATABOX_DAILY_UNIT_CAP` (default 1,200). Each call
  reserves its units, retries included, before it goes out.
- Experiment cap (new): `AERODATABOX_EXPERIMENT_UNIT_CAP` (default 10,000). The supervisor stops the
  experiment when the ledger total since the start reaches it, and skips a tick when today's spend has
  reached the daily cap.
- Units left on the plan: the code cannot see them. Read them in the RapidAPI dashboard. Other apps on the
  same key spend from the same pool.
- Cost: the existing $32 a month RapidAPI subscription plus a Replit Reserved VM.

### 7. Retention permissions (AeroDataBox terms, read Dec 26 2026)
- Terms 5.2 and 5.5: no permanent copies of Contents. Caching is allowed for the purpose, and must end no
  later than the greater of 7 days, the response's Cache-Control max-age, or the plan's period.
- Pricing page: Basic to Ultra plans allow "Standard (7 days)" caching. Only Ultra 2 and Mega allow
  caching for any duration while subscribed. Ultra 2 is not sold on RapidAPI.
- Terms 5.6: derived works (computed results that cannot rebuild a source record) are not under the
  7-day limit. Terms 5.7: no sublicensing of derived works except on Mega. Terms 10.7: delete cached
  Contents when the subscription ends.

What the supervisor does (new, `server/live/retention.mjs`), after every cycle:

- Deletes before day 7 (`LIVE_RETENTION_DAYS`, default 6): `boards/<date>/`, `planes/<date>/`,
  `provider-originals/receipt-*`, `history/*.json`, `cache/aircraft/*.json`, `cache/airports/*.json`.
- Removes delay minutes from grade rows older than the window and keeps the 0/1 outcome labels.
- Logs file names only to `retention/log-<day>.jsonl`.
- Never deletes: scores, frozen records, grade labels, grading reports, alerts, the units ledger,
  FAA and NWS caches (public government data).

Frozen scores (`scores/<day>.jsonl`) point to raw answers only by receipt id and SHA-256 hash, so the
purge leaves the score chain intact; after 6 days the hash can no longer be checked against the deleted
body, and the owner audits that read receipts report them as missing.

Open decision for Karim and Hamza: each frozen score's `input` block holds some per-flight values taken
from AeroDataBox (for example inbound delay, seats, aircraft age, distance). These sit inside the
frozen hash chain, so removing them would break chain checks. Either treat them as derived values
(they are model inputs, not records), or change the freeze to keep the inputs in a separate file
that the 7-day purge covers. The supervisor does not touch them.

Note: `PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED=YES` turns on permanent raw receipts in the feed. Under
an Ultra plan the purge above deletes them at 6 days. Keep them longer only on a plan that allows it.

### 8. Preservation
- Replit's docs: Autoscale, Static and Reserved VM deployments have no persistent file storage; files go
  on redeploy. The dry run used memory storage. Pilot's feed refuses any store other than the file store.
- New: the supervisor works on the VM disk and, with `LIVE_BACKUP=replit`, copies kept records to Replit
  Object Storage after every cycle (prefix `travnr-live-experiment/`): `scores`, `frozen`, `grades`,
  `grading`, `alerts`, `ledger`, `status`, `retention`, `experiment`, `outbox`. Raw AeroDataBox data
  is never copied. Changed local files are detected with SHA-256, not file size or mtime. Each changed object must be read back byte-for-byte after upload before the local manifest is updated (`experiment/backup-manifest.json`). An interrupted/corrupt manifest refuses backup; old size/mtime entries are re-uploaded once. With `LIVE_BACKUP=replit`, `--check` and pre-paid startup now READ every backed-up local and remote object, comparing the manifest SHA-256 and both inventories. An orphaned, missing or altered object refuses paid startup. This adds Object Storage read cost and does not certify transactional snapshot recovery or source rights.
- On start, if `scores/` and `ledger/` are both missing on disk, it restores them from the bucket first,
  so a redeploy resumes the same experiment and the same unit totals.
- `--check` reports whether the bucket answers.
- Independent outcome truth for good: BTS on-time data for December flights comes out around mid-February.
  Grading against it later needs no AeroDataBox data.

### 9. Running continuously, restarts, duplicates
- One supervisor at a time: `.pilot-experiment-supervisor.lock`.
- One feed worker at a time: the feed's own lease `.pilot-feed-exclusive.lock`. A crash leaves it behind.
  With `LIVE_CLEAR_DEAD_PID_LEASE=YES` the supervisor removes it only when its process is gone and the
  lock is at least 2 minutes old.
- The supervisor runs one feed cycle every `LIVE_EXPERIMENT_TICK_MINUTES` (default 10) and sorts the result:
  - one flight failed: carry on;
  - daily cap hit: wait for the next UTC day;
  - shared source failed (FAA, weather, board): count it, stop after `LIVE_MAX_HARD_FAILED_CYCLES`
    (default 6) in a row;
  - a lock or permission refusal: stop.
- State in `experiment/state.json` (start, end, cycles, failures) survives restarts, so the 8 days count
  from the first start. Frozen scores are keyed by flight and horizon, so a rerun does not freeze twice.
  The feed's per-day caches stop repeat calls for the same board or flight inside a cycle.

### 10. Outcomes and accuracy
- Grading (feed): actual and revised times and status from AeroDataBox final pulls. Hamza's note stands:
  these are not checked gate-out times.
- Metrics already in place (`grades/summary.json`): hit rate, recall, false reviews and missed events at the
  0.6 alert line, AUC, Brier skill, top-10% hit rate, per head and horizon.
- New (`--report`): calibration bands (predicted vs observed rate per 10% band, calibration error) and,
  per advisor level (act, watch, normal), flights, disruptions and false warnings.
- 160 flights is a first look. Treat any figure on fewer than 200 graded rows as rough.

## Replit setup (Reserved VM)

- Run command: `node scripts/live-experiment.mjs --run`
- Build command: `npm install --no-save @replit/object-storage` (only needed with `LIVE_BACKUP=replit`)
- Object Storage: create one bucket in the Repl's Object Storage tool.
- Secrets (values never in code or chat):
  - `AERODATABOX_API_KEY` (already set), `AERODATABOX_PROVIDER=rapidapi`
  - `LIVE_BACKUP=replit`, `LIVE_CLEAR_DEAD_PID_LEASE=YES`
  - optional: `LIVE_EXPERIMENT_AIRPORTS`, `LIVE_EXPERIMENT_FLIGHTS_PER_AIRPORT`,
    `AERODATABOX_DAILY_UNIT_CAP`, `AERODATABOX_EXPERIMENT_UNIT_CAP`
  - do not set `LIVE_STORE`; keep `ALERT_EMAIL_MODE` unset or `outbox`
  - `PILOT_LIVE_PAID_AUTHORIZED=YES` and `PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED=YES` only on Karim's and
    Hamza's decision
- Then run `--check` in the Shell, and deploy only when it prints `"ready": true`.

## Known risks

- The feed asks for 29 days of flight-number history. RapidAPI may cap one history call at fewer days;
  that would fail the flight. The first cycle's `status/last-cycle.json` errors show it.
- Unit costs for aircraft lookups follow AeroDataBox's tier table; the ledger records actual reservations.
- The flight picker dates by Chicago time. Fine for US hubs.

### Continuation: reservation, state and report correctness (Dec 26 UTC)
The supervisor's sampler and child feed now enforce the overall cap at each reservation under the existing local feed lease, including separately charged retry attempts. The child uses only the schedule-only sample watchlist, never the booking index. Prior ledger with missing state, corrupt or stopped/expired state refuses both check and run; state writes are atomic renames. The supervisor lock precedes backup restore and early loop exits check retention before the final backup. Calibration shares duplicate/conflict admission with the main grader and does not count unknown DOT as a negative. Pooled mixed-artifact metrics are withheld. These are offline code checks, not Replit or provider commissioning.

The existing bucket allowlist is not proof of derived-work rights for every nested field. Frozen source-derived inputs and exact grade delay values require actual rights/expiry validation before approved long-lived backup. Do not mark customer ready or begin paid collection based on offline success alone. See [detailed experiment integrity report](../reports/TRAVELPLEX_PILOT_EXPERIMENT_INTEGRITY_2026_12_26.md).

### December 26 UTC — supervisor ownership and recovered snapshot hold

An existing supervisor lock, including an empty, malformed or dead-PID record, is now a HOLD, not permission for another process to unlink it. Only its original acquisition token can release it. The owner must verify that no supervisor/feed remains active across all relevant runtimes before any manual lock recovery. Do not delete state or cost ledgers. Changing the configured experiment duration cannot extend an existing persisted window.

A restore from Object Storage is for inspection only: a durable review marker is created before downloading, a missing listed object refuses the restore, and a recovered snapshot cannot automatically enable paid work. A periodic backup cannot establish that the latest charged reservation survived a VM loss. If stored original provider records or frozen scores survive while the unit ledger is missing or reports zero spend, the next run now refuses service. A restore is also refused before contacting remote storage when local score files survive but the ledger is missing. Ledger-only state remains eligible for review because a charged flight lookup can occur before any frozen score. Owner reconciliation of actual provider spend, exact snapshot identity, and source retention rights is required before resumption. Do not remove the marker simply to bypass the hold. No remote backup rights or multi-VM lock guarantee is implied.

### December 26 UTC — prospective enrollment integrity

Enrollment now excludes conflicting visible operating identities sharing the same marketing lookup before support filtering, excludes future-received rows and invalid arrival clocks, refuses replacement of an active enrolled schedule or silent capacity truncation, and writes the watchlist atomically. An unreadable or conflicting prior enrollment stops the supervisor instead of resetting it. The calibration report treats a missing whole outcome object as unknown, not a confirmed negative. These are local evidence protections, not actual airline-source qualification or real prospective validation. The schedule-only watchlist does not itself bind an independently authenticated operating identity across separate source captures; the existing freeze/version guards remain essential.

### December 26 UTC — live aircraft rotation evidence integrity

The live registration endpoint now refuses the whole bounded response when any row cannot normalize, is non-domestic, has invalid schedule clocks, or contains an event after its receipt. Explicit registration mismatch is held. Current cached records must carry response-row qualification, registration/date scope and consistent row receipt clocks; legacy cache entries remain unqualified until their normal refresh rather than triggering an extra call. Even a consistent rotation must contain exactly one still-open target with matching arrival/departure and timezones and a receipt at least as recent as the target schedule observation. Otherwise today's and yesterday's rotation features and assigned aircraft facts stay unavailable; unrelated features remain usable. Local provider corroboration is still not independent airline authentication or authorization. No extra provider requests were made in this engineering batch.

### December 26 UTC — FAA and weather model input integrity

Same-signature FAA program updates now also compare average-delay and staffing model fields. Conflicting same-minute values hold the affected program instead of using provider order. Weather decoding refuses nonfinite or malformed visibility, invalid explicitly supplied weather fields, malformed latest forecast inventory and invalid active groups. An invalid newest eligible report does not fall back to older clear weather. Forecast groups outside the target time remain separate. These are offline safeguards, not a qualified original for a real flight or commercial readiness; no extra public or paid source calls made in this batch.

## Dec 27 2026: empty flight pick on the first deployment

What happened: the first Reserved VM run logged `picked 0 of 0 legs` at STL and ORD for Dec 28, then
waited 20 hours with an empty watchlist.

Cause: AeroDataBox airport boards leave the queried airport out of each row (`normalize.mjs` already notes this
"board-side airport omission"). The feed fills it from its airport cache; the sampler did not. Every leg therefore had
no origin country or time zone, failed the US-domestic check, and the pick was empty. Test:
`tests/live-experiment-sampler.test.mjs`.

Fix (`scripts/live-experiment.mjs`, `server/live/sample.mjs`):
- The sampler loads each sample airport through the same `cache/airports/<IATA>.json` record the feed uses
  (1 unit on a cache miss) and passes it to `legsFromBoard`.
- Destinations the board sends without a country code are looked up, busiest first, at most 30 per sample.
- Each airport logs a census line: `board STL <date>: {departures, arrivals, withSchedule, destWithCountry, airportLookups}`.
  `departures: 0` means the provider sent an empty board for that date, which is a different problem.
- An empty pick no longer counts as the day's sample: the supervisor tries again in 30 minutes, at most 6 empty tries per
  UTC day (about 8 board units per try), and samples at once when the watchlist holds no current flight.

First-start `EXPERIMENT_BACKUP_AUDIT_REFUSED: unbacked local or missing manifest file`: the run found files in its data
folder that the Object Storage manifest did not list, and refused, as designed. The restart began with an empty folder and
passed. It recurs whenever the deployment starts with leftover files under `LIVE_DATA_DIR` (default `pilot-private/live`),
for example files written there by a run in the workspace Shell that the deployment copied.

## Dec 27 2026, second fix: airport country object

After PR 1110 the census showed full boards (ORD 1,223 departures, 1,221 with a destination country) and still
`picked 0 of 0 legs`. AeroDataBox's airport endpoint (`/airports/iata/{code}`, AirportContract) gives the country as an
object, `country: {code, name}`, with no `countryCode`. Both the feed's `airport()` and the sampler read only
`countryCode`, so STL and ORD were cached as `countryVerified: false` and every leg failed the US-domestic check.

Fix: `server/live/airport-record.mjs` reads `countryCode`, `country.code` or a two-letter `country` string, and is the
one reader for the feed and the sampler. New entries go to `cache/airports/<IATA>.v2.json`. The old file stays as it was:
a verified old entry is reused, an old entry with no `countryVerified` flag stays unknown and is never re-fetched
(Hamza's rule), and an old entry marked `countryVerified: false` gets one fresh lookup (1 unit) into the `.v2` file.

When the boards send departures but the picker reads none, the supervisor logs `EXPERIMENT_SAMPLE_UNREADABLE` and makes
no more sample retries until the next UTC day, since a retry cannot fix a format problem.

## Dec 27 2026, third look: full boards, still 0 legs

After PR 1111 the run logged ORD 1,223 departures (1,221 with a destination country) and `picked 0 of 0 legs`, then
`EXPERIMENT_SAMPLE_UNREADABLE`. `legsFromBoard` itself returned nothing. An end-to-end test with a documented row and
an airport answer that carries `country: {code}` reads every row, so the remaining suspect is the sample airport's own
saved record (no verified country), for example an old `cache/airports/ORD.json` without a `countryVerified` flag, which
the feed treats as unknown and never asks again.

Changes:
- The sampler asks once more for its own sample airports when their saved record has no verified country (old file or
  `.v2`), writes the answer to the `.v2` file, and logs the answer's field names (`airport ORD answer shape: ...`).
  The feed keeps Hamza's rule: it never re-asks for an old unflagged entry.
- Each sample logs `board <IATA> <date> rows: {...}`: how many rows were read and the first rule each other row failed
  (wrong airport scope, cargo, no destination code, departure time unreadable, flight number unreadable, not
  US-domestic with the origin and destination country values seen), the sample airport's saved country, and the field
  names of the first row. Counts and field names only.
- `scripts/live-sample-probe.mjs ORD` runs the same reading once from the Shell: about 3 units, nothing kept on disk,
  refuses unless `PILOT_LIVE_PAID_AUTHORIZED=YES`.

## Dec 27 2026, cause found: lowercase country codes

The Shell probe on ORD showed the sample airport verified (`country: "US"`) and the drop counts by destination country
all in lowercase (`"jp"`, `"gb"`, `"pr"`, ...). Live board rows send `arrival.airport.countryCode` in lowercase, and
`airportInfo` in `normalize.mjs` copied it as sent, so the US-domestic check (`=== 'US'`) failed on every row. `airportInfo`
now trims and uppercases the code. Test: lowercase `"us"` board rows read end to end through `legsFromBoard`, `dropReasons`
and `pickDepartures`.

## Dec 27 2026: restore hold and restart loop after the -4 redeploy

The first start under `LIVE_OBJECT_PREFIX=travnr-live-experiment-4/` restored 7 objects and stopped with
`EXPERIMENT_RESTORE_REVIEW_REQUIRED`. Every restart after that hit `EXPERIMENT_BACKUP_AUDIT_REFUSED`, about once a second.

What the code shows:
- `--check` never writes to Object Storage. The only `put` is in `backupOnce`, and only `--run` calls it: after each
  cycle and once more when the loop ends, including on SIGTERM.
- An earlier `--run` process under the same prefix must have backed those 7 files up. For example, an instance that
  Replit started and then stopped while rolling out the deployment would do this through its final backup.
- Any start on an empty disk with a non-empty backup prefix stops for owner review (Hamza's custody rule). So a VM
  replacement during the 8 days stops the experiment until someone reviews it or starts a new run.

Changes:
- `objectStorageClient().list` keeps only names under its own prefix (`namesUnderPrefix`), even if the storage client
  ignores the prefix option.
- `--run` logs `backup prefix: "..."` at start, and `--check` reports `backup.prefix`.
- In a Replit deployment, the restore-review and backup-audit refusals now hold instead of exiting. The process logs the
  reason once, logs `EXPERIMENT_HOLD` every hour, makes no paid call, and waits for a fix and a republish. Outside a
  deployment they still exit with code 2.
- `--run` logs `backup target: {prefix, prefixFromEnv, bucketId, dataDir, dataDirFromEnv}` before any restore, and the
  restore line repeats the prefix. `--check` reports the same prefix and bucket. `prefixFromEnv: false` means the process
  did not see `LIVE_OBJECT_PREFIX` and used the default `travnr-live-experiment/`, which holds an earlier run's 7 objects.
  A held process exits on SIGTERM.

## Dec 27: live scoring parity

- Inputs live cannot know (national feed, weeks of our own log) now take saved parity-row
  medians instead of null. Before, 2 h and 6 h scores ran far high on every flight. See
  docs/LIVE_SCORING_PARITY.md.
- v3 inbound origin FAA inputs are filled live at the inbound's own cutoff.
- Frozen rows carry `unknownInputPolicy`, `defaultedInputs` and `scoreWithoutDefaults`.
- `--check` reports `inboundOriginFaa` and `unknownInputPolicy` under `model`.

## Dec 27: history request refused with HTTP 400

- AeroDataBox limits one flight-history request to 14 days on the Ultra plan (7 on Basic/Pro, 30 on Mega).
  The feed asked for 29 days in one request, got HTTP 400 for every flight, scored nothing, and bought the
  same refused request every 15 minutes until the 1,200-unit daily cap.
- The feed now asks for the same 29 days in pieces of `AERODATABOX_HISTORY_MAX_DAYS` days (default 14:
  three requests, 18 units per flight, once per flight and date). Each piece is cached on its own.
- A history request that fails is stored under `history/refused/` and not requested again the same UTC day.

## Dec 27: national feed (server/live/national.mjs)

Training read each airline's whole-network record, each plane's 30-day record and each airline's
60-day record on an aircraft model from US DOT on-time data. Live, the feed builds the same counts
from AeroDataBox boards at the 30 busiest US airports (`TOP30`).

- `LIVE_NATIONAL_FEED=on`: each day, both half-day boards of yesterday after 04:00 local (final
  outcomes) and of tomorrow (schedule) at the 30 airports: 120 board calls, about 240 units a day.
- `LIVE_NATIONAL_BACKFILL_DAYS=60`: fills past days, newest first, at most
  `LIVE_NATIONAL_BACKFILL_CALLS` board calls per cycle (default 240, about 480 units). 60 days is
  3,600 calls, about 7,200 units. Raise `AERODATABOX_DAILY_UNIT_CAP` for the backfill day.
- Daily summaries: `national/<date>.json` (per airline, per plane registration, per airline and
  aircraft model, and scheduled flights per airline). A summary counts only when all 30 airports'
  boards for that day were received after the day ended.
- Inputs: z_car_d1, z_car_d3, z_car_day_vs_typ, z_tail30_*, z_tail7_rate, z_type60_*, z_ftyp_type60.
  A window with any uncovered day stays unknown, and a strict run logs it as a gap.
- Coverage limit: flights that neither depart nor arrive at one of the 30 airports are not counted.
- Aircraft model groups use AeroDataBox's model names; training grouped by the FAA registry's
  manufacturer and model. z_model (the registry model code) stays unknown: the training list is not
  in the repository.
- Keeping 60 days needs a plan with Extended caching (api.market Ultra 2 or Mega). Declare it with
  `AERODATABOX_CACHING=extended` and set `LIVE_RETENTION_DAYS=62`. On a 7-day plan the retention
  purge removes boards and summaries after 6 days, so the 30 and 60-day inputs stay unknown.

## Dec 27: the 90-flight real-world test settings

Deployment secrets (Publishing > Adjust settings > Production app secrets), on a plan with Extended caching:

| Secret | Value |
|---|---|
| `AERODATABOX_API_KEY` | the key for the plan in use |
| `AERODATABOX_PROVIDER` | `apimarket` or `rapidapi`, whichever the key came from |
| `AERODATABOX_CACHING` | `extended` |
| `LIVE_RETENTION_DAYS` | `62` |
| `LIVE_EXPERIMENT_AIRPORTS` | `TOP30` |
| `LIVE_EXPERIMENT_FLIGHTS_PER_AIRPORT` | `3` (90 flights a day) |
| `LIVE_EXPERIMENT_DEST_SCOPE` | `top30` |
| `LIVE_NATIONAL_FEED` | `on` |
| `LIVE_NATIONAL_BACKFILL_DAYS` | `60` |
| `LIVE_SCORE_ONLY_AT_HORIZONS` | `on` |
| `AERODATABOX_DAILY_UNIT_CAP` | `13000` on the backfill day, then `6000` |
| `AERODATABOX_EXPERIMENT_UNIT_CAP` | `50000` |
| `AERODATABOX_HISTORY_MAX_DAYS` | `14` (30 on Mega) |

Expected: about 5,200 units a day (90 x 38 per flight including the inbound plane's origin board,
30 x 52 per airport, 240 national) plus about 7,200 once for the backfill: about 49,000 for 8 days,
about 160,000 a month if it runs the whole month. Set `AERODATABOX_EXPERIMENT_UNIT_CAP` to `50000`. The supervised run is strict: a flight with any
input gap is logged `incomplete:` and not scored.

## Dec 27: the FAA registry (plane facts and the aircraft-model code)

Training took the plane's seats, age, engines, maker and the aircraft-model code (`z_model`, used by
every 2 h and 6 h head) from the FAA registry. The live feed now does the same, and stops buying
AeroDataBox aircraft lookups when the registry is loaded. The 80-model list is rebuilt from public data
and checked against the 40 saved training rows every time the registry loads
(`models/combined/aircraft-model/README.md`).

1. In the Repl Shell, try the free FAA download and the check:
```
node scripts/build-aircraft-model-list.mjs --download
```
2. If it prints `FAA registry download refused`, download https://registry.faa.gov/database/ReleasableAircraft.zip
   in a browser, drag it into the Repl at `pilot-private/faa/ReleasableAircraft.zip`, then:
```
node scripts/build-aircraft-model-list.mjs --registry pilot-private/faa/ReleasableAircraft.zip
```
3. A `PASS` line and `wrote ... model-list.json` mean the list reproduces all 40 rows. Any other end
   leaves `z_model` unknown, and the strict run skips the 2 h and 6 h scores.
4. Deployment secret: `FAA_REGISTRY_DOWNLOAD=on` when step 1 worked, otherwise
   `FAA_REGISTRY_ZIP=pilot-private/faa/ReleasableAircraft.zip`. A registry file older than 14 days
   (`FAA_REGISTRY_MAX_AGE_DAYS`) is not used.
