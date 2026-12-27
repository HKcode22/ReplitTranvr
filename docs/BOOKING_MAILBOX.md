# Dormant source-code integration — REAL MAILBOX NOT AUTHORIZED

**Status:** Raya's PR #1101 source was integrated with fake-only tests, *not connected to any actual TravelPlex or Travnr mailbox*. Never run commands that read real mail without documented independent agency/data-owner rights, retention and source trust verification. Default networking is explicitly disabled. Even with `PILOT_REAL_MAILBOX_AUTHORIZED=yes`, strict sender checking and exact `MAILBOX_AUTHSERV_ID`, these environment flags alone do not constitute actual permission or cryptographic assurance of source origin. Underlying mail provider must demonstrably prepend/control Authentication-Results. `file SYNTHETIC.eml --dry-run` is for invented samples only. No actual traveler PII, booking reference, private email or provider credential should be put in GitHub or model-training CI.

# Booking mailbox: TravelPlex itinerary emails into the pilot

TravelPlex BCCs **hello@travnr.com** on the itinerary emails it already sends travelers. This adapter reads that
mailbox and writes schedule-only trips to its own private file, `pilot-private/mailbox-trips.json`, in the
watchlist format the live feed already reads (`LIVE_WATCHLIST`). It is the "bounded mailbox adapter" step A2 in
[governance/TRAVELPORT_CONNECTION.md](../governance/TRAVELPORT_CONNECTION.md). It adds files only: no existing
code, index or setting changes.

## What it does and doesn't do
- Logs in to the mailbox (Hostinger, imap.hostinger.com:993) read-only: `EXAMINE` and `BODY.PEEK`. Nothing is
  marked read, moved, deleted or sent. Headers come first; a whole email is fetched only when it comes from
  the agency (or from Travelport ViewTrip, where the agency is then found by name). Other mail is never opened.
- Reads HTML and plain-text emails, ViewTrip itineraries, Smartpoint terminal lines
  (`1 UA 1234 Y 20DEC EWRORD HK1 0700 0845`), e-ticket receipts, itinerary tables and forwarded emails
  (inline or attached). The pilot's two strict formats (`FLIGHT:` lines, ViewTrip-like text) still work as a fallback.
- Stores only the same allowlisted schedule fields as `server/booking/store.mjs`. No names, emails, record locators, message IDs, subjects
  or body text. Booking identity and replay protection are HMACs keyed with `BOOKING_IMPORT_KEY`
  (state in `pilot-private/mailbox-state.json`, owner-only, entries kept 60 days).
- A newer email for the same booking replaces its upcoming flights; a cancellation removes the trip; a ticket
  receipt only adds; an older email is ignored; flights that already left are skipped.
- **Sender check:** the From line is easy to fake. By default an email is held unless the receiving server's own
  (topmost) `Authentication-Results` shows DMARC or DKIM passing for the agency's domain or Travelport's.
  Held emails are counted (reason only) in the state file. If Hostinger turns out not to add that header,
  `check` shows 0 verified; then decide whether to set `MAILBOX_REQUIRE_VERIFIED_SENDER=off`.
- Because the trips sit in their own file, the advisor page's hand-off to the rules check (which looks trips up
  in the booking index) answers "Trip is not in the private booking index" for them. Alerts themselves work.
  Letting the advisor read this file too is a one-line change to `server/advisor-server.mjs`, left to its owners.
- Real TravelPlex emails are still unverified: the formats were built from public descriptions and invented
  samples (`examples/mailbox/`). Run their redacted samples through `file … --dry-run` before the dry run.

## Setup in the pilot Replit
1. Hostinger hPanel > Emails > travnr.com: confirm hello@travnr.com is a mailbox (not only a forwarder) and get
   its password. Changing it signs out every phone or app that uses it.
2. Replit Secrets: `MAILBOX_IMAP_PASSWORD`, `MAILBOX_AGENCY_SENDERS` (TravelPlex's email domain, e.g.
   `travelplex.com`), `MAILBOX_AGENCY_WORDS` (e.g. `TravelPlex`), and `BOOKING_IMPORT_KEY` if not set already.
   Optional: `MAILBOX_IMAP_USER` (default hello@travnr.com), `MAILBOX_EVERY_MINUTES` (5),
   `MAILBOX_LOOKBACK_DAYS` (3), `MAILBOX_AUTHSERV_ID` (the receiving server's name in Authentication-Results).
3. `node scripts/read-booking-mailbox.mjs check` logs in and counts agency emails without opening them.
4. `node scripts/read-booking-mailbox.mjs once --dry-run`, then `once` for one pass, or `loop` to keep reading.
5. Set `LIVE_WATCHLIST=pilot-private/mailbox-trips.json` so the live feed watches these trips.
6. Ask TravelPlex to send itineraries with ViewTrip from Smartpoint (#VT), with the booking's FROM field filled;
   host email commands send only a link, which can't be read.

Tests: `node --test tests/booking-mailbox.test.mjs` (13 offline tests, a fake IMAP server, invented emails).


### First integrated CI failure / correction

[Actual pilot offline #50956823946](https://github.com/HKcode22/ReplitTranvr/actions/runs/50956823946) failed one **synthetic fixture encoding assertion**: `05-eticket-receipt.synthetic.eml` contains real UTF-8 en dash but falsely advertised `charset=windows-1252`; the correct MIME decoder interpreted the bytes according to that untrue header, producing mojibake instead of the assertion's en dash. Fixed only fixture charset label to UTF-8 and added a separate real single-byte windows-1252 0x96 test, preserving original correct decoder. No live mailbox, traveler record or customer acceptance occurred. New exact-head CI pending.

## Current commissioning correction — Dec 27
The earlier hello@travnr.com setup text is historical. The executable default and intended TravelPlex address is **agency@travnr.com**; actual partner approval is still outstanding. The optional private advisor lookup bridge is already implemented. Never disable strict sender verification for a real mailbox. An exact configured agency email address must match the authenticated From address itself; Reply-To/Sender cannot borrow its authorization. Domain allowlists and separately named, authenticated Travelport messages retain their existing behavior. Use local-only `node scripts/read-booking-mailbox.mjs check-config` before any independently authorized connection; this is not actual source qualification. No real messages were accessed.
