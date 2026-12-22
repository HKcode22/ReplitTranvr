# Current canonical tier registers

**Current progress tracking:** [predeployment closure board](../../checkpoints-progress/PREDEPLOYMENT_CLOSURE_BOARD.md). Existing 62 F binary statuses and independently tested scoped engineering closures remain unchanged. A future prospective result must not be relabeled as a missing predeploy engineering task.

**Current no-reopen engineering/Stage B/Stage C disposition:** [Engineering freeze and release acceptance crosswalk](../../checkpoints-progress/2026-12-21_S070_ENGINEERING_SCOPE_FREEZE_AND_PIN_DRIFT.md). Its 62 F-family rows preserve all existing binary closure statuses, explicitly freeze earlier scoped ENG_CLOSED repairs, and separate future scientific evidence from engineering tasks. It is an interpretive checkpoint, not a replacement for the canonical closure matrix.

These are the branch's **actual latest retained tracking sources**, relocated from the earlier working directories, with link-only navigation repairs backed by byte-preserved originals. A tier guide is not a live closure count. Validate current F/W/H/I/T/C/S rows and evidence against current exact CI, production readback and [issue #413](https://github.com/HKcode22/ReplitTranvr/issues/413).

| Tier | Actual register | Reading guide |
| --- | --- | --- |
| F (failure), I (implementation), T (test), C (component) | [RECOVERY_REGISTER.md](RECOVERY_REGISTER.md) | [F](TIER_F_FAILURES.md) · [I](TIER_I_IMPLEMENTATIONS.md) · [T](TIER_T_REGRESSIONS.md) · [C](TIER_C_COMPONENTS.md) |
| W (why), H (how) | [WHY_HOW_CAUSAL_REGISTER.md](WHY_HOW_CAUSAL_REGISTER.md) | Mechanism and confidence; do not invent root causes. |
| S (simplification) | [SIMPLIFICATION_REGISTER.md](SIMPLIFICATION_REGISTER.md) | [S guide](TIER_S_SIMPLIFICATIONS.md) |
| closure projection | [CLOSURE_MATRIX.json](CLOSURE_MATRIX.json) | Read only with original F/I/T/C/S evidence. |
| 6B UV adoption/history | [REPAIR_RELEASE_REGISTER.md](REPAIR_RELEASE_REGISTER.md) | CI, deployed state and science are separate. |

[Original definitions and tier reading route](TIERS_OVERVIEW.md). Historical numerical counts in old sections are dated, not a current status tally. Never renumber existing identifiers to make the branch look simpler.

**Navigation integrity:** the six guides now use the relocated current registers and immutable pinned-main historical checkpoint links. Their unmodified source Markdown is retained in [HISTORY](../HISTORY/README.md). No IDs or closure evidence were altered.

**Append-only register links audited:** four large canonical F/W/H/I/T/C/S and release registers had 343 old relative links resolved. Original register records are [byte-preserved](../HISTORY/README.md) and the scientific/engineering status entries are unchanged; only hyperlink targets differ. Unresolved old checkpoints were linked to their exact existing pinned-main files rather than fabricated.
