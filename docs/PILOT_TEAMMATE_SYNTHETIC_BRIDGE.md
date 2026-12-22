# Pilot original teammate integration: real code, fake traveler and no live mailbox

[Raya PR #1101](https://github.com/HKcode22/ReplitTranvr/pull/1101) now contributes MIME/HTML/ViewTrip/Smartpoint parsing, private HMAC trip indexing and a dormant read-only IMAP adapter. [Mahid PR #1100](https://github.com/HKcode22/ReplitTranvr/pull/1100) contributes the generated sourced human advisor rules engine. They are genuinely merged in `pilot` via two-parent Git merges, not owner model vs teammate model.

## Actual new cross-teammate integrated regression

`tests/pilot-collaborator-advisor-integration.test.mjs` consumes Raya's **original fictional Smartpoint email** and HMAC/index source, asserts 3 flights and no PNR/name/email persistence, passes the first invented schedule into Mahid's **real frozen advisor-only rulesCheck**, then through the same private UI `publicResult()` redaction, enforcing `agent_must_verify` for a fictional fare/waiver and no ticket service. It requires `600` owner-only permissions, preserved original source schedule version as unverified, no mutated trip, and handles a second synthetic cancellation of the same booking.

This is an executable integration test, not a mock of Mahid's rules implementation, but **its emails and tickets are fictional** and do not establish real source-message authenticity, TravelPlex partner acceptance, waivers, airline inventory, usable historical T−2 forecast or real-time permission. No IMAP client is constructed and `PILOT_REAL_MAILBOX_AUTHORIZED` remains false. The pending exact-head GitHub CI will be the verification of this code path.

## Next meaningful work

Any real partner study must independently approve/trust actual mailbox inputs and choose retention, confirm booking identity and real email format, verify sender authentication on the receiving server, ensure airline/GDS restrictions, verify future-only forecast issue/receipt and compare early advisor interventions with baseline. No GPU or wider hash can substitute for these.
