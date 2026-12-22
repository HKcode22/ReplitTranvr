# Dec 20, 2026 Pacific — UV020/UV021 real-main operational retrospective before UV022 branch-owned commissioning

Owner's real Replit output: SHA `f8296891241400a1ab8b0c4a47c4cacf9c028f6c` is 4/4 exact CI green [#50707539643](https://github.com/HKcode22/ReplitTranvr/actions/runs/50707539643); versioned clean-branch checkout staged, **not deployed**. Owner explicitly asks a larger performance and failure/success investigation over preceding weeks before UV022 operation; last review's generic four-job PASS is insufficient to claim runtime closure.

## Direct real evidence reviewed, before requesting owner actions

- Original main remains `7c17d960b1188ae5ef48dc0cb3021007d9402016`. At the Dec 21 UTC read, [nonpaid PRE #50708843685](https://github.com/HKcode22/ReplitTranvr/actions/runs/50708843685) and nonpaid day preparation [#50708845960](https://github.com/HKcode22/ReplitTranvr/actions/runs/50708845960) completed SUCCESS, but **not evidence of timely physical PRE, preserved SOURCE or Packet B**.
- [Heartbeat #50707721929](https://github.com/HKcode22/ReplitTranvr/actions/runs/50707721929) and [#50703301297](https://github.com/HKcode22/ReplitTranvr/actions/runs/50703301297) completed FAILURE in `Read only GH workflow history and primary expiry execution metadata`, with `AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO` in actual job logs. Do not attribute every heartbeat failure to one named root cause without its protected receipt/clock.
- [Primary/private retention #50702197562](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702197562) completed FAILURE, but actual SQL receipts show primary no due and two **acknowledged private deletion batches 128+102 with initial 230 overdue and final zero**; P7 independently 0 due. This **does not erase the missed deadline** (F015/W067/H067) or prove backup/PITR compliance.
- Existing UV022 source-outcome parser distinguishes HTTP200 persistence log vs HTTP204 no content vs unverified; neither generic green GitHub nor HTTP200 persistence log is independent original custody. The signed 16-slot audit remains source-evidence not yet proved.
- The full [canonical F/W/H/I/T/C/S registers](../CURRENT_GOVERNANCE/TIERS/README.md), Phase5B/Phase6B, exact scoped [precedence](../CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md), [26-workstream audit](2026-12-18_PHASE6B_REMAINING_WORK.md), [latest staging checkpoint](2026-12-20_UV022_BRANCH_DEPLOYMENT_SOURCE_OWNER_DECISION.md) and #413 control comparison. Historical labels UV020/UV021 may differ by SHA; a `main` run is not automatically UV020.

## Implementation: immutable, comprehensive, read-only operator census

`scripts/uv022-historical-operations-audit.mjs --live 21 <existing output folder>` paginates current main's historical Actions runs until the 21-day cutoff (including the exact Dec 14, 2026 UV020 main release-SHA period), bounded at 640 GitHub REST GET pages across individually filtered UTC intervals of <1,000 results, producing mode-600 SUMMARY.md / SUMMARY.json / RUNS.tsv / FAILURES.tsv in an owner-selected preexisting private folder. It **explicitly records truncation and missing job evidence**, never silently samples the first page as the full window. It groups SOURCE, PRE, PREPARE, POST, primary/private/Phase7 retention, controller/watchdog and nonpaid observer by existing workflow file, counts success/failure/skips/active, GitHub queue p95 and actual URLs. It samples failing steps and bounded real job logs, using the existing trusted SOURCE diagnostic and real retention receipt chain classifiers, without preserving log bytes or exposing credentials.

Scientific and operational conclusions remain distinct: workflow green != SOURCE original; NO_DUE != cutoff-safe PRE; red retention != absent SQL COMMIT; green relay != worker delivery; historical UV020 versions must be pinned to exact run code SHA before attributing causal fixes. The tier crosswalk proposes investigations **without claiming F/W/H closed**. No new scheduler, provider, DB, role, workflow or remote side effect.

## Owner's one-process report command

Execute the new exact pinned GitHub script from a disposable clone with `gh` authenticated; save output under `~/workspace/UV022_OPERATIONAL_AUDITS/<UTC timestamp>`. The full command is given in the conversation; do not repeat earlier completed staging or role preflights. This collector **never queries production DB** and cannot certify registered source/POST rights, per-leg cutoffs, primary/backup expiry or actual independent protected role commissioning.

## Engineering followup

1. Review the comprehensive persisted report's exact failed-run links, sampled failed job steps and runtime labels, not just aggregate green percentages.
2. Map reproducible failures to **existing** F/W/H identities; fix UV022 source/queue/retention/runtime causal mechanisms and run existing Node/PG16/complete-main suites.
3. Implement branch-owned protected scheduling and retained real runtime admission without duplicating paid scheduler/ledger, using current Replit PostgreSQL and real allowed reviewed roles. Existing clean branch is still an inert staged checkout.
4. After safe protected activation, compare prospective real SOURCE/PRE/POST/no-replay/density/retention and physical labels against the historical failure baseline. C evidence is post-run, not prelaunch CI.

Current checkpoint status: **CODE_COMMITTED_PENDING_EXACT_HEAD_CI**; observe the successor exact four-job run separately. No paid GO, production mutation, main/pilot/relay modification or deployment.

## Actual December 18–21 UTC GitHub census sampled in engineering (before owner long-window report)

I read 12 GitHub Actions pages of main-branch workflow metadata, containing **1,000 returned run rows** covering roughly 2026-12-18 01:58Z through 2026-12-21 01:48Z. Live GitHub pagination is not a frozen snapshot and the query does NOT cover the entire Dec14-onward UV020 deployment; these are a bounded direct observation, not complete data, scientific yield or a cohort denominator. Exact workflow code main SHA was `7c17d960b1188ae5ef48dc0cb3021007d9402016` in the sampled rows. An owner 21-day audit follows the full window with pagination completeness checks.

| Existing workflow family | Observed returned runs | Green | Red | Other | Interpretation |
|---|---:|---:|---:|---|---|
| SOURCE one-original paid child | 130 | 63 | **67** | 0 | Green is not 200 nor durable original; red sample = failed reservation on primary retention hard-due/invalid. |
| Controller heartbeat | 53 | **0** | **53** | 0 | Controller health observer unresolved, not 53 proven physical worker failures. |
| Primary/private/P7 expiry workflow | 18 | 7 | **11** | 0 | Some red jobs committed physical deletion but missed deadline; preserve incident. |
| PRE tick | 115 | 114 | 0 | 1 active | Green not actual timely PRE preservation. |
| PRE enrollment | 113 | 112 | 0 | 1 active | Green not signed member yield. |
| T24 witness | 118 | 117 | 0 | 1 active | Actual witness preserved per-flight evidence still needs readback. |
| Lease watchdog | 120 | 119 | 0 | 1 active | Successful wake != all workers healthy or adequate cutoff. |
| Upcoming source queue observer | 119 | 114 | 4 | 1 active | Observer failures are operational evidence, not collection proof. |
| Nonpaid day preparation | 119 | 117 | 2 | 0 | Need genuine roster/clock proof, not just workflow success. |
| Rolling bounded session | 13 | 0 | 0 | 13 skipped | Skip is not a successful worker execution, nor a failed action. |

**Direct real SOURCE failure evidence:** [run #50269890762](https://github.com/HKcode22/ReplitTranvr/actions/runs/50269890762) and [#50268289305](https://github.com/HKcode22/ReplitTranvr/actions/runs/50268289305) both reached independently queued/prearmed SOURCE and the signed slot, then emitted `SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID`, `INNER_FAILED` and the explicit no-retry HOLD at reservation. Their failure is consistent with protecting the database from an overdue original, not evidence that bypassing the guard or replaying the paid request is safe. Tie the observed incident to existing **F015/W067/H067** and the F003/F010 SOURCE admission surface; verify genuine historical attribution before claiming a repaired root cause.

**Direct real SOURCE mixed green evidence:** [#50238986004](https://github.com/HKcode22/ReplitTranvr/actions/runs/50238986004) emitted `HTTP_NO_CONTENT` / `FIDS_BODY_UNAVAILABLE` / `OUTCOME_UNOBSERVED`; **green did not create an original**. [#50238983810](https://github.com/HKcode22/ReplitTranvr/actions/runs/50238983810) and [#50236554508](https://github.com/HKcode22/ReplitTranvr/actions/runs/50236554508) emitted `HTTP_OK`, `FIDS_BODY_VALID`, `ORIGINAL_PERSIST_CONFIRMED`, `OUTCOME_TIMELY` in logs. These are real diagnostic persistence indications, **not independent database custody or post-settlement evidence**. UV022's source classifier already distinguishes them; historical operator census now exposes source hard-due refusal too.

**Direct real heartbeat/retention:** heartbeat [#50707721929](https://github.com/HKcode22/ReplitTranvr/actions/runs/50707721929) reported `AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO`; the specific independent failed condition requires its protected proof, rather than guessing. Retention [#50702197562](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702197562) actually deleted two private batches 128+102, final zero due, with a red deadline status; do not retry deletion, undo expiry or call this SLA compliant. Backups/PITR still unverified. Draft [relay backstop PR #46](https://github.com/HKcode22/TravnrClockRelay/pull/46) remains unmerged; the owner-selected new branch does not yet own an operational scheduler.

### Consequential UV022 comparison — engineering versus evidence

- **Priority 0 F015/W067/H067:** confirm independently timely primary/private/research expiry and actual predeadline margin; SOURCE must retain hard-due refusal while retention fixes prevent recurrence. Real overdue private packet cleanup is not enough to prove future compliance. This is a causal high-priority test for branch deployment.
- **Priority 0 F003/F010/F026/F033:** preserve one-use original reservation and independent T−6 PRE; measure actual denominators separately from HTTP200/204 and green CI. No replay and no optional peer gate.
- **Priority 0 F034/F041:** audit 53 consecutive heartbeat observations and real lane-specific liveness; successful watchdog/relay alone cannot certify a green collector.
- **Priority 1 F042/F048:** protected POST acquisition and physical-gate-out evidence remain unproven. Do not call an empty/no-due POST lane scientifically complete.

This is a *retrospective audit and causal classification improvement*, not proof of UV022 production commissioning, paid GO, current rights/budget/STOP or live role installation.

**Shell-refresh resilience (I424/T421 continuation):** the collector writes a private mode-0600 `PROGRESS.json` during pagination and job sampling, marking partial until the final reports are atomically completed. An interrupted Replit Shell does not turn unfinished pages into an apparent census success. No new API/prod calls beyond read-only GitHub metadata and bounded job-log reads.

## GitHub REST cap correction — December 20 Pacific (same I424/T421)

**Directly reproduced in real GitHub data:** the broad unfiltered `actions/runs?branch=main&per_page=100` appears exhaustive only through its first **1,000 results**: pages 11 onward returned empty while the release register and filtered searches proved more history. A two-day `created=2026-12-14..2026-12-15` filter returned **2,025** matches, and the separate Dec14 half-day windows returned 510 and 541. Merely raising a global page cap to 320 would have falsely reported a complete 21-day census. This is a **retrospective observer pagination defect**, not a collector SOURCE/retention SQL failure.

**Engineering repair:** `scanHistoricalCreatedIntervals` filters disjoint UTC days and recursively splits any GitHub `created` result window with `total_count>=1000`; it pages **all** sub-1,000 leaf windows, verifies their `total_count`, page length and created-at range, and rejects duplicate or incomplete metadata rather than silently concluding the user has no older runs. Hard cap 640 GETs and 256 inspected UTC segments; if exhaustive enumeration cannot complete, the private `PROGRESS.json` remains explicitly partial. T421 adds a synthetic 1,100-run day that correctly returns 1,100 rather than GitHub's first 1,000, plus an irreducible 1,000-in-one-second negative scenario. Nothing writes a GitHub workflow, database, provider, relay or source data.
