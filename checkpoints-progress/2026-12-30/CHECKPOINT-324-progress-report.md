# Checkpoint 324: 24-hour groundwork, switched off

2026-12-30 UTC. Release 118 passed CI (run 52857083304) and its three production checks.

**Release 119, nothing changes for Cycle 2**

- `t24Records.enabled` (off): a later cycle package carries the 24-hour review fields. Tested: the current
  package is refused by the 24-hour check, a switched-on one is accepted.
- Truthful 6-hour wording for a cycle with 24-hour records, carried through signing and matching.
- V0132, the database read without the three clauses: written, not applied to production.
- Witness review: draft in `config/phase6b/reviews/t24-witness.md`, waiting for the owner.

**Still open:** the job that publishes and signs 24-hour packets, a database test with all three horizons,
resuming the paid requests, and the owner's choice of cycle.
