# S186 — Role plan confirmed on live HEAD, G10 finding corrected, G17 F026/F041/F042 read

Date: 2026-12-25, about 01:00Z (about 17:00 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 7 hours remain.
Branch: `phase6b/uv022-clean-restart`. HEAD unchanged from S185: `768bfba14`.

## 1. Role-plan install confirmed with a fresh census (not the one that produced the candidate)

Owner installed the `plan7` candidate (S185) with:
`UV022_PROTECTED_ROLE_PLAN_BASE64`, `UV022_PROTECTED_ROLE_PLAN_SHA256` for
`768bfba14a289aeb7f99de031d7fc35bcfeb07eb`, confirmed `DONE`.

Agent then dispatched a SEPARATE fresh census, run
[51693177651](https://github.com/HKcode22/ReplitTranvr/actions/runs/51693177651),
to verify the installed secret against the live database independently of the run
that produced the candidate. All seven scopes:

| Scope | Result |
| --- | --- |
| lane:SOURCE | READONLY_MATCH_NOT_PAID_GO |
| lane:PREPARE | READONLY_MATCH_NOT_PAID_GO |
| lane:PRE | READONLY_MATCH_NOT_PAID_GO |
| lane:POST_ACQUIRE | READONLY_MATCH_NOT_PAID_GO |
| science:POST_REVIEW_ISSUE | READONLY_MATCH_NOT_PAID_GO |
| science:POST_REVIEW_PUBLISH | READONLY_MATCH_NOT_PAID_GO |
| science:POST_SETTLE | READONLY_MATCH_NOT_PAID_GO |

This is the first checkpoint this cycle where the installed role plan is verified
green on a run distinct from the one that built the candidate.

## 2. G10/G15 correction: the earlier framing in S184/S185 was wrong

S184 and S185 treated "the relay never dispatches the POST acquire/settlement confirm
value" as an open question about continuity. This checkpoint corrects that.

Evidence gathered this checkpoint:
- Listed non-skipped job names across the last 15 manual-workflow runs on the branch
  (relay-triggered and agent-triggered): only `protected-branch-source-batch-no-provider`,
  `protected-branch-current-pre-enrollment`, `protected-branch-current-later-pre`,
  `protected-branch-one-wake-dispatch`, `protected-branch-existing-actors-readonly`
  appear. `protected-branch-detached-post-acquire` never appears.
- Read the job's own `if:` condition
  (`.github/workflows/phase6-private-transport-two-login-readonly-manual.yml:531-534`):
  it runs only on `inputs.confirm == 'UV022_ACQUIRE_SIGNED_DETACHED_POST_ONE'` or
  `'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO'`, both manual `workflow_dispatch` inputs.
  Its own header comment at line 526 says: "No cron, automatic paid child, second
  physical ledger or inherited recovery locator."
- Ran the existing `scripts/uv022-automation-wiring-audit.mjs`
  (`inspectWiringFromRepo()`), which statically checks the manual workflow file for
  any `schedule`, `push` or `pull_request` trigger. Result:
  `registeredManualOnly: true`, `cronLiveVerified: false`,
  `retentionApplyInstalled: false`, `providerCalls: 0`, `paidGo: false`.

Conclusion: POST acquisition never running automatically is not a missed wiring, a
starvation bug, or an instance of F041 ("green ACK mistaken for active timing"). It is
the verified, intended design: POST acquisition stays manual-only, unarmed, until an
owner explicitly decides to connect it to a cadence. That decision is exactly what
G10's "continuous ... supply" requires, and it is a go-live / risk decision, not a code
defect. Writing code that adds a schedule or auto-dispatch for
`protected-branch-detached-post-acquire` would be the agent unilaterally arming paid
route acquisition. That is not done here, for the same reason the agent has not
generated or installed signing private keys: it is the one decision that has to be the
owner's, made deliberately, not a side effect of an engineering pass.

What this leaves open for G10/G15, stated precisely: the selector code itself
(`selectUnboundReviewedPostCandidate`, read in S185) is ready to be called repeatedly
and will return the next unbound candidate each time. The missing piece is an owner
decision on a cadence (a schedule, or a relay confirm value) to call it continuously,
plus the POST outcome private key (S182 section 8c, not yet set) so the issuer can
actually sign when dispatched. Both are owner decisions. No further code change is
needed to make G10/G15 code-ready; the remaining work is the owner's authorization step.

## 3. G17 audit: F026, F041, F042 read against the branch

| ID | Register text (verbatim key clause) | Current branch relevance |
| --- | --- | --- |
| F026 | "Early days had no linked PRE despite actual original bindings; later signed windows elapsed... lost opportunities remain lost." | Historical loss, Cycle 1. Not reproducible or reversible by code. No branch action. |
| F041 | "Stale native schedules and active timing... neither green ACK nor idle worker proves active timing." | Checked directly against POST acquisition in section 2. Not reproduced: the branch does not claim POST is active when it only has an idle ACK; `registeredManualOnly` makes the idle state explicit and verifiable, not disguised as live. |
| F042 | "Protected POST admission, publication and settlement... actual post-watermark outcome remains to be demonstrated." | Still true and still open. This is the same gap as G10/G15: admission code exists (S185 section 3), but no live demonstrated outcome exists, because POST is not armed. Confirmed, not newly found. |

No F026/F041/F042 defect was found reproduced in the current branch code. F042 remains
an open demonstration gap, consistent with G10/G15 OPEN, not a new or hidden defect.

## 4. Gate status

Unchanged: G10, G11, G14, G15, G16, G17 OPEN. G01-G09, G12, G13 closed. No gate
closed, reopened, or newly identified this checkpoint. The G10/G15 correction in
section 2 narrows what "open" means (a cadence/arming decision, not a missing
selector), it does not close the gate.

## 5. Owner steps still outstanding

- Private signer keys (S182 section 8c): `P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64`,
  `P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64`. Not set.
- Decision on a POST acquisition cadence (section 2). Not made. Recommended default:
  leave manual-only until the signer keys and a reviewed cadence are both ready;
  arming early would let the protected runtime acquire and settle real routes.
- Cycle 2 (G11): signed plan and scientific/rights/budget approvals, per S184 section 5.

## 6. What changed in this checkpoint versus a routine status update

This checkpoint retracts a specific earlier claim (S184/S185's "continuity question
not yet concluded" framing) once direct evidence (job dispatch history, the job's own
`if:` condition, and the existing wiring audit) showed the real answer: by design, not
by gap. Recorded here rather than silently revised, per the owner's standing
instruction that checkpoints be detailed and accurate about where things actually stand.
