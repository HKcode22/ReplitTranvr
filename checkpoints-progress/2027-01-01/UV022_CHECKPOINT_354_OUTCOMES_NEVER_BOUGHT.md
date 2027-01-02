# Checkpoint 354 — no outcome was ever bought (Jan 1, about 7 PM Pacific)

## What failed
Every outcome job from about 9:08 AM Pacific ended with a fixed HELD line. The day's draft held 16 requests.
`compileDetachedPostSupply` (publisher, supply reader, and through it the purchase preflight) allowed 12 entries
and 36,000 bytes. The composer and signer allow 20. So signing passed and everything after it failed.
No outcome units were reserved and no bundle was stored.

## Why tests missed it
The compose test asked only the signer. The full-chain database test drafts a few requests.

## What is lost
Cycle day 1 records cannot be labelled. The match policy contains the release's code ID, so attestations made
under `c4a0c2557` do not match under a later release, and the outcome jobs cannot work on `c4a0c2557`.
The records remain as unlabelled features.

## Changed
- Limits 12→20 and 36,000→80,000 bytes, with a test for 16 and 20 requests through signer and publisher.
- Outcome jobs print a fixed reason code and place (`scripts/uv022-held-reason.mjs`), never a value.
- Stored answers count from the binding, not from the response row that cleanup removes.
- Training drops records marked excluded, including when a label is supplied from outside.

## Not yet proved
No outcome has been bought or matched in production. Release at or after 3:00 AM Pacific Jan 2, in the release
guard's gap and before day 2's 6-hour records.

## Open
Checklist items 198 to 203.
