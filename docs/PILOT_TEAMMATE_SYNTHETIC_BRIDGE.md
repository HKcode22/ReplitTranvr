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
