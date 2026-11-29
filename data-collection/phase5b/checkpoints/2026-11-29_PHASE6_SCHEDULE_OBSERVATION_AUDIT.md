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
