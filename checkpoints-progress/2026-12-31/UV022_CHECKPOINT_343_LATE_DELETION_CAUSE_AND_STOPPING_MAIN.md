# Checkpoint 343: why deletion kept failing, and moving it off main

Written December 31, 7:40 PM Pacific.

## The failure

The deletion run on main (`phase5-primary-fids-expiry-no-provider.yml`) failed every 10 to 20 minutes,
reporting private packets past their deadline. Its log showed one more due packet than "metadata" packet
for each record written.

## Cause

Each record leaves two private packets that expire at its cutoff: the field proof and the lane readback.
The status function from V0108 treats a readback as digest-only metadata only when every field it names is
an exact source field or a link field. `buildLaneReceipt` also writes derived inputs
(`airport_congestion_1h`, `origin_metar_wind_kt`, `origin_metar_visibility_m`) with the disposition
`REVIEWED_DERIVED_BUCKET`. Any readback naming one was counted as provider evidence past its legal deadline.
The readback holds digests, not values. No provider original was late.

## Repair

V0133 replaces only the status function and adds that one case, limited to those three field names and the
research purpose. New profile `V0133_DERIVED_PROOF_METADATA`; the deletion job accepts it and still pins the
function bodies. Tested on a local PostgreSQL 14 (production is 16): with a derived input the old function
counts 0 metadata packets and the new one 1; another field named as derived, the wrong purpose, or an extra
key are still counted as hard due; running the migration a second time is refused.

## What ran on main

| Deletion | Before | Release 139 |
| --- | --- | --- |
| Provider boards (primary) | main | branch job `protected-branch-retention-due-only`, asked for on each wake |
| Private proofs | main | same branch job |
| Research data (phase 7) | main only, no branch job | new branch job `protected-branch-research-expiry` |

The research job uses the existing two expiry logins and the same code the branch already had
(`server/collection/research-expiry.mjs`). The relay gets `TRAVNR_UV022_MAIN_RETENTION=0` (pull 59).

## Not yet proven

Nothing here is released. Neither branch deletion job has run against production. Main keeps deleting until
it has. Steps and order: checklist items 173 and 174.

## Checks

Node tests no failures, vitest 291 passed and 30 skipped, governance verify passed, release audit with no
unclassified file; relay 355 tests passed.

Commit `9388dab5e` carries this checkpoint's title but holds only the tier entry; this file and the
checklist are in the commit after it.

## Correction, 7:43 PM

The first version of release 139 named the new profile in the outer check only; the inner deletion code
refused it. Fixed and covered by a test. Also: main's deletion job compares the function body and reads the
same profile variable, so V0133 must wait until main's deletion is off (item 173 after item 174). Under the
new profile the branch accepts either reviewed function body, so setting the variable first leaves no gap.
