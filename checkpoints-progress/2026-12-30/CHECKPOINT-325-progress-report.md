# Checkpoint 325 (2026-12-30): the 24-hour publish step

## Built
- `server/collection/t24-publish.mjs`: publishes and signs the 24-hour packets a source response
  still allows, one signed list per shard, in one transaction. A second run adds nothing.
- It runs inside the 6 and 90-minute record job, after their packets, and a failure in it cannot stop
  them. Receipts and field proofs cover 24-hour records through the same two stages.
- The record job reads the later reviewer's key only for a cycle with 24-hour records; the proof
  stage never receives it.
- No schema change: the existing private table already allows the two 24-hour row kinds.

## Off for Cycle 2
`t24Records.enabled` is false in `config/phase6b/pre-capture.json` and `T-24h` stays paused. Cycle 2's
package, records and database are unchanged. V0132 is written and not applied to production.

## Proven
Database chain run 52860364504 (disposable database): 24-hour packets stored, receipted, proved, and
read back by the collector's roster reader with 2 selected, 0 rejected, 0 held.

## Not proven
Enrollment, the PRE record and the witness for a 24-hour flight have not run end to end.

## Release 119 correction
Release 119 left out `config/phase6b/reviews/t24-witness.md`, so its CI failed and the clock stayed
pinned to release 118 (no run was due). Release 120 adds the file.

## Test fix
The database chain run that moves the clock failed when started near UTC midnight, because outcome
requests are held until after it. The test now starts past midnight. No product rule changed.
