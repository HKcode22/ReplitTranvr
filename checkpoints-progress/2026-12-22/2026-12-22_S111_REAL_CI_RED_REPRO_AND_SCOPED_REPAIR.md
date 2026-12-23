# S111 — first restored UV022-only CI is genuinely RED; repair exact failing tests

**Local date:** December 22, 2026 PST / 2026-12-23 UTC. **Authorized branch only:** `phase6b/uv022-clean-restart`. No new branches, `main`, `pilot`, existing SQL grants, Cron service or paid provider changes.

## Real hosted CI observed after owner's Replit Shell

- The owner executed the EXISTING safe `scripts/uv022-owner-enable-branch-only-offline-ci.sh` successfully and created **trigger SHA `027eed90c9e44006c5b9ab4db4705c6e62398bce`**.
- GitHub workflow `uv022-offline.yml`, ID **454313106**, is now **active**. The **original scheduled `main` workflow ID 417935834 remains `disabled_manually`**; UV022 manual protected workflow 418997269 still disabled for paid/real operation.
- [Hosted CI #51278229656](https://github.com/HKcode22/ReplitTranvr/actions/runs/51278229656) **completed failure 2 passed / 2 failed**, with exact jobs:
  - `pg16-disposable`: **SUCCESS** — job 158399225043.
  - `pg16-authentic-sql-contracts`: **SUCCESS** — job 158399224521.
  - `regression`: **FAILURE** — job 158399224897.
  - `complete-main-offline`: **FAILURE** — job 158399225067.
- **Actual reproduced named failures:** clean-scope tests `S068`, `S086`, `S084`, `S090`, `S085`, plus newly authored `no new paid authorization ...` text assertion; in complete-main overlay, `no new paid authorization ...` and S109 manual registered workflow checks failed.
- **Cause:** older tests used the *first line* of prepend-only `AGENTS.md` to infer whether a checkout was the UV022 clean branch or the reconstructed complete-`main` overlay. Following S109/S110 permanent instructions, that line legitimately changed. Some tests then compared main's original workflow to UV022's branch name or vice versa. The newly added closure-guard test mismatched the exact B/C Markdown markers. **No reproduced SOURCE/PRE/SQL functional defect.**
- **Actual code fix:** updated six narrowly scoped test files `uv022-branch-existing-actors-readonly.test.mjs`, `uv022-branch-isolated-release-authority.test.mjs`, `uv022-branch-prepare-sql-catalog-readonly.test.mjs`, `uv022-protected-sql-plan-candidate-readonly.test.mjs`, `uv022-source-pre-code-visible-sql-readonly.test.mjs`, `uv022-final-predeployment-closure.test.mjs`. All now inspect **actual workflow identity rather than a mutable documentation prefix**, while preserving old `main` exact-name and the clean branch's protected authorization tests. Updated `uv022-manual-registered-workflow.test.mjs` to explicitly assert the safe historical **main-only read-only** workflow *or* the new **UV022 branch-only protected** variant, with separate strict ref restrictions.
- `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md` G06 remains **OPEN**, with run ID and exact results noted. The original tier F/I/T/C/S closed entries are NOT reopened.
- **Next finite action:** trigger exactly one new `uv022-offline.yml` via the existing `.github/uv022-run-batch.trigger` marker on the authorized branch and inspect all four jobs. Do not re-disable UV022 CI, and do not enable older scheduled main or main UV020 paid jobs. Subsequent protected G07 manual-only probe remains a separate no-paid acceptance step and requires that precise green CI SHA.
