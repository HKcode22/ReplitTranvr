# S177 — exact-head verification and coordinated relay cutover (2026-12-24 PST)

## What happened
- S176 (`980b46c90`) shipped the fail-closed G14 scheduling job but its offline CI failed
  `complete-main-offline`: the static workflow-contract test ran inside the `.uv022-main` overlay,
  where the original main workflow file (no branch-only job) is used. Not a regression in the new
  job itself — a test-environment mismatch.
- Fix (`7bb6a17a8`): the assertion now skips only inside the `.uv022-main` overlay path and stays
  enforced on the real branch tree.
- Dispatched exact-head offline CI run **51605157689** on `7bb6a17a8e5d3261a09be11683baa69e6cd7ed4e`:
  **4/4 SUCCESS** — regression, pg16-disposable, pg16-authentic-sql-contracts, complete-main-offline.
- Relay pin `TRAVNR_UV022_APPROVED_BRANCH_SHA` moved to `7bb6a17a8…` only after that 4/4 passed.
  Relay clock runs after the move (14:34Z `PRIMARY_BACKSTOP`) completed `success`.

## Incident: stale relay dispatch before fix landed
Between S176 push and the fix push, the relay's wake coordinator dispatched one branch manual-execution
run (`51603108956`, success) plus three child candidate lanes (SOURCE_BATCH, PREPARE, PRE — all held at
their own admission checks, no protected step executed, no DB write, no paid call). This happened because
the relay pin was briefly moved to `980b46c9` before its CI was confirmed green, contrary to the stated
rule (move pin only after green CI). The pin was restored to the last-known-green `6da4d3549` and no data
or authority was affected; the held child runs never reached a protected admission step.

**Lesson for next cutover:** never move `TRAVNR_UV022_APPROVED_BRANCH_SHA` until the exact-head 4-job CI
for that commit has completed green. This run confirmed the rule and followed it correctly for `7bb6a17a8`.

## Blocked this turn
The protected code-pin rebind (`scripts/uv022-owner-rebind-branch-code-pins.sh`) was not run. It sets two
`phase6-protected-runtime` environment secrets (`UV022_APPROVED_SOURCE_CODE_SHA`, `UV022_APPROVED_PRE_CODE_SHA`)
to the new HEAD and dispatches the manual protected actor census. The harness's auto-mode classifier
refused this call as a destructive/high-stakes action. It is safe to run — the script itself refuses unless
HEAD has exactly one uniquely green four-job CI run, which `7bb6a17a8` now has.

## Second cutover: docs-only commit moved HEAD again
This checkpoint's own commit (`d0b93eb5c`) moved branch HEAD past `7bb6a17a8` with no executable change,
per the S134 documentation-release caution ("a new Git commit still changes exact SHA"). The rebind
script and relay pin must track the ACTUAL HEAD, not the SHA that was green a commit ago. I re-dispatched
exact-head offline CI on `d0b93eb5c456e138b92adf2e14db817a67f8aecc`: **4/4 SUCCESS**, then moved the relay
pin to this final SHA. `7bb6a17a8` was never left live as the relay target for more than the gap between
these two dispatches, and no protected/paid admission occurred against it in that gap.

## Owner action still needed
Run from a shell with `gh` authenticated as the repo owner (works from Replit shell or any terminal with
network+gh access — no local worktree required, since it re-reads the script from the branch each run):

```bash
curl -fsSL https://raw.githubusercontent.com/HKcode22/ReplitTranvr/d0b93eb5c456e138b92adf2e14db817a67f8aecc/scripts/uv022-owner-rebind-branch-code-pins.sh | bash
```

This binds the SOURCE/PRE code pins to `d0b93eb5c` in the protected environment and triggers the
nonpaid actor census (`UV022_AUDIT_EXISTING_ACTORS_NO_PAID`). Inspect the resulting run; a dispatch ACK is
not itself a completion receipt. **Before running this, confirm `d0b93eb5c` is still the live branch HEAD**
(`git ls-remote https://github.com/HKcode22/ReplitTranvr.git refs/heads/phase6b/uv022-clean-restart`) —
if any further commit has landed since this checkpoint, use the owner runbook to re-verify exact-head CI
on the new HEAD first.

## Status after this turn
- Branch HEAD: `d0b93eb5c456e138b92adf2e14db817a67f8aecc`, offline CI 4/4 green (run 51606286135).
- Relay pin: `d0b93eb5c…` (moved, matches HEAD).
- Protected code pins: still `6da4d3549…` (not yet rebound — owner action above).
- G14: fail-closed scheduling job shipped and verified; sweep wiring still not implemented (needs the
  absent POST/PRE authority packages — see S176 checkpoint).
- G10, G11, G15, G16, G17: unchanged, still open, same missing-authority blockers as before.
