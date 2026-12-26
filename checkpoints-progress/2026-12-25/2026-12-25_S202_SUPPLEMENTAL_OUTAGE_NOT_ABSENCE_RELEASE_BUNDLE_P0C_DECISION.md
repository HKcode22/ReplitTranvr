# S202 — release bundle: outage is not absence (S198); P0-C starvation needs one owner decision

Date: 2026-12-25, about 07:30 UTC (about 23:30 PST on 2026-12-24).
Deadline: Friday 2026-12-25 23:59 PST (= 2026-12-26 07:59 UTC), per the owner's latest message.
Branch: `phase6b/uv022-clean-restart`. This checkpoint is committed on the head that the bundled CI and
census run against (see section 6). Relay pin moves to that head only after its CI is green.

## 1. What changed since S201 (all pushed to the branch)

- `72317659c` S201 held-shard false idle fix (detached PRE walk, sweep, executor, review-wake, tests).
- `4e46671e1` S201 authentic PG16 PRE issuer fixture now states coverage (CI run `51741738683`
  had failed only on this fixture: the S201 validator refused an unstated-coverage receipt, which is
  the intended fail-closed behaviour). Head `4e46671e1`: CI run `51742337676`, all four jobs success.
- `a10370190` S201/S198 outage is not absence (PRE proof issuer and detached attestation).
- This checkpoint commit adds AGENTS.md rule 6 (outage is not absence). Its head is the release head.

## 2. S198 supplemental read error: fixed as an outage, not absence

Root cause (verified by reading, not assumed):
- `server/collection/review.mjs` (production PRE reviewer, proof issuance): a thrown or missing optional
  read collapsed to `supplemental=[]`. The proof was then signed with the optional field absent. A failed
  read was therefore indistinguishable from "no data", which is a scientific defect.
- `server/collection/pre-attestation.mjs` (detached attestation) already refused a thrown or falsy read with
  `SUPPLEMENTAL_UNAVAILABLE`, but did not check the capture result's `unavailable` flag. A partial or
  malformed source could still be signed as absence.

Fix (commit `a10370190`):
- Proof issuer: no reader while the signed authority lists optional fields -> `PRE_REVIEW_SUPPLEMENTAL_UNAVAILABLE`;
  a thrown read -> the same status (or `PRE_REVIEW_STOPPED` if aborted); `captured.unavailable !== 0`
  (partial or malformed source) -> the same status. The member gets no proof and stays eligible. Other
  members are unaffected (`issueReviewedPreProofBatch` counts a non-issued member as unverified).
- Detached attestation: `captured.unavailable !== 0` -> `SUPPLEMENTAL_UNAVAILABLE` (the existing reason).
- A reader that answers with no row for a field is genuine absence and proceeds, unchanged.

Test: `tests/pre-review.test.mjs` "S201: optional source outage refuses the member with no proof; genuine
absence proceeds". Reader throws, no reader, partial outage and malformed result each return
`PRE_REVIEW_SUPPLEMENTAL_UNAVAILABLE` with issued 0 and zero original reads. A reader that answers with no
row passes the gate and reaches the material read (refused there only by the fixture's historical scope).

Behaviour change the owner should know:
- Members whose signed authority lists optional fields, when no supplemental reader is bound, are now
  refused rather than proved on absence. The protected runtime must bind the reader for those members to
  issue. This is the intended fail-closed state. It is not a production outage for members without listed
  optional fields.

## 3. P0-C cross-wake starvation beyond the examine bound: NOT fixed here, owner decision needed

Facts (verified in code):
- `server/collection/detached-pre-walk.mjs:1-12` (S199): the walk stores nothing across wakes. Its
  rotation lives in process memory for one wake, and "attestation state lives in the database, so a
  restarted process derives the same walk from the same rows".
- `server/collection/signed-day.mjs` `processDetachedPreAttestationPage`: every member, including an
  already attested one, is read through `c.read`, and each read consumes examine budget. An attested
  member therefore spends the same budget as work that is still needed.
- Consequence: a wake whose early pages are fully attested never reaches later pages. The next wake starts
  at the same pages, so the later members starve until they expire.

Why a local fix would be partial (not made):
- A page-level presence prefilter (`createProductionDetachedPreAttestationPresenceReader` batched per page,
  attested members not counted against examine) removes per-member cost. It still cannot pass more than
  `DETACHED_PRE_WALK.pageLimit` (24) fully attested pages, because the walk has no durable position. Beyond
  that the same members are first again on every wake. That is a bounded mitigation, not the durable fix.

The durable fix needs a database-derived or stored selector, which is a database change:
- Option A (recommended): a read-only SQL selector that excludes attested member references before the page
  is returned. The walk stays stateless, matching the S199 rule. Needs a reviewed migration and an
  independent SQL review (same path as the other V-series functions), and no new write grants.
- Option B: a durable cursor row per scope. Simpler to reason about, but it is a new stored state written by
  the protected job, so it needs explicit owner authority for the write path.

Decision needed from the owner: choose A or B. I have not chosen for the owner, because both touch the
database schema and the audit requires owner or independent authority for that.

## 4. Gate status after this checkpoint (honest)

- G05 reconciliation: done by S200.
- Held-shard false idle (S200 audit section 4): fixed in S201, tested, CI-verified on `4e46671e1`.
- S198 optional-peer read error as absence: fixed in S202 (`a10370190`), offline-tested; CI on the release head pending.
- P0-C cross-wake starvation: design recorded above; durable fix needs owner decision A or B.
- POST settlement cursor starvation (G10/G15): not yet reviewed in this checkpoint; the POST path has a
  stored scan cursor, so a separate review is needed before any claim.
- G14 remaining horizons (T24, witnessed T6, native-tier T6, T90): not started; needs the governing
  horizon documents read first. Not claimed.
- G14 signer and reviewed association policy: owner-only or independent authority. Not generated, not
  claimed.
- G10/G15 POST route, settlement scope, association policy: absent. Not invented. Owner or independent
  authority.
- G11 Cycle 2: owner-only signed plan, budgets and rights approvals. Not claimed.
- G16 earliest-expiry scheduling and deadline-pressure proof: not started in this checkpoint.
- G17 recurrence prevention: AGENTS.md rules 5 and 6 added (S201, S202).
- Skipped tests (10) and the S198 empty catches: not yet audited in this checkpoint.

## 5. Local verification (macOS)

- Targeted PRE-contract group (15 files): 155/155 pass (S201 release before this commit).
- New S201 tests: `tests/pre-review.test.mjs` S201 test passes.
- Full suite `tests/*.test.mjs`: 1350 tests, 1332 pass, 8 fail, 10 skipped. The 8 are the known
  macOS-only set (G08 x3, S114 x4, the replit simulation's BSD `mktemp` suffix). The replit simulation also
  fails on the untouched `fbcada09f` checkout, so it is pre-existing.
- Local PostgreSQL is 14.20; the authentic PG16 suite needs PG16 plus the pinned contracts checkout, so it
  is verified only by CI.

## 6. Release state

- Release head: the commit that carries this checkpoint. CI, pin move, rebind, no-paid census and candidate
  artifact are run against that exact SHA. Results are reported in the owner summary, not rewritten here.
- Relay pin before this bundle: `4e46671e1` (the previous green head, S201). Children defer on this head
  until the pin moves; that is the designed pause.
- The candidate for `4e46671e1` was verified (usable, lanes true, 14 roles, zero missing allowlisted, zero
  credential matches, sha256 673c6ca1...). It is superseded by the bundle head, so the owner should install the
  bundle head's candidate, not `4e46671e1`'s.

## 7. Not touched

- Pilot branch and main: not modified. UV020 paid operations: not reactivated. TravnrClockRelay managed cron
  backup: not disabled. No secret values printed. No signer generated. No POST packages invented.
