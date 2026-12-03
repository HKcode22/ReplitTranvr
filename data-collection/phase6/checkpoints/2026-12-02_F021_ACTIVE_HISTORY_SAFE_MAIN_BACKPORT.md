# December 2 — F021/F041 existing active-controller overflow backport (NONPAID)

Existing I213/T210 is already scoped ENG_CLOSED on #997 exact 397363e7 (direct 34/34, source diagnostics and PG16 predecessor checks) and is NOT reimplemented or assigned new identifiers here. F021 and F041 broader recurrence acceptance remain open. This is a dedicated production-main backport of those same three code/test files only.

## Source-proven operational defect

Before this change, the direct-recovery root held `ACTIVE_HISTORY_INCOMPLETE` when GitHub's repo-wide active Actions query reported more than 100 rows, even if the excess were unrelated workflows. The rolling active census also discarded all five statuses and repeated 8 workflow-specific requests for every status when only one failed (40 scoped GETs). Such an unrelated overflow can block nonpaid observation and produce misleading F021/F041 control-plane HOLDs, even with complete exact controller histories.

## Existing reviewed narrow fix, no new authority

* Direct root validates the structurally complete active rows. A valid oversized repository-wide active query triggers **only** two existing exact-controller scoped reads for that status; malformed scope, changed identities, duplicate active controller, missing own run or incomplete scoped history still holds.
* Rolling controller's scoped fallback replaces **only** the failed active status (8 scoped GETs for one affected status, versus 40 previously), retaining the other four completed status results and independently detecting missing/altered relevant identities even if older than the epoch.
* No source/POST signing, paid provider, retry of an uncertain acknowledgment, database mutation, new workflow, permission, role, migration, configuration variable or secret. Original direct-recovery disabled mode and all STOP/arm gates remain unchanged.
* T210 existing direct recovery regression file includes nine synthetic overflow/identity/transport scenarios, including normal path, valid unrelated overflow, scoped overflow, malformed response, old controller disappearance, changed identity, duplicated status and no POST replay.

## Separate deployment verification

Source base is exact production main `fb8fcb8ef44d6e99935485e32d6e8fd3b7ab3461` after already-merged paused V0087 watchdog #998. #996/#997 broad branches remain unmerged and do not become part of this narrow backport. Exact-head CI must execute and pass on this new main-targeting PR. Normal native branch protection/review applies. If/when merged, runtime/expiry and relay SHA pins require coordinated owner-side readback before any guarded protected job; this backport **does not** rearm paid collection. A green synthetic test or merge is not proof of a later successfully recovered live controller.

**Statuses:** I213/T210 original scoped engineering ENG_CLOSED on tested predecessor; **main backport CODE_COMPLETE_TEST_PENDING / DEPLOY_PENDING** until exact new-head checks and adoption. F021/F041 still VALIDATION_PENDING for real recurrence and no-due-versus-nonempty distinction.

## Exact first hosted source-equivalence failure and minimal pin sync

New backport head `7448da43` passed all earlier available direct-recovery and offline controller checks but [callback-only V6 CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840) rejected the frozen `8c9c705d` build pin after the intentionally reviewed `scripts/` and `server/` executable modifications. This is the **existing** S017 reviewed source-equivalence invariant working, not a new F family. Set only the one `.replit` V6 build argument to exact reviewed backport source ancestor `7448da433e5427da4415c1c476ff02b4938e5489`; preserve the callback-only run, bucket, secrets, ports, release script, STOP and all other configuration verbatim. The V6 wrapper verifies there are zero executable modifications between its source pin and its build snapshot; the only allowed difference is the reviewed `.replit` pin line. The refreshed exact-head CI is pending. No release publication or paid admission is asserted.
