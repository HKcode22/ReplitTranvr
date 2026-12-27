# Pilot original teammate integration: real code, fake traveler and no live mailbox

[Raya PR #1101](https://github.com/HKcode22/ReplitTranvr/pull/1101) now contributes MIME/HTML/ViewTrip/Smartpoint parsing, private HMAC trip indexing and a dormant read-only IMAP adapter. [Mahid PR #1100](https://github.com/HKcode22/ReplitTranvr/pull/1100) contributes the generated sourced human advisor rules engine. They are genuinely merged in `pilot` via two-parent Git merges, not owner model vs teammate model.

## Actual new cross-teammate integrated regression

`tests/pilot-collaborator-advisor-integration.test.mjs` consumes Raya's **original fictional Smartpoint email** and HMAC/index source, asserts 3 flights and no PNR/name/email persistence, passes the first invented schedule into Mahid's **real frozen advisor-only rulesCheck**, then through the same private UI `publicResult()` redaction, enforcing `agent_must_verify` for a fictional fare/waiver and no ticket service. It requires `600` owner-only permissions, preserved original source schedule version as unverified, no mutated trip, and explicitly verifies that a cancellation referencing an **unrecognized** booking stays HELD, then imports the matching separate fictional ViewTrip booking and cancels only that booking—never the initial different booking.

This is an executable integration test, not a mock of Mahid's rules implementation, but **its emails and tickets are fictional** and do not establish real source-message authenticity, TravelPlex partner acceptance, waivers, airline inventory, usable historical T−2 forecast or real-time permission. No IMAP client is constructed and `PILOT_REAL_MAILBOX_AUTHORIZED` remains false. The pending exact-head GitHub CI will be the verification of this code path.

## Next meaningful work

Any real partner study must independently approve/trust actual mailbox inputs and choose retention, confirm booking identity and real email format, verify sender authentication on the receiving server, ensure airline/GDS restrictions, verify future-only forecast issue/receipt and compare early advisor interventions with baseline. No GPU or wider hash can substitute for these.


## CI regression and its scientific fix

The initial [new cross-teammate integration CI #50957277021](https://github.com/HKcode22/ReplitTranvr/actions/runs/50957277021) FAILED at a correct **safety behavior**, not at the model or new policy engine: the original Smartpoint example used booking `XYZ789` but the cancellation email fixture names unrelated booking `ABC123`. Raya's intake correctly returned `held` rather than cancelling an unrelated booking. The repaired integration test intentionally verifies this refusal, then imports the *matching fictional ViewTrip original* `ABC123` and applies the same simulated cancellation with a distinct message ID, confirming only the correct booking is removed. No protection was weakened or unverified cancellation allowed; exact-head CI pending.


## Independent CI evidence capture

New [exact GitHub teammate integration workflow](../.github/workflows/pilot-team-booking-rules-integration.yml) executes all original fake-IMAP tests and original Mahid human-only policy tests along with our actual cross-teammate end-to-end regression. It retains a SHA-pinned real TAP transcript, JSON of every relevant source file SHA and the test job's exact Git commit, and explicitly disallows treating fictional traveler inputs as live production or customer-ready results. Original [fast branch offline CI #50957508938](https://github.com/HKcode22/ReplitTranvr/actions/runs/50957508938) already PASSED after correcting unrelated-booking cancellation fixture; the newly added dedicated full source evidence run must independently succeed before declaring artifact evidence complete.


### Completed independent CI and downloadable original proof

[Exact GitHub source-integrated test #50957716424 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50957716424) saved [original artifact #17504647642](https://github.com/HKcode22/ReplitTranvr/actions/runs/50957716424/artifacts/17504647642). I downloaded and inspected the 3 original entries: `teammate-source-evidence/report.json`, `report.md`, and actual `teammate-source-test.tap`, reporting **22 tests / 22 pass / 0 failures**, SHA c7f0072a7408a68cdca9fcab9ee133e39b89b56a, SHA256 for 7 original source modules. **Real Raya parser/intake and real Mahid engine genuinely executed on fictional trips**; no mocked policy function. Original registered client historical preview independent and not re-trained by mailbox or rules. Exact same-HEAD [full pilot offline CI #50957716192 passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50957716192). No real email, PNR, airline booking or verified T−2 flight risk; no declaration of customer readiness.


## Actual missing advisor-to-mailbox rules handoff implemented

Raya's original PR #1101 explicitly documented a gap: its HMAC-indexed schedule trip was visible to the live-feed watchlist, but the private advisor `POST /api/rules-check` handler only looked in the manually imported operator booking index, so such a trip returned 404. Implemented a safe **opt-in local private file bridge** `server/booking/advisor-trip-lookup.mjs` used by `server/advisor-server.mjs` *after* existing advisor Basic authentication. With no `PILOT_ADVISOR_MAILBOX_TRIPS` path, the behavior stays unchanged: no mailbox source used. An operator may point only at a reviewed PRIVATE (0600) schedule-only fake trip file in a local study; the parser refuses symlinks/malformed files and rejects any purported booked/confirmed schedule or fictitious receiver-qualified T−2 status. Original operator bookings take precedence when IDs collide, and all output remains Mahid's human-only `publicResult`. This **does not connect or authorize a real TravelPlex mailbox**, create IMAP readers, book a ticket, or make live source timing claims. [Exact tests](../tests/advisor-mailbox-bridge.test.mjs) and [cross-team regression](../tests/pilot-collaborator-advisor-integration.test.mjs) need current-HEAD CI verification.


### Verified original advisor handoff on the same Git HEAD

The new optional local advisor private-trip bridge is now proven by [full pilot offline CI #50958102011 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50958102011) and [same source-tested teammate workflow #50958102121 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50958102121), original source artifact [17505790813](https://github.com/HKcode22/ReplitTranvr/actions/runs/50958102121/artifacts/17505790813), plus [fictional booking smoke #50958102276 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50958102276). Current historical model predictions and customer/airline/PNR/IMAP source remain unqualified. The feature merely resolves original fictional HMAC schedule files inside an already-authenticated local advisor rules check; nothing is activated absent an explicit private local file path.
