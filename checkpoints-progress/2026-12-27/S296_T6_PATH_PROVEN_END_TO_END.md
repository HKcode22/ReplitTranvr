# S296: the T-6h path works end to end on a test database (2026-12-27)

## Proven

Run 52107384255 (PostgreSQL 16, historical SQL, the job code itself, synthetic data): a signed
source response became two published records, two receipts and two proofs, both flights were
enrolled, and each was saved as a PRE record before its cutoff with no source value kept.
This is a test-database proof, not a production one. Nothing has been collected for Cycle 2.

## Losses found and fixed in code

1. Nothing produced the later-PRE packets, lane receipts or ran the proof issuer.
2. Each cycle needs a preservation-rule row that nothing created. Stage modes
   `check-preservation` and `preservation` add it; switch-on requires it.
3. Enrollment and PRE looked at one shard per process and starved the rest.
4. AeroDataBox's published flight item has no leg ID and no private or charter field, so every
   flight needs the no-leg-ID rules. A package without them published normally and kept nothing.
   Day preparation now refuses such a package.

## Still to do before Cycle 2

See `checkpoints-progress/UV022_GOVERNANCE_REMAINING_WORK.md`, section A.

## Added

Workflow `uv022-later-chain.yml` (about 22 minutes, separate from the five-job suite).
Nothing was removed.
