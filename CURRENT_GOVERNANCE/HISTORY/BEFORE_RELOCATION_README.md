# Travnr — current governing documents (UV022 clean restart)

> **READ BEFORE TAKING ACTION (December 16, 2026):** [DOCUMENT_STATUS_MATRIX](DOCUMENT_STATUS_MATRIX.md) marks every file as CORE, scoped correction/evidence, owner direction, proposal, candidate, historical, or reference. [SOURCE_CROSSWALK](SOURCE_CROSSWALK.md) reconciles clean-branch and pinned main identities. Do **not** infer an approval from a file simply being in this flat library.

**Start here.** This is the one flat, active reading library for the refreshed engineering implementation. **Reviewed source revision:** [`3113ad518c7d`](https://github.com/HKcode22/ReplitTranvr/commit/3113ad518c7d004e5b1bd03fee46b187505d13f1). **Organized:** December 16, 2026 Pacific. No production deployment, independent sign-off, protocol/rights approval, paid authority, or new study is created by these copies.

**There are no checkpoint, report, log or history subfolders here.** Those remain at their original paths and are not competing instructions. The old `data-collection/governingDocuments/sourceDocuments/` nesting is **preserved as a legacy reference snapshot**, not the current place to start. No old document, signed packet, migration, original link, issue, or history was deleted.

**How this works:** each substantive document below is a **byte-identical, read-only Git-blob alias** of its existing source, not a second independently editable policy. See [PROVENANCE.md](PROVENANCE.md) for exact original path/SHA and [CONFLICTS_AND_PRECEDENCE.md](CONFLICTS_AND_PRECEDENCE.md) for the decisions that disambiguate contradictory-looking instructions. Edit the existing controlling source under a separately authorized change and refresh this alias atomically; **never edit a mirror alone**. Markdown relative links inside preserved source text may still target their original directories; follow the original-path links in PROVENANCE when necessary.

## Reading order (one pass, no hunting)

The list below is a *reading route*, not a blanket "adopted" classification. In particular, older A/C/D and Packet A/B drafts are preserved for explicit comparison, not automatic activation; consult the status matrix first.

1. [AGENTS policy](AGENTS_POLICY_REFERENCE.md) — repository agent rules, **root `AGENTS.md` is executable authority**.
2. [V3.9 f.8 full plan](V3.9_F8_FULL_PLAN.md) — original §§0–21, original plan/sampling/rights/science.
3. [V3.9 current execution](V3.9_CURRENT_EXECUTION.md) and [amendment lineage](AMENDMENT_LINEAGE.md) — which prospective corrections actually apply.
4. [Phase 5B](PHASE_5B.md) — how to simplify without losing lawful data.
5. [Phase 6B](PHASE_6B.md) and [Phase 6B flexibility decision](PHASE6B_FLEXIBILITY_DECISION.md) — actual current successor collection, continuation, independent PRE, POST, retention.
6. [Phase 7B](PHASE_7B.md) — research qualification, grouping, chronological validation, model lifecycle.
7. [Packet A source custody](PACKET_A_SOURCE_CUSTODY_DESIGN.md) and [Packet B derived release](PACKET_B_DERIVED_RELEASE.md) — **distinct short-lived source and lawful derived research**; note historical draft/candidate status, not rights approval.
8. [C+D architecture](C_PLUS_D_ARCHITECTURE.md) — one bounded restartable orchestration design using existing controls.
9. [Tier guides below](#tiers--existing-identifiers-only) and the source operational registers for remaining engineering.

## Exact amendments and what each means

| Document | Function |
| --- | --- |
| [A — expedited](AMENDMENT_A.md) / [B — science correction](AMENDMENT_B.md) | B bounds A where A weakens original scientific acceptance. |
| [C — segmented sampling](AMENDMENT_C.md) | Proposed prospective coverage geometry; not C+D architecture. |
| [D1 — schedule-revision target](AMENDMENT_D1_TARGET.md) | Conditional timetable target, **not physical gate-out**. |
| [D2 — four-HUB sampling](AMENDMENT_D2_SAMPLING.md) | Different subject despite reusing the letter D. |
| [E — canonical traveler-first design](AMENDMENT_E_CANONICAL.md) / [E observability limits](AMENDMENT_E_PAIRED_OBSERVABILITY.md) | Adopted **direction**; physical outcomes, paired evidence and rights still independently need proof. |

The earlier **E2 research writeup** and **Nov 9 proposed E draft** remain preserved historical/proposal material at their original paths, not additional active amendments. No paper alone is permission to broaden the originally signed study.

## Packet A / B and science

| Document | What it governs |
| --- | --- |
| [Packet A design rationale](PACKET_A_SOURCE_CUSTODY_DESIGN.md) | Temporary operational original, exact flight/route/time identity and source-appropriate expiry. Historical file is explicitly a *draft*. |
| [Packet B derived-release boundary](PACKET_B_DERIVED_RELEASE.md) | Independently reviewed/restricted features and labels, missingness, groups, rights/expiry; original engineering document is a *candidate*. |
| [Scientific recovery goal](SCIENTIFIC_RECOVERY_GOAL.md) | Preserve cutoff-safe original successes and censored failures; do not fabricate old records. |

[Tier definitions and original tracking register map](TIERS_OVERVIEW.md) explains F/W/H/I/T/C/S and links their existing live ledgers; it is a mirror of the legacy tier index, not a second register.

## Tiers — existing identifiers only

| Tier | Current reading guide | Controlling tracking source |
| --- | --- | --- |
| F — failure | [TIER_F_FAILURES.md](TIER_F_FAILURES.md) | Existing F/I/T/C recovery register, not this guide |
| W / H — why / how | [Conflict and authority notes](CONFLICTS_AND_PRECEDENCE.md) | Existing `data-collection/phase6/WHY_HOW_CAUSAL_REGISTER.md` |
| I — implementation | [TIER_I_IMPLEMENTATIONS.md](TIER_I_IMPLEMENTATIONS.md) | Same existing recovery register |
| T — test | [TIER_T_REGRESSIONS.md](TIER_T_REGRESSIONS.md) | Same existing recovery register |
| C — component | [TIER_C_COMPONENTS.md](TIER_C_COMPONENTS.md) | Same existing recovery register |
| S — simplification | [TIER_S_SIMPLIFICATIONS.md](TIER_S_SIMPLIFICATIONS.md) | Existing `data-collection/phase5b/SIMPLIFICATION_REGISTER.md` |

**Live statuses are not contained here.** Use [issue #413](https://github.com/HKcode22/ReplitTranvr/issues/413), the current canonical recovery/S registers and actual protected GitHub Actions + database evidence. A dated heading, document size or green CI does not close a failure. Historical checkpoint assertions are not automatic current claims.

## Engineering boundary

All new UV022 work stays on `phase6b/uv022-clean-restart` until expressly authorized for additive complete-main review. **Do not write production main or PR #1092's independent overlay, activate paid collection, mutate production SQL, change protected credentials, invent scientific labels or replay uncertain originals.** Preserve existing retention independently and ensure T−6h is not blocked by optional T−24h, T−90m, weather or ADS-B. The original scientifically reviewed scope always bounds prospective changes. Document navigation is not a release gate.

**Automation guard:** `node scripts/uv022-verify-governance.mjs` checks byte-for-byte mirror integrity on this branch. The guard validates documentation identity, not policy adoption or deployment.

## December 16 provenance pin verification

A byte-for-byte source-and-link audit found 24 mirrors pinned at the original `3113ad518c7d004e5b1bd03fee46b187505d13f1` snapshot, plus the later appended agent policy mirrored from `693ff60b990de17261c8582f56244d556700773f`. Follow the **per-file immutable Git link** in [PROVENANCE](PROVENANCE.md), not the single introductory source revision, when an older file differs. This correction changes only the navigation index, not scientific scope, original documents, or history.
