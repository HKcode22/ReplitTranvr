# S185 — Pin cycle resumed on 43601bc6c, POST selector read, role-plan candidate built

Date: 2026-12-25, about 00:30Z (about 16:30 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 7.5 hours remain.
Branch: `phase6b/uv022-clean-restart`. Continues S184 (`43601bc6c`).

## 1. What happened in this cycle

| Step | Result | Evidence |
| --- | --- | --- |
| Exact-head CI on `43601bc6c` | 4/4 success | run [51689958652](https://github.com/HKcode22/ReplitTranvr/actions/runs/51689958652) |
| Relay pin moved to `43601bc6c` | set before the owner interrupted the background poll | `gh variable get` returned `43601bc6c27dcc067c3520019f79a51ac8405b88` |
| Owner interrupted the chained command | code-pin rebind had not run yet at that point | task `bp6n15ro1` reported `killed` |
| Owner confirmed: resume | — | owner answer to the resume question |
| Code-pin rebind on `43601bc6c` | `S136_EXACT_HEAD_FOUR_JOB_GREEN run=51689958652`, then bound | rebind script output |
| Census dispatched | run [51691038172](https://github.com/HKcode22/ReplitTranvr/actions/runs/51691038172), success; all 7 scopes `HOLD_NOT_PAID_GO` | expected: role plan still names the prior HEAD `a875e8236` |
| Role-plan candidate built for `43601bc6c` | 14/14 roles clean, no `missingAllowlisted`, no credentials | artifact `uv022-sql-role-contract-43601bc6c27dcc067c3520019f79a51ac8405b88` |

Candidate SHA256: `7a2e223f6276e8d691133ff9fb43bd8ad0d9559fa1dc2e846de115b0df8fc15d`.
Local files: `/private/tmp/claude-501/s/131668708541/scratchpad/plan6.b64`, `plan6.sha256`.

## 2. Owner install for this HEAD

```bash
cd /private/tmp/claude-501/s/131668708541/scratchpad && gh secret set UV022_PROTECTED_ROLE_PLAN_BASE64 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime < plan6.b64 && gh secret set UV022_PROTECTED_ROLE_PLAN_SHA256 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(cat plan6.sha256)" && echo DONE
```

Still outstanding from S182/S184: the two private signer keys
(`P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64`,
`P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64`). Not set yet.

## 3. G10/G15 code reading: POST candidate selection, read exactly

Function: `selectUnboundReviewedPostCandidate` in
`scripts/uv022-branch-post-current-run-review.mjs:184`, called from
`scripts/uv022-branch-post-lifecycle-preflight.mjs:40`.

Exact behavior read from the source:
- It walks `page.privateDue` (the due inventory for the reviewed route) and, on the
  first entry whose census read returns `POST_CENSUS_NO_REVIEWED_LEDGER_ROW` with no
  `privateOriginalRunId`, sets `candidate`, sets `out.selected=1`, and `break`s.
- One call returns at most one candidate, never more, by direct code reading (the
  `break` statement), not by inference from a governance comment.
- The surrounding admission re-checks `assertCommissioned` before and after reading
  each due entry, and refuses with `ACQUIRE_CENSUS_HELD` if commissioning drops mid-scan.
- The function itself does not prevent being called again for the next due entry on a
  later wake. Whether POST route supply is "continuous" therefore depends on how often
  the registered workflow job invokes this function, which this checkpoint has not yet
  traced to a schedule or wake count. That trace is the next step, not finished here.

This refines, but does not close, the G10 governance text ("bounded inventory is
connected to recovery/issuer, not continuous paid route selection/supply"). The
selector itself is not a hard architectural block to continuity; the open question is
whether the wake cadence and the per-run isolation (S154) actually deliver continuous
coverage across the due inventory over time, or whether some due entries can be
starved. Not concluded this checkpoint.

## 4. Gate status

Unchanged from S184 section 6: G10, G11, G14, G15, G16, G17 OPEN. No gate closed or
reopened this checkpoint. Section 3 is evidence toward G10/G15, not a closure.

## 5. Next exact steps

1. Owner: run the section 2 install command, then the two private-key commands from S182 section 8c.
2. Agent: trace the wake cadence for `uv022-branch-post-lifecycle-preflight.mjs` against
   the due inventory to settle the G10/G15 continuity question from section 3.
3. Agent: continue G17 audit for F014, F026, F041, F042.
4. Any further code commit starts a new exact-head cycle (CI, relay pin, rebind, census, candidate).
