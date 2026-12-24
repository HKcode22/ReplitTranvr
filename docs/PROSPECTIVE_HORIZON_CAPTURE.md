# Prospective schedule observations — minimal truthful T−24/T−6/T−90 recorder

**Owner evidence and execution correction (Dec 23 Pacific):** Replit checkout b2b19af118c57ea5722096c98aaca95ee538397b is 167 commits behind the then-remote 2287db1a93f09e6f6513fccc073b81d95bf8e754 (no divergence in GitHub comparison). Owner read-only audit returned NO_LOCAL_OBSERVATIONS, 0 manual schedules, independently verified receipts, outcomes and forecasts. The weather audit previously failed because required manifest/original-directory arguments were omitted; shell set -e stopped before TIERS. New zero-argument weather audit uses only the canonical ignored local NOAA bundle, or explicitly reports NO_LOCAL_NOAA_EVIDENCE without network or a positive readiness claim. Explicit paths still require verified original bytes. Existing NOAA receipt CI now acquires real public originals and audits them without invented flight records; internal regression tests remain. Actual flight-linked source receipts and customer readiness remain open. Do not redo completed research or create fictional deliverables. Before any live/paid/customer action verify scope and rights. Next: fast-forward pilot safely, capture a new bounded real NOAA bundle in a private timestamped directory, audit its exact paths, obtain authorized original operating-flight schedule and status before cutoff, then freeze candidate and observe real outcomes. No PNR or traveler data in CI. No new paid provider or UV022 resources.

## Why this exists
BTS contains final schedules/outcomes and final tails, not historical as-of schedule receipts. This isolated component makes a small, truly prospective capture of the **local operator's entered schedule** using the current UTC system clock. It does NOT claim the input came from a trusted airline/Travelport status feed and cannot independently prove T-minus prediction quality.

## Execution
    npm run shadow:example
Creates one **fictional** ZZ 9999 STL–BOS six-hour-forward observation at actual current time. No provider request, user record, model inference or live warning. Writes one ignored private JSONL line to pilot-private/prospective-observations.jsonl, with fsync.

To capture an **authorized, anonymous and explicit** schedule manually, write a private JSON file (never commit it):
    {"schema":"travnr-pilot-schedule-capture-v1","sourceKind":"MANUAL_OPERATOR_ENTRY","flight":{"operatingCarrier":"AA","flightNumber":"1234","origin":"STL","dest":"BOS","scheduledDepartureUtc":"2026-12-21T12:15:00Z"}}

Then run:
    npm run shadow:capture -- /path/to/local-authorized-schedule.json

Operator must supply source rights and genuine operating identity and UTC departure externally. The script cannot infer UTC from IATA airport code, ambiguous local departure clocks, canceled/diverted state, or booking email. It **rejects** passenger names, PNRs, tail numbers, extra source clocks and arbitrary fields, and limits inputs to 31 days ahead.

## Capture-window science
Captures `observedAtUtc` directly from system time, computes actual lead minutes and records three independently nominated windows with a predeclared ±15-minute tolerance around 24 hours, 6 hours and 90 minutes. Any match is `horizonWindowCandidates` only, while `qualifiedTMinusForecast=false`, `sourceReceiptProven=false`, `sourceIssueProven=false`, `labelAvailable=false` and `modelInferencePerformed=false` remain mandatory. Even a perfect match is not proof of the schedule's original version or when a trusted provider published it. Do not backfill with a caller-supplied earlier timestamp.

The local journal is ignored by Git, restrictively created and fsynced. It contains schedule information which may still be sensitive and is not safe to publish or share without rights. Retention and off-host durability remain open. No scheduler, external worker, API, DB or paid provider is introduced.

## Next actual source qualification
Add independently received schedule/status or weather receipts only when time-of-issuance, actual receipt UTC, original payload checksum, source licence, operating identity and validity window are established. Use the existing `server/ml/temporal-evidence.mjs` fail-closed proof before allowing any field into a genuine horizon model. Independently frozen model cutoffs and POST outcomes remain separate dependencies. Tail-chain final BTS assignment is prohibited as an as-of input.

## Actually implemented bounded data QA
The local-only read-only npm run shadow:audit examines pilot-private/prospective-observations.jsonl, recomputes lead-time and candidate windows from recorded UTC + flight schedule, checks exact allowed schema, detects duplicate exact entries and refuses any row incorrectly claiming genuine source receipts, live model inference or qualified T-minus forecasts. Missing file reports NO_LOCAL_OBSERVATIONS (not proof of 0 flight disruptions). Raw journal stays out of Git and outside public website. Actual CI 50466784370 passed.

## Writer admission and noninflated evidence denominators (December 19)
The exported JSONL writer now applies the **same canonical fail-closed envelope validation as the independent auditor before opening a file**. Forged source/qualification flags, altered UTC-derived lead time, extra personal fields and inconsistent windows cannot be appended even by a direct library caller. The audit continues to report raw window-candidate rows, but additionally reports `uniqueManualScheduleKeys` and per-horizon `manualCandidateScheduleKeys`, deduplicating repeated manual entries for the identical carrier/flight/origin/destination/scheduled-UTC schedule. Synthetic examples do not enter those manual denominators. These are distinct **entered schedules**, not independently authenticated flown legs, forecast coverage, outcomes, customer accuracy or verified source receipts. No live source, scheduler, database or deployment is enabled.

A further privacy guard rejects appending to an existing world/group-readable journal or any non-regular file; `O_CREAT` permissions alone protect only newly created files. The envelope schema must match exactly. Existing permissive files are **not** silently chmod'd or overwritten; an operator must inspect and secure the file before retrying.

## JSON field-order identity safeguard (2026-12-19)

Manual schedule identity now derives from the validated carrier, flight number, origin, destination and scheduled UTC departure in a fixed order. Two correctly formatted JSON records with identical fields but different object-key order are the **same entered schedule** and cannot inflate `uniqueManualScheduleKeys`, per-horizon coverage or the exact-duplicate diagnostic. Raw candidate-row counts still report actual journal lines. A changed scheduled UTC departure remains a different entered schedule. This is an offline, synthetic-tested deduplication fix; it does **not** certify any airline-issued source, authenticated operating leg, flight outcome or T-minus prediction.

## Weather observation as-of contract (December 19 Pacific)
The existing `server/ml/temporal-evidence.mjs` now recognizes `airport_observation` as a **bounded provenance-validation input**, not a new provider connector. It rejects wrong ICAO station, invalid event clocks, observations after source issuance, observations older than three hours at the *prediction issue time*, receipt after cutoff, excess/unknown fields, or out-of-range temperature, wind and visibility. Dewpoint/gust are nullable without being imputed as zero. The existing TAF, flight-status and tail-chain checks remain independent.

**Trust boundary:** a caller can supply a syntactically valid SHA and timestamps; this function does not independently authenticate the original provider receipt or prove source rights. It explicitly reports `independentPayloadAuthenticationVerifiedByThisFunction:false` and `licensingRightsVerifiedByThisFunction:false` even when structure is eligible. A qualified production model additionally needs independently collected provenance, rights, bounded retention, permitted model feature mapping, actual operating identity and prospective evaluation. No source acquisition, paid API, traveler records, customer alert or model promotion was added.


## Actual retained public NOAA source originals — pilot research-only (December 2026)

The existing two-station NOAA AWC current receipt workflow now also runs `scripts/noaa_shadow_snapshot.py`, requesting **only KSTL and KBOS** TAF/METAR. It records exact actual fetch start/end UTC and preserves original raw HTTP JSON source bytes in a **14-day GitHub Actions artifact, not Git**, with independent raw-body and canonical per-row SHA-256 readback. The manifest separates true TAF `issueTime`/valid bounds from METAR `obsTime` and provider `receiptTime`; naïve/non-UTC strings, future issue clocks, wrong stations and unbounded validity are **not eligible even as clock candidates**. A fixed raw-response hash is not provider signature or model release permission.

Evidence paths: `pilot-artifacts/noaa/prospective-originals.json` and `pilot-artifacts/noaa/originals/{taf,metar}.json` in temporary CI artifacts. Run locally with `python3 scripts/noaa_shadow_snapshot.py --out pilot-artifacts/noaa/prospective-originals.json --originals-dir pilot-artifacts/noaa/originals`; verify again with `--verify-only`. No real flight is joined; source rights, independent airline schedule revisions and genuine operational T−6 scoring remain unqualified. GitHub Actions is push-triggered only by these source files (not a time scheduler), does not initiate AeroDataBox, and never changes the registered public demo model. First new source-run result pending.


### Actual NOAA first-run evidence, schema correction and minimal acquisition decision

[GitHub Actions 50580474439 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580474439), exact source SHA `21028f3d3ea42880e5cdc99169cadca9c4bbf151`: the new script fetched **two genuine NOAA METAR rows** (KSTL, KBOS), retained a 1-file raw-body original and independently verified body and row hashes. The TAF request returned HTTP error and **no TAF source was inferred**. The original METAR JSON uses `obsTime` as **integer Unix seconds**, while `receiptTime` is an explicitly UTC string. The original parser refused the integer rather than guessing; this follow-up admits only bounded documented Unix seconds for METAR `obsTime` and TAF validity epochs, forbids floats/milliseconds/booleans, and keeps their original meanings separate. Updated exactly-once original-source workflow eliminates redundant second two-call probe; the older script and unit test remain independently supported. The same CI's offline stage [50580474457](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580474457) failed due a regenerated checkpoint index with missing prior entries, not source code; the index has been rebuilt from the real Git tree. **New source CI pending, no flight-level availability claims.**


## Deterministic current NOAA source-to-anonymous-schedule join (research only)

`server/ml/noaa-shadow-join.mjs` now checks a **preexisting local manual/synthetic schedule observation** against the original-byte manifest from `scripts/noaa_shadow_snapshot.py`, using actual decision time and the existing fail-closed TAF cutoff proof. Station identity is deliberately restricted to STL/KSTL and BOS/KBOS. The join makes a clear distinction: valid *whole-TAF product validity* and sufficiently recent *METAR observation times* are **structural time candidates only**, not decoded forecast segments, authenticated source-issue/airline schedule proof, a model feature or a real customer prediction. An absent TAF or weather field is missing, never backfilled from BTS or zero-imputed. It refuses after-cutoff durable receipts, unexpected/fake source-rights flags, forged customer-ready flags and PII. The existing source CI now exercises this with an entirely fictional ZZ9999 schedule at actual current T−6 while fetching genuine bounded public NOAA data; no real traveler enters CI. Proper forecast semantics, source rights and operating flight identity still remain open.


## Completed genuine NOAA two-product/source-and-shadow evidence

[Actual CI **50580784474 PASS**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784474) on exact source SHA `2be64abb5c488c7297d9d41de0aa68ee2dd903d8` preserved original two KSTL/KBOS TAF + two METAR rows, actual readback bytes and source/receipt clocks. Both HTTP-body SHA256 hashes were recomputed from the saved [artifact 17347766141](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784474/artifacts/17347766141), not simply accepted from CI logs. [Exact original bytes/checksums/source UTC report](../reports/NOAA_2026_12_20_REAL_PROSPECTIVE_SOURCE.md). The same job proved **one issued-TAF full-product time candidate and one METAR time candidate** for a **fictional** current-clock T−6 schedule. All source, flight and scientific qualifications correctly remained false, with zero actual dynamic model features. [Node offline 50580784466 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784466). Do NOT interpret this as a genuine issued-at-six-hours flight forecast, customer readiness or a historical model lift; next true operational requirements are actual permissioned as-of schedules and real future labels.


## Owner-local, private schedule × real NOAA original source review (no live forecast)

The existing manual capture remains `npm run shadow:capture -- /path/to/approved-anonymous-schedule.json`. After the owner downloads a valid 14-day NOAA originals artifact and extracts `prospective-originals.json` and `originals/{taf,metar}.json` into a restricted local directory, execute:

```bash
npm run shadow:weather:audit -- pilot-artifacts/noaa/prospective-originals.json pilot-artifacts/noaa/originals
```

This **read-only** command (`scripts/review-noaa-shadow-journal.mjs`) hashes/reverifies BOTH actual original HTTP body files, checks row counts/station tags, and compares an actual current system decision clock with **preexisting private** journal entries. It never accepts a caller-created earlier issue timestamp. It deduplicates manually entered schedule versions, excludes synthetic flights and already departed schedules from current operational counts, and reports only aggregate candidate T−24/T−6/T−90 density and whole-TAF/METAR clock feasibility. No passenger, PNR, raw flight code, customer identity or original source bytes are printed or committed. Refuses a world/group-readable journal or tampered provenance. Missing owner-local observations yield `NO_CURRENT_VERIFIABLE_MANUAL_SCHEDULES_NOT_ZERO_DISRUPTIONS`, not an invented on-time negative or proof of model accuracy. All model feature, booking/alert, source-rights and customer-ready flags remain zero/false.


### Source-join manifest clock consistency repair

The local `shadow:weather:audit` CLI now recomputes each NOAA original JSON row's **station, TAF issuance and whole-product-validity clocks, METAR observation and provider-receipt clocks, and the bounded temporal-candidate state**, and demands exact agreement with the saved manifest. Before this repair the local JavaScript reader verified the original body checksum, its source row count and station but could accept a **modified manifest row's clock claims** while retaining an unchanged authentic source body; tests now explicitly refuse those tamper variants. Python source acquisition remains unchanged and the public NOAA source runner still does not establish an authenticated airline schedule or trained live model. CI pending on this exact head.


## Independent 2-hour horizon (120-minute) prospective research — December 19 Pacific

Added `T_MINUS_2` to the independent T−24h/T−6h/T−90m prospectively recorded UTC windows with **±15-minute candidate matching**, protected original receipt checks, private schedule-version deduplication and 2-airport×4-horizon bounded NOAA original-body research census. The weather census now covers eight FICTIONAL probes, not four real flights or any historical calibration. It records clock-valid whole TAF candidate, recent METAR time candidate and decoded prevailing segment separately, with zero qualified ML features, zero source-authenticated airline schedules and no simulated customer alerts. Neither the user-entered schedule nor monthly BTS gives an actual airline-issued 2h-before-time schedule receipt. An authentic 2h predictor needs separately permissioned flight status and weather source issue/receive/durable clocks valid no later than the actual 2h issue; a withheld independent future outcome/flight sample must measure Brier/AP/AUC and 10%-advisor review value against T−6 and live status. No new provider, worker, database, model promotion or third-party Travelport code.


### Strict T−2 versus T−90 boundary semantics
The ±15-minute clock candidate bands touch at **105 minutes before scheduled departure**: T−2 lower bound and T−90 upper bound. This exact point is intentionally *dual-listed* in `horizonWindowCandidates` rather than inventing uniqueness or erasing raw observed coverage. Both are **nonqualifying capture-density labels only**; an eventual operational issue-time policy must predeclare deterministic mutually exclusive ownership or abstain at that boundary before assigning a model release to a horizon. `tests/prospective-observation.test.mjs` now explicitly asserts both candidates at 105 minutes, only T−2 at 120/135, only T−90 at 104.9 and neither at 135.1, and zero independent original source proofs. No underlying clocks, historical records or production predictions are adjusted.


## Fixed-pair T−2h versus T−6h prospective *research* evaluation (December 19 Pacific)
`server/ml/t2-comparison-audit.mjs` and `npm run shadow:compare:t2 -- PRIVATE_ANONYMOUS_SCORED_RESEARCH.json` implement a private read-only comparison gate. It requires strict hashed operating-leg and schedule-version identifiers, **separate** six-hour and two-hour model issue clocks within ±15m, valid original source issue→receipt→durable time **at or before each forecast issue**, and only post-issue independently nominated binary material outcomes. It refuses duplicate operating legs, arbitrary passenger fields, later-than-cutoff weather/status, false clock order and early-known outcomes. Missing scores/outcomes remain in the denominator, never on-time zeros. When at least 40 matched observed rows and both classes exist, it prints descriptive paired Brier, log loss, ROC AUC, average precision and same-UTC-day 10%-review capture and false review counts; it cannot assert true model source/label authentication, customer readiness, alert authorization or deployed 2-hour calibration. It can accept future **operator-supplied unverified** research scores only and must be grounded in independent original-body and source-clock readbacks before any scientific acceptance. Empty/no-pair results explicitly give no performance estimate. No model retraining, no historical pseudo-T−2 data, no scheduler/API, and no personal itinerary records.


## Archived TAF forecast source as-of research
Added bounded historical IEM TAF original-body/schema feasibility probe and a source-receipt-unverified issue/validity gate. It never joins final BTS tail or claims real original flight source issue/receipt. See docs/NEW_SOURCE_AND_MODEL_DECISIONS.md and dedicated CI. Historical forecast amendment, observation availability and commercial source permission remain unverified.
