# UV022: what the governing documents still require (updated 2026-12-27, S295)

Read this first. It lists each governing requirement, its real state and what is left.
Day-by-day go-live steps stay in [UV022_REMAINING_WORK_TO_GO_LIVE.md](UV022_REMAINING_WORK_TO_GO_LIVE.md).
Change a state only when its proof exists.

States: **PROVEN** ran in production and read back · **BUILT** code and tests only ·
**MISSING** not built · **OWNER** needs your decision or signature.

**UV022 is not ready.** No real draw, published day, source response, PRE record or outcome label
exists yet.

## Do these first

| ID | What | Why it matters | State |
|---|---|---|---|
| G-1 | PRE needs a proof of the flight's fields. The only separate producer of that proof is the attestation job, which is off and reads the outcome (POST) settlement settings that do not exist for Cycle 2 | Without the proof there is no PRE record and no Packet B: the same loss as before. Found by reading code, not yet proven by a run | MISSING + OWNER |
| G-2 | Attestation checks once per wake (about 10 minutes). A flight has 15 minutes from capture to cutoff | Proofs would arrive too late | MISSING |
| G-3 | Outcome labels for Cycle 2: POST route, settlement settings, association rules, recovery references | No labels means nothing to train Phase 7B on | OWNER, then BUILT parts need wiring |
| G-4 | T-24h witness job | The T-24h sample is lost. Decide before the first day is published (about Dec 29) | MISSING + OWNER |
| G-5 | Full rehearsal with a mock provider: draw, publish, request, enroll, proof, PRE, label, expiry | Only an end-to-end run finds gaps like G-1 before real dates | MISSING |

## Scientific preservation

| ID | Requirement | Source | State | Left |
|---|---|---|---|---|
| S-1 | Keep source, then PRE, then Packet B, then outcome, separately | Phase 6B §1, §8 | BUILT | first real record |
| S-2 | Source requests are made on time | Phase 6B §8, f.8 §5 | BUILT (S294) | proof by a real or rehearsed run |
| S-3 | PRE taken before its cutoff, never backfilled | Phase 5B, Packet B | BUILT (S294) | G-1, G-2 |
| S-4 | Packet B holds everything needed after the source copy expires (parity check) | Packet A/B | BUILT | read back one real record before its expiry |
| S-5 | Source copy expires on time and the job runs on its own | Packet A, S040 | BUILT | re-verify the scheduled wake for Cycle 2 |
| S-6 | Labels keep cancellations, diversions, pending and censored cases | f.8 §7 | BUILT parts | G-3, recovery polling |
| S-7 | Weather (METAR, TAF) as known at the cutoff | Amendment E | BUILT code, no job runs it | schedule it; it must never block PRE |
| S-8 | Airborne estimated arrival (ADSB.lol) and aircraft inputs | Amendment E | BUILT code, no job runs it | schedule it; optional lane |
| S-9 | Daily yield report: planned, eligible, attempted, PRE, Packet B, labels, missing, per day, airport and horizon | Phase 6B §3 | MISSING | build, read only |
| S-10 | Minimum coverage and sample targets written before collection | Phase 6B §3, Amendment C | MISSING | draft, OWNER approves |
| S-11 | Dataset manifest and group-safe splits for Phase 7B | Phase 6B §4, Phase 7B | MISSING | needed after first cycle |

## Architecture and automation (Amendment C+D)

| ID | Requirement | State | Left |
|---|---|---|---|
| A-1 | Airport draw starts by itself | BUILT, one production run | first real draw |
| A-2 | Day is prepared and published by itself | BUILT, ran with nothing due | first real day |
| A-3 | Workers keep up with cutoffs | BUILT (S294): source asks ahead; enrollment and PRE keep watching. Watch sessions ran in production with nothing due (S295) | proof with due flights and requests |
| A-4 | Durable queue, leases, no duplicate paid request | BUILT | load test at 1, 2, 4, 8, 16 lanes |
| A-5 | Watchdog: notice a missed wake or dead worker and recover its task | MISSING | build |
| A-6 | Alerts to you on stall, failure or low budget | PARTLY: a failed GitHub run emails you | stall and missed-wake alerts |
| A-7 | Provider budget checked automatically | PROVEN (S295, one manual run): 57,995 of 60,000 units left, schedule covered | first scheduled run |
| A-8 | Cycle 3, 4, 5 start without daily commands | MISSING | standing authorization runs turnover, packaging, staging |
| A-10 | The relay's own timer keeps running | current lease ends Dec 30 08:00 UTC; daily renewal job due | read back a real renewal before Dec 30. Read-only relay audits failed on Dec 27 00:06 and 06:36 UTC, cause not established |
| A-9 | No cycle facts written into code | BUILT for draw, days and timing | recheck when A-8 is built |

## Governance records

| ID | Requirement | Source | State |
|---|---|---|---|
| R-1 | Release register entry for every release | Phase 6B §5, §9, §10 | behind: S-series checkpoints hold the history |
| R-2 | Failure records with IDs | Phase 6B §6 | behind |
| R-3 | Phase 5B: optional lanes never block base PRE; one configuration | Phase 5B S005 | BUILT, proof with first PRE |

## What was checked, and what was not

Read: the governance index, precedence and flexibility rules, Packet A and B, most of Phase 6B,
parts of Phase 5B, Phase 7B, Amendment E, C+D, the v3.9 execution plan and parts of f.8 and the
tier overview. **Not fully read:** the large tier registers, the closure document, most of f.8 and
the source library. The states above are not a line-by-line audit of those.

## Independent dual-branch audit — 2026-12-27 (pinned S295 / scratch chain)

**Append-only audit; not a new G-gate system, not paid GO, not a production change.** Original rows above are preserved. Evidence is pinned to canonical `eb004ddcb27c3b42c5edabd0446553ac29ac0df4` and scratch `41a2ef13f4537f2f9e59230db8f7cc6f08d4b937`. At inspection scratch was 8 commits ahead, 0 behind, 31 changed repository files. The canonical branch remains the production authority. Integrate validated scratch changes only through the approved canonical release; never merge into main or deploy scratch. This documentation-only addition is deliberately on scratch so the canonical production code pin is not moved by the audit.

### Evidence and historical accountability

- The historical [closure register](https://github.com/HKcode22/ReplitTranvr/blob/eb004ddcb27c3b42c5edabd0446553ac29ac0df4/CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md) explicitly named missing dedicated T24 witness, PRE_ATTEST/PRE_REVIEW, signed-day/early-draw producer, supplemental weather/ADS-B and Phase 7 training job, assigned to G11/G14/G15/G16/G17. Prior scoped no-due and component acceptance did not establish end-to-end reachability. Producer requirements were partly recognized but not implemented/verified as a complete chain; prior near-98% estimates are withdrawn. Do not resurrect retired gates.
- The [go-live plan](https://github.com/HKcode22/ReplitTranvr/blob/eb004ddcb27c3b42c5edabd0446553ac29ac0df4/checkpoints-progress/UV022_REMAINING_WORK_TO_GO_LIVE.md) records Cycle 1 disabled/archived and Cycle 2 calendar and cost ceilings staged, disabled, with independent readback; no real Cycle 2 scientific record yet. These are repository-recorded production receipts, not a new direct DB inspection. Cycle 1 was not empty. Preserve lawful historical evidence/missingness; no replay or backfill.
- Canonical exact-head [run 52091575292](https://github.com/HKcode22/ReplitTranvr/actions/runs/52091575292): five jobs successful (regression, disposable PG16, authentic PG16, complete-main overlay, day publication). Overlay success is not production call-graph proof.
- Scratch [run 52107384255](https://github.com/HKcode22/ReplitTranvr/actions/runs/52107384255) passed after seven failed attempts. Job logs establish one mock SOURCE response, two signed later packets, two lane receipts, two field proofs, two enrollments, two cutoff-safe T6 fragments, duplicate pass adds nothing, source-shaped fields absent from kept records. Earlier run 52106858277 failed at HOLD_NATIVE_ID_AMBIGUOUS. This is a T6 component-chain rehearsal using fixture-staged rows and manually seeded signed source artifacts; no actual draw/day publication, T24, T90, POST label, expiry readback or deployed relay chain proven. Scratch has not been merged or protected-commissioned by this audit.
- Existing scientific G-1/G-2 are materially advanced in scratch by later-producer.mjs, branch-later-runtime.mjs and preservation-row.mjs; retain open acceptance until all due members, timing, rights and exact canonical release are demonstrated. Distinguish field proof (before PRE) from detached PRE attestation (after PRE; still tied to settlement configuration in uv022-pre-attest-execution.mjs).

### Additional acceptance details to existing work (not new gates)

| Existing work | Finding / required action | Evidence and finite acceptance |
|---|---|---|
| G-1/G-2/G-5, A-3/A-5 | **Incomplete scans can still report success.** Scratch later-producer allReferences caps at 32 pages, member scans at 64 pages; aborts, non-success candidate status, missing day/route, absent packet bytes, withoutReceipt and unreadableProof can be silently skipped or omitted from stage ok calculation. | Trace server/collection/later-producer.mjs (allReferences, publishLaterPackets, readPublishedPermits, publishFieldProofs) and scripts/uv022-branch-later-runtime.mjs (runLaterStage). Classify each due item as preserved/legitimately excluded/deferred/held/lost/unknown; report cursor exhaustion/abort and pending proof as incomplete, not NO_DUE or green coverage. Rehearse >page bounds, missing peer, corrupt/missing receipt/proof, lost ACK and repeated wakes; independently valid peers remain safe and no replay. |
| G-2/G-5, A-3/A-4 | **Actual scheduling latency remains unproved.** Relay dispatches SOURCE_BATCH, LATER_RECORDS, PREPARE, PRE concurrently; later records/proofs run sequentially within one child, bounded process time, and 300 s review lead at T6/T90. A successful direct-function test with two flights is not evidence that real GitHub queue delays fit the 15-minute capture/cutoff window. | scripts/uv022-branch-relay-wake.mjs, branch-later-runtime.mjs, branch-pre-runtime.mjs, config/phase6b/pre-capture.json. Test adversarial dispatch order, source late arrival, workflow queue delay, restarts, 1/2/4/8/16 lanes and enough due flights to exceed budgets. Measure source-to-proof-to-PRE p50/p95/worst headroom; alert explicit misses. Keep retention and peer isolation. |
| G-4, S-3/S-4 | **T24 is not repaired by standalone later capture.** T90 shares code but latest practice test asserts T6 only. | config/phase6b/reviews/standalone-later.md; tests/later-chain-pg16.mjs. Test T24 witness/standalone paths, T90, native and conditional identity, original missedness and exact cutoff; retain separate denominators. Standalone authority is a scope decision, not a replacement for T24. |
| G-1/G-3/G-5, S-4/S-5/S-6 | **Field proof versus detached association:** new pre-proof producer is separate from the post-commit PRE attestation and POST label workflow. | scripts/uv022-pre-attest-execution.mjs reads POST settlement review; tests/later-chain-pg16.mjs ends after PRE fragments. Exercise actual approved POST route/settlement/recovery, joined Packet B label, cancellation/diversion/unknown/pending/censored cases, exact after-expiry readback and lawful independent retention. Test stale policy, scope conflicts, STOP and no replay. Do not delay lawful expiry. |
| G-3, S-6/S-10/S-11 | **Target semantics missing from current list.** Amendment E prefers actual gate-out delay minutes only when independently verified. Adopted schedule-revision binary target is not actual delay; earlier S283 measurement 0/36 positives is a warning, not a conclusion. | AMENDMENT_E_CANONICAL.md, PHASE_7B.md, V3.9_F8_FULL_PLAN.md and S283 section 20. Predeclare exact target and milestone, denominators/selection bias, minimum usable coverage and label prevalence measurement; never turn cancellation or revisedTime into actual gate-out. Obtain review for any new label; keep proxies separately named. |
| S-4/S-7/S-8, R-3 | **Supplemental fields not integrated in new proof chain:** later-producer calls readProductionPreReviewMaterial with supplemental:[]; no supplemental runtime in registered manual workflow direct invocation inventory. | Wire applicable NOAA METAR/TAF and permitted ADS-B paths with as-of, staleness and rights tests; ensure optional failure never blocks base PRE; record explicit missingness and report coverage. No paid optional source by default. |
| S-4, G-1/G-3, R-3 | **Review independence and custody must be verified rather than inferred.** Scratch review documents explicitly state AI-agent delegation, not an independent human signature; code builds approved flags from documents and separates keys by child process. | config/phase6b/reviews/standalone-later.md, pre-capture.json, server/collection/cycle-package.mjs, branch-later-runtime.mjs. Verify actual accepted review scope under precedence, intended-use rights, signer identities, exact policy/digest, process/credential separation, restricted SQL and no private values in logs. Distinct keys alone do not prove independent human custody. Never invent owner/independent approval. |
| P-6/A-9/R-1 (go-live plan) | **Cycle identity and release continuity:** current cycle-plan-audit.mjs still validates Cycle 1 reference only and prints C2 NOT_COMMISSIONED; later readPublishedPermits only accepts packet reviewedCodeSha equal to current trust. A mid-cycle release may strand pending signed work unless the approved predecessor/current code transition is proven. | Test current staged manifest/31 plans/20-5-6 partition/trust and code transition with outstanding packets, no duplicate GET, no stale policy, preserved due work, exact old/new evidence. Keep historical C1 audit as reference, not current cycle admission. Reissue/update only under authorized transition. |
| A-6/A-10, O-1 | **Clock receipt versus scientific liveness:** two recent relay audit failures and no actual rolling-lease renewal receipt located in retrieved recent scheduled runs as of this audit. Freshness evaluator exists but is pure offline code. | Relay runs 52029213568 and 52069825839; server/collection/freshness.mjs. Read actual lease expiry for both managed jobs before Dec 30 08:00Z, diagnose audit failure, verify authorized renewal, arm independent scoped freshness and missed-wake alerts from durable per-day/horizon counts. Alert on silent zero work, pin drift and expired work; no provider calls for this audit. |
| A-8 | **Autonomous Cycle 3+ remains incomplete.** Standing authorization and beacon evaluator are pure components. Beacon agreement currently compares two relays and SHA256(signature), explicitly no BLS verification. | server/collection/standing-authorization.mjs and cycle-seed-beacon.mjs. For future automatic successor operation, prove actual reviewed standing scope, expiry/STOP/quota floor, authenticated randomness trust model (do not claim cryptographic BLS verification unless implemented), generator pin, calendar, turnover, stage and rollback on PG16. No automatic C3 activation today. |
| S-11, Phase 7B P7-0/P7-1 | **Real-data research software remains distinct from results.** Existing uv022-research-baseline-cli.mjs requires synthetic fixture envelope; it is not a lawful qualified-data training pipeline. | Verify predeployment callable eligible dataset assembly/QA, approved Packet B lineage, grouped chronological splits, feature/label dictionary, model configuration/evaluation/calibration/rollback tests with allowed fixtures. Actual qualified future data, model fitting results and adequacy are later evidence, not a new predeployment gate. |
| G-5, R-1, A-9 and all existing production steps | **Scratch release acceptance is still missing.** New later-chain workflow is a disposable fixture job; canonical protected job and scheduler changes are on scratch. | Remove scratch-only diagnostics if any, run all five exact integrated canonical CI lanes plus later-chain, test existing registered workflow dispatch and correct default-branch registration, read current protected role/cycle package and preservation-policy row, verify approval pins/relay and STOP. Recheck owner signature and explicit paid-GO decision (enabling staged C2 can authorize paid requests via preexisting arm flags); never activate implicitly. Verify end-to-end mock draw→day prepare→signed publication→SOURCE→proof→all PRE→POST→expiry. |
| R-1/R-2, S-9 | **Coverage of this independent audit is not complete.** Tree inventory below is exhaustive for the two pinned trees, not a line-by-line certification. | Read all five scratch workflow files and canonical changed registered workflow, selected critical source/scripts and governance excerpts, compare full tree metadata, review CI logs. Bulk all-source retrieval exceeded connector tool-call cap; remaining file bodies and long tier registers must be reviewed in batches, with every reachable workflow/script/import, SQL function, role, policy, failure mode, test and production receipt mapped to governing requirement and classified active/legacy/fixture/candidate. No missing item may be declared closed on inventory alone. |

Deadline: hard owner target Dec 28 23:59 PST unless explicitly revised. The go-live plan's Dec 29 rehearsal conflicts with that target; accelerate or document actual owner decision, do not silently move dates. Fixed Cycle 2 dates remain. At this audit the full production chain is HOLD, despite the major T6 breakthrough. Do not represent retired G gates as passed.

### Exact file tracking inventory

Counts include all tracked blobs in the requested directories, including declaration files and the scripts/.gitkeep placeholder (not all are executable or production-reachable). Counts are recursive, Git tree responses untruncated.

| Directory | Canonical | Scratch |
|---|---:|---:|
| server/ | 117 | 119 |
| scripts/ | 114 | 116 |
| .github/workflows/ | 4 | 5 |
| Total | 235 | 240 |

Scoped file changes: 5 added, 11 modified, 0 removed, 224 identical; overall branch compare includes tests/config outside these directories. Full blob SHA-1 is included so subsequent audits can track precise byte changes. This table records presence and byte identity, not semantic review or execution.

<details>
<summary>Expand all 240 tracked files (path and both Git blob hashes)</summary>

| Path | Canonical blob | Scratch blob | Delta |
|---|---|---|---|
| `.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml` | `1d89bddfee677d338e802744dd30644e1600e019` | `1d89bddfee677d338e802744dd30644e1600e019` | same |
| `.github/workflows/phase6-private-transport-two-login-readonly-manual.yml` | `018935f714223d05a5b924dca27f457a7b3bb5d6` | `53d9ee906efda609bd217ec8b39961b36cd4822e` | modified |
| `.github/workflows/uv022-focused.yml` | `7f1ed33041750581e222178bd8ef4290290f559d` | `7f1ed33041750581e222178bd8ef4290290f559d` | same |
| `.github/workflows/uv022-later-chain.yml` | — | `fc3e1024ce8bf46eb86d08f960e3ac3cf0fa113e` | added |
| `.github/workflows/uv022-offline.yml` | `666fda075774f2e64969f29ba2ad9d633766ab2a` | `666fda075774f2e64969f29ba2ad9d633766ab2a` | same |
| `scripts/.gitkeep` | `e69de29bb2d1d6434b8b29ae775ad8c2e48c5391` | `e69de29bb2d1d6434b8b29ae775ad8c2e48c5391` | same |
| `scripts/uv022-automation-wiring-audit.mjs` | `4ca93e657a738f2caa7507ab2e3df77c8a4328d2` | `4ca93e657a738f2caa7507ab2e3df77c8a4328d2` | same |
| `scripts/uv022-branch-existing-actors-readonly.mjs` | `461845c029bce474aad27c717aa9920675d23b39` | `461845c029bce474aad27c717aa9920675d23b39` | same |
| `scripts/uv022-branch-later-runtime.mjs` | — | `ce97c24220d7f155375ad8f4eb6a8f8097168fd2` | added |
| `scripts/uv022-branch-post-acquire-runtime.mjs` | `9e5fd2838a2cfb214474e0e9bc135bf25310cd96` | `9e5fd2838a2cfb214474e0e9bc135bf25310cd96` | same |
| `scripts/uv022-branch-post-current-run-review.mjs` | `72557888c8c01ebcebd0348928dfab89a236ce5b` | `72557888c8c01ebcebd0348928dfab89a236ce5b` | same |
| `scripts/uv022-branch-post-lifecycle-preflight.mjs` | `efa6f75e63eb2aef9a72af2f8c292d9a7c4d9eec` | `efa6f75e63eb2aef9a72af2f8c292d9a7c4d9eec` | same |
| `scripts/uv022-branch-post-recovery-runtime.mjs` | `050f80ce07be00067780579d6b552252992501c6` | `050f80ce07be00067780579d6b552252992501c6` | same |
| `scripts/uv022-branch-post-route-publish-runtime.mjs` | `ca805ed074838f45a3ffdc8ee7abd9f2649f34fe` | `ca805ed074838f45a3ffdc8ee7abd9f2649f34fe` | same |
| `scripts/uv022-branch-post-settlement-runtime.mjs` | `1cc6cdc2243b38b189d43e609fb70fd0976358fb` | `1cc6cdc2243b38b189d43e609fb70fd0976358fb` | same |
| `scripts/uv022-branch-post-signed-review-runtime.mjs` | `e93a24800097e910e9acbe52e986860d5c4fd452` | `e93a24800097e910e9acbe52e986860d5c4fd452` | same |
| `scripts/uv022-branch-pre-attest-runtime.mjs` | `98d2f4022c20117ab4f995e704ff89d9f4429541` | `98d2f4022c20117ab4f995e704ff89d9f4429541` | same |
| `scripts/uv022-branch-pre-runtime.mjs` | `2d0af1fd27fa0e33db61a1edfa2c947cd630c1ee` | `07baebb5f7743f1ee03f1a1e83971b6039ed5ca4` | modified |
| `scripts/uv022-branch-prepare-runtime.mjs` | `61117b2493ce2fa8d0037903c4fded59e0109e78` | `f5a7ca9b324c056a7bd9a942b4356cff79d1a145` | modified |
| `scripts/uv022-branch-readonly-github-identity.mjs` | `0bd31e74762b7d65ce35a60b909ce533eb262883` | `0bd31e74762b7d65ce35a60b909ce533eb262883` | same |
| `scripts/uv022-branch-relay-wake.mjs` | `17f952e646e5523120effa0a690781b7b2c67f8a` | `3eb3afbf57e522bde602b54371aafc83a4defff6` | modified |
| `scripts/uv022-branch-release-audit.mjs` | `e0d65bbe43fb67410e60f78c339306d785960981` | `e0d65bbe43fb67410e60f78c339306d785960981` | same |
| `scripts/uv022-branch-retention-runtime.mjs` | `07ee28b560c5e13731c75a62b5318a5947ca5ff7` | `07ee28b560c5e13731c75a62b5318a5947ca5ff7` | same |
| `scripts/uv022-branch-source-batch.mjs` | `97e3eaae5e6f218b348d4a0b3c06398f417186ba` | `97e3eaae5e6f218b348d4a0b3c06398f417186ba` | same |
| `scripts/uv022-branch-source-runtime.mjs` | `090b4b799b70bf74050a021821eed4ec19f4313e` | `090b4b799b70bf74050a021821eed4ec19f4313e` | same |
| `scripts/uv022-branch-workflow-identity.mjs` | `7ec5e94ac7a82e743c245bae08e1c40318e50bb4` | `7ec5e94ac7a82e743c245bae08e1c40318e50bb4` | same |
| `scripts/uv022-budget-audit.mjs` | `382b280ad9b225341b47da8630a836e3ddf94a33` | `382b280ad9b225341b47da8630a836e3ddf94a33` | same |
| `scripts/uv022-cancel-stale-ci.mjs` | `33bf1259205fa38464388b3c5166a078f65170cf` | `33bf1259205fa38464388b3c5166a078f65170cf` | same |
| `scripts/uv022-ci-audit.mjs` | `45d4ebec3e66bbd8f58e24fca60d1016a6841338` | `45d4ebec3e66bbd8f58e24fca60d1016a6841338` | same |
| `scripts/uv022-conditional-review-timing-preview.mjs` | `96ae5c96480f5af92ce674216eac4ab478e5d81e` | `96ae5c96480f5af92ce674216eac4ab478e5d81e` | same |
| `scripts/uv022-cutover-readiness.mjs` | `fe1b970464743fa77e5a057579f8e2a05a97507c` | `fe1b970464743fa77e5a057579f8e2a05a97507c` | same |
| `scripts/uv022-cycle-authority-history.mjs` | `6f6fbcd7a913cc63d02de32bc96da172d8d94332` | `6f6fbcd7a913cc63d02de32bc96da172d8d94332` | same |
| `scripts/uv022-cycle-authority-rollover-grant.mjs` | `d59ccfd8db7b3cd07e8dc18ce1bc7b5de665cdd5` | `d59ccfd8db7b3cd07e8dc18ce1bc7b5de665cdd5` | same |
| `scripts/uv022-cycle-authority-rollover.mjs` | `dd5cc03557be15eb07a9c85bdd951de45db99b8c` | `dd5cc03557be15eb07a9c85bdd951de45db99b8c` | same |
| `scripts/uv022-cycle-calendar-draw-namespace.mjs` | `b26cbee3af288a676beabd8f476bbc366958d28d` | `b26cbee3af288a676beabd8f476bbc366958d28d` | same |
| `scripts/uv022-cycle-draw.mjs` | `41576a1148b4798e552f8933fe2e1ca747476091` | `41576a1148b4798e552f8933fe2e1ca747476091` | same |
| `scripts/uv022-cycle-epoch-namespace.mjs` | `19dce34338ff50648033ef41ccd722349356fa71` | `19dce34338ff50648033ef41ccd722349356fa71` | same |
| `scripts/uv022-cycle-package.mjs` | `d330fd8e64f8baefbd11a9fdb61eeb1d22c98560` | `c00cf5f39259312bbf99aa1f3f82faf290dde1fb` | modified |
| `scripts/uv022-cycle-plan-audit.mjs` | `2d13e1cfd25fa68d49bfe7c3a0ee956a09548c79` | `2d13e1cfd25fa68d49bfe7c3a0ee956a09548c79` | same |
| `scripts/uv022-cycle-planning/phase5F8CrossoverCalendarFreezeGuard_v39.mjs` | `20820f5de956e70e454de93048f2d23220728737` | `20820f5de956e70e454de93048f2d23220728737` | same |
| `scripts/uv022-cycle-planning/phase5F8SegmentedSourceCoverage_v39.mjs` | `ce12b7509e60eafb2b9ad3e489a48a0618969a08` | `ce12b7509e60eafb2b9ad3e489a48a0618969a08` | same |
| `scripts/uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs` | `24adc6e12008bd7b5c62fecc80196371d02872da` | `24adc6e12008bd7b5c62fecc80196371d02872da` | same |
| `scripts/uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts` | `47ba0d638439a82d84764311b9f64ca1d310503c` | `47ba0d638439a82d84764311b9f64ca1d310503c` | same |
| `scripts/uv022-cycle-retention-candidate.mjs` | `447844d69f1884b84831af945e25fb28ebe27cf9` | `447844d69f1884b84831af945e25fb28ebe27cf9` | same |
| `scripts/uv022-cycle-stage.mjs` | `743770cfbacb5f7b764a51d1b94e6c0cada65078` | `69ab20fe9423e15f28c1459e66128e88ac9b2952` | modified |
| `scripts/uv022-cycle-turnover.mjs` | `3615e8e8bf1dc729f9bb343a08b1644c3ec4daf9` | `3615e8e8bf1dc729f9bb343a08b1644c3ec4daf9` | same |
| `scripts/uv022-cycle2-frame-readonly.mjs` | `fe3638729c060c4f18f5359fb539b588ff1913f4` | `fe3638729c060c4f18f5359fb539b588ff1913f4` | same |
| `scripts/uv022-cycle2-native-calendar-preflight.mjs` | `de241eacecede8339637f99762df0a36c148d2bd` | `de241eacecede8339637f99762df0a36c148d2bd` | same |
| `scripts/uv022-cycle2-native-date-parity.mjs` | `6c87a41ac270007f2650b872548b67a63576424c` | `6c87a41ac270007f2650b872548b67a63576424c` | same |
| `scripts/uv022-cycle2-native-plan-compiler.mjs` | `bb0bb1c05757a7a5027a690489fb1ac57b899fdc` | `bb0bb1c05757a7a5027a690489fb1ac57b899fdc` | same |
| `scripts/uv022-cycle2-proposal-preflight.mjs` | `f2406b188ead6d4f398ef94bf2409fdc0b458684` | `f2406b188ead6d4f398ef94bf2409fdc0b458684` | same |
| `scripts/uv022-cycle2-review-candidate.mjs` | `e55c553b0f7ef00946f6d95ba6fa1e813d6f0b28` | `e55c553b0f7ef00946f6d95ba6fa1e813d6f0b28` | same |
| `scripts/uv022-day-publication.mjs` | `91f0819ad693aa2d13427b3dce77acc73dcfa6ae` | `7cb68b1e8a383e6035124f2e86a375e60ee06c85` | modified |
| `scripts/uv022-dispatch-timing.mjs` | `78f66f505027f3f8c6281629d1e61a6296d66911` | `78f66f505027f3f8c6281629d1e61a6296d66911` | same |
| `scripts/uv022-governance-markdown.mjs` | `f20ea2cd9f88383d90bbe636d9d0c4f4ad162747` | `f20ea2cd9f88383d90bbe636d9d0c4f4ad162747` | same |
| `scripts/uv022-governance-register-baseline.mjs` | `44506e79e69cbb6ee80128e06363bd7f9be6aa67` | `44506e79e69cbb6ee80128e06363bd7f9be6aa67` | same |
| `scripts/uv022-historical-operations-audit.mjs` | `d4523928b6a7ff9425ea34d3465bdfae4a96c833` | `d4523928b6a7ff9425ea34d3465bdfae4a96c833` | same |
| `scripts/uv022-integration-plan.sh` | `e3207470253f99a1edaee6e5502cea6fe7978cc9` | `e3207470253f99a1edaee6e5502cea6fe7978cc9` | same |
| `scripts/uv022-maintenance-owner-pause-and-audit.sh` | `f938f21119d5f221ebb321d279f5efdc1912a51a` | `f938f21119d5f221ebb321d279f5efdc1912a51a` | same |
| `scripts/uv022-one-wake-runtime.mjs` | `66cc621d0fd309ec7940355d65475ff3ec22705d` | `66cc621d0fd309ec7940355d65475ff3ec22705d` | same |
| `scripts/uv022-operator-audit.mjs` | `a96703392177d0c8a5d948016325df7595b2136e` | `a96703392177d0c8a5d948016325df7595b2136e` | same |
| `scripts/uv022-owner-calendar-approve.mjs` | `e1ddd83f4b0ba5578936e6582a971817e402b164` | `e1ddd83f4b0ba5578936e6582a971817e402b164` | same |
| `scripts/uv022-owner-calendar-sign.mjs` | `7f6d1d49e3ffad5cccc306fe3cb2d0a2d748781c` | `7f6d1d49e3ffad5cccc306fe3cb2d0a2d748781c` | same |
| `scripts/uv022-owner-cycle2-final-assemble.mjs` | `bb42570f146e7e7d88640b325f3b589a5908d35d` | `bb42570f146e7e7d88640b325f3b589a5908d35d` | same |
| `scripts/uv022-owner-enable-branch-only-offline-ci.sh` | `d8ef310258a47f4f8a9f0fa405c9a8043ff0f445` | `d8ef310258a47f4f8a9f0fa405c9a8043ff0f445` | same |
| `scripts/uv022-owner-enable-manual-protected-probe.sh` | `51a80c0686cf6f14a8c216000dc6b1f76f6f9332` | `51a80c0686cf6f14a8c216000dc6b1f76f6f9332` | same |
| `scripts/uv022-owner-identical-role-refresh.mjs` | `484166ae9ab645d3dc0c0a2181002bda3a382ff5` | `6d2c33cbd89da98b800984bde23c55206f51094f` | modified |
| `scripts/uv022-owner-identical-role-refresh.sh` | `858ff185ab8f51e549f346b314265f1d149c67fb` | `858ff185ab8f51e549f346b314265f1d149c67fb` | same |
| `scripts/uv022-owner-label-prevalence-readonly.sh` | `675d58177c1837946a496d09f3147c6661dca6f4` | `675d58177c1837946a496d09f3147c6661dca6f4` | same |
| `scripts/uv022-owner-post-assemble.mjs` | `08b7b6f7de2135e5478d395b205b0e3afe574fd0` | `08b7b6f7de2135e5478d395b205b0e3afe574fd0` | same |
| `scripts/uv022-owner-post-config-preflight.mjs` | `8fe77cb03936043995041ebb721b1dd34d3d6bbc` | `8fe77cb03936043995041ebb721b1dd34d3d6bbc` | same |
| `scripts/uv022-owner-post-review-assemble.mjs` | `ecf535d5da4d8d0cbb60cd8d0b2bc801ead2c934` | `ecf535d5da4d8d0cbb60cd8d0b2bc801ead2c934` | same |
| `scripts/uv022-owner-pre-role-shape-check.mjs` | `2b16d1a8e56621148aecbc3789fcb697fdb018b9` | `2b16d1a8e56621148aecbc3789fcb697fdb018b9` | same |
| `scripts/uv022-owner-preserve-cron-clock.sh` | `4b38022841b259912ec767b21e06661ba6286a82` | `4b38022841b259912ec767b21e06661ba6286a82` | same |
| `scripts/uv022-owner-rebind-branch-code-pins.sh` | `13fe6a99904c253302735c6c9313557db6bbcf2a` | `13fe6a99904c253302735c6c9313557db6bbcf2a` | same |
| `scripts/uv022-owner-reject-pending-cron-disable.sh` | `38f72c7a816fd3b22c1a540e63f6ca13de043ff8` | `38f72c7a816fd3b22c1a540e63f6ca13de043ff8` | same |
| `scripts/uv022-owner-relay-pin-refresh.mjs` | `14b6b4a04d499bd9c43016e6e1ab7a662d8444e8` | `14b6b4a04d499bd9c43016e6e1ab7a662d8444e8` | same |
| `scripts/uv022-owner-release-cutover.sh` | `0daa010c152c295dd068bed5eb13cf613c323223` | `0daa010c152c295dd068bed5eb13cf613c323223` | same |
| `scripts/uv022-owner-restore-independent-retention-only.sh` | `6cdb654baa79636c432cd76f74536ce63903a51c` | `6cdb654baa79636c432cd76f74536ce63903a51c` | same |
| `scripts/uv022-owner-scientific-readers.mjs` | `10d810c621f98586354c1d6b1ebf7fff48269f62` | `10d810c621f98586354c1d6b1ebf7fff48269f62` | same |
| `scripts/uv022-owner-seed-witness-assemble.mjs` | `f1dbf6ceca9bc8f8e63ea7d7d7b3c011ca6d1f23` | `f1dbf6ceca9bc8f8e63ea7d7d7b3c011ca6d1f23` | same |
| `scripts/uv022-owner-settlement-scope-assemble.mjs` | `4471116c0fcbb04dad22c53ba34e7fdf990d780d` | `4471116c0fcbb04dad22c53ba34e7fdf990d780d` | same |
| `scripts/uv022-owner-standing-authorization-sign.mjs` | `a2ba3a0681c01c0e7942fee18aa1c5feb495f32f` | `a2ba3a0681c01c0e7942fee18aa1c5feb495f32f` | same |
| `scripts/uv022-owner-verify-main-pilot-pause-readonly.sh` | `3903a994e5af5a68db943b0952150b3142410d59` | `3903a994e5af5a68db943b0952150b3142410d59` | same |
| `scripts/uv022-post-archive-scope.mjs` | `293d99324b1550f9d8220b1636a9b75fc4df11d3` | `293d99324b1550f9d8220b1636a9b75fc4df11d3` | same |
| `scripts/uv022-post-custody-census.mjs` | `4fca6e969228411ffeda5cceb2eb848e1c99a7d4` | `4fca6e969228411ffeda5cceb2eb848e1c99a7d4` | same |
| `scripts/uv022-post-draft-issuer.mjs` | `ca26cfca4a402834cc9b88ecc1c85b5bfdb37912` | `ca26cfca4a402834cc9b88ecc1c85b5bfdb37912` | same |
| `scripts/uv022-post-review-draft-preview.mjs` | `d48770569ac9f861e2ceb6c33c7869e54980a9e9` | `d48770569ac9f861e2ceb6c33c7869e54980a9e9` | same |
| `scripts/uv022-post-selection-handoff.mjs` | `8a3bd7b778d87ae09fad76810e5c8c89c6895e68` | `8a3bd7b778d87ae09fad76810e5c8c89c6895e68` | same |
| `scripts/uv022-post-supply-consumer.mjs` | `91d192c84daaaccc3fdc38f7d79553f0d5962c74` | `91d192c84daaaccc3fdc38f7d79553f0d5962c74` | same |
| `scripts/uv022-post-supply-protected-runtime.mjs` | `b798e8241c63b70f8dcc0efb8f7439f57ecde62c` | `b798e8241c63b70f8dcc0efb8f7439f57ecde62c` | same |
| `scripts/uv022-pre-attest-execution.mjs` | `6923ca4b4fd090d2f21f9c088ff68a06dee18905` | `6923ca4b4fd090d2f21f9c088ff68a06dee18905` | same |
| `scripts/uv022-prepare-runtime.mjs` | `5a9e10b8c026fbbe16f96457881d8fe608932316` | `81af93bb9f2ee3c8c851210bac92f989cc662374` | modified |
| `scripts/uv022-primary-cycle-intent-scheduler.mjs` | `c164e33a34adcf7560bc9fcb02bd261468529891` | `c164e33a34adcf7560bc9fcb02bd261468529891` | same |
| `scripts/uv022-primary-retention-inventory.mjs` | `17ed479a6c3c8d1d2cec6225f5bd4d71cdf8d6d9` | `17ed479a6c3c8d1d2cec6225f5bd4d71cdf8d6d9` | same |
| `scripts/uv022-protected-sql-plan-candidate-readonly.mjs` | `6a06a62111f93d72ad826b9651d6be74203489d7` | `921b4ce616e948b0efeda554cd27c196c6b3e538` | modified |
| `scripts/uv022-readonly-role-catalog.mjs` | `942ca30d6e81f1f36dea2646ab3a247a531492cc` | `942ca30d6e81f1f36dea2646ab3a247a531492cc` | same |
| `scripts/uv022-replit-owner-review.sh` | `96bf461c1cabd36a1815a189f242b9341cbf02e1` | `96bf461c1cabd36a1815a189f242b9341cbf02e1` | same |
| `scripts/uv022-research-baseline-cli.mjs` | `b05702a8607c91d874d5f474fec44d110bfb6608` | `b05702a8607c91d874d5f474fec44d110bfb6608` | same |
| `scripts/uv022-research-qa.mjs` | `b13a54f1fc2017cabeb969a4c2acee30746ce9a0` | `b13a54f1fc2017cabeb969a4c2acee30746ce9a0` | same |
| `scripts/uv022-retention-native/v39_phase5_primary_fids_expiry_github_v39.mjs` | `a1acedda24eda603052fe41fbacdc82ae896d4c0` | `a1acedda24eda603052fe41fbacdc82ae896d4c0` | same |
| `scripts/uv022-retention-native/v39_phase5_retention_metadata_private_readonly_sentinel_v39.mjs` | `0a241f15fb309f1fb2e376efc2dcaeb9bda355bb` | `0a241f15fb309f1fb2e376efc2dcaeb9bda355bb` | same |
| `scripts/uv022-retention-native/v39_phase6_private_epoch_expiry_runtime_v39.mjs` | `1546c91469413055eff3414082605a78434bf30d` | `1546c91469413055eff3414082605a78434bf30d` | same |
| `scripts/uv022-retention-receipt-audit.mjs` | `26b7aa7f116e77ead1309bfa28ec0f5d5f4f75cb` | `26b7aa7f116e77ead1309bfa28ec0f5d5f4f75cb` | same |
| `scripts/uv022-retention-relay-cutover.sh` | `bbb8d83f38144dce84245356477f666c2132c244` | `bbb8d83f38144dce84245356477f666c2132c244` | same |
| `scripts/uv022-retention-runtime.mjs` | `071037c5e08ce22b3be6b668c38d2c56fbddf761` | `071037c5e08ce22b3be6b668c38d2c56fbddf761` | same |
| `scripts/uv022-scientific-reader-contracts.mjs` | `0a4be267978721640f641d89cbedc6c02afcd60b` | `0a4be267978721640f641d89cbedc6c02afcd60b` | same |
| `scripts/uv022-scientific-role-runtime.mjs` | `507d047a878b537d5467c3d8a41354c564b07a62` | `507d047a878b537d5467c3d8a41354c564b07a62` | same |
| `scripts/uv022-session-loop.mjs` | `7d02c90bcee2f662112ae75959428bfa64acfdbb` | `7d02c90bcee2f662112ae75959428bfa64acfdbb` | same |
| `scripts/uv022-signed-index-inventory.mjs` | `d605931398da32aeaf2a883023802316e4ff070c` | `d605931398da32aeaf2a883023802316e4ff070c` | same |
| `scripts/uv022-source-outcome-audit.mjs` | `4d744a4f2dc4094942bb8c00724c9b22ba72a8f2` | `4d744a4f2dc4094942bb8c00724c9b22ba72a8f2` | same |
| `scripts/uv022-source-runtime.mjs` | `54920578c93abf7ceff51ade8f14f64c4f718ef5` | `54920578c93abf7ceff51ade8f14f64c4f718ef5` | same |
| `scripts/uv022-standalone-approval.mjs` | — | `ca54267c48a96168916d419fab80edd5202446ce` | added |
| `scripts/uv022-standing-generator-digest.mjs` | `2bcf9cfbd8e0ae340812d5e6ee453b1257e77829` | `2bcf9cfbd8e0ae340812d5e6ee453b1257e77829` | same |
| `scripts/uv022-successor-migration-bundle.mjs` | `f558b87b98f11ee92c20db02df011e85d44a6cab` | `f558b87b98f11ee92c20db02df011e85d44a6cab` | same |
| `scripts/uv022-supplemental-runtime.mjs` | `8de2cb669c73968a49b641660369326aa66f54a7` | `8de2cb669c73968a49b641660369326aa66f54a7` | same |
| `scripts/uv022-verify-automation-coverage.mjs` | `536a464bd73cb83c75498cd9c52ef69602bf1710` | `536a464bd73cb83c75498cd9c52ef69602bf1710` | same |
| `scripts/uv022-verify-governance.mjs` | `d22134da2baab6c123427528fdd993f00f5ede0b` | `d22134da2baab6c123427528fdd993f00f5ede0b` | same |
| `scripts/v39_phase5_github_six_slot_early_draw_owner_v39.ts` | `6e4dadd689749686319979fa13cedff5d4013616` | `6e4dadd689749686319979fa13cedff5d4013616` | same |
| `scripts/v39_phase5_one_signed_day_source_prepare_github_owner_v39.ts` | `cef14d8cd0656a1692faf029147fe8368196bffd` | `cef14d8cd0656a1692faf029147fe8368196bffd` | same |
| `scripts/v39_phase5_two_stage_logins_independent_live_readonly_once.mjs` | `0974956aa3d6d38e9ba6d467168dd97d0eb10483` | `0974956aa3d6d38e9ba6d467168dd97d0eb10483` | same |
| `server/collection/adsb-original.mjs` | `78b173a55b3dbff1e6cd1171833dc269df30ad36` | `78b173a55b3dbff1e6cd1171833dc269df30ad36` | same |
| `server/collection/adsb-pre.mjs` | `c6940879e214bba917db1309464715acdf8ca060` | `c6940879e214bba917db1309464715acdf8ca060` | same |
| `server/collection/association.mjs` | `4d2fff6bfaab55deffaeb14356e96723ccdeb377` | `4d2fff6bfaab55deffaeb14356e96723ccdeb377` | same |
| `server/collection/closed-epoch-retirement.mjs` | `66c6884cfe5d8b8b6460bd16487b74fdb637795e` | `66c6884cfe5d8b8b6460bd16487b74fdb637795e` | same |
| `server/collection/closed-epoch-scope.mjs` | `9f911069ad3c694377a6f5859b05acb4acb60b75` | `9f911069ad3c694377a6f5859b05acb4acb60b75` | same |
| `server/collection/cycle-package.mjs` | `8d0e1286a63acba32cb8d8fd444108fb8a1f0d9b` | `b1eed63a0f9fa03f514a2de7a8f668dac46c9e12` | modified |
| `server/collection/cycle-seed-beacon.mjs` | `cd5c54aa540f14b504e388ade0cd17a35f4fe3b2` | `cd5c54aa540f14b504e388ade0cd17a35f4fe3b2` | same |
| `server/collection/cycle-stage-input.mjs` | `09f5b1e0c95fb043696aa3251285de6293a4eb11` | `09f5b1e0c95fb043696aa3251285de6293a4eb11` | same |
| `server/collection/cycle-switch.mjs` | `6d45161c764e2d314f26a3d7ceee15ad4e4e8518` | `6d45161c764e2d314f26a3d7ceee15ad4e4e8518` | same |
| `server/collection/cycle-window.mjs` | `ca71da2cbc359a49a23a5d337e48590e04a3a148` | `ca71da2cbc359a49a23a5d337e48590e04a3a148` | same |
| `server/collection/cycle2-calendar-signature.mjs` | `d2dc0844cff131e9bc2f556ba20a8a3ba14e2ef9` | `d2dc0844cff131e9bc2f556ba20a8a3ba14e2ef9` | same |
| `server/collection/cycle2-seed-witness.mjs` | `6da950990dbd458a992e60da6d70fdd2da27afbf` | `6da950990dbd458a992e60da6d70fdd2da27afbf` | same |
| `server/collection/detached-pre-walk.mjs` | `b8f6ce877f70ff99731801afb63f793a32daea75` | `b8f6ce877f70ff99731801afb63f793a32daea75` | same |
| `server/collection/epoch-retirement-runtime.mjs` | `a25ef45419d5a135a6c3b382e328ee1bc4f69c89` | `a25ef45419d5a135a6c3b382e328ee1bc4f69c89` | same |
| `server/collection/fids.mjs` | `4357d91a4e7857c385cefc12d181011d682bef40` | `4357d91a4e7857c385cefc12d181011d682bef40` | same |
| `server/collection/freshness.mjs` | `5c8bb4c92e52fd2fc8830c2320b8cfc2db4294da` | `5c8bb4c92e52fd2fc8830c2320b8cfc2db4294da` | same |
| `server/collection/historic-pre.mjs` | `b6310d608acad49f1a9987e6b3f219b1e9533b9d` | `b6310d608acad49f1a9987e6b3f219b1e9533b9d` | same |
| `server/collection/later-producer.mjs` | — | `394009459a484275272f9a1d1c9431ebeff49441` | added |
| `server/collection/noaa-metar.mjs` | `7c175a147ba81f92bf5c6d885d27ee72100fb8e9` | `7c175a147ba81f92bf5c6d885d27ee72100fb8e9` | same |
| `server/collection/noaa-original.mjs` | `9967ff7e3820c484e2d45761ab667e67eaf91f05` | `9967ff7e3820c484e2d45761ab667e67eaf91f05` | same |
| `server/collection/noaa-taf.mjs` | `a1a0b65a2aed1b853c33a5301b1873f323b8c45f` | `a1a0b65a2aed1b853c33a5301b1873f323b8c45f` | same |
| `server/collection/noaa-weather-tick.mjs` | `7014f4997cb1372d435f28a826334b4d8da1d285` | `7014f4997cb1372d435f28a826334b4d8da1d285` | same |
| `server/collection/one-wake.mjs` | `18d7be9c416dcfc0f6a40d5f725f89e9a560337f` | `18d7be9c416dcfc0f6a40d5f725f89e9a560337f` | same |
| `server/collection/original-lanes.d.mts` | `7e90a864da7fd21b6f26414581c601ea05b3e986` | `7e90a864da7fd21b6f26414581c601ea05b3e986` | same |
| `server/collection/original-lanes.mjs` | `45e10b7a985785eda290586b61a4a3820afb86df` | `45e10b7a985785eda290586b61a4a3820afb86df` | same |
| `server/collection/packet.d.mts` | `55d61feed2c30abd517d1c6e69ff3ae3d409c914` | `55d61feed2c30abd517d1c6e69ff3ae3d409c914` | same |
| `server/collection/packet.mjs` | `35e7dfac23bb9f3241ab6f29067bd8a50a924fcc` | `35e7dfac23bb9f3241ab6f29067bd8a50a924fcc` | same |
| `server/collection/policy.mjs` | `a73ae4c290f8c91e6593047b16c5355bead19cdc` | `a73ae4c290f8c91e6593047b16c5355bead19cdc` | same |
| `server/collection/post.d.mts` | `8adabb7c1702c278c8281d1d74305f07d960cca0` | `8adabb7c1702c278c8281d1d74305f07d960cca0` | same |
| `server/collection/post.mjs` | `3858589cf57d4761a41c9e27621bed9139f38238` | `3858589cf57d4761a41c9e27621bed9139f38238` | same |
| `server/collection/pre-attestation-reasons.mjs` | `d8b40bd70249721e5b73d54adb6a67992204ea8d` | `d8b40bd70249721e5b73d54adb6a67992204ea8d` | same |
| `server/collection/pre-attestation.mjs` | `bfbb79ad37c329a3027c44c046d3873dea579249` | `bfbb79ad37c329a3027c44c046d3873dea579249` | same |
| `server/collection/pre-queue.d.mts` | `c1fada7a01d65ef3eb97451af2fc7ad9794dcf28` | `c1fada7a01d65ef3eb97451af2fc7ad9794dcf28` | same |
| `server/collection/pre-queue.mjs` | `4f572f550c33a40a5c3ee597c2e179cba2082ef7` | `4f572f550c33a40a5c3ee597c2e179cba2082ef7` | same |
| `server/collection/pre.d.mts` | `5f387717c97846bfdf7aac35512cc5a55d6c2a6e` | `5f387717c97846bfdf7aac35512cc5a55d6c2a6e` | same |
| `server/collection/pre.mjs` | `068a677a78e4d01ecf81c206a8155aa42001cb65` | `068a677a78e4d01ecf81c206a8155aa42001cb65` | same |
| `server/collection/preservation-row.mjs` | — | `a4bc13eef1f61dcba7303eaffe09f2a35b0ac605` | added |
| `server/collection/production.mjs` | `b7813fc6f0dbe47967346324bcdd9c58e359dff3` | `b7813fc6f0dbe47967346324bcdd9c58e359dff3` | same |
| `server/collection/protected-runtime.mjs` | `5f64bcd2c79ebe2c810580a2b88baf1b3d775811` | `5f64bcd2c79ebe2c810580a2b88baf1b3d775811` | same |
| `server/collection/receipt.mjs` | `9668b4207e1fdc9f5f1a4a09d3378e190ca7b44f` | `9668b4207e1fdc9f5f1a4a09d3378e190ca7b44f` | same |
| `server/collection/research-baseline.mjs` | `c2ef73d0f38ef84e59f0d1109f546b00f70b4cd2` | `c2ef73d0f38ef84e59f0d1109f546b00f70b4cd2` | same |
| `server/collection/research-expiry.mjs` | `db7ccb3391527cb680585db25176ac20be8ec082` | `db7ccb3391527cb680585db25176ac20be8ec082` | same |
| `server/collection/review-wake.d.mts` | `b9bf720598cfb918ca2d8d28ceefa471afe3260c` | `b9bf720598cfb918ca2d8d28ceefa471afe3260c` | same |
| `server/collection/review-wake.mjs` | `01376aefd0b1186626680260c974f47f66bf3968` | `01376aefd0b1186626680260c974f47f66bf3968` | same |
| `server/collection/review.mjs` | `39d243cae5e86d7ad814447c6e0ee069a66d92f0` | `39d243cae5e86d7ad814447c6e0ee069a66d92f0` | same |
| `server/collection/roles.mjs` | `df2b012403fd452666706de7793c6898a924e6b5` | `df2b012403fd452666706de7793c6898a924e6b5` | same |
| `server/collection/runtime.mjs` | `a307b9675dc18206726fb34325e5e88273e4fda2` | `a307b9675dc18206726fb34325e5e88273e4fda2` | same |
| `server/collection/signed-day.mjs` | `db65a273dff865e8cda7a0eee55dd3ed33658193` | `db65a273dff865e8cda7a0eee55dd3ed33658193` | same |
| `server/collection/signed-source.mjs` | `05fe6d6163fa2d2f6d1f77fafb7afca4ff00cdcb` | `05fe6d6163fa2d2f6d1f77fafb7afca4ff00cdcb` | same |
| `server/collection/source.mjs` | `e2ab46ec42c55ff01e3476c687d5279e3b0e576a` | `e2ab46ec42c55ff01e3476c687d5279e3b0e576a` | same |
| `server/collection/standing-authorization.mjs` | `b5ad60ddf28d982fffd383a9b8ee69447c4fad62` | `b5ad60ddf28d982fffd383a9b8ee69447c4fad62` | same |
| `server/collection/supplemental-expiry-fixture.mjs` | `526c619d3e545577170b083c946c79c82fdc540a` | `526c619d3e545577170b083c946c79c82fdc540a` | same |
| `server/collection/supplemental-pg16-fixture.mjs` | `ad5f6a5cf085a72c70850a9f97b6eba4dfe2d891` | `ad5f6a5cf085a72c70850a9f97b6eba4dfe2d891` | same |
| `server/collection/worker.mjs` | `798d960b810b144a4d81c84f8939d3e791fea27c` | `798d960b810b144a4d81c84f8939d3e791fea27c` | same |
| `server/db.ts` | `e26299bd53a3f9465332f722e0cfabd121041a1d` | `e26299bd53a3f9465332f722e0cfabd121041a1d` | same |
| `server/lib/disruption/adaptiveMi_v3.ts` | `a60994ffa7e371407b5f82aaf8b53fb5fb9e8563` | `a60994ffa7e371407b5f82aaf8b53fb5fb9e8563` | same |
| `server/lib/disruption/aerodataboxLimiter_v3.ts` | `df67741cbab8335ecf5df510fcf0a7a8b825ba4c` | `df67741cbab8335ecf5df510fcf0a7a8b825ba4c` | same |
| `server/lib/disruption/db_v39.ts` | `6986e2467b9df6da9715e8890730979da8acf204` | `6986e2467b9df6da9715e8890730979da8acf204` | same |
| `server/lib/disruption/fidsCensus_v3.ts` | `1b6ae4600ed4bd96e8153d862a72c87f763014a4` | `1b6ae4600ed4bd96e8153d862a72c87f763014a4` | same |
| `server/lib/disruption/fidsEnvelopeCanonical_v39.ts` | `a4a391e55875a5bbf26dbd01c79483ab0d0d018f` | `a4a391e55875a5bbf26dbd01c79483ab0d0d018f` | same |
| `server/lib/disruption/flightInstanceCanonical_v3.ts` | `5d718d8172187a9c99b9fd58519e0b51a1846bb1` | `5d718d8172187a9c99b9fd58519e0b51a1846bb1` | same |
| `server/lib/disruption/phase5B0062InertCalendarUtcBudgetStage_v39.mjs` | `fe07af62eef71c5dd0f69e13a66482760a0b59f7` | `fe07af62eef71c5dd0f69e13a66482760a0b59f7` | same |
| `server/lib/disruption/phase5CommittedDayGridReadonly_v39.ts` | `cd3e8c115efe31029490b61286d46f4263e22d3d` | `cd3e8c115efe31029490b61286d46f4263e22d3d` | same |
| `server/lib/disruption/phase5ConditionalServiceIdentity_v39.ts` | `792e9019d570290f45d5d1c940e25ace289edcd0` | `792e9019d570290f45d5d1c940e25ace289edcd0` | same |
| `server/lib/disruption/phase5CorrectedPairDateGeometryProposal_v39.ts` | `60f591a091cf9e51021e44e531cdba4899092b2e` | `60f591a091cf9e51021e44e531cdba4899092b2e` | same |
| `server/lib/disruption/phase5Crossover40WindowEvidenceReview_v39.ts` | `b1fe7cfc7367cf3c296d07930b1f2c1d6d476dd3` | `b1fe7cfc7367cf3c296d07930b1f2c1d6d476dd3` | same |
| `server/lib/disruption/phase5DynamicDaySourceGrid_v39.ts` | `fdb8de814f37acce5880cd1c6e36b80b4719fbbe` | `fdb8de814f37acce5880cd1c6e36b80b4719fbbe` | same |
| `server/lib/disruption/phase5EarlyAdaptiveDrawOwner_v39.ts` | `7eb804a43de58b18b55657d05a38586c110bb442` | `7eb804a43de58b18b55657d05a38586c110bb442` | same |
| `server/lib/disruption/phase5EarlyPreselectionReadback_v39.ts` | `8cd128d0708cb874bb13e29a57be6be6e425443e` | `8cd128d0708cb874bb13e29a57be6be6e425443e` | same |
| `server/lib/disruption/phase5F8CrossoverCalendarFreezeGuard_v39.mjs` | `20820f5de956e70e454de93048f2d23220728737` | `20820f5de956e70e454de93048f2d23220728737` | same |
| `server/lib/disruption/phase5F8SegmentedSourceCoverage_v39.mjs` | `ce12b7509e60eafb2b9ad3e489a48a0618969a08` | `ce12b7509e60eafb2b9ad3e489a48a0618969a08` | same |
| `server/lib/disruption/phase5FidsFreezeGridAdmission_v39.ts` | `916bf37c13f8d02364f1fbd9e0e5fa0eeadad7e6` | `916bf37c13f8d02364f1fbd9e0e5fa0eeadad7e6` | same |
| `server/lib/disruption/phase5GithubClockEarlyDrawSelector_v39.ts` | `b2d8a5c5880b1fca75b7d16700f5f96e36024b9f` | `b2d8a5c5880b1fca75b7d16700f5f96e36024b9f` | same |
| `server/lib/disruption/phase5GithubEarlyDrawAdmission_v39.mjs` | `2175d68c0e60b96b879b632e3669182562033e18` | `2175d68c0e60b96b879b632e3669182562033e18` | same |
| `server/lib/disruption/phase5IndependentPairedTreatmentSourcePreview_v39.ts` | `a8ea5b6be6834e19caa69e28d4b66b50239b2c2b` | `a8ea5b6be6834e19caa69e28d4b66b50239b2c2b` | same |
| `server/lib/disruption/phase5Phase6AppendOnlyDayShardIndex_v39.ts` | `a44d7b523eaf20a3b2fde6a66eaeedd08bd9540e` | `a44d7b523eaf20a3b2fde6a66eaeedd08bd9540e` | same |
| `server/lib/disruption/phase5Phase6WebhookDestinationGuard_v39.ts` | `313c55820b8c9cedfe1060ed142613513622481b` | `313c55820b8c9cedfe1060ed142613513622481b` | same |
| `server/lib/disruption/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs` | `24adc6e12008bd7b5c62fecc80196371d02872da` | `24adc6e12008bd7b5c62fecc80196371d02872da` | same |
| `server/lib/disruption/phase5PreparedQueryToOneGetDraft_v39.ts` | `93835d8996d5a90741a69f5c259a2c4735c32929` | `93835d8996d5a90741a69f5c259a2c4735c32929` | same |
| `server/lib/disruption/phase5PriorCommittedAirportWashoutReadonly_v39.ts` | `a2f623c5b8430d69797fbcea64e9485011548f1e` | `a2f623c5b8430d69797fbcea64e9485011548f1e` | same |
| `server/lib/disruption/phase5Prospective31DayShapeEnvelope_v39.ts` | `1fe1fb79d8d33dc6416518069cc14b5db410edf5` | `1fe1fb79d8d33dc6416518069cc14b5db410edf5` | same |
| `server/lib/disruption/phase5ProspectiveEarlyDrawClockContract_v39.ts` | `53bb725f73e34dbd7a88b509127e8380a8f9f803` | `53bb725f73e34dbd7a88b509127e8380a8f9f803` | same |
| `server/lib/disruption/phase5ProspectiveOrdinaryHubRegionRotation_v39.ts` | `ea98f1f24e1585281f1f3740b9b2c0669a8cf756` | `ea98f1f24e1585281f1f3740b9b2c0669a8cf756` | same |
| `server/lib/disruption/phase5RealFivePairB0062CalendarOnlyDraft_v39.ts` | `32aa97b486d01a1bb045cf1cd96bc664d5493520` | `32aa97b486d01a1bb045cf1cd96bc664d5493520` | same |
| `server/lib/disruption/phase5ReviewedSourceDayPrepareOrchestrator_v39.ts` | `ae35dfa8fa5ffea9cbd765a4ebac0ec6f2df53ca` | `ae35dfa8fa5ffea9cbd765a4ebac0ec6f2df53ca` | same |
| `server/lib/disruption/phase5ScopedFidsSourceBridge_v39.ts` | `b9800332daea5968b676d22c66dcb5f3db1879fd` | `b9800332daea5968b676d22c66dcb5f3db1879fd` | same |
| `server/lib/disruption/phase5SourceUpcomingDueQueueReadonly_v39.ts` | `51341cce5c30d9ddf0f8ca053c2248bbfe73f415` | `51341cce5c30d9ddf0f8ca053c2248bbfe73f415` | same |
| `server/lib/disruption/phase5Stage28DedicatedRolePool_v39.ts` | `aca8bb6746518c8f045a2f2f31187cbab5643a30` | `aca8bb6746518c8f045a2f2f31187cbab5643a30` | same |
| `server/lib/disruption/phase5Stage9V0082AtomicSegmentedDayPrepare_v39.ts` | `67fbaf040d959bd375709b9c1e1611d8cea872be` | `67fbaf040d959bd375709b9c1e1611d8cea872be` | same |
| `server/lib/disruption/phase5StudyDesign_v39.mjs` | `5ac44e2a923b6d603d0e059766012cb7561037a7` | `5ac44e2a923b6d603d0e059766012cb7561037a7` | same |
| `server/lib/disruption/phase5TypedSourceBudgetBinding_v39.mjs` | `b2d2c649dd91f6a7eab7d41e145466f110926ebf` | `b2d2c649dd91f6a7eab7d41e145466f110926ebf` | same |
| `server/lib/disruption/phase5V0079DailyPreparedQueryProposals_v39.ts` | `14c123041d0971ce0cffa5f31cb55f50c50edb3e` | `14c123041d0971ce0cffa5f31cb55f50c50edb3e` | same |
| `server/lib/disruption/phase5V0082UnknownAirportSevenCostOnlyDraft_v39.mjs` | `48fa5c06073145f95581ced15f77eff7d56f5b43` | `48fa5c06073145f95581ced15f77eff7d56f5b43` | same |
| `server/lib/disruption/phase5V0093CostOnlySevenRestFreezeWriter_v39.mjs` | `40dff3eec5e4e5ece66daa329e46a7be4a791836` | `40dff3eec5e4e5ece66daa329e46a7be4a791836` | same |
| `server/lib/disruption/phase5V0093IndependentPostStageReadback_v39.mjs` | `89cf174d9a11ddcbe8a6df571bacc3c60643037e` | `89cf174d9a11ddcbe8a6df571bacc3c60643037e` | same |
| `server/lib/disruption/phase6Day1LateRegistrationScope_v39.mjs` | `6b68cc71ac6a39f5deab529dbe9534b588f14534` | `6b68cc71ac6a39f5deab529dbe9534b588f14534` | same |
| `server/lib/disruption/phase6Day1ProspectiveRecoveryCandidate_v39.mjs` | `8c0a57732e67f6a494aa5947286b30c4986276d2` | `8c0a57732e67f6a494aa5947286b30c4986276d2` | same |
| `server/lib/disruption/phase6DayEpochFullRegistryReadOnce_v39.mjs` | `cc194ff16adab5cddb5f573bb0299d8a8bc58986` | `cc194ff16adab5cddb5f573bb0299d8a8bc58986` | same |
| `server/lib/disruption/phase6DayEpochOriginalSemanticHandoff_v39.mjs` | `bb17a04fb5e06f457532e02c6f67e9aed3c9e536` | `bb17a04fb5e06f457532e02c6f67e9aed3c9e536` | same |
| `server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs` | `5da9568da952a56fb4ccbda0d5967931da34fbcf` | `5da9568da952a56fb4ccbda0d5967931da34fbcf` | same |
| `server/lib/disruption/phase6DelegatedDailySourceReviewProducer_v39.ts` | `c6f245419d33d77d108c437784667ceccd6290fb` | `c6f245419d33d77d108c437784667ceccd6290fb` | same |
| `server/lib/disruption/phase6DurableDailySourcePreparationRuntime_v39.ts` | `c0b564e86be4bd2a042f8ced695d96d45ad04b4a` | `c0b564e86be4bd2a042f8ced695d96d45ad04b4a` | same |
| `server/lib/disruption/phase6DynamicSourceReviewSelection_v39.mjs` | `f4ccec9ed2282c4eff17ffe819aa56a0761cd45d` | `f4ccec9ed2282c4eff17ffe819aa56a0761cd45d` | same |
| `server/lib/disruption/phase6PrivateDailyPrepareReviewTransport_v39.mjs` | `e561ff1a3c2f6e04cad332dd3242b4abcf738a78` | `e561ff1a3c2f6e04cad332dd3242b4abcf738a78` | same |
| `server/lib/disruption/phase6PrivateSourcePostPublisherOnce_v39.mjs` | `861871bf696ff70f050b0e6882b2026782886822` | `861871bf696ff70f050b0e6882b2026782886822` | same |
| `server/lib/disruption/phase6PrivateSourcePostReadOnce_v39.mjs` | `9c257b052581372afb33d41ec23f0647d467ec5f` | `9c257b052581372afb33d41ec23f0647d467ec5f` | same |
| `server/lib/disruption/phase6PrivateSourceRegistryLastPublisher_v39.mjs` | `a7615602566fb734ba28e1a1e27faab97e1a449d` | `a7615602566fb734ba28e1a1e27faab97e1a449d` | same |
| `server/lib/disruption/phase6ReviewedPreparedSourceShardSigner_v39.ts` | `2dae235f71b47a2afe57ec85be4d290138ddf8ae` | `2dae235f71b47a2afe57ec85be4d290138ddf8ae` | same |
| `server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs` | `424a60d4eee2dd66a814716385bc34ab63df8d05` | `424a60d4eee2dd66a814716385bc34ab63df8d05` | same |
| `server/lib/disruption/phase6SafetyWatchdog_v39.ts` | `a4f5faf1ffacd6c8ae1afb36715c88e9061eab9f` | `a4f5faf1ffacd6c8ae1afb36715c88e9061eab9f` | same |
| `server/lib/disruption/phase6SamplingDecision_v39.ts` | `f2d1f65db65e9cc28643fb5aa1d95cbc0ea8cea9` | `f2d1f65db65e9cc28643fb5aa1d95cbc0ea8cea9` | same |
| `server/lib/disruption/phase6SegmentActivation_v39.ts` | `1d81da7026517fe73db0e27a4ff4ce1b9fbc72a4` | `1d81da7026517fe73db0e27a4ff4ce1b9fbc72a4` | same |
| `server/lib/disruption/phase6SignedThirtyOneDayShardHandoff_v39.ts` | `72cf0956368f4e4cce2f112b3b841b5d82c8d193` | `72cf0956368f4e4cce2f112b3b841b5d82c8d193` | same |
| `server/lib/disruption/phase6StoredPrivateReviewReadOnce_v39.mjs` | `dfa57ab8849fe203a05d916b19c6791d6896e395` | `dfa57ab8849fe203a05d916b19c6791d6896e395` | same |
| `server/lib/disruption/phase6StoredSourceDayPublicationRuntime_v39.mjs` | `d33d6277e4b8cc00197d49274f2a54f904726325` | `d33d6277e4b8cc00197d49274f2a54f904726325` | same |
| `server/lib/disruption/phase6StoredSourceDraftShardPlanner_v39.ts` | `dfbc3fe0e86ea449215a9712ee7a6a7de752989c` | `dfbc3fe0e86ea449215a9712ee7a6a7de752989c` | same |
| `server/lib/disruption/phase6StoredSourceShardPublication_v39.mjs` | `f68f6770f721533f41e3bbce11dcad3f4ee339b5` | `f68f6770f721533f41e3bbce11dcad3f4ee339b5` | same |
| `server/lib/disruption/schemaMigration_v39.ts` | `f41160cb12b7d40f15b6ad882e8dcc38a89f2d33` | `f41160cb12b7d40f15b6ad882e8dcc38a89f2d33` | same |
| `server/lib/disruption/settlement_v3.ts` | `90666588856e84cb9f55db391cec0c35c4b1ebac` | `90666588856e84cb9f55db391cec0c35c4b1ebac` | same |

</details>
