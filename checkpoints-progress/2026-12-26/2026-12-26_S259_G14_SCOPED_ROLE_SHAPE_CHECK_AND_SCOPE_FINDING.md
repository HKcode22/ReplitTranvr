# S259 — G14 real finding: PRE attestation is structurally post-deployment; new precondition check (Dec 26 UTC)

Parent `061538ab0040c7359942457cf993dc384dd76101`. Response to the owner's
request to design and finish G14's remaining "protected PRE attestation and
scheduling integration" item.

## Real finding, not a script gap

Read `server/collection/pre-attestation.mjs` in full. Its
`createProductionDetachedPreEvidenceReader`'s `prepare()` step queries
`detachedPreScopedSignature` (`phase7_private.read_detached_t6_pre_commit_v39`)
against the scoped role `phase7_post_scoped_prod20261120`, looking for an
**already-committed** PRE row (`NO_COMMITTED_SCOPED_ROW` is the explicit
not-issued reason when none exists). That committed row is written by the
live, running collection pipeline during an actual monitored flight -- it
cannot exist before deployment has started capturing real flights.

This means G14's "scheduling integration missing" item is not a script that
can be finished pre-deployment in the way G10's review-assembler was. It is
structurally a Stage B/C item (per the S254 governance amendment already
agreed: Stage A/B/C rescoping for G14-G17 means mechanical readiness, not a
completed live run, is the bar). No code or script can manufacture a
committed PRE row without a real flight actually being monitored.

## What IS a legitimate pre-deployment check

Everything the scoped-role query (`scopedClock()` in `pre-attestation.mjs`)
checks about the **actor itself** -- not the data -- is real, verifiable,
and does not require any live flight:
- `phase7_post_scoped_prod20261120` exists as a role
- it is not superuser, not createrole, not createdb, not bypassrls, not
  replication, not a member of any other role
- it has USAGE but not CREATE on schema `phase7_private`
- it can EXECUTE the one scoped function, with no PUBLIC EXECUTE grant
- it has no direct SELECT/INSERT/UPDATE/DELETE/TRUNCATE/TRIGGER grant on
  any of the 11 named relations

## What was built

`scripts/uv022-owner-pre-role-shape-check.mjs` -- a new read-only,
owner-temporary-shell-only script (same CLI gating pattern as
`uv022-cycle2-frame-readonly.mjs`: refuses to run under
`GITHUB_ACTIONS==="true"`, requires `DATABASE_URL`, single
`REPEATABLE READ READ ONLY` transaction, 8s statement timeout, always rolls
back). It reuses the exact SQL shape already proven correct in
`pre-attestation.mjs`'s own `scopedClock()` query, run against the role
itself rather than inside a live attestation. Verified locally:
`node --check` passes, and `node --test tests/uv022-static-integrity.test.mjs`
passes all 9 cases unchanged -- the new file needed no addition to any
reviewed-exception list, since it contains no destructive statement and
executes no SQL itself outside its own gated CLI block.

No code in `server/collection/` changed. No DDL, no role grant, no write.
