# S187 — Real code added: C1->C2 atomic rollover candidate builder (G11/G16)

Date: 2026-12-25, about 01:30Z (about 17:30 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 6.5 hours remain.
Branch: `phase6b/uv022-clean-restart`. Pre-commit HEAD: `aec3e66ee` (S186).

## 1. Why this, now

The owner asked directly why no code in `server/` or `scripts/` had changed this
session, and pointed out that G's are the owner's to add or remove, not a fixed set
the agent gets to defend. Both points are correct and acted on here: this checkpoint
adds real code, found by reading the governance text's own open item rather than by
inventing a task.

## 2. The exact gap found

Governance (`CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md` line 7) requires,
for G11/G16: "transaction-coupled predecessor archive on only C1->C2 transition...
Requires original authorization disabled AND revoked before transition; successor must
be disabled, new authorization ID, exact namespace pins. No new role, grant, SECURITY
DEFINER, direct enable, rollback bypass, or production installation." S175's own note
lists "atomic full rollover, other native writers" as still remaining.

Traced what exists for this, by reading the actual files, not by inference:
- `scripts/uv022-cycle-authority-history.mjs` (S174): builds the DDL that adds the
  `cycle_namespace` column, the immutable history table, and the guard trigger that
  enforces the transition rule. It deliberately does NOT emit the transition UPDATE
  itself — its own offline test (`tests/uv022-cycle-authority-history.test.mjs`)
  asserts `doesNotMatch(sql, /UPDATE clean.adb_phase6_authorization SET/)`.
- `server/collection/closed-epoch-scope.mjs` (S175): reads and verifies the current or
  archived authority row after a transition has already happened. Read-only.
- `tests/cycle-authority-history-pg16.mjs`: the live PG16 fixture that exercises the
  guard trigger. It hand-writes the two-statement transition SQL inline, as a throwaway
  test fixture (`const transition=(enabled=false)=>q("UPDATE ...")`), never as a
  reusable, reviewable module.
- No file anywhere under `scripts/` or `server/collection/` builds the actual
  transition SQL as a candidate for an owner to read before running it for real.

This is the exact gap: the guard trigger that makes the transition safe exists, and
the read-side verification exists, but the write-side candidate — the thing an owner
would actually review and run — does not.

## 3. What was added

New file: `scripts/uv022-cycle-authority-rollover.mjs`.
Exports `buildCycleAuthorityRolloverCandidate(c1, c2, {successorAuthorizationId,
revokedAtUtc, authorizedAtUtc})`, returning a candidate SQL array, same style as the
existing `buildCycleAuthorityHistoryCandidate` and `buildCycleEpochNamespaceCandidate`:
no DB connection, no credential, no secret, pure function of its inputs.

What it builds, in order:
1. `LOCK TABLE ... IN ACCESS EXCLUSIVE MODE NOWAIT`.
2. Step 1: disables and revokes the predecessor row in place (same namespace, same
   manifest/calendar), matching the guard trigger's same-namespace branch.
3. A `DO` block that re-checks step 1 actually landed before step 2 runs.
4. Step 2: the namespace transition itself — sets `cycle_namespace=2`, the new
   manifest/calendar, a caller-supplied `authorization_id`, `authorized_at_utc`, clears
   `revoked_at_utc`, and hardcodes `enabled=false`. The successor is never enabled by
   this module; enabling it is a separate, later, explicit owner action, matching the
   governance requirement "successor must be disabled."
5. A second `DO` block that re-checks step 2 landed correctly.

Input validation, matching the existing sibling modules' strictness: both manifest and
calendar hashes must be distinct 64-hex-char SHA256 values; the successor authorization
id must be a plausible identifier (not the predecessor's; shape-checked, 6-64 chars);
`revokedAtUtc` and `authorizedAtUtc` must be exact ISO-8601 millisecond timestamps with
`authorizedAtUtc >= revokedAtUtc`.

New file: `tests/uv022-cycle-authority-rollover.test.mjs`, 3 tests:
1. Confirms the exact SQL shape, that the disable step appears before the transition
   step, that `enabled=true` never appears, and that no DDL/grant/commit/drop keyword
   appears.
2. Confirms refusal on non-distinct scope, on five different malformed
   `successorAuthorizationId` values, and on three different bad timestamp orderings.
3. Confirms the function is pure (same inputs, identical output) and that no
   network/DB client symbol appears in the generated text.

## 4. Test results

Local run, this module's tests only:
```
✔ S187 rollover candidate disables predecessor before transition and never enables the successor
✔ S187 rollover candidate refuses non-distinct scope, bad id, and bad timestamp order
✔ S187 rollover candidate is pure: same inputs produce identical SQL, no DB/network symbols
tests 3, pass 3, fail 0
```

Full local suite (`node --test tests/`): 7 failing tests, all the same macOS-only
tmpdir-symlink artifact already documented in S180 (`verifyDurableIntentDirectory`
refusing because `/var` resolves through `/private/var` on macOS), none touching this
new file. No new failure introduced.

## 5. What this does and does not close

Does: gives the owner a reviewable, testable way to generate the exact SQL for a real
C1->C2 rollover, instead of only having it exist as a disposable test fixture.

Does not: run it, connect to any database, generate an `authorization_id`, or decide
when a rollover should happen. Those remain owner decisions, same boundary as every
other candidate builder in this codebase. G11 is still open: the signed Cycle 2 plan
and the scientific/rights/budget approvals (S184 section 5) are still missing and are
not code tasks.

## 6. Next exact steps

1. Push this commit, then the usual cycle: exact-head CI, relay pin, code-pin rebind,
   fresh census, fresh role-plan candidate, owner install for the new HEAD.
2. Continue toward G17's remaining failure classes (F014 not yet read this session).
3. Owner: the two private signer keys and the POST cadence decision (S182/S186) remain
   outstanding and are not affected by this checkpoint's code change.
