# Pilot — advisor rebooking and TravelPlex intake implementation

**UTC:** 2026-12-27T02:15:12.450Z  
**Pacific:** Dec 26, 2026, 6:15:12 PM PST  
**Parent:** `7c53b1717ed23225eba30eaae2b924dd26d9a943`

## Actual product work

Existing advisor rules check used a detached JSON form and only showed generic option IDs. The same authenticated private POST now returns an exact reviewed snapshot and a strictly matched, allowlisted presentation of advisor-entered alternatives that the existing rules engine evaluated. It rejects ambiguous duplicate or foreign IDs, preserves original schedule fields, and labels entered fare and seats explicitly unverified. No automatic alternative search, live inventory, waiver confirmation, booking, email or ticket action. The existing rules check still sanitizes the disruption to predicted/unknown cause. The active alert now shows its model version and FAA plan hold and renders checked options inline, only while the exact score/itinerary binding remains current. A quick-entry form supports up to ten manual GDS alternatives, optional quote/seats remain null when unknown, editable structured JSON supports connections, and any changed alert or draft invalidates the display. Escaping and stale-response protections preserved. Tests cover exact option association and browser snapshot isolation, as well as existing team HTTP path.

## TravelPlex intake

Default intake destination is agency@travnr.com as the requested partner copy address; explicit existing MAILBOX_IMAP_USER overrides retained. New local-only check-config command reports whether expected mailbox, sender, authserv, credential presence and authorization settings are configured without contacting IMAP or reading booking records. Sabre terminal-style agency-authenticated fixture added; common parser recognizes Sabre record-locator wording; same strict sender/receiving server validation and HMAC privacy-minimized schedule-only store remain. No blanket Sabre sender trust, no real partner messages or native Travelport/Sabre/Amadeus API integration. Real partner redacted samples, mailbox provisioning, explicit rights and accepted integration still needed. Actual eight-day sampled flight shadow can be prepared separately from TravelPlex intake. Do not turn on mail authorization for the test.

## Verified parent, current release decision

Parent #52042606837 offline SUCCESS 934/934; #52042606947 blind-month gate SUCCESS; #52042606860 registered preview SUCCESS. Current V3.1 shadow artifact and supervisor integration already landed; no new weights. New product exact CI pending. Future model replacement requires independent registered blind month; no real blind proof yet. Require blind-month CI in repository rule and independently reviewed key before replacement. Mahid retains two paid locks, Replit deployment, rights/budget, backup and actual run; no start by assistant. No live customer qualification. Real P0 partner/operational evidence remains open, LIVE_CUSTOMER_HOLD. Science freeze Dec 27 18:00 PST, code/evidence Dec 28 20:00 PST, delivery Dec 28 23:59 PST; eight-day outcomes cannot mature before delivery.

## Teammate handoff

On clean exact-pilot checkout, run `node scripts/live-feed.mjs --dry-run` (zero paid calls; synthetic) and `node scripts/live-experiment.mjs --check` (no paid calls, may check approved backup); verify model policy travnr-combined-v3.1-faa-plan and saved artifact hash 49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693. Existing unbound or mismatched experiment state must not be reset. For TravelPlex, run `node scripts/read-booking-mailbox.mjs check-config` separately before any authorized IMAP operation. Advisor UI retains manual GDS lookup and independent verification; no actual GDS supplier agreement or credentials established. 
