# Agency integration foundation (booking API, API keys, webhooks)

Written December 26, 2026 for Murtada (Almurtada, `raya-media`). New files only; no existing code changed.
Status: synthetic tests only. No real agency, traveler, CRM, Travelport, Sabre or Concur data or call. `LIVE_CUSTOMER_HOLD`.

## Why

The mailbox reader (PR #1101) gets TravelPlex bookings in from BCC'd itinerary emails. This adds the pieces every other
connection needs, whichever system ends up on the other side (Travelport, Sabre, Concur, a CRM, Zapier or Make):

1. **A booking record with the agency's own ids.** The agency sends its booking id, and if it wants them echoed back to its
   CRM, the record locator and its CRM client id. Traveler names, emails, phones, tickets and payment details are refused,
   so travnr never holds them: the agency's systems match on their own ids.
2. **Change handling.** Each booking has a revision. A later revision replaces the segments; a lower one is refused as stale
   (out-of-order delivery); an identical replay is "unchanged"; a cancel stops watching. Each change records what segments
   were added or removed.
   Cancellation retains the booking's original source, locator, client ID and frozen leg history; an omitted
   source on a cancellation must not rewrite provenance to `other`. Historical cancelled records already
   missing an original source require reviewed correction, never an invented backfill.
3. **Agency API keys** (`tvk_...`), shown once, kept only as a salted scrypt hash, scoped to one agency, revocable.
4. **A booking API** so an agency system, its developer or a Zapier/Make step can push bookings.
5. **Signed outbound webhooks** so booking changes and advisor alert level changes reach the agency's systems.

## Hand-off to the live feed

The API writes `pilot-private/integration/watchlist.json` in the existing schedule-only `LIVE_WATCHLIST` format
(`{trips:[{id, flights}]}`), so `scripts/live-feed.mjs` reads it unchanged. Trip ids are an HMAC of agency + booking id
(`PILOT_INTEGRATION_ID_KEY`), so the file holds no booking ids, record locators or client ids. Because the feed reads one
watchlist file, set `PILOT_INTEGRATION_MERGE_MAILBOX=pilot-private/mailbox-trips.json` to merge the mailbox reader's trips
into the same file, and point `LIVE_WATCHLIST` at the merged file. Up to 200 upcoming trips (the feed's limit).

## Booking API

`node scripts/agency-integration.mjs serve` listens on 127.0.0.1:8803 (`BOOKING_API_HOST`, `BOOKING_API_PORT`).
It must sit behind an https deployment before any agency uses it.

| Call | What it does |
|---|---|
| `POST /v1/bookings` | Create or update one booking. Body: see `examples/integration/booking-synthetic.json`. 201 created, 200 updated or unchanged, 409 stale revision, 400 with a short code for bad input. Optional `Idempotency-Key` header. |
| `POST /v1/bookings/{bookingId}/cancel` | Stop watching. Optional body `{"revision": n}`. |
| `GET /v1/bookings/{bookingId}` | What travnr holds for this agency's booking. Another agency's key gets 404. |
| `GET /v1/health` | No key needed. |

Fields: `bookingId` (required), `recordLocator` (5 to 8 letters/digits, optional), `clientId` (optional), `source`
(`travelport`, `sabre`, `amadeus`, `concur`, `email`, `manual`, `other`), `status` (`confirmed` or `cancelled`),
`revision` (whole number, optional), `segments` (1 to 12). Each segment has the booked flight `carrier`, `flightNumber`,
`date`, `origin`, `dest`, `departureLocal`, `arrivalLocal`, and optionally, as the execution plan's intake item asks:

- `operatingCarrier` + `operatingFlightNumber` for a codeshare. The live feed watches the operating flight; the booked
  flight stays on the record and in webhooks.
- `originTimeZone`, `destTimeZone` (IANA names such as `America/New_York`). travnr then records `departureUtc`, and
  `arrivalUtc` only when `arrivalDate` is also given. No arrival date or instant is invented; a local time that does not
  exist (the spring-forward hour) is refused.
- `arrivalDate` (same day to two days later) and `scheduleVersion` (the agency system's own version or timestamp).
  A changed schedule version alone counts as an update. Each stored segment carries a `scheduleHash` of its fields.
  With all origin zones known, segments are sequenced using computed UTC departure times (never incomparable
  local wall clocks); if any origin zone is unknown, the agency-supplied sequence is preserved. A sequence-only
  change requires a fresh booking revision; the same revision cannot reorder legs. This does not certify an
  actual source-received schedule or connection feasibility.

Any other field is refused with `UNSUPPORTED_FIELD`.

## Webhooks

Events: `booking.created`, `booking.updated`, `booking.cancelled`, `alert.level_changed`. Each POST carries
`Travnr-Event-Id`, `Travnr-Event-Type` and `Travnr-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">`,
plus a `crm` block (subject, body, task or note, the agency's ids) that a Zapier/Make step or a later HubSpot,
Salesforce or Concur adapter can post as is. The receiver checks the signature with the endpoint's secret and a
5-minute clock window (`verifySignature` in `server/integration/webhooks.mjs` shows how).

Alert events come from the live feed's level-change log (`alerts/log/<day>.jsonl`) joined to the current advisor card.
They carry the card's research-only headline, reasons and steps and the level, never the model percentages. Changes on
trips from other sources (the mailbox reader) have no agency ids and are only counted.

Delivery retries after 1, 5, 30, 120 and 360 minutes; a 4xx other than 408/429 is not retried.

**Sending is off.** `webhooks:run` holds every delivery in shadow mode. `webhooks:run --send` also needs
`PILOT_WEBHOOK_SEND_AUTHORIZED=YES`, which must wait for the agency's data owner and the team to approve sending alert
content out, the same boundary as advisor email (`deliveries()` in `server/live/alerts.mjs`).
`webhooks:release` puts held deliveries back on the queue after that approval.

## Operator commands

```
node scripts/agency-integration.mjs key:create travelplex "TravelPlex pilot"
node scripts/agency-integration.mjs webhook:add travelplex https://hooks.example.com/travnr
node scripts/agency-integration.mjs serve
node scripts/agency-integration.mjs webhooks:run
node scripts/agency-integration.mjs status
```

Secrets: `PILOT_INTEGRATION_ID_KEY` (32+ random characters). Optional: `PILOT_INTEGRATION_DIR`
(default `pilot-private/integration`), `PILOT_INTEGRATION_WATCHLIST`, `PILOT_INTEGRATION_MERGE_MAILBOX`.

## Not done here

- No Travelport, Sabre or Concur connector: those need credentials under TravelPlex's own contracts (see the plan).
- No HubSpot or Salesforce adapter: TravelPlex's CRM is not known yet.
- No public deployment, no sending, no checkpoint report: the checkpoint writer runs only on `pilot`, so it is written at merge.
- Idempotency-Key requests now retain a private HMAC-scoped receipt and original result in the same atomic booking-store replacement. Exact replay survives restart; conflicting bytes/route receive 409. If queue/watchlist projection fails after commit, the same request can retry the original effects using the stored event time and deterministic event identity. A pending receipt is not a successful response. Capacity is bounded (128 receipts plus existing 4 MiB file limit), no automatic eviction or stale-lock deletion; review approved retention and recovery before production. Requests without Idempotency-Key also use a durable internal receipt, but cannot replay the original response on retry. The operator `status` command reports aggregate receipt capacity and pending counts; it never evicts receipts. Cross-file atomicity, exactly-once external delivery are not claimed. New authenticated mutations first drain earlier pending receipts under the existing request lock; a failed projection returns 503 PENDING_EFFECTS_HOLD without accepting the new mutation. The local operator command `bookings:recover` drains pending receipts without a client retry and returns aggregate counts only. It does not send webhooks, auto-clear retained locks, change endpoint rights or authorize actual customer use. Recovery uses currently configured endpoints and latest watchlist projection; historical endpoint snapshots remain unqualified.

Tests: `node --test tests/agency-integration.test.mjs` (8 groups, synthetic).

### HTTP intake bounds (engineering)

The loopback API bounds headers (8 KiB), body (64 KiB), body read (10 s), server header/request/keepalive timeout and revalidates the API key after streaming the request, before mutation or replay. Oversized input returns 413 and timed-out body returns 408 with connection close. These are local safeguards; TLS, reverse proxy/rate limits, external auth/rotation policy and production load tests remain required. No automatic deployment or customer acceptance.

### Monitoring projection and private advisor bridge

Operator `status` reports `confirmedBookings` separately from `watching`, which counts exact private watchlist projections. Neither proves feed ingestion. Booking POST and GET now distinguish `PROJECTED`, `CAPACITY_HOLD`, `OUTSIDE_WINDOW`, `PROJECTION_PENDING`, `REMOVAL_PENDING` and `CANCELLED`. `watching` means the booking's exact anonymous itinerary is admitted in the current private watchlist; it does **not** prove feed ingestion, a score or a delivered alert. `monitoring.feedIngestionVerified` remains false. An idempotent replay returns the original response, not current status; GET provides current readback. Equal-date capacity ordering is deterministic by opaque trip ID. No other trip IDs are returned.

The local advisor may explicitly opt in to API-origin bookings with both `PILOT_ADVISOR_AGENCY_BOOKINGS` (private bookings file) and `PILOT_ADVISOR_AGENCY_WATCHLIST` (actual merged watchlist file); if merged with mailbox use the same private mailbox path as the projection. The bridge only resolves confirmed, exactly projected operating-flight itineraries and refuses cross-source identity collisions. It returns the same anonymous schedule as the feed and preserves the existing review/schedule binding. It does not expose locator, client ID, marketing metadata or authorize ticket membership, inventory or booking actions. No deployment or customer acceptance claimed.
