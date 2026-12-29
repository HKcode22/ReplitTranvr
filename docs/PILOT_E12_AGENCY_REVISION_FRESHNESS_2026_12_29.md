# E12 — private agency revision freshness for advisor checks

**Dec 29, 2026 Pacific · pilot branch. Status: IN PROGRESS until exact successor CI is green.** This is software-only and local; it neither requires paid source access nor grants customer booking or message authorization.

## Actual safety problem

The agency API stores exact `revision` and `updatedUtc` for a booking and can increment a revision even when the submitted business fields are identical. Its public live watchlist intentionally contains **only the operating-flight schedule projection** to minimize private data and separate ticket authority. A client/record revision, codeshare/marketing change that preserves the same operating flight, or pure revision watermark increment can therefore leave the watchlist and alert `scheduleBinding` unchanged. Without another check, an advisor could open an old alert and present it as the currently relevant agency rules check even though the booking was revised after that score.

## Implementation

- `server/booking/advisor-trip-lookup.mjs`: optional `scoredAt` (Unix milliseconds) passed for API-backed source lookups. On every confirmed agency booking, compare it with the existing validated `agency.updatedUtc`; if the agency revision was written **after** the score time, refuse. Invalid score clocks or invalid revision times fail closed. API `bookingMonitoring(...).projected` and exact schedule binding checks still apply. Operator-only and mailbox schedule sources retain the same original narrow semantics.
- `server/advisor-server.mjs`: one `currentAdvisorTrip(alert)` local readback for private `POST /api/rules-check`, `POST /api/review-context`, and read-only `GET /api/board-alternatives`. A request with the correct old alert ID/binding/scoredAt is **not sufficient** after a newer private agency revision. Board options are only saved-departures-board schedules, not verified airline inventory, and cannot bypass this stale check. A stale or unprojected booking cannot yield ticket facts or a rules result.
- `tests/advisor-agency-bridge-http.test.mjs`: actual loopback HTTP test retains a valid initial shadow booking, then writes an **unchanged** higher agency revision watermark and asserts its watchlist projection remains exactly identical while the old review refuses. A subsequent changed private client field, altered operating flight and cancelled booking are refused independently. It asserts zero booking mutation from a successful advisor check and no leakage of private booking identifiers.
- No changes to actual model, alert level, source acquisition, promotion or production. All changes are protected behind the existing explicit private agency bookings + watchlist path opt-in.

## Exact first CI and regression correction

The first E12 implementation commit `a8652e3d113ce60f49d769b2a87d55044e8d1b2b` passed [ML governance 52544512915](https://github.com/HKcode22/ReplitTranvr/actions/runs/52544512915), [blind promotion 52544512923](https://github.com/HKcode22/ReplitTranvr/actions/runs/52544512923), [synthetic booking 52544512986](https://github.com/HKcode22/ReplitTranvr/actions/runs/52544512986), [V3.1 shadow 52544513000](https://github.com/HKcode22/ReplitTranvr/actions/runs/52544513000) and [preview 52544513004](https://github.com/HKcode22/ReplitTranvr/actions/runs/52544513004). The [offline run 52544513911](https://github.com/HKcode22/ReplitTranvr/actions/runs/52544513911) ran 1,143 tests, 1,142 passed; the only failure was the existing test expectation that a changed operating flight after a newer agency revision should return 409 rather than 404.

The **new stricter gate** refuses the agency revision earlier, returning 404 before any later schedule-binding check can return 409. The private advisor browser clears stale review on **both** response codes. Revised the exact one assertion with an explicit comment; preserved the unchanged-flight revision watermark, private client revision, board alternatives, operating-flight revision and cancelled booking refusals. This follow-up awaits new exact-head offline verification; no broad exception or source authority granted.

## What this does not prove

This is **local booking-revision concurrency**, not provider-issued schedule authenticity, ticket membership, verified source rights, actual live airline status, independent held-out outcome evaluation or partner GO. Clock comparisons depend on the local agency-ingest/score UTC timestamps, not external airline receipt clocks; genuine T-minus original receipts remain OPEN. An unchanged original live watchlist is not evidence that client/ticket facts remain current.

**Scientific/partner gates remain:** E01 April 2024 sealed; E11 original team model/source provenance; E12 source rights, authorized real TravelPlex booking, private hosting/retention, human advisor acceptance and prospective performance. `LIVE_CUSTOMER_HOLD`.
