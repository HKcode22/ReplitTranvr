# Dec 20, 2026 Pacific — UV020/UV021 real-main operational retrospective before UV022 branch-owned commissioning

Owner's real Replit output: SHA `f8296891241400a1ab8b0c4a47c4cacf9c028f6c` is 4/4 exact CI green [#50707539643](https://github.com/HKcode22/ReplitTranvr/actions/runs/50707539643); versioned clean-branch checkout staged, **not deployed**. Owner explicitly asks a larger performance and failure/success investigation over preceding weeks before UV022 operation; last review's generic four-job PASS is insufficient to claim runtime closure.

## Direct real evidence reviewed, before requesting owner actions

- Original main remains `7c17d960b1188ae5ef48dc0cb3021007d9402016`. At the Dec 21 UTC read, [nonpaid PRE #50708843685](https://github.com/HKcode22/ReplitTranvr/actions/runs/50708843685) and nonpaid day preparation [#50708845960](https://github.com/HKcode22/ReplitTranvr/actions/runs/50708845960) completed SUCCESS, but **not evidence of timely physical PRE, preserved SOURCE or Packet B**.
- [Heartbeat #50707721929](https://github.com/HKcode22/ReplitTranvr/actions/runs/50707721929) and [#50703301297](https://github.com/HKcode22/ReplitTranvr/actions/runs/50703301297) completed FAILURE in `Read only GH workflow history and primary expiry execution metadata`, with `AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO` in actual job logs. Do not attribute every heartbeat failure to one named root cause without its protected receipt/clock.
- [Primary/private retention #50702197562](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702197562) completed FAILURE, but actual SQL receipts show primary no due and two **acknowledged private deletion batches 128+102 with initial 230 overdue and final zero**; P7 independently 0 due. This **does not erase the missed deadline** (F015/W067/H067) or prove backup/PITR compliance.
- Existing UV022 source-outcome parser distinguishes HTTP200 persistence log vs HTTP204 no content vs unverified; neither generic green GitHub nor HTTP200 persistence log is independent original custody. The signed 16-slot audit remains source-evidence not yet proved.
- The full [canonical F/W/H/I/T/C/S registers](../CURRENT_GOVERNANCE/TIERS/README.md), Phase5B/Phase6B, exact scoped [precedence](../CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md), [26-workstream audit](2026-12-18_PHASE6B_REMAINING_WORK.md), [latest staging checkpoint](2026-12-20_UV022_BRANCH_DEPLOYMENT_SOURCE_OWNER_DECISION.md) and #413 control comparison. Historical labels UV020/UV021 may differ by SHA; a `main` run is not automatically UV020.

## Implementation: immutable, comprehensive, read-only operator census

`scripts/uv022-historical-operations-audit.mjs --live 21 <existing output folder>` paginates current main's historical Actions runs until the 21-day cutoff (including the exact Dec 14, 2026 UV020 main release-SHA period), bounded at 320×100, producing mode-600 SUMMARY.md / SUMMARY.json / RUNS.tsv / FAILURES.tsv in an owner-selected preexisting private folder. It **explicitly records truncation and missing job evidence**, never silently samples the first page as the full window. It groups SOURCE, PRE, PREPARE, POST, primary/private/Phase7 retention, controller/watchdog and nonpaid observer by existing workflow file, counts success/failure/skips/active, GitHub queue p95 and actual URLs. It samples failing steps and bounded real job logs, using the existing trusted SOURCE diagnostic and real retention receipt chain classifiers, without preserving log bytes or exposing credentials.

Scientific and operational conclusions remain distinct: workflow green != SOURCE original; NO_DUE != cutoff-safe PRE; red retention != absent SQL COMMIT; green relay != worker delivery; historical UV020 versions must be pinned to exact run code SHA before attributing causal fixes. The tier crosswalk proposes investigations **without claiming F/W/H closed**. No new scheduler, provider, DB, role, workflow or remote side effect.

## Owner's one-process report command

Execute the new exact pinned GitHub script from a disposable clone with `gh` authenticated; save output under `~/workspace/UV022_OPERATIONAL_AUDITS/<UTC timestamp>`. The full command is given in the conversation; do not repeat earlier completed staging or role preflights. This collector **never queries production DB** and cannot certify registered source/POST rights, per-leg cutoffs, primary/backup expiry or actual independent protected role commissioning.

## Engineering followup

1. Review the comprehensive persisted report's exact failed-run links, sampled failed job steps and runtime labels, not just aggregate green percentages.
2. Map reproducible failures to **existing** F/W/H identities; fix UV022 source/queue/retention/runtime causal mechanisms and run existing Node/PG16/complete-main suites.
3. Implement branch-owned protected scheduling and retained real runtime admission without duplicating paid scheduler/ledger, using current Replit PostgreSQL and real allowed reviewed roles. Existing clean branch is still an inert staged checkout.
4. After safe protected activation, compare prospective real SOURCE/PRE/POST/no-replay/density/retention and physical labels against the historical failure baseline. C evidence is post-run, not prelaunch CI.

Current checkpoint status: **CODE_COMMITTED_PENDING_EXACT_HEAD_CI**; observe the successor exact four-job run separately. No paid GO, production mutation, main/pilot/relay modification or deployment.
