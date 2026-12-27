# Travelport → Travnr: Sunday December 20, 2026 execution plan

**Delivery line:** a working local, operator-controlled synthetic booking-email import and visual agency preview by Sunday. **Not** a live, automated Travelport feed or customer-ready system. TravelPlex's data owner/admin must authorize each production step.

## A. Email path first, API path in parallel

| Stage | Deliverable and responsibility | Exact blocker |
|---|---|---|
| Sunday A1 | In the isolated pilot, manually save an approved itinerary as .eml; local parser extracts explicit flight-leg schedule lines, deduplicates and stores only an anonymized trip key and schedule. Operator reviews with a password-protected local dashboard. Entirely fictional example works without Travelport credentials. | Real email formatting not yet validated. The parser accepts only its documented FLIGHT-line format; it does not claim general Travelport Smartpoint/ViewTrip email compatibility. |
| A2 | Agency configures an authorized receiving mailbox/itinerary copy, with approved address, retention, consent and secure processor authentication. Add a bounded mailbox adapter only after these exist. | No mailbox address, authorized mailbox account, delivery routing or actual partner test email provided. A dormant source-code-only mailbox reader is present, but **real IMAP/partner mailbox access is disabled by default and has not been authorized or activated**. No actual customer email or PNR has been processed. Code cannot establish consent merely from an environment flag. |
| B1 | Agency administrator uses MyTravelport to grant an external developer the proper agency permissions and CIDB access; customer account manager clarifies the API product/version and provisions credentials. | Partner admin identity, actual contract privileges and Travelport approval. |
| B2 | Validate preproduction TripServices or applicable Universal API credential, booking retrieval, scheduled segments, idempotency and rate/access errors; use sandbox documentation/examples in the meantime. | Valid product-specific test credentials (sandbox is NOT guaranteed credential-free). |
| B3 | Complete Travelport's applicable certification procedure, authorized production keys and security review, then switch to a live API based on approval. | Vendor certification and data owner approval; no published timeline guarantees Sunday or any other date. |

Official current vendor sources:
- https://support.travelport.com/webhelp/MyTravelport/en-us/Content/TravelAgencyDeveloper.htm — agency admin grants external developer access.
- https://support.travelport.com/webhelp/MyTravelport/Content/CredentialAccessMgr.htm — credential access management.
- https://developer.travelport.com/docs/getting-started — product provisioning and preproduction.
- https://developer.travelport.com/docs/getting-started/authentication — client credentials authentication.
- https://developer.travelport.com/docs/getting-started/ready-to-certify — certification.
- https://support.travelport.com/webhelp/smartpoint1g1v/Content/PNR/TripQuote10/TQ10_Email.htm — itinerary email options.

**Critical privacy distinction:** A booking email normally includes names, booking locators/PNRs, contact details, tickets or ancillary records. The public website and ML demo must never accept such data. Authorization to receive itineraries is not implied by having a Travelport subscription. Verify client data handling/consent and whether emails can be copied externally. Email From is trivially spoofable; a production mailbox must validate inbound message source, transport, custody and replay rather than trust its From header.

## Code already written (separate from flight-risk model)
- server/booking/parse-email.mjs: strict, bounded .eml text parser. It extracts only explicitly formatted FLIGHT: lines, rejects unrecognized/HTML-only templates, never stores raw body, message IDs, names or PNRs.
- server/booking/store.mjs: HMAC-based idempotent itinerary reference, atomic ignored local index, restricted 0600 permissions. No shared database.
- scripts/import-booking-email.mjs: command-line operator import.
- server/booking-server.mjs: 127.0.0.1 local-only Basic-auth review and same-origin .eml file upload; never open a public URL.
- server/booking/dashboard.{html,css,js}: private review frontend; real imported schedule records stay local.
- server/booking/agency-preview.html: synthetic static public demonstration, selective port of navigation/table/card patterns from main/client/src/pages/agency/dashboard.tsx, NOT the legacy React backend or personal data.
- examples/itinerary-synthetic.eml: invented two-leg fixture; no customer data.
- tests/booking-import.test.mjs and tests/private-dashboard.test.mjs: parsing, PII minimization, duplicate, bad-format and private access behavior.

## Hands-on synthetic test in the existing Replit pilot root
Configure two different, stable random values in Replit Secrets: BOOKING_IMPORT_KEY (>=32 chars), PILOT_BOOKING_TOKEN (>=24 chars). Never check them into GitHub or paste them to a shared chat. Keep private index under the ignored pilot-private directory.

    cd "$HOME/workspace"
    test "$(git branch --show-current)" = pilot
    git pull --ff-only origin pilot
    npm test
    npm run booking:example
    npm run booking:review

Local private server uses port 8801 and loopback ONLY. From another shell *inside the same Replit environment*, retrieve minimized JSON with:

    curl -fsS -u "operator:$PILOT_BOOKING_TOKEN" http://127.0.0.1:8801/api/private-trips

Do NOT forward this HTTP Basic local server publicly. Browser access on your laptop cannot directly reach Replit's loopback; arrange a proper authenticated/private HTTPS deployment before real partner use. Anonymous port 8799 has a separate /agency-preview using synthetic schedules only.

## Sunday pass/fail (no inflated claims)
- Fixture email imports exactly two scheduled legs, with repeat import idempotent.
- Private list and upload reject unauthorized/cross-origin requests. No private traveler/contact fields or raw email in the stored index or public preview.
- Real Travelport email template is explicitly OPEN until an appropriately redacted sample maps correctly; no invented booking parser.
- The agency admin/account manager/receiving address, data-use approval, inbox connection and certified live API are explicit external blockers.
- No live waiver, seat, fare, booking write, traveler alert or T-minus forecast is inferred from an imported scheduled leg.

If the partner supplies no real email template or approved inbox before Sunday, the result is a **verified synthetic import demonstration**, not proof that TravelPlex's Travelport emails are ingested automatically.

## Independently executed Sunday import CI
See [.github/workflows/booking-sunday.yml](../.github/workflows/booking-sunday.yml): the small job tests the private dashboard, then executes the actual synthetic CLI import twice with an isolated temporary file and random key; asserts one itinerary, two flight legs and absence of test PNR/email tokens. It never contacts Travelport, a real mailbox or an actual traveler. No reason to redownload 34 months of BTS for this proof.

## Second format adapter — synthetic ViewTrip-like text
A narrow plain-text profile based on the documented ViewTrip presentation now recognizes a full confirmed flight heading, weekday/date, operating carrier code and number, and DEPART/ARRIVE clock + airport, with strict consistency checks. Sample examples/itinerary-viewtrip-synthetic.eml is entirely invented; both the source and fixtures intentionally carry bogus names/PNRs to test their exclusion. It does NOT prove compatibility with TravelPlex's HTML email, a Travelport ViewTrip link, different locale, cancellations or pdf attachments. A redacted authorized real .eml is still required before real partner import.

## Verified independent tests (December 19 UTC)
[Sunday synthetic import CI #50459586078](https://github.com/HKcode22/ReplitTranvr/actions/runs/50459586078) and [exact-head offline regression #50459586077](https://github.com/HKcode22/ReplitTranvr/actions/runs/50459586077) passed after a syntax repair in the new ViewTrip-style adapter. Two *synthetic* .eml formats are fixture-tested: explicit FLIGHT schedule lines and a narrow Confirmed ViewTrip-like plain-text layout with weekday/date/airport cross-checks. This does not establish compatibility with TravelPlex's actual HTML/attached-format email, live mailbox delivery, or trusted email origin. The standalone named booking workflow executes the sample import twice and checks privacy and deduplication.

## Booking metadata privacy improvement
Even without names, PNRs or contact details, a real customer's travel schedule can be sensitive. New imported records no longer contain unnecessary hashes of the entire email message, and the private reader strips unknown fields from legacy index records; subsequent writes preserve only the allowlisted schema. The CLI now describes schedule metadata as potentially sensitive rather than falsely claiming no customer data. Real TravelPlex .eml formats and operator mailbox remain unverified. [Booking CI 50463894162](https://github.com/HKcode22/ReplitTranvr/actions/runs/50463894162) passed.


## Raya's code merged, live A2 still blocked

Original [Raya PR #1101](https://github.com/HKcode22/ReplitTranvr/pull/1101) introduced MIME/HTML/ViewTrip/Smartpoint parsing and private HMAC-keyed itinerary tracking. Integrated only as dormant code and fake examples; strict receiver sender validation and explicit real-source authorization required before any network path. **No real mailbox accessed or connected.** [Source-only guide](../docs/BOOKING_MAILBOX.md).
