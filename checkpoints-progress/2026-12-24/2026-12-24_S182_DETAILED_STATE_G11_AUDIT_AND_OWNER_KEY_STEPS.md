# S182 — Detailed state, exact-head CI, G11 audit, owner key steps

Date: 2026-12-24, about 23:20Z (about 15:20 PST).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 8.5 hours remain.
Branch: `phase6b/uv022-clean-restart`.
Relay repo: `HKcode22/TravnrClockRelay`. Runtime repo: `HKcode22/ReplitTranvr`.
Protected environment: `phase6-protected-runtime`.

Purpose of this checkpoint: record exact state after the S181 push, the CI and pin
results for `afd131f3e`, a code-level audit of what G11 actually needs, and the owner
commands for signer keys. This is a full checkpoint, not a summary of S181.

## 1. Branch and commits

| Commit | Content | Who pushed |
| --- | --- | --- |
| `93b91e6c5` | S180 full local suite audit | agent (earlier this session) |
| `afd131f3e` | S181 signer correction and red-run triage | owner (pushed from their terminal) |
| (this commit) | S182 checkpoint | agent, next push |

Remote ref `refs/heads/phase6b/uv022-clean-restart` was `afd131f3e` at the start of
this checkpoint, verified with `git ls-remote`.

## 2. Exact-head CI

Exact-head CI for `afd131f3e`:

| Run | Event | Created (UTC) | Result |
| --- | --- | --- | --- |
| [51684951527](https://github.com/HKcode22/ReplitTranvr/actions/runs/51684951527) | workflow_dispatch | 23:17:28Z | success |
| [51685231837](https://github.com/HKcode22/ReplitTranvr/actions/runs/51685231837) | workflow_dispatch | 23:19:37Z | success, 4/4 |

Jobs of `51685231837`: `regression` `159770068894` success; `complete-main-offline`
`159770068501` success; `pg16-disposable` `159770068757` success;
`pg16-authentic-sql-contracts` `159770068803` success.

Earlier exact-head CI for `93b91e6c5`: [51682928412](https://github.com/HKcode22/ReplitTranvr/actions/runs/51682928412), 4/4 success.

## 3. Pins

| Pin | Value now | Verified |
| --- | --- | --- |
| Relay `TRAVNR_UV022_APPROVED_BRANCH_SHA` (repo `HKcode22/TravnrClockRelay`) | `afd131f3eb571d43fbf89475421543159f3746e3` | set by agent this checkpoint, read back with `gh variable get` |
| Code pins `UV022_APPROVED_SOURCE_CODE_SHA`, `UV022_APPROVED_PRE_CODE_SHA` | `93b91e6c5...` (bound earlier) | secret timestamps 23:12Z; NOT yet rebound to `afd131f3e` |

Rebind attempt on `afd131f3e` (`scripts/uv022-owner-rebind-branch-code-pins.sh`
fetched from the same SHA) printed:

```
S136_BRANCH_CODE_PIN_REBIND_BEGIN
HOLD_EXACT_HEAD_FOUR_JOB_CI_NOT_UNIQUELY_GREEN
```

Cause: the script requires exactly one green four-job run on live HEAD. There are two
green runs on `afd131f3e`, so the uniqueness guard refused. The guard is intentional
and was not edited or bypassed. Runs were not deleted. Fix: a single new commit (this
checkpoint), one exact-head CI, relay pin move, then rebind. This is the batching
described in S181 section 8.

## 4. Census history (for the role-plan candidate)

| Run | HEAD | Result |
| --- | --- | --- |
| [51684230904](https://github.com/HKcode22/ReplitTranvr/actions/runs/51684230904) | `93b91e6c5` | success; all 7 SQL catalog scopes `HOLD_NOT_PAID_GO` (role plan stale) |
| [51683825331](https://github.com/HKcode22/ReplitTranvr/actions/runs/51683825331) | `93b91e6c5` | success |
| [51684033414](https://github.com/HKcode22/ReplitTranvr/actions/runs/51684033414) | `93b91e6c5` | success |

Role-plan candidate from `51684230904` (artifact
`uv022-sql-role-contract-93b91e6c5161924808836e0f081381fb267e434a`):
`reviewCandidateUsable: true`, `lanes.all: true`, 14 of 14 roles with empty
`missingAllowlisted`, `ownerApprovalGranted: false`,
`independentCatalogReviewerApproval: false`. Candidate SHA256
`c366d2307a32529afbdda1b72e78801ebd0a9f48d4159be2012ee400fb7a9599`. A grep for
password, URL-with-credentials and API-key patterns found nothing.

The role plan installed in `phase6-protected-runtime` is still the
`050585776` plan (secret timestamp 15:22Z). It must be reinstalled from a
candidate built on the final HEAD. Candidates are per HEAD, so this candidate is
for `93b91e6c5` and will go stale after the next commit. A new census on the final
HEAD is required before the owner install step.

## 5. Red X triage (carried from S181, confirmed)

Three branch runs created 23:08:47Z (`51683780176`, `51683780141`, `51683780198`)
failed at admission holds, for example `UV022_ADMISSION_HOLD_SOURCE_BATCH_APPROVED_CODE_PIN`.
They were dispatched by the relay 13 seconds after the relay pin moved, before the code
pins matched. They stopped before any provider call, and no database write is recorded.
These are historical. They are not a live failure. Later runs on the same SHA are green.

## 6. Gate status (honest)

Governance source: `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md`. Open
gates: G10, G11, G14, G15, G16, G17. G01–G09, G12, G13 are closed under the
governance record.

| Gate | Status | What is still missing, from the code and governance text |
| --- | --- | --- |
| G10 | OPEN | Continuous, independently reviewed POST route supply. Current POST is still singleton. Governance: "bounded inventory is connected to recovery/issuer, not continuous paid route selection/supply." Needs the POST outcome signer key (owner step, section 8). |
| G11 | OPEN | Genuine prospective Cycle 2 calendar/draw/rights/budget. See section 7. Also needs native PG16 and protected acceptance. |
| G14 | OPEN | Prospective PRE: T24 witness, PRE attestation, durable readback. Needs PRE proof reviewer key and lane authority key (owner step). |
| G15 | OPEN | POST and Packet B: independent route supply, signer/publisher/receiver separation. Depends on G10 and POST key. |
| G16 | OPEN | Deadline-aware retention. Governance: "Connect scoped owner retirement preflight and final locked recheck." Work is in S172–S175 history. |
| G17 | OPEN | Cross-system recurrence audit and exact-release commissioning. Governance: "fault tests exercise success and failure, protected readback and rebind, actual independent clock/retention evidence." |

## 7. G11 code audit (performed this checkpoint)

What exists:
- `scripts/uv022-cycle2-native-plan-compiler.mjs` (32 lines). Header: "branch-owned
  native unsigned successor-plan compiler. No DB, provider, signer, active authority."
  It wraps `scripts/uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts`.
- `scripts/uv022-cycle2-proposal-preflight.mjs` (54 lines). Its header says it is
  "NEVER a signing authority, production loader, billing grant, cron, DB writer or
  paid admission." It validates a draft with status `PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO`,
  31 days split 20/5/6, `paidGo:false`, `budgetApproved:false`,
  `scientificApproval:false`, `sourceRightsApproved:false`. It also rejects any day
  carrying `approved` or `paidGo` true.
- Signed-day verification (`server/collection/signed-day.mjs`) checks Ed25519
  signatures for C1 days against `dayReviewerPublicKeyPem`, which is carried in the
  source trust bundle (`scripts/uv022-branch-source-runtime.mjs:53`). No Cycle 2 signer slot is wired.

What is missing for G11 (not optional):
1. A signed Cycle 2 plan. The draft validator explicitly refuses to create one.
2. A reviewed, independent approval of scientific, source-rights and seven-category
   budget decisions. Those are human decisions. The code cannot approve them.
3. A Cycle 2 signer secret and loader, if the signer is separate from the C1 day
   reviewer. Confirmed absent: no `CYCLE2`, `C2_*` or `CALENDAR_*` key slot in
   `scripts/` or `server/collection/`.
4. Native PG16 and protected acceptance, per governance.

Conclusion: G11 cannot be closed by code alone. Code work is real but limited to
loading and verifying a human-approved signed Cycle 2 plan. The approvals are owner decisions.

## 8. Owner steps (commands, run on the owner's own machine)

### 8a. Signer keypairs (owner hardware only; agent does not generate keys)

Run in a new folder on the owner's machine:

```bash
mkdir -p ~/uv022-keys && cd ~/uv022-keys
openssl genpkey -algorithm ed25519 -out pre-proof-reviewer.key
openssl pkey -in pre-proof-reviewer.key -pubout -out pre-proof-reviewer.pub
openssl genpkey -algorithm ed25519 -out post-outcome.key
openssl pkey -in post-outcome.key -pubout -out post-outcome.pub
openssl genpkey -algorithm ed25519 -out pre-lane-authority.key
openssl pkey -in pre-lane-authority.key -pubout -out pre-lane-authority.pub
```

Each `.key` file is a private key. Keep them out of chat, out of the repo and out of
shared shells. Back them up in a password manager or hardware-backed store.

### 8b. Public-side secrets (safe to set)

```bash
cd ~/uv022-keys
gh secret set P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(base64 < pre-proof-reviewer.pub | tr -d '\n')"
gh secret set P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(openssl pkey -pubin -in pre-proof-reviewer.pub -outform DER | openssl dgst -sha256 -hex | awk '{print $2}')"
gh secret set P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(base64 < pre-lane-authority.pub | tr -d '\n')"
gh secret set P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(openssl pkey -pubin -in pre-lane-authority.pub -outform DER | openssl dgst -sha256 -hex | awk '{print $2}')"
gh secret set P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(openssl pkey -pubin -in post-outcome.pub -outform DER | openssl dgst -sha256 -hex | awk '{print $2}')"
```

### 8c. Private-side secrets (decision required, not yet set)

The protected automated runs sign with these keys (S181 section 4). Setting them lets
the protected runtime sign without a person present. Set them only if you accept that:

```bash
cd ~/uv022-keys
gh secret set P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(base64 < pre-proof-reviewer.key | tr -d '\n')"
gh secret set P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(base64 < post-outcome.key | tr -d '\n')"
```

### 8d. Role plan (after a census on the final HEAD)

The role-plan install is a separate owner step. It uses the candidate built from the
census on the final HEAD, which is produced after the next push. The agent will post
the exact command with the new SHA256 when that candidate exists.

## 9. Still open after this checkpoint

- Final HEAD for this cycle: this checkpoint commit, once pushed, needs one exact-head CI.
- Relay pin move to the final HEAD, then code-pin rebind (requires exactly one green run).
- Fresh census on the final HEAD, then candidate and role-plan install (owner).
- Owner decision on private signer keys (section 8c).
- G11: owner-approved signed Cycle 2 plan plus scientific, rights and budget approvals
  (human decisions). Code loader for a Cycle 2 signer is not yet written.
- G10, G14, G15: depend on the signer keys and continuous POST route supply.
- G16, G17: not closed. Scope described in section 6.

## 10. Deadline assessment (plain)

Remaining time is about 8.5 hours. Each exact-head cycle is about 10 minutes of CI plus
pin moves and a census. The remaining closures are not all code. G11 needs human
scientific, rights and budget approvals and a signed plan. G10 and G15 need continuous
POST route supply, which is not yet connected. Full deployment of all six open gates
before 23:59 PST is not achievable without skipping required approvals. The honest
target for tonight is the largest verified subset, documented here, with the remaining
gates listed above.
