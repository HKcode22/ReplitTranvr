# Travnr UV022 — clean restart engineering branch

**Read first:** [One current governing-document library](CURRENT_GOVERNANCE/README.md) · [Policy and authority status](CURRENT_GOVERNANCE/DOCUMENT_STATUS_MATRIX.md) · [Contradiction and precedence rules](CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md) · [Canonical F/W/H/I/T/C/S registers](CURRENT_GOVERNANCE/TIERS/README.md).

This is the owner-directed **isolated UV022 collector rebuild**, not the deployed production repository and not a whole-tree replacement for `main`.

> **Cutover status (verified December 19, 2026 Pacific): NOT STANDALONE / NO UV021 SHUTDOWN.** The clean branch has only two offline verification workflows; it has no existing scheduled SOURCE/PRE/watchdog/expiry dispatch workflows, `.replit`, or complete frontend/application. Exact-head four-job-green CI and an identical full-main staged Git tree validate the *additive integration candidate only*. They do not start the app, install the protected roles, prove operational continuity or authorize paid collection. `main` still contains the actual scheduled/dispatch workflows and showed recent SOURCE/PRE runs; leave existing lawful retention and collection untouched. The recommended route is independently reviewed additive adoption into the full application with nonpaid dry-run, true live actor/cutover proof, rollback, and only then scoped retirement of overlapping UV021 collection workers. The signed rights, STOP, budget, expiry and one-use authority remain compulsory. [See the exact cutover audit](checkpoints/2026-12-19_1940_PST_UV022_STANDALONE_CUTOVER_NO_GO.md). Historical Phase 1–6 records, production application code, signed study evidence and prior release commits remain on `main` and the earlier branches. The current development branch deliberately has **one root `CURRENT_GOVERNANCE/` documentation folder**, with [scoped evidence](CURRENT_GOVERNANCE/REFERENCE/README.md), [detailed original main sources](CURRENT_GOVERNANCE/SOURCE_LIBRARY/README.md) and [archived material](CURRENT_GOVERNANCE/HISTORY/README.md) kept separate. Do not recreate `data-collection/governingDocuments`, duplicate tier ledgers, or treat archival location as proof of adoption or nonadoption; the exact adopted B/C/D2 scope remains binding where applicable.

## Code and verification

- [Collection domain and restricted runtime](server/collection/) — SOURCE, PRE, Packet B, detached POST, independent retention, scoped actor/admission and truthful missingness logic.
- [Runtime/operator scripts](scripts/) — guarded UV022 entrypoints, integration-preview/staging and [governance verification](scripts/uv022-verify-governance.mjs).
- [Tests](tests/) — Node, disposable PostgreSQL 16 and original production-contract regressions; [offline workflow](.github/workflows/uv022-offline.yml) performs the authenticated no-paid CI path.
- [Staged/disposable migrations](migrations/) — *not* permission to apply a schema to the actual production database.

Local no-provider command: `node --test tests/*.test.mjs`. The hosted workflow also provisions disposable PostgreSQL and checks a complete-main **review-only** overlay. No API key, paid provider call, production SQL write or deployment is authorized by these tests. Exact current-head CI must be read from [GitHub Actions](https://github.com/HKcode22/ReplitTranvr/actions/workflows/uv022-offline.yml), not an old screenshot.

## Status and integration boundaries

UV022 code and scientific preservation need independent verification for each actual protected lane; green CI is not a production adoption or a qualified labeled dataset. Keep the original signed scope, source-use rights, actual budget and STOP, immutable cutoff, source/backup/research expiry, restricted actor proof, no-replay and chronological train/validation/test separation. Amendment E's actual physical departure milestone must not be relabeled from a provider schedule change. Preserve independently useful lawful partial PRE and Packet B; optional comparison feeds are not global vetoes.

The reviewed additive complete-main work is [draft PR #1092](https://github.com/HKcode22/ReplitTranvr/pull/1092). **Do not merge this reduced development tree wholesale** into `main` or automatically promote the draft. A later compatible integration must independently reconcile the current production version, protected relay/retention, scientific authority, and this new documentation layout. The owner controls deployment and paid collection.

The previous, much longer root README is preserved **unchanged** as [historical UV022 development narrative](CURRENT_GOVERNANCE/HISTORY/PRIOR_UV022_ROOT_README.md). Those dated checkpoints and old paths are useful evidence, **not** the current task list or a second active governing source. Root [AGENTS.md](AGENTS.md) remains the executable agent policy and now puts the current single hub at its beginning.

## Phase 7B P7-0 research QA (candidate)

[Packet B QA](server/collection/packet.mjs) checks grouped chronological partitions, duplicate/conflicting PRE rows, exact conditional envelopes and missingness, without exposing test feature/target distributions or claiming scientific acceptance. The [offline executable](scripts/uv022-research-qa.mjs) accepts only rights-cleared derived input (`--offline <file> <file-sha256> <review-sha256> <conditional-policy-sha256>`). Existing V0116 restricted bundle readback supports an exact selected batch; genuine protected owner integration remains separate. [Regression tests](tests/research-qa.test.mjs) and the disposable PG16 storage suite exercise the path. Phase 7B P7-0, F026/F029/F048/S012/S014/S019/S029/W075 are advanced, not declared closed. No paid collection, new role, table, scheduler, model training or data release is authorized.

## Independent research expiry (S040/F015 candidate)

The [research expiry adapter](server/collection/research-expiry.mjs) uses the exact existing four Phase7 due-only/status functions, separate restricted actors, bounded transaction batches, fresh independent aggregate readback and cancellation without repeating an uncertain write. The existing protected research expiry job is connected only by the exact full-main integration script; no duplicate scheduler, source access, database role or deployment is added. Actual production admission and deadline evidence remain separate from offline CI.
