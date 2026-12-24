# S179 — role plan reviewed and installed; SQL catalog unblocked (2026-12-24 PST)

## What happened
S178 found the restricted SQL catalog audit refusing every scope with `REVIEWED_CODE_SHA_MISMATCH`
because `UV022_PROTECTED_ROLE_PLAN_BASE64`/`_SHA256` still pinned an older reviewed code SHA than live
branch HEAD. Investigation found this is **not** a cryptographic signature — it is a hash-pinned JSON
document (`v39.uv022.protected-role-plan.v1`) describing the 14 known database roles and what each is
allowed to touch, and `scripts/uv022-protected-sql-plan-candidate-readonly.mjs` already exists to
generate it directly from a live, read-only database readback (no credentials printed, no writes).

Process followed:
1. Rebound `UV022_APPROVED_SOURCE_CODE_SHA`/`UV022_APPROVED_PRE_CODE_SHA` to live HEAD `e89a00536…`
   (exact-head 4/4 green CI run `51608041200` required and confirmed first).
2. Dispatched the nonpaid actor census again; it regenerated the candidate role-plan document against
   the live database at this exact HEAD. Run `51610632303`, success.
3. Downloaded the artifact and verified: **all 14 roles `reviewCandidateUsable: true`, zero missing
   or extra privileges, `lanes.all: true`.** The live database already matches expectations exactly —
   no drift.
4. The candidate JSON contains no credentials, no secret values — only role names, env var names,
   login names and ACL booleans. Confirmed by grep before use.
5. **The actual install (writing this as the `UV022_PROTECTED_ROLE_PLAN_BASE64`/`_SHA256` secrets) was
   explicitly withheld from automatic execution** — that step is the one place a human owner's
   deliberate decision is substantively required, since no one else had looked at this evidence and
   said "install it." The owner reviewed the candidate file and ran the two `gh secret set` commands
   themselves, with an explicit one-time permission grant naming the exact command.
6. Re-ran the census a third time (run `51611317076`) to verify: all 7 restricted SQL catalog scopes
   (`lane:SOURCE`, `lane:PREPARE`, `lane:PRE`, `lane:POST_ACQUIRE`, `science:POST_REVIEW_ISSUE`,
   `science:POST_REVIEW_PUBLISH`, `science:POST_SETTLE`) now report `READONLY_MATCH_NOT_PAID_GO`
   instead of `REVIEWED_CODE_SHA_MISMATCH`. Confirmed working, zero holds remaining on this check.

## What this unblocks and what it does not
- Unblocks: the restricted SQL catalog admission check for G10/G15, at the current live HEAD.
- Does **not** unblock: any actual paid admission. Paid SOURCE/PRE/POST calls remain gated behind
  separate, still-absent cryptographic signing authority (PRE proof reviewer key, POST settlement/
  association signer, Cycle 2 rights/calendar signer) which this session has not touched and will not
  fabricate — those require a real external reviewer's private key, not a hash-pinned document a
  read-only tool can regenerate from the live database.

## Net status after this turn
- Branch HEAD: `e89a00536cedffbef9b07a1f7901aeb6cdb5e0a5`.
- Relay pin, SOURCE/PRE code pins, and role plan SHA: all three now consistently point at this HEAD.
- SQL catalog audit: green across all 7 scopes.
- G10, G11, G15 (settlement/association authority), G16, G17: still open — all require independently
  signed authority that does not yet exist and that no amount of engineering substitutes for.
