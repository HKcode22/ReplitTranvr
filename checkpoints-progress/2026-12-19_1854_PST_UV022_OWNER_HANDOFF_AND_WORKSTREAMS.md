# UV022 owner handoff and workstream reconciliation — 2026-12-19 18:54 PST

Branch `phase6b/uv022-clean-restart`. This is an engineering checkpoint, not an adoption or paid authorization. Tested predecessor [2863a6a7e9524ad76c1b793afb3a93db7276d1e5](https://github.com/HKcode22/ReplitTranvr/commit/2863a6a7e9524ad76c1b793afb3a93db7276d1e5) passed [CI 50572213987](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572213987).

| Exact predecessor job | Result |
| --- | --- |
| [Node regression](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572213987/job/156046533226) | Passed |
| [Disposable PG16](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572213987/job/156046533400) | Passed |
| [Authentic SQL contracts](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572213987/job/156046533520) | Passed |
| [Complete-main offline](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572213987/job/156046533351) | Passed |

The predecessor complete-main tree was `4242df65db8d423a769cdd6ed9e6236f246a4e8f` on main `7c17d960b1188ae5ef48dc0cb3021007d9402016`, confirmed read-only against current main. The current parent 1645f51f33b90cad82cb0431a550f9e169e32f92 adds detached POST HTTP 200 and due accounting (I404/T401). The subsequent current parent bc3c1934d52cce014f47fad782b384dceaa210db adds bounded C+D STOP handling and primary/private order repair. The successor also includes those changes. This batch changes the existing CI audit to require actual four-job receipts on the exact run and SHA, with job links. The successor needs its own CI and tree; do not reuse the predecessor tree for it.

## Governing workstreams

This reconciles the [26-row audit](2026-12-18_PHASE6B_REMAINING_WORK.md) against the current candidate. Offline tests use synthetic inputs or disposable SQL. The last column describes actual commissioning or prospective evidence and is not a precondition for coding. Historical losses remain losses.

| # | Work | Engineering in candidate | Owner / observed evidence |
| --- | --- | --- | --- |
| 01 | Calendar and draw | Existing signed-day/calendar validation | Verify still-applicable signed future dates and exact draw; no redraw or backfill |
| 02 | Budget, pacing, STOP | Existing one-use reservation and bounded pacing | Current seven-category budget, caps, STOP and applicable paid authority |
| 03 | FIDS SOURCE | Exact original, HTTP/custody separation, no replay | Actual original and member readback; report known 204 separately |
| 04 | PREPARE | Durable signed roster and native enrollment staging | Protected roster publication and actual readback |
| 05 | C+D | Existing bounded workers, lease watchdog and independent ticks | Actual native jobs, relay and restart receipts |
| 06 | T24 | Signed witness path, separately bounded discovery | Independent witness commit/readback before cutoff |
| 07 | T6 | Independent primary path and bounded peer handling | Actual timely primary snapshot and Packet B readback |
| 08 | T90 | Separate horizon and immutable update | Actual update readback; pair only observed eligible peers |
| 09 | Stage14 | Native writer/readback and disposable density matrix | Production timing, lock and cutoff measurements |
| 10 | Timing profile | Existing prospective profile validation | Actual signed applicable profile and measured margins; no retroactive activation |
| 11 | Packet A | Temporary bounded custody and original clocks | Actual lawful original, expiry and restricted custody |
| 12 | Packet B | Signed field proofs, derived publication and independent reader | Actual reviewed rights and committed publication |
| 13 | Six FIDS fields | Native selection and exact value parity tests | Authentic as-of original values and rights per slot |
| 14 | Four NOAA fields | Source-bound METAR/TAF compilers and peer isolation | Genuine station, issue, validity and availability proof |
| 15 | Two ADS-B fields | Prior-aircraft source and as-of linkage tests | Actual reviewed rights and same-tail evidence; no gate-out proxy |
| 16 | Four history fields | Bitemporal native reader and feature selection | Actual support counts, lawful history and as-of proof |
| 17 | Detached POST | Existing exact route, bounded acquisition and reservation | Separately authorized future original; no repeat of uncertain GET |
| 18 | POST recovery / settlement | Existing independent readback and signed publication | Actual detached recovery and settled derived bundle |
| 19 | Physical target | Same-leg physical qualification, separate schedule outcome | Actual authenticated gate-out or truthful cancel/diversion/censoring |
| 20 | Airborne / receiver | Scoped source paths and separate provenance | Only actually authorized receiver/airborne evidence; no ordinary REST veto |
| 21 | Retention | Independent due-only primary/private/research execution and readback | Real due deletion, deadlines, STOP, backup/PITR and logs |
| 22 | Restricted roles | Exact catalog, actor and endpoint checks | Existing independently reviewed exact-code plan and actual catalog readback |
| 23 | Watchdog / relay | Existing bounded watchdog and liveness reporting | Actual target/relay/worker execution receipts, not dispatch ACK alone |
| 24 | Complete-main | Exact additive overlay and native connection tests | Owner-controlled adoption and current target/relay pins |
| 25 | Prospective yield | Existing denominator and retained QA paths | Real eligible/attempted/timely/preserved/labeled counts by scope and split |
| 26 | Phase 7B | Retained candidate and QA paths | Downstream eligible dataset and independent acceptance after collection |

## Component and failure disposition

C001 covers atomic PRE/Packet B, C002 independent proof and rights, C003 detached POST, C004 physical truth, C005 actors/watchdog, C006 SOURCE, C007 release pins, C008 prospective scientific evidence, C009 integrated adoption, and C010 continuity/retention/relay. The implemented paths are exercised by the exact CI above. Actual scoped commissioning and prospective validation remain separate. The [canonical recovery](../CURRENT_GOVERNANCE/TIERS/RECOVERY_REGISTER.md), [closure matrix](../CURRENT_GOVERNANCE/TIERS/CLOSURE_MATRIX.json) and [simplification register](../CURRENT_GOVERNANCE/TIERS/SIMPLIFICATION_REGISTER.md) retain F/W/H/I/T/C/S history, including F010/F026 historical loss and S039/S040 open evidence. No blanket closure or replay is asserted.

## Read-only branch review

The full review overlay `904e255b972167b960690ff61578ba415722a642` contains the same 17 existing-main modified paths now listed by the clean staging script; its older fixture repairs are covered by complete-main CI. Treat it as overlay-only. The additive overlay `c4e9239c22cc1924f388df574247496105829ee9` is superseded by the current exact additive staging recipe. The retention `8e4770a0f36bfb0dcb27d92cb62c3cb3c84c7d7f` and runtime `1235187a2dc71644dcca9e1b948f63461f0e32bb` scoped behaviors are already present in current retention and runtime code. The scientific `efb0c22a1e864ee62752bd7d04a1a6da9f87877f` guarded an older generic worker; current PRE/POST wrappers independently return verified booleans and snapshot receipts. No wholesale merge or branch change was made.

## Owner-controlled handoff

For the tested predecessor only, a local offline staging checkout containing both exact commits can run the existing recipe with the hosted tree comparison. It creates a detached local worktree and stages changes only. It does not deploy or publish.

```bash
DEST="$(mktemp -d)/uv022-stage"
bash scripts/uv022-integration-plan.sh 7c17d960b1188ae5ef48dc0cb3021007d9402016 2863a6a7e9524ad76c1b793afb3a93db7276d1e5 --stage "$DEST" --expected-tree 4242df65db8d423a769cdd6ed9e6236f246a4e8f
```

For this successor, use its own exact-head complete-main CI tree, never the predecessor tree. Review the current main SHA again before staging. If it has moved, review the compatible overlay against the new base rather than forcing or merging the clean tree. The existing owner-controlled promotion must retain exact target/relay/code pins, existing scoped role plans, rights, budget, STOP and expiry. Do not arm or pay by implication. Roll back through the existing owner-controlled compatible prior release and matching pins only after reconciling in-flight or uncertain originals; keep lawful retention active and never replay an unknown attempt.

Earliest permissible operation is the next genuinely eligible future signed window after the selected existing actor's actual protected admission. No current reviewed role plan was configured in this workspace, so no catalog was queried and no start time can be certified. Obtain the existing independently reviewed exact-code role plan and its approved scoped configuration from its owner at startup. No Replit shell command is needed for these engineering changes. Scientific validation follows actual lawful receipts and sufficient qualified observations; Phase 7B is downstream.

## Verified owner handoff — 2026-12-19 19:06 PST

Candidate [82b6b7f7376488d870326fca035aca76ce7113ab](https://github.com/HKcode22/ReplitTranvr/commit/82b6b7f7376488d870326fca035aca76ce7113ab) passed [exact-head CI 50573427833](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573427833). Local full Node: 940 passed, 2 skipped, 0 failed. Governance passed.

| Exact candidate job | Result |
| --- | --- |
| [Node regression](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573427833/job/156050341355) | Passed |
| [Disposable PG16](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573427833/job/156050341369) | Passed |
| [Authentic SQL contracts](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573427833/job/156050341330) | Passed |
| [Complete-main offline](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573427833/job/156050341041) | Passed |

The complete-main log reported tree `11ca3af576ea14a2f922daf3ad8f7b5a9ccb5b15` on base `7c17d960b1188ae5ef48dc0cb3021007d9402016`. This replaces the older predecessor example above. The final handoff checkpoint and CI marker are excluded from the additive application overlay. The following existing command stages locally only, subject to a fresh read-only main-base check and an authorized checkout containing these exact objects.

```bash
DEST="$(mktemp -d)/uv022-stage"
bash scripts/uv022-integration-plan.sh 7c17d960b1188ae5ef48dc0cb3021007d9402016 82b6b7f7376488d870326fca035aca76ce7113ab --stage "$DEST" --expected-tree 11ca3af576ea14a2f922daf3ad8f7b5a9ccb5b15
```

The existing role diagnostic for the exact candidate returned `EXISTING_REVIEWED_ROLE_PLAN_NOT_CONFIGURED` without querying a catalog. The owner must supply the existing independently reviewed exact-code plan and approved scoped configuration through its protected reference. Then the authorized owner can verify actual installed roles, target/relay pins, STOP, rights, budget and retention, and make the scoped startup decision through the existing path. No new role, paid call, deployment or production write was made here. A changed main or candidate requires its own reviewed staging/pins. The earliest permissible start is the next signed eligible window after the selected actor's actual admission, if one exists; no start is certified. Scientific acceptance depends on genuine prospective observations and independent review. Phase 7B remains downstream.

This handoff-only successor changes the checkpoint and explicit offline batch marker. It does not change the application overlay or canonical authority. Its own exact-head CI is reported separately.
