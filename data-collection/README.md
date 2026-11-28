# Aviation V3.9 data collection — organized navigation

## Current Phase5B / Phase6 / Phase7 recovery

Start with the [Phase5B current status](phase5b/README.md), [current execution contract](plans/V3.9_DataCollectPlan_CURRENT.md) and [single operational runbook](phase5b/RUNBOOK.md). The [November 28 bulk engineering and retention checkpoint](phase5b/checkpoints/2026-11-28_BULK_ENGINEERING_AND_RETENTION_RECOVERY.md) records the concrete repairs, actual receipts, exact CI and remaining production/scientific acceptance. The [recovery map](plans/PHASE5B_PHASE6_RECOVERY_MAP_2026-11-27.md), [permanent register](phase6/RECOVERY_REGISTER.md) and [closure matrix](phase5b/closure-matrix.json) provide reciprocal evidence and priorities.

The target repair is [PR #985](https://github.com/HKcode22/ReplitTranvr/pull/985); its separate clock-relay repair is [draft PR #32](https://github.com/HKcode22/TravnrClockRelay/pull/32). Production remains target `f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe` and relay `2d96b22345908aa4334335aa899aec71b2fec2cb`. Paid SOURCE, paid POST and automatic future preparation remain paused, with no automatic restart. Tokenless commissioning and V0114 are complete; V0115 installation, guarded target/relay deployment and actual positive PRE/Packet B remain separate outstanding steps. The owner bundle deploys relay last, after target/V0115 and diagnostics. No deployment or scientific completion is inferred from CI.

Engineering commit [`7795697da33fdb32994b89f0e1c8ef8570f3e42c`](https://github.com/HKcode22/ReplitTranvr/commit/7795697da33fdb32994b89f0e1c8ef8570f3e42c) passed **35/35 first-attempt workflows**, including the dedicated preservation/budget PostgreSQL16 jobs recorded in the [bulk checkpoint](phase5b/checkpoints/2026-11-28_BULK_ENGINEERING_AND_RETENTION_RECOVERY.md). The current reviewed PR head must independently pass its exact guard before owner execution; engineering acceptance is not deployment or scientific acceptance.

## Historical navigation and preserved assets

The directories and relocation facts below preserve earlier scientific and operational history. Their dated live-state instructions do not override the current plan, runbook or recovery checkpoint above.

**Recommended: [Study Hub (Plan + Log + Ledger)](STUDY_HUB.md)**. To distinguish similarly named folders, see the [Folder Guide](FOLDER_GUIDE.md). The formerly root `experiments/phase2g_rehearsal/` offline script has its new home at [analysis/](analysis/README.md).

[**Plain-English Start Here**](START_HERE.md) · [**All 108 original scientific source files**](ALL_SEPMD_FILES.md) · [**All 352 original evidence artifacts**](evidence/ARTIFACTS_START_HERE.md)

**Wave A is merged on GitHub `main`** ([PR #39](https://github.com/HKcode22/ReplitTranvr/pull/39); [post-merge safety CI SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/38812391951)). These pages navigate the 460 original scientific/evidence Git blobs at their reorganized paths, without rewriting historical signed values or changing the published production deployment.

| Area | Read |
|---|---|
| Offline scientific mathematical research | [Analysis](analysis/README.md) |
| Research literature and prior prediction methods | [Research paper extracts](research-papers/README.md) |
| Historical Phase 0 scientific reviews and request | [Phase 0](phase0/README.md) |
| Historical Phase 1/Gate 0 checklist | [Phase 1](phase1/README.md) |
| Scientific Plan and its history | [Plans](plans/README.md) |
| Implementation and original ledger | [Implementation](implementation/README.md) |
| Earlier gate proofs and Phase 2 | [Phase 2](phase2/README.md) |
| Airport pilots, reports and methods | [Phase 2G](phase2g/README.md) |
| Phase 3 — Gates 3, 0.5, and 4 historical engineering | [Phase 3](phase3/README.md) |
| **Phase 4 — Gate 5 operational collection, source, PRE, and outcomes** | **[Phase 4](phase4/README.md)** |
| Signed original historical AUTH | [Authorizations](authorizations/README.md) |
| Scientific evidence and original machine records | [Evidence](evidence/README.md) |
| Replit shell-only boundaries | [Operations](operations/README.md) |
| Wave B physical relocation and remaining compatibility checks | [Wave B compatibility gate](operations/WAVE_B_COMPATIBILITY_GATE.md) |

All **108 original `SEPmd/`** scientific sources and **352 original `artifacts/`** evidence blobs in this repository tree have moved to the linked `data-collection/` paths with identical original Git blob identities. Check [PR #46](https://github.com/HKcode22/ReplitTranvr/pull/46) for merge status and [the exact relocation manifest](../docs/repository-maintenance/manifests/2026-10-15_WAVEB_ACTUAL_460_BLOB_RELOCATION.csv) for provenance. YSSY P25 still records **231 billed / 229 received, failed/DELIVERY_GAP**. The separate [155-file mapping review](../docs/repository-maintenance/2026-10-15_SEPMD_EXACT_PATH_MAPPING_AND_CASE_CONFLICT.md) also covers **47 unmerged PR36-only files**, which are *not* part of the 460-file main-source relocation.
