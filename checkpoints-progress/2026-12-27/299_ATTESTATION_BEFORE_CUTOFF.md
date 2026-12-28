# 299: a kept record can now be attested before its cutoff

Date: 2026-12-27. No provider request, no production database change.

## What was wrong

The step that signs a kept record so an outcome can be linked to it later would have produced
nothing in Cycle 2:

1. It ran once per wake. A record can be signed only between its write and its cutoff, about
   three minutes.
2. It searched without the rules for flights that have no leg ID, which is all of Cycle 2.
3. Four settings it reads were never stored.

## What changed

- The job loops through the window (`scripts/uv022-session-loop.mjs`), signing and publishing in
  separate processes, neither holding the other's secrets.
- The record search uses the signed rules for flights without a leg ID.
- The four settings are computed from signed values already stored
  (`scripts/uv022-detached-settlement-compose.mjs`).

## Proof

- Local tests: 1,518, of which 1,508 pass, 10 skipped, none failing.
- PostgreSQL 16 practice run 52201603804: record written, attested, published and read back before
  its cutoff. Three earlier runs failed on faults in the practice setup (a placeholder digest
  and a missing table grant).

## Still needed

- Owner approval of `config/phase6b/reviews/detached-association.md`, then
  `UV022_PRE_ATTESTATION_INTENT_ENABLED=1`. Until both, nothing is attested.
- No outcome is requested or labelled yet (items 8 to 13 of the remaining-work list).
- A release voids signatures made in the previous 24 hours (item 36).
