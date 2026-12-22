# UV022 governance integrity correction — December 19 Pacific

Authorized clean branch phase6b/uv022-clean-restart.
Predecessor code candidate `4f12953ce22ae3274651d3d4ae3ced371a4c4548` (I401/T398 S044).
[First CI run 50571446577](https://github.com/HKcode22/ReplitTranvr/actions/runs/50571446577) regression job `156044098078` failed at `node scripts/uv022-verify-governance.mjs` with `UV022_GOVERNANCE_APPEND_ONLY_AMENDMENT_DRIFT_PHASE_6B.md`.

**Cause:** the branch's Phase 6B governing source is a hash-pinned append-only *specific* adopted amendment, whose original-source preservation must not be modified. An operational owner instruction cannot be appended to that file even when intended only as a documentation clarification.

**Repair:** restore `CURRENT_GOVERNANCE/PHASE_6B.md` to exact previous blob `290e7f86c28f80daadae88d4e88b551c6440f5e9` and repin it in `CURRENT_GOVERNANCE/MANIFEST.json`. Keep the new implementation/first-run classification as a **non-authorizing owner engineering directive** in root `AGENTS.md`, and as an interpretation in the writable `CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md`, `CURRENT_GOVERNANCE/README.md` and the canonical tier registers. Update links to point to the precedence interpretation rather than pretend the signed Phase 6B source was altered. The [earlier I401 checkpoint](2026-12-19_1837_PST_UV022_OPTIONAL_LANE_INDEPENDENCE_AND_STAGE_CLARIFICATION.md)'s claim that Phase 6B itself was amended is superseded by this correction, not silently erased.

**No changes** to signed policy, original historical bytes, paid GO, STOP, roles, source rights, production/post-commit readbacks, code implementation, main or pilot. The actual optional-weather/ADS-B cross-lane status repair and its tests are retained unchanged. This is not a newly required approval step; it is correcting an exact offline governance integrity failure.

Successor exact-head regression/PG16/complete-main CI to be checked. No Replit Shell step needed.
