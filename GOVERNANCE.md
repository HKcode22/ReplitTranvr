# UV022 governance — one entrypoint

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

Actual `server/collection/signed-day.mjs` now attaches `pagesPerWake:3` to its existing T24-witness-if-commissioned/T6/T90 PRE execution lane, rather than stopping after one rotating signed due roster page. `server/collection/pre-queue.mjs` reuses the existing SQL claim, narrow execution windows, one-use PRE writer, independent readbacks and T24-only witness to scan up to three pages and preserve safe independent successes; same-packet duplicates, unknown COMMIT/claim states and aborted pending pages cannot be counted as full scientific completion or automatically retried. `server/collection/runtime.mjs` emits only bounded per-horizon aggregate counts. `tests/pre-queue.test.mjs` and `tests/runtime.test.mjs` cover three-horizon proof-hold isolation, duplicate work, post-claim accessor refusal, cancellation and redacted reporting. This change does not relax cutoffs, create signed proof/rights, bypass the T24 witness or complete production commissioning. The isolated branch's `.github/workflows/uv022-offline.yml` now needs explicit `workflow_dispatch` at a chosen reviewed head rather than adding three queued jobs after each intermediate push; all three independent complete suites remain defined. Existing current F/W/H/S registers and MANIFEST were updated in place; historical plans were not changed.
