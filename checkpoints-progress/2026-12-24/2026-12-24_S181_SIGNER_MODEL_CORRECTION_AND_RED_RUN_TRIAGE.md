# S181 — Signer model correction, red-run triage, secret-state audit, next exact steps

Date (UTC): 2026-12-24, after 23:12Z. Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z).
Branch: `phase6b/uv022-clean-restart`.
HEAD at the time of this checkpoint: `93b91e6c5161924808836e0f081381fb267e434a`.

## 1. Red X marks — what they are

Three branch runs created 2026-12-24T23:08:47Z, each failed. Their IDs are
`51683780176`, `51683780141`, `51683780198`.

- Cause: the relay wake dispatched child lanes 13 seconds after the relay pin
  `TRAVNR_UV022_APPROVED_BRANCH_SHA` moved to `93b91e6c5`, but before the protected
  code pins (`UV022_APPROVED_SOURCE_CODE_SHA`, `UV022_APPROVED_PRE_CODE_SHA`) were
  bound to that same SHA.
- Evidence: the failing step `Verify exact clean-branch actor and separate paid
  child before opening restricted reader` printed
  `UV022_ADMISSION_HOLD_SOURCE_BATCH_APPROVED_CODE_PIN` and exited 2.
- Effect: the run stopped at an admission check before any provider call.
  Nothing was written to a database.
- Pattern: same stale-dispatch pattern recorded in S177. Historical.
- Later runs on the same SHA are green:
  - `uv022-offline` `51682928412`, 4/4 jobs success.
  - Census runs `51683750540`, `51683825331`, `51684033414` and `51684230904`, all success.

## 2. Code pins

- The code-pin rebind was run on `93b91e6c5` and completed. The output printed
  `UV022_BRANCH_CODE_PINS_BOUND_PROTECTED_ENVIRONMENT`.
- Secret timestamps confirmed in `phase6-protected-runtime`:
  `UV022_APPROVED_PRE_CODE_SHA` at 23:12:06Z,
  `UV022_APPROVED_SOURCE_CODE_SHA` at 23:12:05Z.

## 3. Role plan — still stale

- Census `51684230904` on `93b91e6c5` reported all 7 SQL catalog scopes
  `HOLD_NOT_PAID_GO`.
- Cause: `UV022_PROTECTED_ROLE_PLAN_BASE64` and `_SHA256` were last written
  2026-12-24T15:22Z. Their `reviewedCodeSha` is the earlier `050585776`.
- Fresh candidate from run `51684230904`, artifact
  `uv022-sql-role-contract-93b91e6c5161924808836e0f081381fb267e434a`:
  - `reviewCandidateUsable: true`, `lanes.all: true`.
  - 14 of 14 roles with empty `missingAllowlisted`.
  - `ownerApprovalGranted: false`, `independentCatalogReviewerApproval: false`.
  - SHA256 of the candidate JSON:
    `c366d2307a32529afbdda1b72e78801ebd0a9f48d4159be2012ee400fb7a9599`.
  - Grep for password, URL-with-credentials and api-key patterns: clean.
- Local copies: `/private/tmp/claude-501/s/131668708541/scratchpad/plan3.b64` and
  `/private/tmp/claude-501/s/131668708541/scratchpad/plan3.sha256`.

## 4. Signer model — corrected

The earlier explanation (a human holds each key and signs by hand) was wrong.
The code is an automated model:

| Signer | Where the private key is read | Public material the code needs |
|---|---|---|
| PRE proof reviewer | `P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64`, used by `scripts/uv022-one-wake-runtime.mjs:144` for ISSUE_PRE_PROOF | `P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64` and `P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256`, both required in the PRE runtime env list |
| POST outcome / settlement signer | `P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64`, used by `scripts/uv022-branch-post-signed-review-runtime.mjs:219` | `P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256` only. The public key is derived from the private key at run time and checked against the fingerprint (line 222). |
| PRE lane-evidence authority | no private key in code (verify-only) | `P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64` and `..._FINGERPRINT_SHA256` |
| Cycle 2 rights/calendar signer (G11) | no secret slot exists anywhere in the code | not wired yet — code work needed |

Two decisions this implies, not defaults:
1. The PRE proof reviewer and POST outcome private keys must be stored as
   protected-environment secrets. Storing them lets the automated protected runtime
   sign without a person present for each signature. That is the designed behavior.
2. Key generation must happen on the owner's own machine. I do not generate
   signing keys, because that would mean I created the signing authority.

## 5. Secret state at this checkpoint (names only)

Present in `phase6-protected-runtime`:
`UV022_APPROVED_PRE_CODE_SHA`, `UV022_APPROVED_SOURCE_CODE_SHA`,
`UV022_PROTECTED_ROLE_PLAN_BASE64` (stale), `UV022_PROTECTED_ROLE_PLAN_SHA256` (stale),
plus the other P5/P6 secrets.

Missing (required by the runtime or the signer design):
- `P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64`
- `P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256`
- `P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64`
- `P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64`
- `P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256`
- `P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256`
- `P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64`

Note: `P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256` is in the PRE runtime's
required list (`scripts/uv022-branch-pre-runtime.mjs` around line 181), so PRE
admission will hold until it exists, even though PRE does not sign with the POST key.

## 6. Owner steps (commands are given in the chat reply for this checkpoint)

1. Generate the PRE proof reviewer and POST outcome keypairs on the owner's own
   machine. Keep the `.key` files private.
2. Set the public-side secrets: PRE proof reviewer public key and fingerprint, PRE
   lane-evidence authority public key and fingerprint, POST outcome fingerprint.
3. Set the private-side secrets: PRE proof reviewer private key, POST outcome private key.
4. Reinstall the role plan for the new HEAD (commands in the chat reply), after a
   fresh census run on that HEAD produces a new candidate.

## 7. Still open

- Cycle 2 rights/calendar signer (G11): no secret slot or loader in the code. Code work
  needed before any key can be stored for it.
- G10 (full POST), G15 (POST / Packet B) depend on sections 4 and 6.
- G16 (deadline-aware retention) and G17 (cross-system commissioning) not started
  this session.

## 8. Process note

Every commit to the branch changes HEAD. Each change requires, in order: exact-HEAD
CI green, relay pin move, code-pin rebind, and a fresh role-plan candidate with its
owner reinstall. Doc-only commits are included in this chain. To keep the owner
steps bounded, batch doc commits and push checkpoints as one change where possible.
