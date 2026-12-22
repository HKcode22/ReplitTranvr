# 2026-12-20 Pacific — I425/T422: nonpaid branch-owned GitHub dispatch probe without main merge

## Verified platform limitation, not an optional policy gate

The owner has selected `phase6b/uv022-clean-restart` as the only UV022 **release source** and explicitly refuses a UV022 merge to `main`. GitHub's current documented Actions semantics require scheduled workflows on the default branch and require manually dispatched workflows to have a workflow file registered on the default branch. See [GitHub events reference](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) and [manual branch dispatch](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

The existing default-main `.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml` **already exists and already has `workflow_dispatch` with a `confirm` input**. It is used ONLY as the default-registered workflow identity; main code or configuration is not changed. The owner's old rolling relay and running main workflow also remain unchanged.

## New implementation I425/T422, on clean branch only

Add a branch-local version **at that same already-registered workflow path** with `workflow_dispatch` ONLY; no `schedule`, `workflow_run`, paid child, extra clock, repo key, PostgreSQL read/write, Replit application, retention mutation or provider request. Admission requires `github.ref=refs/heads/phase6b/uv022-clean-restart`, `GITHUB_WORKFLOW_REF` matching this exact path and branch, `GITHUB_SHA` matching checkout, first attempt, `confirm=UV022_NONPAID_BRANCH_PROBE_NO_GO`, and explicit disarmed/empty original paid/provider/DB credential environment. Refuse TLS bypass. Runner performs only governance verification, existing actor inventory *offline*, and focused static bridge regression, with checkout credentials not persisted and no postinstall scripts.

This tests **only whether GitHub can successfully execute exact clean-branch repository code through an already-existing default-registered workflow**, without merging into main or creating another scheduler. It is NOT a SOURCE, PRE, POST, retention worker, protected actual database role readback, production deployment, paid approval, or C evidence. Stage A remains distinct from protected role-specific Stage B and prospective science Stage C.

## One optional owner-only activation of the nonpaid probe

After successor exact-head four-job CI has passed, existing authenticated GitHub CLI may invoke **once**:

`gh workflow run phase6-autonomous-gh-controller-heartbeat-no-provider.yml -R HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart -f confirm=UV022_NONPAID_BRANCH_PROBE_NO_GO`

The selected branch workflow must produce `UV022_CLEAN_BRANCH_NONPAID_PROBE_PASS_NOT_COLLECTOR_NOT_DEPLOYED_NOT_PAID_GO`. Read the actual run SHA and job steps; a dispatch ACK alone is insufficient. Do not invoke the main workflow with another confirm value or interpret a green nonpaid probe as SOURCE/PRE/POST. The assistant's current GitHub connector has no generic workflow_dispatch write action; no dispatch was fabricated or performed.

## Next architecture, not yet commissioned

The existing relay may later target exact branch `workflow_dispatch` refs only at reviewed existing registered workflow paths, with reviewed branch-owner worker adapters, bounded one-use source/POST, independent T−6 and due-only retention and exact restricted roles. Main's native `schedule` cannot be repointed merely by switching the branch; do not create parallel paid route dispatchers or dismantle old legitimate retention. Any relay change or production commissioning is separately reviewed against actual current rights, STOP, budget, actor credentials, current code SHA and no-replay/expiry.

Scope: clean branch changes only; no main/pilot/relay/Replit live action, production SQL or provider. New I425/T422 is an **engineering branch routing proof** only.