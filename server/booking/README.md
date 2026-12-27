# Private/synthetic booking and advisor-rule code

Original modules: [email parser](parse-email.mjs), [mailbox MIME](mailbox/mime.mjs), [mailbox intake](mailbox/intake.mjs), [advisor lookup](advisor-trip-lookup.mjs), [Mahid's rules](rules-engine.mjs), [rules routes](rules-routes.mjs) and [human dashboard](dashboard.html).

Use [fictional email fixtures](../../examples/mailbox/) and [exact team integration CI](../../.github/workflows/pilot-team-booking-rules-integration.yml). No real GDS, waiver provider, traveler mailbox, purchase, ticket change or customer notification is authorized.

## TravelPlex integration (December 26 Pacific)

For the agreed copy-to mailbox use `agency@travnr.com` (default `MAILBOX_IMAP_USER`; explicit legacy overrides remain possible). First use `node scripts/read-booking-mailbox.mjs check-config` — no IMAP access, no import. Real mailbox access is still held until partner authorization, confirmed mailbox provisioning, approved sender domains and receiving authserv-id, strict sender validation, existing private import key and password are in place. Do not paste credentials in a checkpoint. Travelport ViewTrip/Smartpoint and agency-authenticated Sabre-style terminal-format email fixtures pass through the same schedule-only import; no native Travelport, Sabre or Amadeus reservation API is connected by this work. Real redacted agency samples and format acceptance are outstanding. No automatic forwarding to customers or booking changes.

The advisor page displays alternatives typed from an authorized GDS on the exact active alert after rules review; results expire with a changed score or itinerary and are not persisted. Quotes and seats are expressly unverified. The eight-day sampled-flight shadow experiment is independent of partner itinerary intake and does not authorize partner mail.

### Explicit same-ticket scope and structured ticket entry
The advisor alert's private `POST /api/review-context` returns only the current bound anonymous itinerary segments. It requires the same alert ID, score time and schedule binding as the rules review; stale or changed schedules refuse. The affected segment is included by default; an advisor must verify additional same-ticket segments in Travelport/Sabre and explicitly select them. The rules engine receives these indices; no automatic assumption that connecting flights share a ticket. The structured ticket editor requires recorded cabin, carrier and issue date, leaves optional facts unknown, refuses full ticket numbers, and preserves advanced JSON. No changes or booking authorization; no native GDS access.
