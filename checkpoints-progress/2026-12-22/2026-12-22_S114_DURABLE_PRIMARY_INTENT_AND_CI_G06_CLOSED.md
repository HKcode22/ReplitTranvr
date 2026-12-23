# S114 — persisted primary scheduler anti-replay; exact-head four-job G06 closure; one living master prompt

**Date:** December 22, 2026 Pacific / December 23 UTC. **Authorized direct code branch only:** `HKcode22/ReplitTranvr/phase6b/uv022-clean-restart`. No `main`, `pilot`, external Cron mutation, SQL role grant or paid provider activity was done.

## Actual hosted CI evidence: G06 historical scope CLOSED

- The accepted prior clean exact-executable HEAD was `f1c79c8111470b1568a416de5aff0585ea62e703`.
- [GitHub Actions run 51280244270](https://github.com/HKcode22/ReplitTranvr/actions/runs/51280244270) **completed SUCCESS**, with **4/4 actual distinct jobs**: `regression` job **158405880733**, `pg16-disposable` job **158405880785**, `pg16-authentic-sql-contracts` job **158405880556**, `complete-main-offline` job **158405880527**.
- UV022-only workflow 454313106 is **active**. The old main paid SOURCE/POST, old scheduled root (417935834), and main workflow CI remain stopped. Protected manual-only UV022 workflow 418997269 and independent original-main legal no-provider retention ID 420741885 were both **disabled_manually** at last read.
- **Marked G06 CLOSED with CL-003**, preserving independent historical test success without reopening. **S114 adds executable code later; its changed exact executable MUST pass a new four-job run before G12 final acceptance**. Do not claim final head green from #51280244270.

## Actual new core engineering, not another duplicate worker

Updated `scripts/uv022-primary-cycle-intent-scheduler.mjs` on canonical branch:
- Added `verifyDurableIntentDirectory` with fast fail on nonexistent/noncanonical/symlink, wrong-owner or group/world-readable ledger, before starting its primary loop even when no C1 due slot.
- Added `claimDurableWakeSlot`: atomically persist one private per-original physical-slot intent marker via `openSync(...,"wx",0o600)` and `fsyncSync` **before GitHub network call**. The hash key depends on **physical signed C1 slot**, not executable SHA, so an exact code upgrade does **not** replay attempted original physical timing. Same-slot repeated/restarted/concurrent attempts skip; distinct future slots remain independently eligible. Damaged, forged, unreadable or insecure prior markers refuse; never auto-delete or retry after ambiguous GitHub dispatch ACK.
- Primary now requires `UV022_AUTO_INTENT_LEDGER_DIR` (owner-provisioned actual persistent canonical absolute 0700 directory, not a new database or an untrusted NFS mount) alongside existing STOP-default `UV022_AUTO_INTENTS_ARMED=1`, reviewed exact current `UV022_AUTO_APPROVED_BRANCH_SHA` and scoped `UV022_AUTO_ACTIONS_TOKEN` if legitimately commissioned. It cannot directly call a provider or DB; only existing protected signed children may admit paid work. The existing PostgreSQL one-use source reservation remains the actual paid no-replay authority.
- Added `tests/uv022-primary-durable-intent.test.mjs`: first/duplicate/cross-code-SHA claim, two distinct future slots, forged marker, missing/symlink/insecure/relative path, elapsed/invalid originals, STOP disarmed, fail-fast armed without a ledger. Updated `package.json` `test:cycle-automation` to execute the new tests.
- Updated `config/phase6b/README.md` with the real G06/G02/G03 evidence and S114 security/commissioning boundary.
- Created `checkpoints-progress/LATEST_UV022_MASTER_PROMPT.md`, a detailed reusable true-state master prompt **not** a competing governance ledger.

## Remaining status and owner dependencies

**Canonical sole gate register:** `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md`. **3/13 CLOSED** (G02 Cron-disable rejection; G03 real Cron service+lease GET; **G06 real historical 4/4 CI**). **10/13 OPEN**: G01, G04, G05, G07–G13. SOURCE/PRE verified historical repairs, six restricted actor sessions, frozen 31 original plans, old scientific trust and scoped tier closures were not reopened.

- **G07**: after fresh S114 exact-head four-job CI, execute already-authored `scripts/uv022-owner-enable-manual-protected-probe.sh` from authenticated owner Replit Shell; prove nonpaid protected current-branch workflow job; **not done**.
- **G05**: separately use already-authored strict `scripts/uv022-owner-restore-independent-retention-only.sh` when original reviewed SHA, retention vars, and disabled main paid status still match; record real protected due-only expiry and P7 SQL/PITR receipts. **Not done**. This is the original no-provider retention service, not UV020 paid collection.
- **G04**: external managed Cron jobs 8890475/8890476 have proven enabled/lease through **2026-12-30T08:00Z**, but relay target forwarding **not proven** (clock audit red; observed external GitHub runs skipped). No target execution or paid evidence.
- **G08**: new persistent on-disk replay guard is implemented/test-authored but actual continuous Replit process, current release exact SHA, durable disk, per-wake schedule and target children **not commissioned**.
- **G09–G10** only genuinely held PREPARE and selected POST SQL aliases; matched SOURCE/PRE not rebuilt. **G11** independent authentic signed prospective C2 plus POST/retention tail. **G12/G13** exact-head protected scientific budget/STOP/rights admission and actual startup.
- No additional P0 umbrellas. Stage C original/POST labels and scientific adequacy are post-commissioning observations, never fabricated predeploy.

## Immediate exact-head actions

After S114 docs and handoff are committed, trigger **one** UV022-only workflow via existing `.github/uv022-run-batch.trigger`. Inspect actual `regression`, `pg16-disposable`, `pg16-authentic-sql-contracts`, `complete-main-offline` jobs. If failures are newly reproducible, fix the **exact** failing implementation or test, not old tier repairs. A green run on S114 final code is required under G12 prior to G07 owner script. Continue real engineering; no background promises or fabricated run result.

This immutable checkpoint is the dated evidence; gate state may change only in the **one governing closure document**, with append-only independent receipts.
