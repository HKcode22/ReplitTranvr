# 2026-11-29 Phase6 scheduled-observation audit

Evidence captured through **2026-11-29 08:20:04Z**. Production main remains b7ca27f81d85525a0f473b25859748b5b68ab854; the engineering candidate remains draft PR #987, head b64240ae6061a31d90b4dbc9075b6b7b3f272849.

## Read-only findings

- Scheduled Phase6 controller run [46216399703](https://github.com/HKcode22/ReplitTranvr/actions/runs/46216399703) started at 02:34:05Z and failed its "Read only GH workflow history and primary expiry execution metadata" step at 02:34:38Z with P6_CONTROLLER_CURRENT_INCIDENT_REVIEW_REQUIRED. Its exact-main/no-secrets/no-paid/no-database precheck passed. The controller reported stale retention observations, nine current/historical controller problems, exactMissingCronSlotsKnown=false, and measuredActualWorkerLatency=false; the audit itself reported zero provider calls, database reads/writes, dispatches, and paid GO.
- The primary-FIDS schedule last showed run [46210731048](https://github.com/HKcode22/ReplitTranvr/actions/runs/46210731048) at 01:20:37Z, about 74 minutes old at the heartbeat, beyond its 60-minute freshness bound. The private retention sentinel last showed scheduled run [46198735478](https://github.com/HKcode22/ReplitTranvr/actions/runs/46198735478) at 22:51:33Z, about 223 minutes old against its hourly observation cadence. No later schedule-triggered controller heartbeat or primary-FIDS run was visible through 08:20Z. The exact absent cron slots and why those schedule events were not observed remain unknown.
- A later bounded full-retention backstop [46242048690](https://github.com/HKcode22/ReplitTranvr/actions/runs/46242048690) was triggered by workflow_dispatch and both jobs completed successfully at 08:20Z. This is an execution result, not proof of scheduled cadence, an independent retention receipt, physical deletion, or scientific preservation.
- The 02:34Z controller snapshot reported paid SOURCE and POST parents explicitly paused. No SOURCE observation, eligible identity, PRE, Packet B, POST settlement, or physical gate-out was established.

## Root-cause classification and status

Record this recurrence under existing **F041**. The internal read-only controller correctly surfaced that scheduled retention evidence exceeded its freshness bounds; the system-level gap is that scheduled observations have not been arriving within those bounds. The evidence does not identify why the schedule events were absent, establish exact missing slots, or prove a missed scientific draw or data loss. The successful later full-retention dispatch does not clear the cadence finding. This adds no F/I/T identifier and closes no requirement.

The register remains **59 F / 162 I / 159 T / 10 C**, with **22 narrow closures / 37 not closed**. All six scientific P0 requirements remain open. Broad Phase6 remains paused through Monday Nov30 Pacific; Tuesday Dec1 08:00 Pacific remains an informational review with no automatic resume. This audit initiated no provider call or dispatch and made no owner-side Replit change.

## Next evidence

Reconcile the scheduled heartbeat, primary-FIDS and retention-sentinel cadence from workflow history without replaying or dispatching work. Preserve any fresh actual retention receipts before drawing conclusions about raw-data retention. Keep all paid routes and the broad pause unchanged until the outstanding scientific acceptance and exact source binding are established.

## 08:45Z continuation — preparation gate and runtime source identity

### F010 preparation gate

Owner-dispatched run [46237390059](https://github.com/HKcode22/ReplitTranvr/actions/runs/46237390059), on exact main `b7ca27f81d85525a0f473b25859748b5b68ab854`, completed `skipped`; both `offline-exact-admission-and-day-selection` and `protected-main-one-day-nonpaid` had zero steps. The repository variable `P6_NONPAID_SOURCE_SCHEDULE_ENABLED` is `false`, last updated at `2026-11-28T08:23:40Z`. The workflow only allows `PREPARE_PUBLISH_NEXT_DUE_SIGNED_SOURCE_DAY_NO_PROVIDER` while that flag is true. GitHub does not expose the dispatch confirmation input, so the exact false branch cannot be identified. This explains this no-op while the pause is active; it is not a provider failure, does not prove a lost draw at that time, and does not close historical F010.

### F027 public runtime source binding

Fresh secret-free public GETs at `2026-11-29T08:45:56Z` returned HTTP 200 and `status=PASS` from both runtime hosts. The `travnr.com` host reported `56e1bad0861db1c68403e5b4dc8c34adf4e8325a`, which GitHub cannot resolve as a commit. The published Replit host reported `c3c3050e12c4e327f9c82c35c95f856f3c1cbd20`, a real Nov21 merge commit. Both differ from production main `b7ca27f81d85525a0f473b25859748b5b68ab854` and from each other. Source inspection found that `scripts/build.ts` accepted any 40-hex `V39_BUILD_GIT_HEAD`; the runtime health route returns that declared value without independent executable-byte verification. This is a verified code defect that makes the declaration insufficient; it does not prove which mechanism produced the two live values.

Candidate I163/T160 changes the build guard to require an actual ancestor Git commit whose tracked build inputs are byte-identical to the selected source pin, with no untracked runtime inputs. It refuses missing Git metadata. Local verification passed: focused regression tests 5/5, TypeScript check, targeted ESLint and `git diff --check`. Exact PR CI and production deployment remain pending; the new guard does not itself attest the running artifact or resolve either deployed host.

### F041 cadence recurrence

Through `08:45Z`, GitHub showed no newer scheduled controller run after [46216399703](https://github.com/HKcode22/ReplitTranvr/actions/runs/46216399703) at 02:34Z, primary-FIDS schedule after [46210731048](https://github.com/HKcode22/ReplitTranvr/actions/runs/46210731048) at 01:20Z, or retention sentinel after [46222014067](https://github.com/HKcode22/ReplitTranvr/actions/runs/46222014067) at 03:48Z. All three workflows remain active. Owner-dispatched [full-retention run 46243251403](https://github.com/HKcode22/ReplitTranvr/actions/runs/46243251403) completed both primary-FIDS and Phase7 expiry jobs at 08:34Z. It is not a scheduled event and does not establish cadence recovery, physical deletion, or scientific preservation. Exact missing slots and worker latency remain unknown.

### Current boundary

Production main remains `b7ca27f81d85525a0f473b25859748b5b68ab854`; PR #987 remains draft at `a8df023ccee58d6437d423bea0976cdc8c2ba122` before the I163/T160 successor. No merge, deployment, provider call, database read/write, workflow dispatch or paid unit was initiated by this audit. The owner-triggered runs above remain owner actions. The original Day5 continuation remains on no-replay HOLD because its receipt path is absent from the accessible owner environment. Broad Phase6 is paused through Monday Nov30 Pacific; Tuesday Dec1 08:00 Pacific remains informational with no automatic resume. The current study evidence still has zero cutoff-safe PRE/Packet B; all six scientific P0 requirements remain open. The register is 59 F / 163 I / 160 T / 10 C, with 22 narrow closures / 37 not closed.
