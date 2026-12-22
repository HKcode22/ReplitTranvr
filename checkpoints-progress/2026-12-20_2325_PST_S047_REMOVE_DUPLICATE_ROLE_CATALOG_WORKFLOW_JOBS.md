# 2026-12-20 23:25 PST — S047/I432/T429 remove failing redundant UV022 role-plan diagnostic jobs

## Actual evidence

The owner dispatched three clean-branch read-only checks at exact historical SHA `184aba6f1ea12651b9f2eacec3dce8f3218aadc8`. SOURCE catalog [#50745397029](https://github.com/HKcode22/ReplitTranvr/actions/runs/50745397029), primary catalog [#50745399514](https://github.com/HKcode22/ReplitTranvr/actions/runs/50745399514), and inventory [#50745402662](https://github.com/HKcode22/ReplitTranvr/actions/runs/50745402662) each failed guarded missing new custom role-plan configuration rather than establishing a live failed database actor. Original main native protected primary read-only check [#50745393920](https://github.com/HKcode22/ReplitTranvr/actions/runs/50745393920) succeeded with 0 live/eligible/hard-due originals and 0 private due, no deletion STOP at 06:45Z.

## S047 minimal reduction

The clean-branch existing registered workflow path had FOUR read-only jobs but two duplicated an entirely NEW JSON role plan before any actual actor check, creating extra owner ceremony, failure noise and unnecessary re-approvals. **Remove** the branch's `protected-source-catalog-readonly` and `protected-primary-retention-catalog-readonly` jobs and their dead confirm selectors. The remaining branch proof is nonpaid, and the existing native `protected-primary-retention-inventory-readonly` directly exercises the independently provisioned RETENTION_READER, original main endpoint variable and actual read-only primary status. The separately protected **one signed physical SOURCE** job remains its own role/rights/budget/STOP/one-use worker, not dependent on either removed diagnostic workflow. This is removal of duplicate diagnostics, **not** disabling physical SOURCE authorization, signed data authenticity, research cutoff, original expiry/backup/PITR, no-replay or a real SQL writer privilege check.

The workflow name now accurately says **two nonpaid diagnostics** and **third separate conditional paid SOURCE candidate**. The two diagnostic confirmations remain isolated in GitHub Actions pending groups. No new secret, scheduler, cron, database or reviewer. No paid workflow dispatched, no provider HTTP or production database writes. No main/pilot/relay edit.

## Operational distinction

Green code does not establish predeadline retention. The original native expiry schedule remains unverified for automatic recurrence; existing independent relay [PR #46](https://github.com/HKcode22/TravnrClockRelay/pull/46) is four-CI-green but requires owner-coordinated relay-main merge and exact executable-variable repin **together** or existing seven rolling routes can be disabled. The only credible next operation is atomic existing relay cutover and per-run due/deletion receipts; not another role-plan approval ceremony. Packet B derived-release is downstream; Packet A private original remains expiring.

T429 existing-GitHub-workflow structural regression asserts absence of removed jobs/modes, retention reader-only secrets, independent no-secret branch probe, exact SOURCE single-GET and unchanged complete-main default-registered main path. 4-job exact-head CI after commit required.
