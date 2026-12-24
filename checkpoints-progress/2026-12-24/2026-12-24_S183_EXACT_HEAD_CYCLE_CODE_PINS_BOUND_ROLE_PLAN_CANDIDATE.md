# S183 — Exact-head cycle: relay pin, code pins bound, census holds on role plan, candidate built

Date: 2026-12-24, about 23:45Z (about 15:45 PST).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 8 hours remain.
Branch: `phase6b/uv022-clean-restart`. Continues S182 (`ff74e159e`).

## 1. What happened in this cycle, in order

| Step | Result | Evidence |
| --- | --- | --- |
| Pushed S182 checkpoint commit | `afd131f3e..ff74e159e` | `git push` output, local HEAD `ff74e159ecc07127eb9797d121833ebca009ecc1` |
| Exact-head CI on `ff74e159e` | 4/4 success, one run | run [51685875709](https://github.com/HKcode22/ReplitTranvr/actions/runs/51685875709) |
| Relay pin moved to `ff74e159e` | set and read back | `gh variable get TRAVNR_UV022_APPROVED_BRANCH_SHA --repo HKcode22/TravnrClockRelay` returned `ff74e159ecc07127eb9797d121833ebca009ecc1` |
| Code-pin rebind on `ff74e159e` | `S136_EXACT_HEAD_FOUR_JOB_GREEN run=51685875709`, then `UV022_BRANCH_CODE_PINS_BOUND_PROTECTED_ENVIRONMENT` | rebind script run from `git show ff74e159e:scripts/uv022-owner-rebind-branch-code-pins.sh` |
| Nonpaid actor census dispatched on `ff74e159e` | run [51686341889](https://github.com/HKcode22/ReplitTranvr/actions/runs/51686341889), success | `headSha` `ff74e159ecc07127eb9797d121833ebca009ecc1` |
| Role-plan candidate built from census | artifact `uv022-sql-role-contract-ff74e159ecc07127eb9797d121833ebca009ecc1` | see section 3 |

Note on the earlier `afd131f3e` attempt (S182 section 3): that rebind was held by the
one-run uniqueness guard because two green runs existed on that SHA
(`51684951527` and `51685231837`). This cycle avoided the guard by pushing a new
commit with exactly one green run.

## 2. Catalog scopes on `ff74e159e` (census `51686341889`)

| Scope | Result |
| --- | --- |
| lane:SOURCE | HOLD_NOT_PAID_GO |
| lane:PREPARE | HOLD_NOT_PAID_GO |
| lane:PRE | HOLD_NOT_PAID_GO |
| lane:POST_ACQUIRE | HOLD_NOT_PAID_GO |
| science:POST_REVIEW_ISSUE | HOLD_NOT_PAID_GO |
| science:POST_REVIEW_PUBLISH | HOLD_NOT_PAID_GO |
| science:POST_SETTLE | HOLD_NOT_PAID_GO |

Expected. The installed role plan in `phase6-protected-runtime` still names the
earlier reviewed code `050585776` (secret timestamp 15:22Z). The catalog check
refuses to match a plan whose `reviewedCodeSha` differs from live HEAD. This is
fail-closed, not a bug. The fix is the owner reinstall in section 4.

## 3. Role-plan candidate for `ff74e159e`

Source: artifact `uv022-sql-role-contract-ff74e159ecc07127eb9797d121833ebca009ecc1`
from census `51686341889`, downloaded to
`/private/tmp/claude-501/s/131668708541/scratchpad/artifact6/`.

| Check | Result |
| --- | --- |
| `reviewedCodeSha` in plan | `ff74e159ecc07127eb9797d121833ebca009ecc1` (matches HEAD) |
| roles | 14 |
| `reviewCandidateUsable` | true |
| `lanes` | SOURCE true, PRE true, all true |
| `missingAllowlisted` per role | empty for all 14 |
| `ownerApprovalGranted` | false (candidate is not approval) |
| `independentCatalogReviewerApproval` | false |
| grep for password, URL-with-credentials, api-key | 0 matches |
| candidate SHA256 | `9d8b8327bf198ac9cfe545a62d18350d7da9829657284caee2e788236dec8330` |
| base64 file | `/private/tmp/claude-501/s/131668708541/scratchpad/plan4.b64` (17720 bytes) |
| SHA file | `/private/tmp/claude-501/s/131668708541/scratchpad/plan4.sha256` |

The candidate names `ff74e159e` as reviewed code. Any later commit makes it stale.

## 4. Owner step: role-plan install (superseded by the final HEAD of this cycle)

The candidate in section 3 is valid only for `ff74e159e`. This checkpoint is itself a
commit, so the branch HEAD moves after it is pushed. The install step therefore
targets the final HEAD of this cycle, not `ff74e159e`. The final HEAD, its candidate
artifact name and the exact install command are given in the chat reply for this
cycle. They are not written into this file, because writing them here would make
the file name a HEAD that this commit then changes.

After the owner install prints `DONE`, the agent dispatches a census on that final
HEAD and confirms all seven scopes read `READONLY_MATCH_NOT_PAID_GO`.

## 5. Owner steps still open (from S182 section 8)

- 8a–8b: generate keypairs on your own machine and set the public-side secrets.
  Public-side secrets are needed for PRE and POST admission.
- 8c: decision on private signer keys. Not set. The protected runtime would sign
  automatically if they are set.
- 8d: superseded by section 4 above, for `ff74e159e`.

## 6. Gate status (unchanged from S182 section 6)

G10, G11, G14, G15, G16, G17 remain OPEN. G01–G09, G12, G13 remain closed under the
governance record. No gate was closed or reopened in this checkpoint.

## 7. Next exact steps

1. Owner installs the role plan (section 4). Reply `DONE` when it prints.
2. Agent dispatches census on `ff74e159e` and reads the seven scopes.
3. Agent continues G11 and G10/G15 engineering on the branch. Each code commit starts
   a new cycle (CI, relay pin, rebind, census, candidate, owner install).
4. Owner decides on the private signer keys (S182 section 8c).
