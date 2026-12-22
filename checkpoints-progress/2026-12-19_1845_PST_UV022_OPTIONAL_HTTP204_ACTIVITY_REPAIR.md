# UV022 I401/T398 known optional HTTP 204 activity classification — December 19 Pacific

Branch `phase6b/uv022-clean-restart`. Predecessor `6b9059b4b42779a564449a1fc4564eefc2aae996`.

Actual [CI 50571532660](https://github.com/HKcode22/ReplitTranvr/actions/runs/50571532660) passed the exact governance integrity check and all new I401/T398 cases but its regression job `156044384657` failed existing `S019/S040: known NOAA HTTP 204 does not mark independent POST as unresolved`. The new implementation correctly removed optional NOAA/ADS-B from global **reconciliation** blockers but incorrectly also removed known completed optional source activity from deciding whether the wake performed work. The old test expected `ONE_WAKE_EXECUTED_NO_GO` and got `ONE_WAKE_NO_DUE_WORK_NO_GO`.

**Precise repair:** maintain two bounded status projections in the existing one-wake supervisor. `criticalResults` is nonoptional when a genuine independent non-enrichment lane executed and is used only for global reconciliation. `results` covers **all** selected lanes to distinguish a truly all-no-due wake from an actual known HTTP 204/optional activity. No new API call, source/retention write, role, scheduler, policy or approval. All previous per-lane optional holds remain visible. Original SOURCE NO_REPLAY/STOP/restricted-role/retention hold semantics remain unchanged.

This is I401/T398 test-compatible revision, not a new release or fake science. Exact-head four-job successor CI is required. `AGENTS.md` and the mutable governance precedence/register interpretation persist; `CURRENT_GOVERNANCE/PHASE_6B.md` remains the original immutable verified source as corrected in the [earlier checkpoint](2026-12-19_1842_PST_UV022_SIGNED_PHASE6B_INTEGRITY_REPAIR.md).

No Replit Shell command is needed to implement or verify this software; owner-side protected catalog startup and genuine prospective receipts are separate later B/C evidence.
