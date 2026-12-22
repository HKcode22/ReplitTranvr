# UV022 governance — one entrypoint

**Current UV022 predeployment decision and durable checkpoints:** [progress board](checkpoints-progress/PREDEPLOYMENT_CLOSURE_BOARD.md) and [progress archive](checkpoints-progress/README.md). Earlier dated narratives below are historical, not current release gates.

**Active navigation:** [CURRENT_GOVERNANCE/README.md](CURRENT_GOVERNANCE/README.md). Current-scoped governing text is organized under one root folder; [historical amendments](CURRENT_GOVERNANCE/HISTORY/README.md), [canonical tier registers](CURRENT_GOVERNANCE/TIERS/README.md), [signed-scope evidence](CURRENT_GOVERNANCE/REFERENCE/README.md), and [detailed original main sources](CURRENT_GOVERNANCE/SOURCE_LIBRARY/README.md) are separated inside it.

Read [document status](CURRENT_GOVERNANCE/DOCUMENT_STATUS_MATRIX.md) and [precedence](CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md) before acting. Root [AGENTS.md](AGENTS.md) remains the agent execution policy. Engineering code and CI stay outside this folder. Main and other branches have not been changed; historical original paths remain available at the immutable [pre-reorganization UV022 commit](https://github.com/HKcode22/ReplitTranvr/tree/03e0923c38636f7b7daef1761868f7c69a89458d/data-collection). Do not infer scientific approval, rights, paid GO, deployment, or release readiness from navigation.


## December 16, 2026 — UV022 implementation-to-governance crosswalk (engineering candidate)

This section is **descriptive engineering navigation only**, not a duplicate
governing plan, scientific protocol change, account approval or production
adoption. The byte-pinned documents in CURRENT_GOVERNANCE/ and its manifest
remain the sole governing sources. Changes below are candidate clean-branch
code; verify the exact head and all required automatic CI jobs, and review actual protected
production adoption separately.

| Governing responsibility | Current executable code or script | Evidence boundary and remaining work |
| --- | --- | --- |
| Phase 5B S008/S019/S020, C+D one scheduler, durable one-use SOURCE | server/collection/source.mjs, signed-day.mjs, production.mjs; scripts/uv022-source-runtime.mjs, scripts/uv022-integration-plan.sh | Existing signed main owner, exact admission, budget and no replay. Disposable PostgreSQL transaction tests; real protected operation not proved by these tests. |
| PREPARE, T−6 independently of T−24/T−90, cutoff-safe PRE, signed field proofs | server/collection/pre-queue.mjs, pre.mjs, pre-attestation.mjs, review-wake.mjs; scripts/uv022-prepare-runtime.mjs, uv022-scientific-role-runtime.mjs | Existing C+D queue/roles and PRE/Packet B atomic storage; genuine authorized member readback and as-of field parity remain required. |
| Optional weather/ADS-B/historic feature evidence | server/collection/noaa-original.mjs, noaa-weather-tick.mjs, noaa-metar.mjs, noaa-taf.mjs, adsb-original.mjs, adsb-pre.mjs, historic-pre.mjs, supplemental-pg16-fixture.mjs, supplemental-expiry-fixture.mjs; scripts/uv022-supplemental-runtime.mjs, uv022-one-wake-runtime.mjs; migrations/disposable/uv022_supplemental.sql; tests/pg16-supplemental.sh, tests/pg16-supplemental.mjs, tests/supplemental-pg16-fixture.test.mjs, tests/supplemental-expiry-fixture.test.mjs | Existing nonpaid scheduled PRE owner can accept reviewed producers. New disposable PG16 tests exercise real role-separated due selection, one-use claim, source storage, independent readback, 204/503 missingness, and plan/raw expiry; irreversible claim hashes remain. Production role commissioning, source rights, same-tail proof and actual 16-field parity remain open. NOAA one-use admission now matches request, manifest and rights hash; disposable PG16 claim/write share study-before-plan lock order with retention. The disposable fixture now exercises bounded unclaimed-plan expiry under the existing retention role. The same fixture can hand exact independently read METAR/TAF original bytes and database fetch/readback clocks into the existing PRE source compilers only after a separately supplied synthetic flight/rights reviewer accepts; this is candidate source-to-PRE engineering, not legal or scientific commissioning. Optional peers never veto base FIDS. |
| Conditional POST, no invented physical gate-out | server/collection/post.mjs, association.mjs, packet.mjs, review-wake.mjs; scripts/uv022-scientific-role-runtime.mjs | Distinct conditional settlement vs actual physical gate-out; POST source acquisition/review and research approval still require real protected evidence. |
| Packet A temporary custody, Packet B derived research and Phase 7B | server/collection/packet.mjs, pre.mjs, research-expiry.mjs; scripts/uv022-research-qa.mjs | Independently reviewed rights and field dispositions, immutable approved research outputs and 20/5/6 grouped chronology. Green CI does not certify a released eligible dataset. |
| C+D least-privilege actors and automatic due-only retention | server/collection/roles.mjs, protected-runtime.mjs, one-wake.mjs, worker.mjs, receipt.mjs, research-expiry.mjs; scripts/uv022-retention-runtime.mjs, uv022-operator-audit.mjs | Genuine installed PostgreSQL roles, independent status/readback, primary-before-private ordering and due-only deletion. Structural 16-slot/source-family parity is checked offline, not claimed as actual field availability. No new broad grants; real production actor parity and exact cutoff remain separate. |
| Offline CI and complete-main compatibility | .github/workflows/uv022-offline.yml (one automatic push suite with three independently schedulable jobs), .github/workflows/uv022-focused.yml (manual six-job diagnostic matrix), tests/pg16.sh, tests/production-contract-pg16.sh and tests/*.test.mjs | These are offline/disposable checks only. No duplicate paid scheduler, production SQL migration, automatic main merge or approved launch is created. |

The clean development branch is phase6b/uv022-clean-restart. Historical v3.9
f.8/Amendments C/D/E and Packet A/B are interpreted using
[CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md](CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md),
not by a later filename alone. Status axes remain ENG_OPEN vs CI verified vs
deployed vs real science; planned source authorization, worker implementation,
schema fixtures and live role commissioning are not interchangeable.


### Read-only Actions queue triage

`scripts/uv022-ci-audit.mjs --live` performs one GitHub Actions GET using existing optional `GH_TOKEN`/`GITHUB_TOKEN` read access; `--input path.json` classifies a saved GitHub API run-list response offline. It distinguishes exact current HEAD failures, partial/pending results, older cancelled and older failed SHA runs. This does not schedule, dispatch, cancel, or accelerate CI, nor certify science, source rights or real producer adoption. GitHub-hosted runner limits are not inferred from a queued result.


### Explicit owner-only stale UV022 Actions cleanup

From an authenticated Replit Shell, run `node scripts/uv022-cancel-stale-ci.mjs --dry-run` then `node scripts/uv022-cancel-stale-ci.mjs --execute`. The utility requires the checked-out clean restart branch at the exact freshly fetched origin HEAD and an authenticated `gh` CLI with Actions write permission. It selects and rechecks only obsolete queued/pending/requested/waiting UV022 offline regression/focused run IDs from this exact repository and branch. Never cancels current HEAD, main, in-progress jobs, live collection, or production/paid workflows. It does not reschedule jobs or change platform hosted-runner concurrency. This is owner-run housekeeping, not a new automation workflow or governance authority.


### ADS-B one-use actor and readback hardening

The existing `ADS_B` supervised optional producer now snapshots externally supplied one-use admission and independent original custody readbacks using only own enumerable data descriptors. A malicious returned accessor/Proxy cannot execute after a signed claim or suppress an ambiguous original; incomplete/extra admission fields produce a local no-replay hold before network contact. This is prospective code and offline regression, not evidence of independent ODbL approval, real aircraft pairing, Packet B release or physical gate-out truth.


### December 16 — latest-only offline CI and custody receipt isolation

Automatic clean-branch push CI supersedes obsolete executing/pending offline candidates; the independent Node, disposable PG16 and complete-main jobs still run concurrently subject to GitHub runner availability. Focused diagnostics are manual and independent. Superseded results are neither PASS nor FAIL for the current SHA. No main or paid workflow cancellation is authorized by this change. F015/F048/S040: bounded one-wake now captures the primary retention census and the existing frozen, branded bounded-backlog proof before observational reporting can mutate an adapter-owned receipt. Private expiry remains gated by that captured proof; unrelated PRE/POST/research peers remain independent. Regression added; exact-head CI and protected adoption are not yet established.


### NOAA original readback after irreversible operations

The existing common METAR/TAF source collector now reads independent original-custody receipts via own enumerable data descriptors, rather than executing arbitrary getters after the one-use GET and possible COMMIT. Malformed or unreadable evidence is a local no-replay hold; it does not mark weather as scientifically missing or automatically retry. This is engineering verified by offline regression only until exact production role and provider-law commissioning.

F048/S019 and F015/S040 companion: SOURCE and scientific worker groups now capture individual result receipts before group aggregation, so malformed attempted results cannot lose acknowledged independent peers. Continuous retention uses one captured admission boolean per fresh primary tick, not a mutable adapter receipt; tests exercise unknown SOURCE and a mutated primary receipt. No extra retries, provider calls, role grants or scheduler. Candidate code and regressions only until exact-head verification.

### December 16 — F026/F048/S014 Packet B evidence isolation (offline candidate)

The existing `buildPrePacket` now inspects own enumerable evidence descriptors before accepting each field, without evaluating caller-owned getters or inherited values. A malformed optional field stays missing while separately valid fields survive under the unchanged pinned feature policy, as-of clock and rights disposition. Regression covers top-level/nested accessors, prototype inheritance and valid zero. This is candidate engineering: no new provider calls, schema, roles, retention grants, dataset release or independently approved field parity.

F026/F048/S014 companion: `selectBoundPreFeatures` now freezes the six source-derived FIDS field records and member/status identity before mixing independent optional weather/ADS-B/history. Getters, inherited records and invalid field shapes cannot spoof origin/route linkage; valid independent FIDS slots remain. A source/rights reviewer is still required, and no automatic field parity or physical label is asserted.

### December 16 — F026/F042/F048 PRE and POST mutation-ack isolation

A single descriptor-safe `snapshotMutationAck` in the existing receipt module now freezes only the status and optional packet ID returned by irreversible PRE and conditional POST database callbacks. Accessors, non-data descriptors and malformed acknowledgements become scoped unknown/no-replay states without executing a getter or initiating a second write. Existing independent committed readback remains authoritative for valid acknowledgements. Focused regressions cover hostile acknowledgement fields; all code is clean-branch candidate only until exact-head CI and protected adoption are verified.

### December 16 — F026/F048/W065 immutable PRE reference and readback

The reviewed PRE path now snapshots the exact flight/member operation reference once before its independent read, write and readback callbacks. Inherited or accessor-backed identities refuse before mutation; a mutable caller cannot retarget one PRE across asynchronous boundaries. The shared fail-closed mutation receipt projector also screens post-commit PRE readback status/packetId before evaluating the packet's own data descriptor. Malformed readback remains reconciliation-required with the acknowledged packet identity and no second write. Added focused regressions. This is development-only and does not grant scientific rights, paid authority, runtime promotion or a physical outcome label.

### December 16 — F042/F048/S039 conditional POST immutable descriptor snapshot

The conditional POST reviewer and independent readback now use one validated, frozen snapshot of exact outcome values. No second property read from the original provider/reader object can substitute a different target after validation; Proxy-backed getter traps are not invoked. The separately retained signed conditional target, physical gate-out distinction, independent readback and no-replay behavior are unchanged. Added focused positive/negative tests; hosted CI, production commissioning and scientific acceptance remain separately pending.

### December 16 — F026/F048/S019 optional WEATHER selector admission

The NOAA WEATHER lane now reads the plan's own enumerable `sourceKind` data descriptor before choosing its existing METAR/TAF original acquisition path. A rejected accessor/inherited selector returns a bounded lane-local hold with zero admission, zero provider calls and no writes. The original reviewed NOAA one-use source admission, custody, rights and independent readback remain authoritative; this is a candidate, not an extra weather scheduler or a source-rights approval. Added negative regression.

### December 16 — UV022 CI run preservation and optional PRE peer custody

The UV022 offline and focused workflows no longer set workflow-level concurrency groups, so new commits do not automatically cancel earlier in-progress CI runs; independent regression, disposable PG16 and complete-main jobs may execute simultaneously when hosted runner capacity permits. The existing one-use paid source, protected runtime gates and main branch workflows are unchanged. The optional PRE supplemental composer now copies own enumerable data descriptor values into one frozen peer receipt before examining approved fields; malformed NOAA/ADS-B/history peers remain independently unavailable and cannot retarget or erase an unaffected valid source observation. The POST Proxy regression asserts no untrusted *scientific value* property read, rather than forbidding JavaScript's benign Promise-then lookup. Exact-head hosted CI remains a separate unverified obligation, with no automatic provider or production permission.

### December 16 — P7-0 observed retained T−6 denominators and conditional outcome uncertainty

The existing Packet B research QA now reports retained T−6 groups/rows and independently verified conditional envelopes by original chronological split, T−6-only development feature availability, and descriptive Wilson 95% intervals of the observed train/validation conditional-positive proportion. Paired T−24/T−6 horizons cannot inflate the leading horizon count; zero observed denominators yield null. Held-out test target distributions remain sealed. These are conditional schedule-revision envelopes, not independent physical gate-out labels. Retained row counts cannot establish planned or eligible prospective flight-member denominators, cluster-aware uncertainty, operational SOURCE/PRE/POST parity or dataset acceptance. The existing P7-0 offline CLI and authenticated retained-reader QA now share these derived counts without introducing any source read, scheduler, database role, grant, long-term storage or paid operation.

### December 16 — C009/S009 protected actor inventory equals actual runtime binding

The SOURCE, PREPARE, PRE, POST_ACQUIRE, POST_RECOVER and existing primary/private retention pool alias lists are consolidated as frozen `protectedLaneRoleAliases` in the actual protected-runtime binder. The operator `--inventory` now renders this same mapping and its already-existing database groups without opening any database, printing credentials, adding grants or inventing a new actor. Mode-dependent PRE reviews, detached settlement, research expiry and NOAA/ADS-B are reported as such, not falsely certified by a static inventory. The protected owner still must present a valid pinned role plan, independently verified SQL/ACL contracts, exact source/rights admission and distinct signer/publisher scopes before production. No main workflow, grant, database or provider is modified by this change.

### December 16 Pacific — F026/F048/S014 optional original-scoped PRE reviewers

METAR, TAF, ADS-B and historical PRE readers now share one own-data-descriptor snapshot of independently reviewed temporary original receipts, plus a frozen pre-await flight/native-T/rights/manifest/airport scope and optional horizon/cutoff. A malicious getter, inherited or hidden source control, or a mutable reviewer callback cannot retarget an accepted feature after the request begins. Source-specific original hashes, as-of time, ODbL/NOAA/provider rights, immutable signed field proof, Packet B retention and existing original expiry still require their independent checks; this is not a license, actor grant, new scheduler, paid operation or physical label.

### December 16 Pacific — read-only protected role-plan catalogue commissioning preflight

`scripts/uv022-operator-audit.mjs --verify-plan` now reads one exactly SHA-pinned existing UV022 protected role plan, insists on the executing Git commit, disarms paid tokens and process arm, and performs bounded sequential **read-only** PostgreSQL TLS/login/role/ACL/function-body catalog checks for configured existing actors. It reports the actual SOURCE/PRE/POST/retention role dependencies as verified or held, without opening a paid provider, issuing any SQL grant, running a worker, logging DSNs or claiming owner authorization. If even one configured contract fails or a mandatory core alias is missing, its exit is nonzero. Detached reviewer-publisher separation, scientifically signed Packet B, actual production connection/promotion and owner paid GO remain separately unverified. Test fixture deliberately lacks restricted credentials and must fail closed.

### December 16 — F026/F048/S014 supplemental reader test alignment with pre-await admission

The one regression exposed by exact-head Replit local verification was an outdated test expecting the optional historical source reader to be invoked with an empty claim and permit. The newly added immutable flight/airport/rights scope intentionally refuses that source read before calling any external adapter. The regression now proves the required zero-read refusal and, separately, a valid scoped claim's independently failing history reader produces one bounded unavailable peer without acquiring an original, retrying, or gating unrelated work. No scientific admission is weakened and no extra scheduler, worker or role is created. Verify new candidate locally and in hosted CI; do not infer hosted success from local governance-only PASS.

### December 16 — F003/F026/F048 immutable SOURCE reservation/receipt boundaries

The existing SOURCE actor now captures one bounded, own-data-descriptor snapshot at every external adapter/result boundary before reading live authorization, response identity, HTTP status, original custody acknowledgement or independent readback. No mutable Proxy getter or nonenumerable/inherited status can substitute paid dispatch, source body, original SHA or member counts across asynchronous operations. The same existing exact one-use reservation, provider transport, single original writer and independent readback are retained; unknown commit does not retry and healthy SOURCE/PREPARE peers remain independent. This is offline engineering; real signed/ACL/rights/STOP checks and production execution remain owned by separately reviewed main workflows.

### December 16 Pacific — F010/F026/F029 research day-cluster sample concentration (P7-0)

The existing canonical retained Packet B audit now reports development-only T−6h row concentration by original study-day cluster, including retained study-day coverage, days with conditional envelopes, maximum single-day contribution and median T−6h rows per represented day. It does not expose day keys, flight IDs, held-out test features/targets, or infer a prospective eligible-opportunity denominator. The retained-row Wilson95 estimate remains explicitly not cluster-adjusted; extra rows from one day cannot be represented as independent day-level scientific replication. This adds no acceptance threshold, rights, new original, database, training authorization, protected role or paid/production operation.

### December 16 Pacific — F010/F026/F029 P7-0 label-selection missingness, no held-out leakage

The canonical Packet B structural audit now contrasts each approved derived feature's T−6h presence within retained train/validation rows that have an independently verified conditional schedule-revision target envelope versus those without one. The denominator is explicitly the retained T−6h rows of each group, not eligible scheduled members, signed day opportunities, successful FIDS calls, independently qualified physical gate-out labels or an approved training set. Empty groups report null fractions, the held-out test feature and target distributions are sealed, and the observed selection difference is not a causal/missing-at-random finding or a cluster-adjusted confidence interval. The additional QA check does not add a provider request, DB role, new dataset/packet format, hard scientific gate, paid admission, or model training authorization.

### December 16 — F026/F048/S005/S014 optional PRE field-level isolation

The live `server/collection/adsb-pre.mjs` composer now accepts only the pre-await snapshot of the caller's approved feature-name selection and passes its frozen copy to each existing reviewed NOAA/ADS-B/history reader. A reader cannot add a previously unrequested field after an asynchronous handoff. Within one returned optional peer, individually malformed fields do not erase sound independent observations; multiple candidate values for one field invalidate that field instead of choosing an arbitrary first value. `tests/adsb-pre.test.mjs` covers list mutation, duplicate requests, hostile getters, sibling preservation and same-field conflicts. This work reuses **existing** F026/F048/S005/S014 and their canonical F/W/H registers; it is neither new source rights nor a new field/dictionary/release authority. Full signed as-of proof, lawful Packet A/B preservation, actual restricted roles, exact-head CI, main overlay compatibility, STOP/budget/retention and independently observed scientific acceptance remain distinct evidence requirements. No new workflow, database, role, provider GET, target, or production commission was added.

### December 16 — F026/F042/F048 signed PRE/POST publisher and detached-route handoff

The actual bounded signed-review worker now snapshots issuer/publication receipts using own data descriptors and freezes every canonical private JSON proof before the first asynchronous publisher call. The same bounded mutation-ACK projector is reused by the protected `PUBLISH_DETACHED_POST_ROUTE` mode; its route request, associated identity and signed evidence are cloned/frozen before review/publisher connection so a mutable caller cannot retarget a receipt mid-attempt. Post-write accessors, contradictory receipt flags and unknown COMMIT results remain one-operation `UNVERIFIED_NO_REPLAY` or partial reconciliation, not a second INSERT; independent successfully reviewed peers still proceed. `tests/review-wake.test.mjs` and `tests/scientific-role-runtime.test.mjs` cover malformed issuer/publisher getters, conflicting versus unaffected peers, route retargeting and one-use attempted publication. Existing F026/F042/F048, W/H causal register and S019/S039/S014 apply; canonical register/manifest pins were updated in place. The protected workflow's own admission, restricted actors, rights/STOP/budget, Packet A/B proof, physical gate-out and actual collection remain separately gated. These are clean-branch code/test candidates, **not** verified current-head hosted CI, deployment or scientific acceptance. No second controller, provider, datastore or scheduler was created.

### December 16 — Signed T24/T6/T90 multi-page execution and offline CI batch boundaries

Actual `server/collection/signed-day.mjs` now attaches `pagesPerWake:3` to its existing T24-witness-if-commissioned/T6/T90 PRE execution lane, rather than stopping after one rotating signed due roster page. `server/collection/pre-queue.mjs` reuses the existing SQL claim, narrow execution windows, one-use PRE writer, independent readbacks and T24-only witness to scan up to three pages and preserve safe independent successes; same-packet duplicates, unknown COMMIT/claim states and aborted pending pages cannot be counted as full scientific completion or automatically retried. `server/collection/runtime.mjs` emits only bounded per-horizon aggregate counts. `tests/pre-queue.test.mjs` and `tests/runtime.test.mjs` cover three-horizon proof-hold isolation, duplicate work, post-claim accessor refusal, cancellation and redacted reporting. This change does not relax cutoffs, create signed proof/rights, bypass the T24 witness or complete production commissioning. The isolated branch's `.github/workflows/uv022-offline.yml` no longer triggers on ordinary engineering pushes. At a reviewed checkpoint, an explicit commit changing `.github/uv022-run-batch.trigger` on the same clean branch can run all three independent exact-head suites. `workflow_dispatch` is retained only where GitHub makes it available; because this workflow is absent on default main, do not depend on that UI control. No trigger file was created or updated during this implementation batch. Existing current F/W/H/S registers and MANIFEST were updated in place; historical plans were not changed.

### December 16 — SOURCE peer salvage, physical POST candidate joins and T24 role-readiness facts

The next clean UV022 batch repaired the five newly failing PRE test fixtures shown in the owner's exact `50ec40b646a8` offline log (undefined fixture-local `digest`, including two failures swallowed by the known selection-unavailable path). It did **not** change the PRE unknown-claim retry fence or claim a subsequent green exact-head run. `server/collection/signed-day.mjs` now independently checks each bounded signed SOURCE physical opportunity through own descriptors, preserving valid peers after a malformed sibling while quarantining repeated physical digests; the existing automatic SOURCE wake reports rejected signed peer counts and partial readback without a second GET. `server/collection/post.mjs` now groups the existing candidate-only Amendment E actual gate-out assessments across T24/T6/T90 on a consistent operated leg, conservatively holds semantic/physical conflicts and marks `authorizedTrainingLabels:0`. This is not a physical milestone certification, outcome label release or a new POST storage path. `scripts/uv022-operator-audit.mjs` exposes the witness-only T24 restricted catalog requirement separately from T6/T90, without inventing activation authority. Associated `tests/pre-queue.test.mjs`, `tests/signed-day.test.mjs`, `tests/post.test.mjs`, `tests/runtime.test.mjs` and the canonical recovery/causal registers were updated, with the two tier blob pins synchronized in `CURRENT_GOVERNANCE/MANIFEST.json`. All live SQL roles, source/rights/review clocks, original Packet A expiry, Packet B transform and supervised STOP/budget/no-replay remain unchanged. No automatic CI triggered on normal commits; the explicit batch marker workflow is unchanged.

### December 16 — Verified committed PRE feature/missingness bytes at existing readback

The claimed PRE writer `server/collection/packet.mjs` now computes two canonical SHA-256 commitments from the exact 16-slot feature JSON and source-permissible missingness map it writes to `clean.flight_snapshots`. Its existing independently checked-out read-only snapshot query reads `features_json` and `missingness_flags` alongside the previously verified native T, cutoff, member, SOURCE, frame and configuration. Any digest disagreement refuses `SNAPSHOT_READBACK_MISMATCH` and cannot become a valid PRE/Packet B preservation acknowledgement or a mutation retry. The `tests/packet.test.mjs` candidate checks positive readback, JSONB object-key order, changed feature/missingness, omission and null. Existing F026/F048/S014 and W/H causal registers now record this in place and the exact two manifest blob pins are current. This closes a missing executable comparison, **not** independent proof that all 16 provider-derived values are semantically accurate, legally releasable, source-cutoff safe or current-head hosted/PG16 green. The existing restricted PRE reader's rights to read those JSONB columns require current-disposable-PG16 and authenticated catalog validation; do not install a grant automatically.

### December 16 — Actual hosted PG16 signed route replay failure and key-order invariant recovery

Authentic clean-branch hosted offline run [49975980578](https://github.com/HKcode22/ReplitTranvr/actions/runs/49975980578) completed its independent Node `regression` and `complete-main-offline` jobs successfully; the disposable PG16 job failed at `tests/production-contract-pg16.mjs:642` because the **second identical signed POST route** was classified as `POST_ROUTE_PUBLISH_CONFLICT_NO_REPLAY` instead of `POST_ROUTE_ALREADY_VERIFIED`. No such failure is evidence of an actual production request or paid replay. The existing protected immutable V0106 publisher now compares independently authenticated readback and private handoff by semantic structural JSON equality, not insertion-order-sensitive `JSON.stringify`. The same scoped correction applies to the PRE proof publication-batch identity key and readback-only reconciliation; key-order variance cannot consume another immutable INSERT. The authentic PG16 test now asserts idempotence under deliberately reordered POST route, PRE lane receipt and PRE proof wire keys. All actual cryptographic signatures, stored exact bytes, roles, STOP, original one-use and no-replay custody remain enforced. This is **CODE_COMPLETE_TEST_PENDING**, not current-head PG16 PASS, main deployment, prospective signed authority or scientific acceptance. The three offline jobs already have no `needs` dependency and are eligible to run in parallel when GitHub assigns runners; a GitHub-hosted queue delay cannot be removed by rewriting scientific code. Routine pushes to the authorized clean branch still do not trigger this workflow. Current governing F/W/H and append-only repair registers contain the original failure evidence and follow-on status; the manifest pins were updated together.

### December 16 — CI backlog diagnosis and one-batch anti-queue control

### December 16 — CI backlog diagnosis and one-batch anti-queue control

The owner's screen captured UV022 offline workflow runs #578–586 after repeated development pushes. Exact GitHub job inventory: 7 of 9 runs passed the independent Node and complete-main jobs, while the PG16 job failed; #583/#584 also failed governance/overlay checks at an intermediate canonical register blob mismatch. Original PG16 #578–#581 failures reported repeat-publication `DETACHED_PRE_ATTESTATION_PUBLISH_CONFLICT_NO_REPLAY`; later #581–#586 repeatedly reported `POST_ROUTE_PUBLISH_CONFLICT_NO_REPLAY` on exact duplicate signed route publication. The first green reference runs #576/#577 established a working predecessor, **not** validation of the subsequent code. The current clean-branch issuer/publisher comparison uses a single canonical no-replay research JSON digest for immutable signed POST/PRE receipt identity; the actual independently authenticated SHA, reviewer signature, rights and expiry checks remain. Existing authentic PG16 regression covers repeat POST route and PRE lane/proof with reordered JSON keys; no current exact-head test claim. The offline workflow now accepts only a deliberately changed one-batch marker and uses per-branch `cancel-in-progress` concurrency, while the three independent jobs remain eligible for parallel execution. Canonical register edits and their `MANIFEST.json` SHA references must land atomically, eliminating intermediate valid-register/old-manifest commits. No paid test, auto-promoted PR, main change or production commissioning.

### December 16 Pacific — F048/S019/C009 continuous worker admission and CI evidence correctness

**Engineering candidate (exact-head Node/PG16/complete-main validation pending).** The existing `server/collection/worker.mjs` C+D continuous supervisor now resolves an immutable, descriptor-validated snapshot of configured SOURCE, PREPARE, PRE, POST, optional weather/ADS-B, and retention actor callbacks/cadences *before* queuing asynchronous lane work. It rejects hidden, inherited, symbol and accessor-backed configuration without invoking a getter or starting a partially admitted paid/deletion lane. No second scheduler, queue, database role, grant, admission override, retry or provider call is introduced. `tests/worker.test.mjs` reproduces asynchronous actor substitution and checks that the original admitted callback remains authoritative while private expiry still follows the existing primary-retention fence. This is a candidate code-path repair, **not** evidence that a prior provider/DB incident was caused by actor substitution.

`scripts/uv022-ci-audit.mjs` and `tests/uv022-ci-audit.test.mjs` correct an operator-evidence ambiguity: a successful focused diagnostic alone no longer produces `EXACT_HEAD_ALL_OBSERVED_SUCCESS`; an observed successful primary three-job offline workflow is necessary. The repeated historical PG16 signed-route equality failure was reproduced in older runs (for example [49975980578](https://github.com/HKcode22/ReplitTranvr/actions/runs/49975980578)); current `server/collection/signed-day.mjs` uses canonical signed JSON-value digest comparison, but the new candidate requires **its own** exact-head verification. Prior failed SHA evidence remains historical and must not be relabeled PASS. Do not infer production deployment, current paid authorization, actual physical gate-out, sixteen-field scientific parity, lawful Packet B release or Phase 7B acceptance from these repairs.

### December 16 Pacific — F026/F048/S014/S019 optional PRE list isolation and signed-field peer preservation

**Candidate engineering, latest-head CI not yet verified.** `server/collection/pre.mjs` now snapshots an optional NOAA/ADS-B/history array through own-index descriptors. A poisoned iterator, unsafe array index, over-limit list or unavailable optional producer can no longer throw away independently authenticated FIDS observations. `server/collection/pre-queue.mjs` uses `captureReviewedPreSupplementalRows` at the existing optional evidence handoff: individual malformed rows, getters, array iterators, filter overrides and unverifiable availability metadata count as unavailable optional observations, while valid independently reviewed siblings continue into the original SOURCE-backed PRE preparation and separately signed field-proof selector. No extra source request, new role, new queue or DB mutation is introduced. `tests/pre-selection.test.mjs` and `tests/pre-queue.test.mjs` reproduce hostile iterator/index/Proxy behavior and unaffected valid METAR/TAF/FIDS peers.

This implements Phase 5B relaxed optional-enrichment isolation while preserving the signed C+D T−24h witness boundary, independently useful T−6h/T−90m, Amendment E prospective cutoff and distinct conditional/physical outcomes, temporary Packet A original custody and separately authorized Packet B 16-slot/missingness preservation. Optional missingness is **not** a scientific proof or granted provider use. Historical signed flight identity, rights, STOP, paid one-use reservation, PRE readback and primary/private/research expiry remain enforced by their existing adapters. The previous exact [run 49983017201](https://github.com/HKcode22/ReplitTranvr/actions/runs/49983017201) passed Node, authentic disposable PG16 and full-main compatibility on `7c4cbd3`; it is **not** validation of the newer optional-array changes.

### December 16 Pacific — F026/F048/S005/S014/S019 due-only NOAA/ADS-B/history PRE adapter and pinned multi-source identity

**Candidate implementation, not proof of production commissioning.** In `server/collection/adsb-pre.mjs`, the existing `composeReviewedPreSupplementalReaders` now selects only the weather/ADS-B/historical readers whose feature families are included in the frozen signed field list. This prevents irrelevant optional restricted-source lookups and false unavailable-source counts. Its result capture uses plain array index data descriptors, preserving valid independently reviewed peers through a malformed sibling without invoking untrusted iterators, methods or getters. A source returned under the wrong feature family is refused rather than shadowing the correct approved source. The full reviewed claim and permit are snapshot-copied and frozen before awaiting any optional reader so a concurrent mutation cannot silently retarget a later NOAA, ADS-B or historical source to another flight, airport or approved scope. `tests/adsb-pre.test.mjs` now covers all those paths, including a hostile nested permit getter that must be refused before any source read.

This is a **single existing PRE callback** feeding the established signed Packet B field-proof pipeline; it creates no new database role/table, collection loop, retention lane, GET, evidence signer, API quota or scientific label. The original SOURCE custody, independent T−6h/T−90m, optional T−24h witness, as-of/Amendment E clocks, distinct physical gate-out and conditional revisions, Packet A/B rights and expiry rules remain intact. Scope is `CODE_COMPLETE_TEST_PENDING` until a new exact-head run; real source-use, commissioning, scientific parity, qualified physical targets and deploy/adoption remain separately unverified. Prior [run 49983919792](https://github.com/HKcode22/ReplitTranvr/actions/runs/49983919792) passed three jobs at `13b551f`, not at this newer code.

### December 16 Pacific — one stale test fixture corrected, not a new provider failure

The first exact-head CI for due-only optional PRE routing, [49984666011](https://github.com/HKcode22/ReplitTranvr/actions/runs/49984666011), reported the existing `adsb-pre.test.mjs` malformed-peer test as red (expected one unavailable source; observed zero). Its signed field list requested only NOAA/history, so the new intentionally optimized adapter correctly skipped ADS-B. Commit `affe4501` changes only this test's selection to explicitly include the ADS-B field, while still checking the malformed ADS-B peer and independently preserved NOAA/history receipts. The previous exact head therefore was **CI_FAIL**, not a validated release. No provider call, production database mutation, new signed claim or rights change. The resulting SHA requires a separate exact-head Node, PG16 and complete-main check.

### December 16 Pacific — F015/S026/S040 C+D PRIMARY→PRIVATE retention liveness without an extra census

**Candidate operational engineering, exact-head CI pending.** The continuous `runCollectorLanes` loop in `server/collection/worker.mjs` previously scheduled PRIMARY and PRIVATE at independent cadences and suppressed PRIVATE while `primaryInFlight` was true. At equal cadence or adverse scheduling this could repeatedly skip private deletion even after a valid PRIMARY census, despite the one-wake owner already using the correct await-primary pattern. The same existing supervisor now exposes an in-memory completion promise for each actually executing bounded PRIMARY tick. A PRIVATE tick waits for that *same* in-flight PRIMARY receipt before evaluating its existing independent proof predicate; it never performs a second primary query, creates a role, bypasses STOP, or treats partial/forged primary evidence as permission. The verified one-use receipt is consumed before PRIVATE mutation. Missing/invalid/uncertain PRIMARY still yields a scoped hold, never a private deletion. `tests/worker.test.mjs` covers equal-cadence order inversion, valid readback, refusal on malformed census, and existing non-overlap/one-use behavior. This is the original C+D primary-before-private dependency, not a new scheduler or database policy.

The preceding supplemental-source exact-head [run 49984889390](https://github.com/HKcode22/ReplitTranvr/actions/runs/49984889390) had Node regression and complete-main build SUCCESS when this worker fix began; its database job was still running. It does **not** prove this later retention change. The retention change will get its own consolidated exact-head CI. Production commissioning, actual private expiry and scientific acceptance remain distinct open axes.

### December 16 Pacific — diagnostic CI F015/S040 log-order fixture corrected

At [run 49985268394](https://github.com/HKcode22/ReplitTranvr/actions/runs/49985268394), the new same-cadence positive and partial-census negative C+D retention tests passed. The older test `S040: clean primary readback enables private expiry only after the primary tick finishes` failed an order-only assertion: its "primary" event was appended by optional asynchronous `report`, after PRIVATE had already consumed a verified PRIMARY receipt and begun bounded cleanup. The primary operator report is observational and must not gate deletion. Commit `e83cf2c` moves that test's "primary completed" marker into the actual PRIMARY tick after the controlled readback and before its return; the negative/no-overlap and one-use authority checks are preserved. This is a **test evidence correction**, not an authorization relaxation or second retention operation. The original run is red for that SHA, so a new exact-head three-job CI check is required before claiming the retention change verified.

### December 16 Pacific — F026/F042/F048 bounded source-missingness and independent POST archive peers

**Implementation candidate, not production commissioning or scientific release.** `server/collection/pre-queue.mjs` now counts independently unavailable optional source families (up to four per PRE member) separately from the original number of PRE members affected. `server/collection/runtime.mjs` exposes only the bounded aggregate. New `tests/pre-queue.test.mjs` confirms malformed optional metadata is localized, sound METAR/history siblings survive, and independently verified base FIDS PRE remains valid. `server/collection/receipt.mjs` now supplies a descriptor-safe signed POST route page snapshot shared by both existing `production.mjs` acquisition and read-only recovery lanes. One hostile array slot, iterator or nested route getter is a peer-local rejection, never a reason to discard all sound signed POST approvals or perform a second paid GET. A partly rejected POST acquisition is reported as partial reconciliation rather than false success; `tests/production.test.mjs` covers the isolated path with no provider/mutation.

These changes do not create a third scheduler, grant new roles, expand rights, infer physical gate-out, backfill missed PRE or POST from later data, bypass owner STOP/no-replay or change the certified Packet A/B and Amendment E definitions. The last three-job success [run 49985574639](https://github.com/HKcode22/ReplitTranvr/actions/runs/49985574639) predates these changes. A new exact-head CI run is required; production commissioning, signed feature parity and independent physical gate-out qualification remain **OPEN**.

### December 16 Pacific — post-route sparse-page fixture repair for exact-head CI

Run [49986394075](https://github.com/HKcode22/ReplitTranvr/actions/runs/49986394075) failed an old synthetic `runtime.test.mjs` assertion because its sparse selected POST row is now an individually rejected peer, not authority to discard a whole page. `562a98f` changes that test to require `selected=1,rejected=1,processed=0` and the explicit partial status for the existing acquisition/recovery owner, still with zero provider/DB mutation and preserved cancellation. New exact-head CI is required; do not claim validation from the old red run or mistake an optional malformed peer for an approved physical target.

### December 16 Pacific — F026/F048/S012/S019 exact PRE horizon page selection and one-use lease isolation

The existing single C+D V0092 PRE queue and its 3-page signed roster selector now reject a malformed selected T24 packet locally without suppressing separately admitted T6/T90 PRE. `server/collection/pre-queue.mjs` uses `snapshotReviewedPreRosterPage` to project own-index data descriptors and independently digest-check cloned packet bytes before any lease; a wholly invalid selected page is a partial hold, not a clean empty scan. Once a lease has been attempted, `snapshotClaimedPreLeases` never executes a returned iterator/getter and preserves the original no-replay whole-page hold for unknown claim identity. `tests/pre-queue.test.mjs` covers mixed T24/T6/T90, mutable bytes, sparse arrays, invalid-only selected pages, and unsafe post-claim arrays. This adds no new scheduler, database role, provider GET, scientific target, future study entitlement, Packet A/B rights or cutoff relaxation. The older [run 49986585577](https://github.com/HKcode22/ReplitTranvr/actions/runs/49986585577) is a green baseline only; new exact-head CI and production commissioning/qualified science remain separate.

### December 16 Pacific — F010/F029 genuine Phase 7B development-only study-day target influence

Beyond T24/T6/T90 preclaim fairness and no-replay lease isolation, `server/collection/packet.mjs` now derives a bounded **leave-one-labeled-day-out conditional T6 rate sensitivity** from the existing chronologically partitioned retained Packet B and independently reviewed conditional envelopes. Train/validation outputs include observed conditional event fraction, number of labeled represented day clusters, minimum/maximum fractions after excluding one represented day, and the maximum one-day shift. An underidentified one-day split returns null exclusion range. `tests/research-qa.test.mjs` tests order independence, correlated same-day rows and held-out test target noninterference. The output is not a cluster-adjusted confidence interval, not a prospective eligible denominator, not a qualifying physical gate-out label or science/ML GO. The existing signed data, derived-rights restrictions, immutable 20/5/6 split, provider custody and protected owner remain untouched. Exact-head CI is required after the final manifest/trigger checkpoint; real source parity and labels remain OPEN.

### December 16 Pacific — S009/S011 read-only CI latest-rerun classification

A workflow can be rerun for the **same exact head**, leaving an earlier failed/cancelled record in GitHub history. `scripts/uv022-ci-audit.mjs` now reports the latest numeric run ID per workflow in `newestCurrent`, classifies only those newest primary/focused results, and retains all old same-head runs and `supersededCurrentRunCount` for audit. A newer failed run still fails, and a focused-only green never certifies all three primary Node/PG16/complete-main jobs. New `tests/uv022-ci-audit.test.mjs` regressions prove both directions. This has no scheduler, GitHub mutating action, new CI worker or production effect; it avoids misleading status narratives while real collection-side scientific acceptance remains open.

### December 16 Pacific — F026/F048 I273/T270 signed optional-source horizon/cutoff provenance
`server/collection/receipt.mjs` now shares one signed native-T horizon/cutoff consistency check with `noaa-metar.mjs`, `noaa-taf.mjs` and `adsb-pre.mjs`. When the authenticated PRE claim specifies a horizon/cutoff, receipts reviewed for another horizon, shifted cutoff or issued at/after cutoff do not enter the frozen 16-feature selector. Optional source refusal preserves independent FIDS T−6; previously unscoped fixtures keep their legacy behavior. Three existing Node test suites cover source-compiler positives and negative scope drift. No new authority, paid source, database, protected activation, physical label or scientifically certified 16-field parity; see canonical F026/F048 I273/T270 and S005/S012/S014.

### December 16 Pacific — F042/F048 I274/T271 one bounded POST scientific review-to-Packet B settlement connection

`server/collection/one-wake.mjs` now orders existing `POST_REVIEW` issuer/publisher completion before an already-admitted `POST_SETTLE` readback and attempt in the **same** one-wake invocation. It no longer races a fresh signed approval with the receipt selector; the receiver still uses existing restricted signed approval/rights/clock and no-replay checks. Failed review does not block settlement of previously independent valid receipts; PRE, SOURCE, acquisition, recovery and retention remain concurrent. `tests/one-wake.test.mjs` covers ordering, independent progress, older-approved evidence on reviewer outage, standalone settlement and shutdown. This is candidate executable integration, not commissioning, paid authority, qualified physical labels, release authorization or a replacement for the existing main owner. Canonical F042/F048 W075/H075 I274/T271 S009/S019/S039.

### December 16 Pacific — F042/F048 I275/T272 protected detached POST review/settlement signed-scope connection

`server/collection/protected-runtime.mjs` now binds a **joint** `POST_REVIEW` + `POST_SETTLE` one-wake configuration to the same independently reviewed Packet B policy, detached association trust, code/manifest/rights and restricted day reader. The receiving settlement must select from its original signed `settlementArchive` rather than a caller-defined bundle callback when a fresh detached review is co-selected. Separately admitted standalone witnessed/reconcile-only settlement remains available, with no general requirement that a fresh reviewer succeed. `tests/protected-runtime.test.mjs` proves positive and mismatched scope comparisons, including no role checkout on incompatible joint configuration. Scientific authorization, genuine signed approval readback, one-use DB markers, provider requests and deployment are unchanged. See I275/T272 in canonical tier registers; current exact-head CI and protected commissioning must still be checked.

### December 16 Pacific — F042/F048 I276/T273 authentic signed POST route missingness through both owner lanes

The same archived exact reviewed route-key selection now reports absent/invalid/expired signed route references rather than returning only valid rows and allowing the acquisition/recovery owner to label selected missing work `NO_DUE_WORK`. `server/collection/signed-day.mjs` carries the bounded unverified-route count without an extra database operation; `receipt.mjs` snapshots only an own-data descriptor; `production.mjs` preserves it across both POST_ACQUIRE and POST_RECOVER, with independently valid peers continuing normally. `tests/production.test.mjs` covers missing selected archive, malicious accessor, bounded counts, zero paid GET and zero write. The evidence is a truthful missingness report, not a qualified physical gate-out milestone, accepted Packet B settlement or paid admission. See I276/T273, S019/S039 and previous I274/I275 protected connections.

### December 16 Pacific — F026/F048 I277/T274 one concurrent optional PRE readback across real 16-field source families

The existing `server/collection/adsb-pre.mjs` mixed NOAA, ADS-B and history reader now invokes only signed-feature-selected peers concurrently, preserving the exact input snapshot before any source I/O, deterministic feature-family output and separate bounded unavailable-source counts. `server/collection/noaa-metar.mjs` does the same for the two independent METAR/TAF readers. `tests/adsb-pre.test.mjs` and `tests/noaa-metar.test.mjs` explicitly hold one source while verifying peers start and remain eligible. This is Phase 5B S005/S008/S019 and Phase 6B cutoff-pressure reduction, not a change to the signed V3.9 16-field list or immutable native-T, rights, source custody, physical labels or Stage14 writer. The protected owner needs actual commissioned NOAA/ADS-B/history source receipts, source-backed parity and independent Phase 7B acceptance.

### December 16 Pacific — F042/F048 I278/T275 continuous POST review-to-settlement order, no new control plane

The original continuous `runCollectorLanes` in `server/collection/worker.mjs` now awaits completion of the **current already-started** signed POST review/publication tick before a co-selected POST_SETTLE selection, including when settlement is listed first. It never requires a successful new review for settlement of previously approved evidence, and it never holds SOURCE, PRE, POST_RECOVER or retention for a review. `tests/worker.test.mjs` checks concurrent independent progress, failed reviewer continuation, standalone settlement and abort-before-settlement. Complements bounded one-wake I274/T271 and shared protected archive I275/T272. This is candidate integration under C+D/Phase 6B/Packet B without a new scheduler, queue, role, signed authority, physical label or deployment.

#### I277/T274 PRE source concurrency pre-abort regression correction
Concurrent optional reader callbacks retain the original signal-aborted no-work contract; strengthened T274 verifies no external source callback starts. No additional authority or scheduler. Read exact latest SHA and CI rather than using the earlier I277-only candidate evidence.

### December 17 Pacific — I276/T273 archived POST missed-window classification and real CI repair

On signed archived POST routes, `server/collection/signed-day.mjs` now forwards still-lawful independently authenticated route reviews even when their physical dispatch window is closed, rather than filtering before the acquisition worker can count `expired` and before read-only POST recovery can inspect existing reservations. Distinguishes dispatch expiry from absent/expired archive custody; never extends the original hard latest or authorizes another provider GET. `tests/signed-day.test.mjs` and `tests/production.test.mjs` add expiration, read-only inventory and zero-provider proof. The prior exact I276/T273 run #50005549775 failed one of 712 tests because its fake reviewPool and reservePool were the same JS object; the fixture is corrected without weakening role separation. PG16 passed prior run; new exact-head verification and protected roles are pending.

### December 17 Pacific — I279/T276 protected read-only P7-0 inventory and P7-1 conditional dataset-candidate step

`scripts/uv022-scientific-role-runtime.mjs` exposes `AUDIT_RETAINED_RESEARCH` and `PREPARE_RETAINED_CONDITIONAL_CANDIDATE` through the existing protected read-only role opener in `scripts/uv022-one-wake-runtime.mjs`. The original FRAGMENT_READER and BUNDLE_READER are selected by an exact FRAGMENTS_ONLY/BUNDLES_ONLY/JOINT inventory; forbidden paid/API and POST signer credentials are never admitted to a P7 research reader. The original `server/collection/packet.mjs` readback, 20/5/6, leakage and private manifest checks remain authoritative. Selected research references are frozen before asynchronous role admission and reports must explicitly deny training/dataset release/physical gate-out. Tests in `tests/scientific-role-runtime.test.mjs` are candidate offline evidence only. The existing protected GitHub owner has **not** yet invoked these steps in a live process; DB roles, actual conditional labels, lawful feature provenance, real dataset acceptance and model release are OPEN.

#### December 17 Pacific — I279/T276 P7 actor selection bound correction

Both direct read-only research entrypoints enforce one total selected-reference limit (maximum 96, including mixed PRE fragments and POST conditional bundles), bounded immutable owner input bytes, and getter-free FRAGMENTS_ONLY/BUNDLES_ONLY/JOINT role admission. A malformed research selection cannot start a protected reader; actual retained source/Packet B clocks, independent authentication, sealed test and training-release NO-GO remain unchanged. Current exact-head CI and main owner adoption require separate evidence.

### December 17, 2026 — I281/T278 protected POST recovery role-reader connection

The existing protected owner can now supply one already reviewed signed-route readReviewedRoutes adapter directly to the POST_RECOVER assembly in server/collection/runtime.mjs; alternatively the existing authenticated routeArchive config remains supported. Exactly one source is required. Invalid mixed or missing source configuration holds recovery alone; PRE_REVIEW and paid POST_ACQUIRE stay independent. Offline development connection only; no protected owner activation, new role, source-use right or qualified physical label.

### December 17 Pacific — I282/T279 exact protected POST recovery reader handoff

The original owner-mode POST recovery binding now **constructs exactly one signed V0106 route reader on the protected DAY_READER role** and supplies it to the I281/T278 direct POST_RECOVER runtime adapter. It will not accept a supplied arbitrary reader callback, an archive with accessor keys, mismatched day-reader login, or alternative paid/post-settlement roles. The signed-route compiler retains the original indexed custody/readback/cursor and immutable dispatch expiry; SOURCE_READ remains a distinct restricted original-recovery clock/ledger actor. This closes a clean-branch implementation handoff, not actual main workflow adoption, production commissioning, qualified physical gate-out, a training dataset or paid GO. Tests use offline synthetic signatures and an intentionally denied role checkout.


### I283/T280 — P7-0 independent retained catalog execution

`server/collection/packet.mjs` starts selected FRAGMENT_READER and BUNDLE_READER readbacks together under the existing protected scientific step, preserving partial custody, independent actors, the original bounded DB clocks and final shared admission. `tests/research-qa.test.mjs` exercises blocked PRE, independent peer survival, clock order and skew. Candidate only; protected main owner invocation and scientific acceptance remain open.


### I284/T281 — protected POST custody recovery

`server/collection/production.mjs` now forwards the existing protected owner admission and abort signal from POST_RECOVER and POST_ACQUIRE's no-replay fallback through the shared reservation/original/HTTP-receipt readback. `tests/production.test.mjs` exercises revocation and cancellation after reservation proof without further custody access. Candidate; actual main-based owner commissioning and source-backed qualified labels remain open.


### I285/T282 — deadline-ordered protected POST recovery

`server/collection/production.mjs` prioritizes authenticated due routes within the selected bounded page by signed custody deadline and preserves pending/unverified readback counts for untouched due routes after STOP. `tests/production.test.mjs` exercises ordering and cancellation. No new scheduler, paid request, role, source authority or commissioning claim.


### I286/T283 — live protected scientific owner admission

`scripts/uv022-one-wake-runtime.mjs` binds the original owner's live admission and pinned environment to the existing role-local commissioning boundary for PRE proof/attestation, POST issuer/publisher and retained research steps. `tests/scientific-role-runtime.test.mjs` exercises refusal, outage, pin drift and cancellation. Existing main owner receipt formats still require reviewed integration; no production commissioning or scientific acceptance claimed.


### I287/T284 — isolate detached POST groups and reconcile physical outcome contradictions

`server/collection/packet.mjs` quarantines repeated expected POST groups without discarding unrelated retained PRE peers; foreign route scope still holds. `server/collection/post.mjs` suppresses physical delay candidates on cancellation/operated cross-horizon contradiction, keeping missing comparators optional. T284 exercises both existing paths. Independent actual physical evidence and owner adoption remain open.


### I288/T285 — shared PRE optional receipt projection and live admission continuity

The existing PRE proof issuer, writer and independent attestation reuse one bounded receipt projection in `server/collection/receipt.mjs`. Recheck owner admission after optional I/O before SOURCE read and before signing after SOURCE read. T285 exercises shared projection and actual disposable PG16 read with revocation. Exact prepared fragment and signed field constraints unchanged; source-backed parity and production adoption remain open.


### I289/T286 — signed POST settlement deadline and selected-member accounting

`server/collection/signed-day.mjs` prioritizes existing selected route groups by authenticated custody/association expiry and reconciles selected members on every issuer return. T286 adds actual disposable PostgreSQL archive-presence failure and owner-revocation readback tests. Protected main adoption and independently attested physical labels remain open.


### I290/T287 — signed scientific publication accounting

`server/collection/review-wake.mjs` distinguishes unresolved issuer selections and unstarted signed publications from attempted unknown writes and rejected artifacts. Existing runtime and worker reporting preserve those counts, and held issuers cannot authorize publication. T287 tests cancellation, held handoff, duplicate accounting and independent settlement. Protected main adoption and scientific acceptance remain open.


### I291/T288 — exact PRE attestation archive presence

Existing detached PRE attestation read and sweep distinguish a verified prior attestation from absent or unresolved archive evidence, reconcile all selected members, and renew admission before signing. T288 adds real disposable PostgreSQL presence and pending PRE tests. Live commissioning, source-backed parity and main adoption remain open.


### December 17 Pacific — F042/F048 I292/T289 native signed POST settlement integration (S014/S039)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / PROTECTED_OWNER_ADOPTION_OPEN / SCIENTIFIC_ACCEPTANCE_OPEN.** Exact pinned complete-main staging connects the existing native signed POST consumer to the already implemented restricted V0116 shared Packet B transaction, after existing independent review, fresh scoped group read, exact candidate validation and review digest checks. The signed review's actual validUntilUtc is passed as the write deadline (not a new signature or research expiry extension). Existing restricted production writer/reader identities remain exact. The shared engine independently reconciles exact prior/unknown-commit bytes, with no second INSERT. T289 tests expired signed authority with absent versus existing exact bytes; complete-main CI builds the actual two-file additive connection. No production change, new workflow, role, provider, data acceptance or physical label claim.


### December 17 Pacific — F026/F042/F048 I293/T290 legacy signed archive publication integration (S014/S039)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / PROTECTED_OWNER_ADOPTION_OPEN.** Exact main staging connects the existing single POST/PRE and batched PRE signed-wire archive publishers to one independent-readback completion path in review-wake. The original signed formats, transaction, separate reader role, exact stored bytes, rights, expiry and recovery fence remain authoritative. A recognized unknown COMMIT triggers one independently verified exact wire readback; absent/conflicting/expired evidence retains the original hold, never another INSERT. A recovered readback explicitly reports commitAcknowledged=false. T290 covers normal, lost-ACK, conflict, missing, pre-write refusal and partial batch paths. This is not a detached issuer format migration, live role commissioning or scientific acceptance.


### December 17 Pacific — F026/F048 I294/T291 shared Stage14 as-of feature selection (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / REAL_SOURCE_PARITY_OPEN.** Clean PRE now rejects invalid optional feature value domains before field proof and Packet A/B write. Exact complete-main staging shares the deterministic latest-eligible/tie selector and value-domain function with the original native Stage14 and independent issuer paths, preserving their own signed scope, missingness, native 48h turnaround ceiling and original context checks. T291 compares all 16 frozen values, timestamps, source versions and existing signed digest algorithms across T24/T6/T90 on a normalized member and synthetic reviewed receipt fixture. No actual provider evidence, independent rights, actual original readback, new authority or accepted data inferred from fixture parity.


### December 17 Pacific — F026/F048 I295/T292 independently reviewed ADS-B original-to-PRE handoff (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / LIVE_SOURCE_COMMISSIONING_OPEN.** The existing reviewed ADS-B PRE reader now accepts exact independently authenticated raw V2 original bytes and derives the temporary position internally using the already implemented compiler. Separate reviewed request, same physical legs, ODbL scope, original bytes/hash, coordinates and custody/availability clocks remain necessary; legacy signed position receipts remain compatible. T292 adds original-byte negative cases and the existing disposable PG16 restricted writer/reader acquisition-to-PRE test now uses a nonempty original, both ADS-B features, expiry and no replay. No physical gate-out label, new production storage, provider authority, live commissioning or scientific acceptance. Exact issue-time age must still match the actual signed PRE clock; no retrospective age rebasing.


### December 17 Pacific — F026/F048 I296/T293 existing bitemporal historical readback (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / LIVE_SOURCE_COMMISSIONING_OPEN.** Existing PRE history reader can independently reconcile reviewed route/airport aggregates against the actual original bitemporal store via an explicitly supplied restricted executor. Exact entity, field, value, observation/availability/validity clocks and original payload digest are compared; missing/conflicting/unavailable aggregates are omitted with bounded diagnostics while other verified aggregates and separately reviewed physical tail evidence remain independent. Exact main staging exports the existing read-only store lookup connection, no new SQL, production grant or default application pool. T293 tests native SQL arguments, exact receipt handoff, corruption, outage and independent peers. Separate support-count/rights/physical-tail authority and live commissioning remain open.


### December 17 Pacific — F026/F027/F042 I297/T294 protected standalone PRE supplemental proof (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / LIVE_COMMISSIONING_OPEN.** The existing protected issuer now authenticates the independent lane wire before optional reads and requests only signed field names. When the existing independently reviewed supplemental reader is configured, stable exact signed optional fields can enter standalone T6 prepared fragments, with actual writer and detached reconstruction checking the same immutable digest. Unconfigured paths remain base-only. Position age remains excluded from standalone prepared proofs because its value changes with actual issue time; no clock rebasing. Loss of a signed prepared field after issuance holds that exact member rather than rewriting the packet; independent members continue. T294 tests genuine signature issuance, writer selection, detached readback, drift, unsigned fields and authority refusal before source access. No new authority, production role or scientific acceptance.


### December 17 Pacific — F026/F048 I298/T295 signed-scope dual-station NOAA PRE handoff (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / LIVE_SOURCE_COMMISSIONING_OPEN.** Existing reviewed weather reader now accepts a separately authenticated destination TAF original alongside origin TAF and METAR, routes only selected fields, and isolates station failures within the bounded NOAA source-family diagnostic. Existing disposable PostgreSQL reader pins weather horizon and cutoff and returns exact station scope. T295 extends the disposable acquisition/readback/expiry fixture to four weather features plus two ADS-B features in one manifest/rights/horizon, with distinct single-station originals and no PRE provider calls. No new source, worker, scheduler, database grant or authority; actual live owner connection and scientific acceptance remain open.


### December 17 Pacific — F029/F042 I299/T296 physical gate-out candidate-to-continuous-target handoff (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / PHYSICAL_SOURCE_AUTHORITY_OPEN.** Connect existing physical milestone assessor to original Phase7 continuous target builder through an exact temporary PRE-to-release mapping, explicit source and outcome expiry, signed-scope candidate clocks and separately authenticated owner evidence. No conditional schedule or runway proxy can supply an observed physical target; nonobserved states do not carry raw actual fields. Existing packet censoring and T6 denominator remain immutable. T296 exercises real native builder with synthetic independently reviewed evidence, negative signed delay, expiry, mismatched mapping and proxy refusal. No live physical outcome certified, no new schema/table/role, no scientific release or training authorization. Actual source/rights/owner commissioning remains open.


### December 17 Pacific — F026/F048 I298/T295 supplemental custody clock precision repair (S005/S014)

**ENGINEERING_REPAIR_CANDIDATE / EXACT_HEAD_CI_PENDING.** Run 50203326368 failed the destination TAF original verification in PG16 while Node and complete-main passed. The disposable SQL compared a millisecond JavaScript fetch time directly to a microsecond PostgreSQL claim, potentially rejecting a valid same-millisecond fetch. Normalize only the claim comparison to transport precision; keep the exact stored database claim, future-time rejection, independent durable readback, expiry, role separation and no-replay fence. T295 adds same-millisecond acceptance, previous-millisecond, future and null rejection under the actual restricted fixture role. Historical failure attribution remains provisional pending exact-head PG16. No production SQL, rights or paid GO changed.


### December 17 Pacific — F029/F042 I300/T297 independent physical target disposition (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / PHYSICAL_SOURCE_AUTHORITY_OPEN.** I299 connected the reviewed physical assessor to the original continuous builder but inherited conditional Packet B censoring. A valid conditional outcome does not imply a physical event; an absent conditional label does not disqualify independently reviewed physical truth. I300 derives the physical disposition from authenticated same-leg milestone evidence, retains the original exact Packet B hash and T6 denominator, and keeps the native strict target-specific API unchanged. T297 checks physical missing with conditional observed, physical observed with conditional missing, pending physical evidence, expiry and legacy strict binding. No new worker, provider, database, role, scientific approval or dataset release; protected live source commissioning remains open.


### December 17 Pacific — F010/F026/F029/F042 I301/T298 joint retained P7-1 candidate denominator (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / ACTUAL_DATASET_ACCEPTANCE_OPEN.** Extend the existing protected P7-1 conditional candidate path with optional exact joint retained PRE and conditional-bundle readback using the already existing restricted reader actors and P7-0 inventory implementation. Preserve selected unlabeled T6 rows in the denominator, not as supervised training targets. Bind selected PRE pins and selected coverage in the private immutable candidate manifest, without revealing held-out labels or features. Reject incomplete joint readback, mismatched role scope and inconsistent counts. T298 covers exact joint readback, unlabeled PRE, deterministic manifest, missing selection and owner result validation. This is selected inventory only, not prospective population completeness, physical truth, actual 16-feature parity, scientific acceptance or release. No new provider, scheduler, database or role.


### December 17 Pacific — F026/F029/F042 I302/T299 joint reader preflight and native FIDS domain parity (S005/S014)

**ENGINEERING_REPAIR_CANDIDATE / EXACT_HEAD_CI_PENDING.** I301 run 50213386600 failed regression and complete-main on the same protected joint candidate preflight test: missing independent reader login was checked after selecting a bundle pool. Validate explicit joint identity before selecting either role; preserve bundle-only compatibility. Align clean FIDS categorical values with existing Stage14 domains, rejecting numeric/boolean aliases and malformed ICAO as missing rather than selected evidence. T299 adds malformed FIDS regression and retains existing I301 joint candidate regressions. Actual live 16-field parity, physical evidence, dataset acceptance and deployment remain open; no production, rights, new role or paid GO change.


### December 17 Pacific — F026/F029/F042 I303/T300 complete canonical operational PRE vector readback (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING / SOURCE_BACKED_SCIENTIFIC_PARITY_OPEN.** I302 exact head passed all three jobs (50213797704). I303 verifies all sixteen canonical ordered operational feature slots, exact missingness, value domains and source/as-of metadata before admission, and validates the independently read committed snapshot's complete vector rather than trusting matching hashes alone. Reports counts, not provider values, and checks actual creation/readback against cutoff and custody expiry. T300 rejects self-consistent truncated/duplicate/incorrect vectors and extends the disposable real PostgreSQL source-to-snapshot contract. This does not certify real collection coverage, rights or preserved exact separate lanes; no new source reads, storage, role, scheduler or paid operation.


### December 17 Pacific — F026/F042/F048 I304/T301 canonical PRE vector fixture repair and immutable handoff (S005/S014)

**ENGINEERING_REPAIR_CANDIDATE / EXACT_HEAD_CI_PENDING.** I303 run 50216240606 passed disposable PG16 and failed regression and complete-main on the same two legacy claimed-PRE tests because their empty feature fixture now fails the canonical sixteen-slot preflight before reaching their transaction checks. Supply the complete genuine-missingness fixture, retaining the original transaction and no-overwrite assertions. Snapshot exact own-data feature slots and availability dates before the first await; reject sparse/accessor-backed vectors, late evidence and incorrect FIDS original binding before transaction work. T301 exercises those preflight refusals. Actual source-backed parity, independent physical source commissioning, P7-1 dataset acceptance and production commissioning remain open. No production, source rights, new role, schema, scheduler or paid operation.


### December 17 Pacific — F026/F042/F048 I305/T302 shared canonical PRE queue preflight (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** Preserve concurrent I304/T301 fixture repair and immutable selected material. Extract its existing exact canonical vector validator and invoke it during read-only PRE material preflight, before irreversible WRITE_STARTED, then again in the actual writer at issue. This avoids avoidable uncertain-write classifications on malformed feature vectors; genuine missing slots remain valid. T302 tests the same preflight's full canonical vector, copied value and availability date, duplicate slots, missingness provenance and late observations. Actual live source parity, physical evidence commissioning, dataset acceptance and production commissioning remain open. No additional storage, provider, role, scheduler or paid GO.


### December 17 Pacific — F029/F042/F048 I306/T303 exact physical evidence handoff and operating-leg uniqueness (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** I304 and I305 passed exact-head CI (50217267706 and 50217452871). The existing native continuous gate-out candidate handoff now snapshots the exact own-data reviewed envelope, mapping, schedule and outcome before independent authentication; refuses accessors, hidden metadata and nonfinite numeric aliases; and prevents one operating leg from appearing under multiple T6 release rows within a selected packet. T303 tests malformed reviewed evidence before authentication and duplicate operating-leg denial. Preserve independent authentication, temporary mapping expiry, existing native strict API, original immutable Packet B bytes, and no source-shaped durable output. No new provider, storage, role, workflow or paid authority. Real independently reviewed physical source and owner commissioning remain open, as do source-backed field parity and P7-1 acceptance.


### December 17 Pacific — F029/F042/F048 I307/T304 protected P7-1 private candidate reconciliation (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** I306 exact head passed (50223033741). Protected P7-1 now reconciles the private development and sealed review manifest with the exact selected retained bundle hashes, approvals, per-split row identities, frozen feature values, conditional labels, selected PRE pins and joint retained T6 coverage. Recompute private digests and exact development rows from the existing owner-selected inputs, not public counts alone; held-out rows are represented by pins only in the returned candidate. T304 uses canonical synthetic bundles and tests rehashed altered content, missing development, held-out payload injection and changed approval pins. No new read, release, role, provider, workflow, model training or paid GO. Actual independently eligible dataset acceptance, source-backed parity, physical source authentication and production commissioning remain open.


### December 17 Pacific — I302/T299 follow-up: carrier reference parity in clean PRE selector

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** The clean PRE FIDS selector now applies the same frozen uppercase two-to-three-character operating-carrier domain as the canonical Packet B reference policy. A malformed or lower-case carrier becomes locally missing, without blocking otherwise admitted FIDS PRE, manufacturing identifiers, granting long-term source rights, or changing no-replay, cutoff, expiry, or role rules. T299 adds positive and negative no-provider cases. Full source-backed sixteen-feature parity and protected commissioning remain separate OPEN work.


### December 17 Pacific — F026/F029 I308/T305 combined source-shaped sixteen-feature PRE contract (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** I307 and the I302 carrier follow-up passed (50224016901 and 50225326952). Connect one common canonical selected-value domain to PRE selection, writer and independent readback, including the frozen carrier reference policy. T305 exercises the actual FIDS entity parser, NOAA METAR/TAF byte readers, ADS-B v2 position candidate and independently reviewed receipt, historical aggregate/turnaround reader, existing combined supplemental callback, canonical selector, selected-value digests and writer preflight using synthetic source-shaped originals. Test all sixteen observed values and independent ADS-B missingness without provider I/O. This is an integrated fixture, not a real source, production role, rights or dataset acceptance certification. Physical source commissioning, real source-backed parity and independent P7-1 acceptance remain OPEN. No new source request, table, role, workflow or paid GO.


### December 17 Pacific — F026/F042/F048 I309/T306 exact horizon fixture repair and operational vector coverage (S005/S014)

**ENGINEERING_REPAIR_CANDIDATE / EXACT_HEAD_CI_PENDING.** I308 run 50226592011 passed disposable PG16; regression and complete-main failed the same combined source fixture because METAR, TAF and ADS-B reviewed receipts omitted the exact claim horizon and cutoff, correctly holding six optional observations. Bind all four fixture receipts to their exact horizon and cutoff and exercise ADS-B direct original bytes plus actual wrong-horizon peer isolation without relaxing source checks. Carry independently read-back sixteen-slot counts through existing PRE success/partial-witness receipts, bounded tick/page aggregates and redacted runtime summary; distinguish observed, missing and unreported coverage without equating it to rights or scientific acceptance. T306 tests invalid coverage arithmetic and known PRE with unreported telemetry. No additional database queries, roles, source, workers, workflows or paid GO. Actual source-backed parity, physical source commissioning, P7-1 eligibility and production commissioning remain open.


### December 17 Pacific — I310/T307 PRE bounded claim fixture + per-horizon scientific feature coverage (F026/F048, S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** Latest I309 exact-head run 50228281979 passed PostgreSQL but both regression and complete-main offline failed the same new T306 test. Cause: it supplied three claims despite the established V0092 two-lease per-page upper bound and supplied an empty signed roster; no eligible claim was executed. T307 replaces that invalid test with two exact pinned synthetic signed packets and two unique leases, then verifies truthful observed, missing and unreported 16-feature coverage by independent T−6/T−90 horizons. The original per-page bound remains two; this is NOT an increase in paid request, lease or worker concurrency. Existing independently read-back snapshot slot totals are aggregated per horizon across the existing bounded wake pages and emitted through the current redacted operator reporting only when each horizon and total reconcile; malformed nested telemetry remains omitted without modifying scientific PRE success, rights or STOP. No new source read, DB query, roles, workflow, provider, label, data release or commission. Actual source-backed scientific parity and protected P7 acceptance remain OPEN.


### December 18 Pacific — F026/F042/F048 I311/T308 real snapshot source-family readback and bounded operational reporting (S005/S014)

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** I310/T307 exact-head CI 50229126526 passed all three jobs. Add canonical source-family slot denominators (FIDS 6, NOAA METAR 2, NOAA TAF 2, ADS-B 2, reviewed historical 4). Reuse existing independent committed `clean.flight_snapshots.features_json` plus exact missingness readback, classify each canonical slot and propagate family observed/missing counts through the already admitted PRE queue. Aggregate only verified, exact 16-slot readbacks; malformed or absent family-count receipts are explicitly unreported. Redacted operator summaries must independently verify five-family denominators, total observed/missing arithmetic, and suppress hidden/accessor-backed/mismatched values. T308 tests combined independent-horizon successful reads and forged/hidden public telemetry; disposable PostgreSQL source->PRE->readback asserts FIDS observed and all four unavailable optional families missing. This is scientifically useful *coverage diagnostics*, NOT independent original-source rights, full source-backed parity, provider verification, target label qualification, deployment or dataset acceptance. No new DB query, tables, grants, provider, workflow, paid GO, or label fabrication.


### December 18 Pacific — F029/F042 I312/T309 cohort frozen native-T qualification

**ENGINEERING_CANDIDATE / EXACT_HEAD_CI_PENDING.** The existing Amendment E `server/collection/post.mjs` cohort reconciliation now compares the immutable selected original native T across every separately reviewed present horizon before surfacing any numerical physical gate-out candidate. A pending retimed T−90 peer previously escaped comparison because it had no numerical physical outcome; the new T309 regression covers that mismatch, matching retimed peers and lawful standalone T−6. An absent peer never vetoes legitimate T−6. This code does not certify actual physical gate-out, grant new source rights, produce accepted Phase 7B labels, activate protection/paid collection or change main. Canonical F029/F042/W114/H114/I312/T309/S014 and manifest pins are updated together.


### December 18 Pacific — I312/T309 regression repair: preserve original specific physical-conflict precedence

Exact-head #50267602708 failed original I266/T263 in the ordinary regression job: a simultaneously mismatched original scheduled gate-out and native T was classified with the newly added native-T status instead of the existing more-specific schedule conflict. The repaired existing Amendment E assessor retains the prior priority of physical event, operation and matched schedule contradictions while still withholding numeric candidates whenever any independently well-formed present horizon has a different native T; pending peers with no outcome expose the new status. Existing and new tests assert both cases. No change to source rights, model labels, live roles, scheduler, paid GET or production. Exact repaired-head CI pending.


### December 18 Pacific — I312/T309 second exact-head regression: unqualified optional POST proxy remains independent

The first precedence repair passed its new T309 test, but run #50267840385 found the original I266/T263 wheels-off-only comparator must not veto a lawful independently qualified T−6 gate-out candidate. In `server/collection/post.mjs` a changed original native T now quarantines numerical cross-horizon candidates only among present, physically meaningful matched/pending/censored/cancelled gate-out scopes; separately reviewed wheels-off/ADS-B proxies never assert gate-out and cannot override valid T−6. Updated positive and adverse T309 cases preserve this distinction, the original schedule-conflict diagnosis and standalone T−6. Governance F029/F042/W114/H114/S014 uses original registers/manifest; not scientific acceptance, production adoption or paid GO. Exact repaired-head verification pending.


### December 18 Pacific — F026/F042 I313/T310: durable per-field as-of source commitments on the original PRE path

**ENGINEERING_CANDIDATE / EXACT-HEAD CI PENDING.** The Stage14 `server/collection/packet.mjs` writer now atomically stores per-field selected-source family, SHA-256 of its source version, exact observed availability UTC and the preexisting canonical selected-value commitment inside the temporary `clean.flight_snapshots.provenance_json`. A genuinely missing field retains null provenance. The original same-transaction Packet B fragment writer is unchanged and its separately reviewed derived-only long-term rights remain distinct. The existing independent snapshot readback now verifies the exact committed provenance JSONB digest and rejects an observed field with foreign/future/mismatched provenance even when a caller constructs a matching receipt digest. Positive/negative tests cover drift, changed family, as-of and missingness, plus authentic disposable PG16 postcommit readback. No new table, actor, scheduler or provider access. **Source rights, authentic physical original links, temporary snapshot expiry, independently accepted 16-field parity and P7 eligibility are not proved by this engineering test.** Follow F026/F042/W115/H115/I313/T310/S014 and original governance precedence.


### December 18 Pacific — F048/C009 protected Phase 6B wake admission and independent PRE preflight

**ENGINEERING_CANDIDATE / HOSTED CI PENDING.** The existing bounded protected PRE/POST owner pins its actual GitHub run identity and role credential environment before asynchronous owner admission; refuses drift and rechecks exact executable HEAD before opening any restricted pool. Lazy role construction receives only the approved immutable credential projection. The existing read-only operator preflight now reports T24/T6/T90 configuration independently and includes the separately required T24 witness alias in missing-role diagnostics. These changes do not add any role, source request, worker, scheduler, policy or Phase 7B prerequisite. The added no-provider regression exercises credential/run-ID drift for PRE and POST owners. Actual role commissioning and protected adoption remain separate.


### December 18 Pacific — F026/F048/C009 exact protected reviewer and enrollment admission, configured-plan preflight

**ENGINEERING CANDIDATE / exact CI pending.** The existing PRE proof/Packet B publisher and detached POST reviewer owner now bind the exact GitHub run identity and own-data role input before async admission; changes in the selected callback or run identity are held before role access. PREPARE rechecks the existing host STOP and the pinned reviewed role plan, calendar, credentials and run after catalog commissioning. The operator's fresh-clone receipt at f4200f06d6bb21fbd55d9c14fc7b833264c0dbda passed governance (130 pins, 48 link pages, 45 restored originals) but had no reviewed plan path or digest. The read-only --preflight-configured-plan mode can use the existing protected base64/digest pair or existing reviewed file/digest pair, refusing inconsistent, absent or stale configuration without opening a pool. No invented role plan, permission, scheduler, provider request, live change or Phase 7B prerequisite. See [checkpoint](checkpoints-progress/2026-12-18_PHASE6B_COMMISSIONING.md).


### December 18 Pacific — C009/S019 existing restricted role connector lifecycle and original native regressions

Engineering candidate; successor CI pending. Prior exact e341f51e2a46641a2cba2d6bdf81aa3f369f14ef passed all four hosted jobs (50442262701) and the owner independently passed 50/50 focused cases in Replit. Shared restricted role catalog checks now coalesce only the same in-flight alias; immutable admitted credential projection and closed-port fences prevent late reopening or credential substitution across independent SOURCE, PREPARE, PRE, POST and retention lanes. No new database grants, queues, retries or paid authority. Complete-main CI additionally exercises original native bounded Stage14 capacity and physical-target tests, not just overlay tests. See [checkpoint](checkpoints-progress/2026-12-18_PHASE6B_CONNECTORS.md). The owner confirmed neither reviewed role plan form is configured in the Replit environment; GitHub secret/variable metadata remains unverified. No production or scientific acceptance claimed.


### December 18 Pacific — Phase 6B full workstream audit and SOURCE admission continuation

See [governing-document completion and remaining-work checkpoint](checkpoints-progress/2026-12-18_PHASE6B_REMAINING_WORK.md) for the baseline workstreams, 62 failure-family census, 40 S assignments and 16 field dispositions. Previous connector batch `66304bb0f4e2b1685eec3b75ed3def5f25b15010` passed all four jobs. Candidate F003/F048/C009 captures existing protected SOURCE owner scope across asynchronous catalog and acquisition checks; does not block already-observed custody receipts. Expanded native POST test coverage. Successor CI pending; no blanket closure, paid GO or production adoption.


### December 18 Pacific — Phase 5B removal of duplicate native role-plan configuration

S004/S010/S022: owner confirmed the additional UV022 secret and variable are absent and directed reuse of existing admitted native authority. The staged SOURCE workflow now retains the original exact one-GET executor (no fallback or second executor) while keeping independent PRE step decoupling. The separately tested replacement SOURCE adapter is not automatically adopted; its extra external configuration is not a native launch prerequisite. Native PREPARE uses the existing admitted separate reader/PREPARE credential pair; the existing role checkout and exact SQL catalog/ACL checks remain mandatory, with an owner admission recheck after the catalog read. No new secrets, roles or schema. F042/S039: CI 50443206364 had 3/4 success and five original native POST fixture failures because fixture role names and retired persistence mock did not match the connected implementation. Updated the existing original tests in the exact staged overlay, preserving peer expiry, shared failure and all-live assertions; PG16 verification remains independent. See [checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SIMPLIFICATION.md). Successor CI pending.


### December 18 Pacific — native PRE capacity and PREPARE independent day progress

Exact predecessor `cac6f9b8d2ade44614ae544e0d68a8079fa36e8d` passed four hosted jobs in [50447503490](https://github.com/HKcode22/ReplitTranvr/actions/runs/50447503490). S008/S019/S024/F026: within the existing signed four-shard enrollment wake, stop revisiting an observed held or exhausted day and use the same remaining read budget for its independent day. Native Stage14 bounded microburst now continues only when a member-local preclaim proof hold coexists with two independently verified claims; the aggregate remains HOLD and all uncertain writes stop. No additional capacity permission, new workflow, new roles, provider or scheduler. Native regressions and signed roster fixture added; successor CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_PRE_CAPACITY.md).


### December 18 Pacific — native Packet B and detached POST custody SQL verification

Exact predecessor `cdf65a79b92c9426cfb47c39c50eb8e02504f073` passed all four jobs in [50448961949](https://github.com/HKcode22/ReplitTranvr/actions/runs/50448961949). C002/C003/F007/F048/S014/S039/S040: original signed proof/lane/standalone T6/POST receipt publication now keeps one copied selector/wire identity through the existing native write/readback. The actual native PostgreSQL16 restricted actor fixture is integrated into complete-main CI, reusing original V0094–V0106 and V0108 setup from the original POST workflow, against a disposable service only. Update old COMMIT-loss assertion to require exact independent readback or unresolved HOLD; preserve quarantine, one INSERT and no replay. Add native SQL fault cases for unavailable independent reader and caller wire mutation. Existing real DB tests remain intact. No live database or provider changes. Candidate CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_CUSTODY.md).


### December 18 Pacific — original Stage14 lane probe and authentic native custody verified

Exact predecessor `aaeb89029a8580903ea2d80a336e2537c2aac2fa` passed four jobs in [50449832393](https://github.com/HKcode22/ReplitTranvr/actions/runs/50449832393), including real native signed-custody COMMIT-loss and V0108 due-only receipt/fence ordering. C+D/S008/S019/S024: extend the original 32-flight Stage14 source-bound PostgreSQL fixture using its remaining 31 distinct synthetic flight identities, with simultaneous 1/2/4/8/16 writer waves and real V0087/V0088 queue/Stage14/Packet B readback. No additional CI service/job, queue, role or production lane permission. Record confirmed rollback separately from successful PRE, no replay, sample commit+readback percentiles and actual cutoff margin; assert exact durable snapshot and Packet B link counts. This is a small single-wave smoke probe, not the full C+D 50–500 flight workload matrix or actual deployed capacity. Existing fixture uses owner-side queue claim/ACK and restricted writer/readback. Successor CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_STAGE14_LANES.md).


### December 18 Pacific — S039 native POST day-index acknowledgement recovery

Original native POST publication already reads the exact retained PRE anchor, preserves an immutable signed request, recovers an orphan and appends the signed day index. Connect its final index COMMIT acknowledgement loss to the existing independent exact index and packet readback, without a second INSERT or continued publisher use. Preserve original UNKNOWN on missing/drifting readback; return explicit indexCommitAcknowledged=false only when the exact signed revision and binding independently verify. Extend original real PostgreSQL orphan fixture with actual lost COMMIT ACK, one index INSERT, zero packet reinserts, and repeat no-replay assertions. Complete-main runs the existing original POST SQL fixture using its already available disposable service after Stage14. Candidate CI pending; no paid request, live role, new worker or new config. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_POST_INDEX.md).


### December 18 Pacific — original-constrained PRE worker capacity (S008/S019/C+D)

Original full-main real PG16 Stage14 run [50451944260](https://github.com/HKcode22/ReplitTranvr/actions/runs/50451944260) passed all four jobs, but one synthetic FIDS original and 31 parallel attempted members produced 7 verified and 24 confirmed PostgreSQL 40001 aborts. The reusable UV022 PRE worker now schedules at most one member per authenticated opportunityId within a bounded wave while permitting different source opportunities to run concurrently, with no new queue, authorization, scheduler, DDL, write retry or changed cutoff. Previously selected same-original members remain within the same wake; unknown outcomes remain flight-local. This is an in-process mitigation, **not** cross-GitHub source coordination, original-main production adoption or live safe lane approval. New exact-head CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_AWARE_PRE.md).


### December 18 Pacific — original main Stage14 same-source sequential comparison

The exact-disposable native Stage14 31-attempt high-contention experiment identified 24 PostgreSQL 40001 known rollbacks. Extend the **same** original 63-flight synthetic FIDS source fixture and V0087/V0088/Packet B test to add 31 NEW operating-flight identities under a bounded single-origin admission wave, comparing true committed PRE + Queue ACK + independently verified Packet B against the existing direct 1/2/4/8/16-lane baseline. One attempted original is never replayed. The existing original Stage14 function, cutoff and SQL remain unchanged. The new candidate tests whether source-aware scheduling reduces this particular contention; no inference of cross-GitHub or real-data yield. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_AWARE_PRE.md). CI pending.


### December 18 Pacific — source-aware PRE and all-workstream Phase 6B execution board

S008/S019/S022 findings and the precise synthetic 31-flight/7-verified/24-confirmed-40001 baseline are recorded append-only in the canonical simplification register, with the matching `CURRENT_GOVERNANCE/MANIFEST.json` blob pin. The existing UV022 worker uses bounded same-original PRE waves rather than spending 16 workers simultaneously against one FIDS source. Another 31 independently registered members in the original Stage14 disposable PostgreSQL source fixture compare same-source sequencing with concurrent waves without a database or provider redesign. The [26-workstream execution board](checkpoints-progress/2026-12-18_PHASE6B_EXECUTION_BOARD.md) cross-references original [remaining-work audit](checkpoints-progress/2026-12-18_PHASE6B_REMAINING_WORK.md), current Phase 5B/6B, C+D, E and Packet A/B; the original audit remains the authoritative audit, not a competing governing source. Native code adoption and live scientific proof remain open.


### December 18 Pacific — original-source coordinator connected to native signed PRE shards

The existing complete-main four-shard scheduled PRE owner launches independent signed shard workers in parallel. This can still collide on one bound original even after the UV022 standalone PRE worker was fixed. The staged original-main `--connect-scheduled-pre` overlay now reuses one tiny `server/collection/original-lanes.mjs` in-process barrier around each original V0092 claim/Stage14 tick, keyed only to the authenticated signed SOURCE population ID and manifest. Independent origins proceed concurrently; shared original shards serialize **after DB-clock lookahead**, without holding reader sessions or changing the admission, signature, queue, lease, cutoff or no-replay semantics. No new operational configuration or permission. Three Node regressions prove source overlap, disjoint-source progress, no replay and refusal of inconsistent source identities. The original SQL Stage14 fixture measured 31/31 verified under bounded same-source sequencing versus 6/31 in simultaneous waves on [50452687918](https://github.com/HKcode22/ReplitTranvr/actions/runs/50452687918); fixture finding, not production yield. Cross-job collision and real provider data remain ENG_OPEN. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_ORIGINAL_WAVES.md).


### December 18 Pacific — original-aware native PRE concurrency preserves independent source progress

The source-aware coordinator originally reserved every source in a multi-source signed shard *before* its first shared original became free, potentially holding an unrelated source without any actual Stage14 transaction. It now acquires the same immutable source keys in canonical order, one at a time, and releases in reverse order after its existing original PRE tick. An independently eligible disjoint source can progress while a multi-source shard awaits an earlier busy original. Still no extra SQL, worker, provider call, schema, role, scheduler, retry or changed cutoff. Added a negative fairness regression proving the important nonblocking case. CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_ORIGINAL_WAVES.md).


### December 18 Pacific — repair exact native PRE overlay order

[CI #50453504531](https://github.com/HKcode22/ReplitTranvr/actions/runs/50453504531) exposed `EXACT_NATIVE_PRE_BURST_DRIFT`: the existing `--connect-scheduled-pre` patch had already added the independent proof importer before the new C+D per-source importer tried to match the original untouched import. Fix the match against the already-patched import in the same exact overlay, rather than changing baseline SHAs, disabling checks or adding configuration. All other original patches remain unchanged; new exact-head CI pending.


### December 18 Pacific — exact original-main native PRE overlay fixed after CI drift

Hosted complete-main CI runs [50453504531](https://github.com/HKcode22/ReplitTranvr/actions/runs/50453504531) and [50453577142](https://github.com/HKcode22/ReplitTranvr/actions/runs/50453577142) revealed a second exact-string overlay mismatch after the importer correction: the native Stage14 tick call has six leading spaces and its owner argument seven, not seven and eight. Reconciled the two exact native source anchors without changing original main hashes or weakening the patch guard. Replayed the entire current `UV022_CONNECT_SCHEDULED_PRE` JavaScript patch in a disposable in-memory fixture against the four actual SHA-pinned original files; the overlay now applies completely and imports the typed source coordinator. Next hosted exact-head CI still required for TypeScript/runtime.


### December 18 Pacific — refuse cross-shard original SHA drift before PRE claim

An immutable source population GUID cannot name two different original FIDS response hashes in separately authenticated native PRE shards. Extend the same bounded in-process source coordinator to pin the exact source hash for each original across the already-selected four shards, refusing inconsistent later shards **before** entering any V0087 claim/WRITE_STARTED transaction. Source pins are in-process (at most 384 authenticated signed entries), not another database, durable ledger, role, scheduler or rights certificate. Added negative regression and preserved peer independence and no-replay. Exact-head CI pending.


### December 18 Pacific — independently operating native T−24 source-aware Stage14/witness coordination

Native T24 already has a genuine signed independent V0092/Stage14→separate V0081 witness operator with up to four parallel authenticated packets. It previously ran simultaneous members from one FIDS original, an unprotected same-source contention pattern identified by real Stage14 PostgreSQL fixture tests. Connect the existing source-aware coordinator to the native T24 worker **after** its own read-only DB-clock wait and fresh authenticated registry read and **before** the original V0092 claim/Stage14 + V0081 witness mutation. Share no T24/T6 admission: T6 independence and T24 witness semantics remain unchanged. Retain exact T24 success/unknown/custody status and reviewed STOP. Add original-main T24 4-lane unit tests for different/same original and contradictory source hash, run in complete-main offline. No new workflow/cron, physical request, queue, role, SQL or owner secret. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_T24_WAVES.md). Current exact CI pending.


### December 18 Pacific — native T24 source-wave negative test regex repair

[Exact CI #50454446444](https://github.com/HKcode22/ReplitTranvr/actions/runs/50454446444), complete-main job 155679764283, reached original application successful typecheck/build and failed the new test at JavaScript parse time: a literal regex embedded inside an injected backtick template lost escape backslashes. Replace this brittle regex assertion with a literal source-string presence check. The native executable and preserved original test cases remain unchanged; Stage14, V0081, roles and no paid GET unaffected. New CI pending.


### December 18 Pacific — native T24 same-source head-of-line fairness

The original signed four-lane T24 worker can select four independent flight packets from a single FIDS original before a fifth independently eligible source. The in-process barrier correctly serializes the first source, but its other waiting tasks occupy all four worker slots. Reuse the signed source GUID+response SHA to stable-round-robin **only already selected** T24 packets across source originals before entering the existing bounded worker. Never change per-source order, signed bytes, exact original cutoff, V0092 queue, Stage14, V0081 witness, rights, STOP, paid calls or scientific denominator. Contradictory response hashes refuse before dispatch. No additional scheduler or database. Candidate exact-head CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_T24_WAVES.md).


### December 18 Pacific — native T24 earliest-cutoff priority preserved

Amendment E/S024 requires the already signed T24 due-selection priority. The native T24 reader sorts by earliest cutoff, but the initial source round-robin could move a later-cutoff flight ahead of an earlier one. Refined it to interleave source originals **only within equal-cutoff buckets**, and reject malformed/unordered cutoffs before writing. Added clean/native regression cases for equal-cutoff fairness, later-cutoff noninversion and contradictory source hashes. No new scheduler, role, queue, request or timing allowance. Exact-head CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_T24_WAVES.md).


### December 18 Pacific — canonical timing-safety evidence synchronized

Native signed T24 source-aware dispatch retains original earliest-cutoff priority; only equal-deadline packets may be interleaved for separate-source fairness. The finding, targeted repair, negative tests and exact-head CI status are recorded in the canonical S register with matching `CURRENT_GOVERNANCE/MANIFEST.json` Git blob SHA. This is not scientific/production acceptance. [Execution board](checkpoints-progress/2026-12-18_PHASE6B_EXECUTION_BOARD.md).


### December 18 Pacific — standalone PRE preserves original due-priority ordering

A separately noticed scientific scheduling flaw in the UV022 standalone PRE worker: its initial source-aware fair-wave algorithm could skip earlier selected flights from one SOURCE original to start later selected flights from other originals. That risks inverting the signed due/cutoff priority even though its PostgreSQL contention mitigation was successful. Fixed `server/collection/worker.mjs` to take each next bounded page **in original due-selection order** and serialize same-original members *within that page* by a small in-process promise chain. Different originals already in that page still execute concurrently; PRE unknown results remain task-local and are never replayed, POST behavior unchanged. No new scheduler, locks, SQL, database, credentials or paid calls. Tests now assert true source exclusion and no due-order bypass. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_AWARE_PRE.md). Hosted CI pending.


### December 18 Pacific — Stage14 source identity cannot drift across an asynchronous source-wave wait

C+D's four native signed-shard coordinator validates a frozen source before waiting on an occupied original, but the original permit object is still a JavaScript reference during the asynchronous wait. Added a second exact manifest+population+original-SHA check **immediately before invoking the existing native writer**. Caller mutation now fails closed rather than silently retargeting Stage14, while independent authentic original identities remain runnable. Added a targeted negative async race test. Reuses the same in-process barrier and signed source scope: no new role, scheduler, table, request or replay. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_ORIGINAL_WAVES.md). Exact-head CI pending.


### December 18 Pacific — immediate CI parser repair for deadline-safe PRE worker

[Run #50455468468](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455468468), Node job 155682923536, failed at `node --check tests/worker.test.mjs` because the previous test edit inserted literal backslash+n characters between two JavaScript statements. Corrected to an actual newline only; executable deadline-preserving PRE code remains unchanged. This is a test source parser fix, not runtime proof or an extra permission. Exact-head CI pending.


### December 18 Pacific — cross-GitHub physical original fencing, PG16 candidate only

The protected original V0087/V0092 queue atomically leases each **flight×horizon task**, not every flight from a shared FIDS source. The real disposable Stage14 benchmark showed 25/31 confirmed serializable 40001 aborts when different flights sharing one original were issued simultaneously. Added a **candidate**, optional, one-standard-PostgreSQL-advisory-lock per authenticated `manifestSha256+sourcePopulationQueryId` primitive to existing `server/collection/original-lanes.mjs`. It uses an existing checked-out restricted PRE session, `pg_try_advisory_lock` before any queue claim, and destroys that session on release; busy refuses a new write instead of declaring unknown COMMIT or retrying. No DDL/provider/scheduler/role/GO. Added no-replay Node tests and a genuine two-session PostgreSQL16 cross-session lock test after the existing native application boot. It is **not wired into paid/protected native runtime yet**: acceptance, source/cutoff prioritization and correct busy deferral require review before activation. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_FENCE_CANDIDATE.md).


### December 18 Pacific — candidate cross-GitHub advisory fence Node import repair

[Run #50455704117](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455704117) Node regression job 155683656936 failed two new tests with `ReferenceError: withPgOriginalSourceFence is not defined`. The new helper was properly exported, but the appended Node tests omitted it from their import. Added its exact named import. The existing source-lock algorithm, SQL statement, role boundaries, and no-replay safeguards were **not changed**. Next CI pending; this is not a live permission or proven PG16 cross-session run.


### December 18 Pacific — source-level cross-GitHub PostgreSQL fence connected to native T−24 (candidate)

The native independent T−24 protected owner already authenticates its original, waits for actual DB-clock eligibility, rereads its signed registry and keeps the existing V0092→Stage14→distinct V0081 witness path. I extended its exact-source staging overlay to acquire the **existing PostgreSQL session advisory lock** on the reviewed source GUID before any V0092 claim, using the existing Stage28 restricted PRE login, and to release/destroy the connection after the unchanged T24 witness/custody work. A busy shared source is reported as **SKIPPED with zero attempt/claim**, not a successful PRE or a retry of ambiguous COMMIT. Other originals can proceed through their independent lanes. No new scheduler, schema, role, provider, paid GET, timing profile or rights policy. This is a *staged main candidate* only pending full real PG16 cross-session tests, original-main integration and exact protected owner adoption. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_FENCE_CANDIDATE.md).


### December 18 Pacific — exact native T24 shared-source deferrals cannot masquerade as complete PRE

Extend the same staged native T24 worker's aggregate report to include `sourceOriginalBusyBeforeClaim` when a different GitHub process owns the new candidate source advisory lock. Such a packet was selected but **did not acquire V0092, call Stage14, or observe a COMMIT**: record it under skipped preclaim scope, not as NO_DUE, unknown COMMIT or verified scientific PRE. Preserve original T24 report status/STOP and the witness/retention paths; all original selected packets remain in the task denominator. Added original-main Node regression for three busy source packets and a source-code connection assertion. This is nonpaid candidate-only reporting and does not guarantee recovery before the original cutoff. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_NATIVE_T24_WAVES.md).


### December 18 Pacific — canonical F/W/H/S/T source-race evidence synchronized

Recorded actual failed Node jobs 155682923536 (invalid escaped newline), 155683656936 (missing named test import), subsequent successful corrected Node and genuine restricted PG16 original-lease collision test [50455789620](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455789620), native T24 source fence staged before V0092, and unchanged source/physical/rights/cutoff boundaries. `CURRENT_GOVERNANCE/MANIFEST.json` now pins the updated canonical recovery, causal, simplification, release and regression registers. No live owner approval, production deployment or global scientific acceptance follows.


### December 18 Pacific — governance mirror constraint repaired

Run 50456142519 rejected `TIERS/TIER_T_REGRESSIONS.md` non-link-body change because the Tier T guide is **not** an append-only evidence register: it must match its exact preserved historical original except repaired Markdown destinations. The new scoped T scenario account remains in the canonical `TIERS/RECOVERY_REGISTER.md` and `TIERS/REPAIR_RELEASE_REGISTER.md`. Restored the original T guide bytes and restored its manifest blob pin, retaining append-only canonical evidence and independent scientific protections. No weakened integrity guard or invented closure.


### December 18 Pacific — independent OS-process source fence PG16 regression

Extended the existing source-fence original-main disposable PG16 step with `tests/original-lanes-pg16-child.mjs`, a strictly disarmed CI-only subprocess, and an isolated two-OS-process regression. Distinct Node processes independently open the **same existing** restricted PRE login/PG16 database: one holds a source lock, the other refuses before entering source-bound PRE, while a separate-source process is unaffected; release is independently observed. No new source, paid GET, role, SQL object, application scheduler or recurring worker. This supports C+D cross-process contention testing but is not proof of two actual GitHub jobs or protected operation. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_FENCE_CANDIDATE.md). Exact-head CI pending.


### December 18 Pacific — native independent T−6/T−90 protected source fence staged

The **same-source PostgreSQL16 advisory fence** previously staged for independent T24 is now connected to the original current protected T6/T90 `runP5CdGithubPreTick` in the exact main overlay, scoped to its preexisting `PHASE6_APPROVED / PRIVATE_CURRENT_SCHEDULE` authority. Unlike T24, the native T6/T90 owner selects its one actual signed source **after** a V0092 per-flight lease; the patch acquires a source lock only after this one exact claim and before `WRITE_STARTED`. A busy original returns `CLAIMED_NOT_STARTED / SOURCE_FENCE:BUSY_AFTER_CLAIM_BEFORE_WRITE` (not a verified observation, unknown COMMIT or immediate retry). Existing V0087 watchdog alone may safely return the unstarted lease to READY when its original lease expires. This does not change signed due/cutoffs, independent T6/T90 identity, existing Stage14 transaction, Packet B/readback, source rights or STOP. A strict known-busy classifier allows **unaffected independently signed other shards** to continue without re-running the busy member; an unknown commit/shared STOP still holds peers. Added negative Node classifier tests. Original-main TS and PG16 exact CI pending. [Checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_FENCE_CANDIDATE.md).


### December 18 Pacific — native T24 source busy is a scoped incomplete result

After a cross-GitHub source fence returned BUSY before V0092, the first candidate incremented `sourceOriginalBusyBeforeClaim` but still advertised `BOUNDED_CURRENT_PRIVATE_T24_COMPLETE` and exited 0. The protected overlay now returns `HOLD_CURRENT_PRIVATE_T24_SOURCE_BUSY_NO_WRITE` and exits nonzero for the missed selected opportunity; independent verified peers still complete and `held=0` honestly distinguishes prewrite from unknown COMMIT. Added native original-main regression. Candidate only; no paid provider or production change.


### December 18 Pacific — source-busy T−6/T−90 no longer starves independent same-shard observations

The native original Stage14 microburst stopped its entire shard on any `HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY`, including a **positively confirmed source fence BUSY before WRITE_STARTED** with an independently verified sibling. This unnecessarily blocked later eligible signed flights. The protected current-later PRE overlay now continues up to the *already approved* 4×2 tick bound only when `isIndependentSourceFenceBusyHold` authenticates every task result and this tick verified a peer; a zero-verified/all-busy, unknown-COMMIT, STOP, quarantine or malformed report still halts. No skipped task is reclaimed, no automatic replay, no new provider, DB, clock or approval. The native aggregate `aggregateCountsMayExcludeUnknownCommits` now subtracts both provably preflight-only and provably source-busy lanes; a known pre-WRITE_STARTED lock does not invent unknown writes. Added positive and negative original-main microburst tests. [Source-fence checkpoint](checkpoints-progress/2026-12-18_PHASE6B_SOURCE_FENCE_CANDIDATE.md). Candidate CI pending.


### December 18 Pacific — original-main TS2305 and mixed unknown-commit aggregate repaired

[Run #50457563692](https://github.com/HKcode22/ReplitTranvr/actions/runs/50457563692) complete-main job 155689446478 failed original application typecheck with TS2305 because `isIndependentSourceFenceBusyHold` was exported in ESM but missing from `server/collection/pre-queue.d.mts`. Fixed its explicit declaration and narrowed TypeScript test fixture literal types. A separate correctness fix prevents a known T6/T90 source-busy tick from **masking a later genuine unknown Stage14 COMMIT in the same shard**. The original native scheduler now tracks `unresolvedTaskHold` across every microtick and thrown execution; its unknown evidence field is no longer incorrectly computed by subtracting busy tick counts from shard-level held counts. No STOP, rights, provider, cutoff, role, scheduler or SQL change. Hosted CI pending.


### December 18 Pacific — canonical source-fence and uncertainty evidence synchronized

The canonical W/H/S and release registers now record actual T24/T6/T90 staged integration, PG16 proof boundaries, [50457563692](https://github.com/HKcode22/ReplitTranvr/actions/runs/50457563692) TS2305 failure, and current candidate compile/unknown-custody repair with matching `CURRENT_GOVERNANCE/MANIFEST.json` pins. Frozen Tier F/T/I/C guide mirrors remain unchanged; production commissioning, prospective continuity and scientific dataset/labels remain open.

## UV022 exact CI job evidence

The existing read-only CI audit checks the four primary job receipts for the exact run and HEAD. A successful workflow alone is reported as job evidence unverified. Saved API exports may include a `jobEvidence` jobs response alongside `workflow_runs`. This reporting change grants no production or scientific authority.
