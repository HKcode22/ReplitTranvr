# S188 — New-gate audit, F051 verification, PRE admission hold evidence

Date: 2026-12-25, about 01:10Z (about 17:10 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 6.75 hours remain.
Branch: `phase6b/uv022-clean-restart`. HEAD: `2bedb3598` (S187).

## 1. Scope of this checkpoint

Owner gave the agent lead/authority on this project and asked for two things directly:
(1) that everything audited, or being audited, is documented so it's known; (2) that
the agent itself look for code problems that could repeat prior UV000-UV020 scientific
failures and propose new G's if it finds any, since the G's belong to the owner, not
the agent, to add or remove.

## 2. Owner-completed installs confirmed this session

Both installs the owner ran (pasted terminal, this session) are confirmed:
- `UV022_PROTECTED_ROLE_PLAN_BASE64`/`_SHA256` for HEAD `2bedb3598`, installed via the
  new Replit-portable `gh run download` + inline `base64`/`shasum` commands (no path on
  the agent's machine). Verified by a **fresh** nonpaid-actor census, run
  `51696649299`, dispatched after the install: all 7 catalog scopes
  (`SOURCE`/`PREPARE`/`PRE`/`POST_ACQUIRE`/`POST_REVIEW_ISSUE`/`POST_REVIEW_PUBLISH`/
  `POST_SETTLE`) read `READONLY_MATCH_NOT_PAID_GO`.
- `P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64` and
  `P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64`, generated and installed by the owner
  with self-contained `openssl genpkey`/`gh secret set` commands — confirmed by the
  pasted terminal's two `✓ Set Actions secret` lines.

## 3. What the new private keys do and do not unlock (tested directly, not inferred)

Dispatched the actual PRE-attestation job (`protected-branch-detached-pre-attestation`,
confirm value `UV022_RUN_SIGNED_DETACHED_PRE_ATTESTATION_NO_PROVIDER`) on HEAD
`2bedb3598` to see what happens now that both private keys exist. Result: it still
refuses, run `51696862438`, with:
```
UV022_ADMISSION_HOLD_PRE_ATTEST_NOT_WIRED
```
Reading its own diagnostic dump shows exactly why — not the keys:
```
PRESENT_P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256: 1
PRESENT_UV022_POST_REVIEWED_ROUTE_BASE64: 0
PRESENT_UV022_POST_REVIEWED_ROUTE_SHA256: 0
PRESENT_UV022_POST_SETTLEMENT_SCOPE_BASE64: 0
PRESENT_UV022_POST_SETTLEMENT_SCOPE_SHA256: 0
PRESENT_UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256: 0
PRESENT_UV022_POST_ASSOCIATION_POLICY_SHA256: 0
```
The signer keys are present and read correctly; the hold is because four separate
POST-side artifacts do not exist yet: the independently reviewed route (`...ROUTE_BASE64`/
`_SHA256`), the settlement scope, the settlement "Packet B" policy review digest, and
the association policy digest. Traced their consumers directly
(`scripts/uv022-branch-post-acquire-runtime.mjs`,
`scripts/uv022-branch-post-current-run-review.mjs`,
`scripts/uv022-branch-post-settlement-runtime.mjs`,
`scripts/uv022-branch-post-lifecycle-preflight.mjs`,
`scripts/uv022-branch-post-signed-review-runtime.mjs`). These are exactly the
"independently reviewed route supply" artifacts G10/G15 already require and that
S184-S186 traced as absent. **This is not a new problem — it is direct runtime
confirmation of the already-open G10/G15 gap, now evidenced by an actual failed run
instead of only by code reading.** Installing the signer keys was necessary but not
sufficient; the route/settlement/association policy documents are a separate,
owner-and-reviewer deliverable, not something this module alone can produce.

## 4. New-gate audit: cross-referencing every F-register entry against G01-G17

Owner's ask was specific: look for anything that could repeat a historical scientific
failure and is not already covered by an existing gate. Did this by exact text
matching, not by feel:

- Extracted every `F0xx` ID in `CURRENT_GOVERNANCE/TIERS/TIER_F_FAILURES.md` (60
  entries) and every `F0xx` ID cited anywhere in
  `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md` (17 entries).
- 43 F-ids are not cited by number anywhere in the closure document. Of those, 20 carry
  a register status of `NOT_CLOSED` (the rest are `CLOSED`, i.e. already resolved and
  presumably dropped from the G text for that reason): F003, F011, F012, F016, F019,
  F020, F021, F023, F024, F030, F031, F036, F037, F038, F039, F044, F045, F051, F053,
  F054, F060.
- Read each of these 20 against the current G01-G17 topic list (source authentication,
  PRE cutoff-safety, retention, POST route review, Cycle 1/2 rollover, SQL role
  contracts). Every one of them falls inside the *topic* of an already-open gate (most
  under G14's "original source identity / cutoff-safe PRE" language, a few under G10/
  G15's POST-route language, one — F060 — under the T24 witness chain that G14 also
  covers); none describes a mechanism outside what G01-G17 already names. The closure
  document's G rows cite a representative F-number subset per gate, not an exhaustive
  list, so an F-id's absence from the text does not by itself mean it is untracked.

**Conclusion, stated plainly so it is the owner's call and not the agent's unilateral
verdict:** this pass found no failure class that sits outside G01-G17's existing
topics, so the agent is not proposing a new G number tonight. That is a negative
finding from one pass, not a guarantee — the owner may still want any of the 20 listed
above broken out into its own explicitly tracked line, especially F016 (concurrency/
HTTP 429 pacing — currently only described as "implemented... requires prospective
evidence", i.e. not yet proven under real load) and F036 (cancelled-wake root cause —
directly adjacent to the "red X" relay-retry triage done in S184/S185: both are about
not mistaking a workflow-level non-execution for a real incident). If the owner wants
either of those as its own numbered gate, say so and the agent will scope it precisely
rather than guessing at the requirement.

## 5. F051 checked directly against the signer-key change just made

F051: **"Proof reviewer key not independently bound. Assembler checked a lane public
key but not the actual proof reviewer key. Bind independent keys and digests to the
original review."** This is the single most relevant historical failure to re-check
tonight, because the owner just generated and installed the two PRE-side keys
(proof reviewer, lane evidence authority) this session.

Read `scripts/uv022-branch-pre-runtime.mjs` directly (not inferred): the proof reviewer
key/fingerprint (`P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256`, line 87-94) and the
lane evidence authority key/fingerprint
(`P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256`, line 117) are checked as
two **separate** values, against two separate secrets, and the code additionally
enforces they are distinct from each other and from four other forbidden values via an
explicit `Set` size check (line 138-139: `new Set([...forbidden,expected,
fieldProofTrust.reviewerFingerprintSha256]).size===6`). **F051's exact failure mode —
an assembler that checks the lane key but silently skips the proof reviewer key — is
not reproduced**: both are independently required and their distinctness is enforced
by construction, not by convention. No code change needed; this is a pass, documented
here so it's on the record rather than assumed.

## 6. What's still open, unchanged from S186/S187

G10, G11, G14, G15, G16, G17 remain open. G11 (signed Cycle 2 plan, budget, rights
approval) and the POST route/settlement/association policy documents (section 3 above)
are owner-and-reviewer deliverables, not code the agent can produce unilaterally — they
require an actual scientific/rights/budget decision about what routes and settlement
terms are approved, which this agent will not fabricate.

## 7. Next steps

1. Continue G17's remaining items (F014, F018 not yet re-checked this session).
2. If the owner wants F016 or F036 tracked as their own gate, scope and add it on
   their word, not unilaterally.
3. The route/settlement/association-policy documents (section 3) are the actual
   remaining blocker on the PRE/POST admission path now that both signer keys exist —
   flagging this plainly as the next real decision point, not a code task.
