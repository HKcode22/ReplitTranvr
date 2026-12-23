# S113 — authenticated Cron service and actual lease evidence: G03 CLOSED

2026-12-22 PST / 2026-12-23 UTC. Work confined to the existing UV022 clean branch `phase6b/uv022-clean-restart`; no relay/main/pilot source changes, Cron writes, provider or SQL changes.

## Source evidence (not inferred from GitHub clock ACK)

Read genuine protected relay [Cron audit workflow #51232842545](https://github.com/HKcode22/TravnrClockRelay/actions/runs/51232842545) [job 158250199271](https://github.com/HKcode22/TravnrClockRelay/actions/runs/51232842545/job/158250199271) logs. Its source `cron-audit.mjs` calls authenticated actual `https://api.cron-job.org/jobs/{id}` + history (three Cron API reads per job). It requires matching job identity/title, verified exact GitHub dispatch URL/ref/body and credentials-header shape, UTC schedule, original job ID, expiry, notifications, authorized method, and fails on mismatch. The returned `disabledEarly` is computed as `now < c.until && !detail.enabled`. True live readbacks:

| Existing job | ID | Native cron minutes | Service enabled / expiration result | Actual lease |
| --- | --- | --- | --- | --- |
| PRIMARY_BACKSTOP | 8890475 | UTC 04,19,34,49 | `disabledEarly:false`, `expired:false`, `leaseHealth:LEASE_CURRENT` | `2026-12-30T08:00:00.000Z` |
| ROLLING_ROOT | 8890476 | UTC 08,18,28,38,48,58 | `disabledEarly:false`, `expired:false`, `leaseHealth:LEASE_CURRENT` | `2026-12-30T08:00:00.000Z` |

Audit observation UTC **2026-12-23T02:56:43.382Z** and **02:56:46.763Z**. The GitHub workflow overall ended **FAILURE**, because its objective includes proving **actual forwarded target execution**, and observed `proven:0`, `relayTargetExecutions:0`, plus one `HOLD_CRON_MANAGER_INDEPENDENT_WAKE_RECEIPT_SCOPE` / defer (the relay is/was paused or not correctly forwarded). Preserve that failure as G04 **OPEN**. GitHub relay dispatch ACKs are not protected UV022 child execution.

Historical variable `TRAVNR_CRON_PRIMARY_UNTIL_UTC=2026-12-19T08:00:00Z` was stale, but authenticated actual Cron service and lease-continuity algorithm proved **current physical lease Dec30**. Do NOT claim expired simply from old metadata and do NOT renew/reprovision two live jobs needlessly. A separate appropriate lease renewal decision before Dec30 remains prospective.

## Canonical closure
G03 single final governing ledger **CLOSED** as-of this actual readback, linked `CL-002`, independent of G04. Previous G02 rejection remains CLOSED. At this point **2 of 13 gates CLOSED and 11 OPEN**. No known-source engineering tier has been reopened; no extra approval invented. This closure verifies **Cron service configuration and lease**, NOT delivery, protected role/STOP/budget, provider request or physical source.

**Source:** [only current remaining-work register](../../CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md). Next work is G04 target join after G07 protected manual no-paid branch probe, then controlled relay cutover only under current code/rights.
