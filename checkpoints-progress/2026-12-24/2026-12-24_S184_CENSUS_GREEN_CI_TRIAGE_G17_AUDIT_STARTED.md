# S184 — Census green on a875e8236, CI triage, G17 audit started, G11 and G10/G15 status

Date: 2026-12-24, about 00:05Z on 2026-12-25 (about 16:05 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 7.9 hours remain.
Branch: `phase6b/uv022-clean-restart`.
Pre-commit HEAD: `a875e8236d7b5028965b5d84a06862214661a3c5` (S183).

## 1. Owner steps completed (reported by owner, verified by census)

| Step | Owner result | Evidence |
| --- | --- | --- |
| Public-side secrets: PRE proof reviewer public key and fingerprint, PRE lane-evidence authority public key and fingerprint, POST outcome fingerprint | set, five `✓ Set Actions secret` lines | owner terminal output |
| Role-plan secrets for `a875e8236` (`UV022_PROTECTED_ROLE_PLAN_BASE64`, `UV022_PROTECTED_ROLE_PLAN_SHA256`) | set, `DONE` | owner terminal output |
| Census on `a875e8236` after install | run [51689563550](https://github.com/HKcode22/ReplitTranvr/actions/runs/51689563550), success | all seven scopes read `READONLY_MATCH_NOT_PAID_GO` |

Census scopes, run `51689563550`:

| Scope | Result |
| --- | --- |
| lane:SOURCE | READONLY_MATCH_NOT_PAID_GO |
| lane:PREPARE | READONLY_MATCH_NOT_PAID_GO |
| lane:PRE | READONLY_MATCH_NOT_PAID_GO |
| lane:POST_ACQUIRE | READONLY_MATCH_NOT_PAID_GO |
| science:POST_REVIEW_ISSUE | READONLY_MATCH_NOT_PAID_GO |
| science:POST_REVIEW_PUBLISH | READONLY_MATCH_NOT_PAID_GO |
| science:POST_SETTLE | READONLY_MATCH_NOT_PAID_GO |

This closes the S179 to S183 catalog-hold chain for the current HEAD. It is a
read-only catalog match, not paid authority and not an independent catalog review
(`independentCatalogReviewerApproval` is false in the candidate).

## 2. Owner steps NOT yet done (blocking PRE and POST admission)

- Private signer keys, `P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64` and
  `P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64`. Not set. The owner agreed to store them
  (decision recorded in S181 section 4). The runtime uses them automatically, so the
  owner runs the two commands in S182 section 8c after generating the keys in S182 section 8a.
- The public-key secrets set in section 1 match these private keys only after the
  owner generates the pairs with the S182 section 8a commands. Keep the same key files.

## 3. CI triage on `a875e8236` (the red X marks)

Runs on `a875e8236` with a failure conclusion:

| Run | Created (UTC) | Failed job | Reason in step log | Provider calls |
| --- | --- | --- | --- | --- |
| [51689013166](https://github.com/HKcode22/ReplitTranvr/actions/runs/51689013166) | 23:48:51Z | `protected-branch-current-later-pre` | `UV022_BRANCH_PRE_REFUSED_NO_REPLAY` with `UV022_BRANCH_PRE_SCOPED_ROLES`, exit 2 | none |
| [51689013150](https://github.com/HKcode22/ReplitTranvr/actions/runs/51689013150) | 23:48:51Z | `protected-branch-source-batch-no-provider` | `UV022_BRANCH_SOURCE_BATCH_REFUSED_NO_REPLAY`, exit 2 | none |
| [51687734487](https://github.com/HKcode22/ReplitTranvr/actions/runs/51687734487) | 23:38:47Z | `protected-branch-source-batch-no-provider` | `UV022_BRANCH_SOURCE_BATCH_REFUSED_NO_REPLAY`, exit 2 | none |
| [51687734642](https://github.com/HKcode22/ReplitTranvr/actions/runs/51687734642) | 23:38:47Z | `protected-branch-current-later-pre` | same family as 51689013166 | none |

Cause, traced:
- The schedule is not in the branch workflows. The external clock lives in
  `HKcode22/TravnrClockRelay` (`external-clock.yml`, "Travnr external clock relay (isolated)").
  Its `ROLLING_ROOT` and `PRIMARY_BACKSTOP` runs fire roughly every 10 minutes on `main`.
  Recent relay runs: `PRIMARY_BACKSTOP` 23:49:16Z, `ROLLING_ROOT` 23:48:21Z,
  `ROLLING_ROOT` 23:38:21Z, `PRIMARY_BACKSTOP` 23:34:19Z. All succeeded.
- Each tick dispatches the branch children for the pinned SHA. The first attempt of a
  slot runs. Later attempts of the same slot are refused by the no-replay guard
  (`REFUSED_NO_REPLAY`), which exits 2.
- The red X marks are therefore the no-replay guard working. No provider call was made
  and no database write is recorded for these refusals.

Decision (agent's call, recorded so the owner can overrule it): keep the guard and keep
the red X marks. Changing a no-replay refusal into a green skip would change the
safety signal, and this checkpoint does not justify that. The noise can be removed
later by the owner, through the relay clock's own slot ledger, not by weakening the
child guard. Owner option: pause the relay ticks only if the owner accepts losing the
backstop for the deadline window. This is not recommended.

Other failed runs in the list (`afd131f3e`, `93b91e6c5`, `ff74e159e`) are historical
and were recorded in S181 to S183.

## 4. G17 cross-system recurrence audit: started, evidence per failure class

G17 requires a call-graph audit against documented UV001–UV020 failure classes. This
checkpoint covers six classes with code evidence. It is not the complete audit.

| Class | Register text (summary) | Evidence in branch code | Result this checkpoint |
| --- | --- | --- | --- |
| F048 | Swallowed ROLLBACK error exposes success or uncertain state | `server/collection/signed-day.mjs:1392` `discard=true` initialized; `:1425` `c.release(discard)`; no path sets `discard=false` in `createStoredReviewPublisher`. Empty catch at `:1422` only skips a second ROLLBACK. | Checked. No defect: the connection is always destroyed. |
| F048 (other sites) | same | `server/collection/production.mjs:102` `rollbackAcknowledged` is set true only on success. `scripts/uv022-readonly-role-catalog.mjs:144` and `scripts/uv022-protected-sql-plan-candidate-readonly.mjs:164` are read-only clients, released with `release(true)`. | Checked. No defect found. |
| F034 | Relay ACK mistaken for actual execution | Branch children verify exact receipts before success. Relay ticks run children without treating ACK as execution (see section 3). | Partially checked. Not a complete trace. |
| F025 | Red jobs treated as production incidents | Section 3 is exactly this class. The red X marks are no-replay refusals, not incidents. | Confirmed for the four runs in section 3. |
| F018 | Restricted role differs from superuser fixture | Role-plan candidate and census (section 1) test the real restricted roles from the live catalog. | Covered for the seven scopes. |
| F015 | Retention baseline and recovery interruption | Retention is G16, still open. | Not audited here. |
| F014 | Executable SHA, policy anchor and manifest identity conflated | Pins are separate secrets; the census compares the role plan to live HEAD. | Not audited here. |

Engineering conclusion: the rollback discipline holds in the paths checked. No code
change is made for F048.

## 5. G11 Cycle 2: exact status

- Governance requires a distinct C1/C2 manifest and calendar namespace, a signed
  Cycle 2 seed and treatment, an atomic authority transition with the predecessor
  disabled and revoked, native PG16 acceptance and protected acceptance.
  Source: `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md`, lines 7, 29, 70, 87, 188.
- Code present: `scripts/uv022-cycle2-native-plan-compiler.mjs` (unsigned compiler, no
  signer, no DB). `scripts/uv022-cycle2-proposal-preflight.mjs` (draft validator; rejects
  any day marked approved or paid; `budgetApproved`, `scientificApproval`,
  `sourceRightsApproved` must be false).
- Code absent: a Cycle 2 signer secret and loader (none exists under `scripts/` or
  `server/collection/`); a signed Cycle 2 plan; the namespace transition SQL; the
  seed and treatment inputs (governance: "Actual C2 seed/treatment ... still absent").
- Not code-closable tonight. Scientific seed and treatment and the seven-category budget
  need owner and scientific decisions. The authority transition needs an owner-only
  SQL emitter and a protected run.

## 6. G10, G14, G15, G16, G17 status (exact)

| Gate | Status | Blocking item |
| --- | --- | --- |
| G10 | OPEN | Continuous independently reviewed POST route supply; singleton POST still in place. Needs the POST outcome private key (owner decision). |
| G14 | OPEN | Prospective PRE: T24 witness, PRE attestation, durable readback. Needs PRE proof reviewer private key (owner decision). |
| G15 | OPEN | Depends on G10 and POST signer. |
| G16 | OPEN | Deadline-aware retention; retirement scope and final locked recheck are in S172–S175 history. Not closed this checkpoint. |
| G17 | OPEN | Partial audit in section 4. Remaining: F014, F015, F018 live trace, F034 full trace, F026, F041, F042, call-graph inventory. |

## 7. Next exact steps

1. Owner: generate keypairs and set the two private-key secrets (S182 section 8a and 8c). Reply when done.
2. Owner: install the role plan for the HEAD this checkpoint produces. The agent will
   post the exact install command with the new SHA256 after that cycle's census.
3. Agent: continue the G17 audit for F014, F026, F041, F042 with code evidence, and
   the POST route-supply gap for G10 (singleton versus continuous selection). Any code
   commit starts a new exact-head cycle.
