# UV022 I408/T405 c02 — exact existing SOURCE modified-path repair
2026-12-19 Pacific; branch `phase6b/uv022-clean-restart`.
Previous HEAD: `ae1a6c036b514fccd939787556c53909b8eba158`.

## Observed failure
[CI 50575687683](https://github.com/HKcode22/ReplitTranvr/actions/runs/50575687683), complete-main job [156057438402](https://github.com/HKcode22/ReplitTranvr/actions/runs/50575687683/job/156057438402) failed after all 14 exact connector stages, at the unchanged strict expected-modified-paths assertion. The newly connected existing SOURCE entrypoint was one more reviewed file than the old 31-path inventory. This is **not** a live database/provider or rights failure. Node regression job passed independently.

## Fix
- Explicitly add only `scripts/v39_phase6_private_source_one_original_child_github_v39.mjs` to the review-only strict modified-path inventory; count changes from 31 to 32.
- Continue rejecting any missing/unexpected modification; retain exact original-main predecessor blob and SHA checks, all signed/admission source and cutoff invariants.
- Update original staged-path regression to enforce new explicit SOURCE path. Do not delete the control, blindly copy main or create another owner workflow.
- The native paid SOURCE code will use UV022 only if a complete previously reviewed exact-code role plan is provided to the already existing SOURCE step, and still has the original one-get admission; otherwise the still-authorized old one-use path remains. No fallback from a failed attempted UV022 operation.

## Verification boundary
The successor must pass Node, disposable PG16, authentic SQL and full-main offline with the exact staged-tree comparison. Never reuse old CI as successor proof. No production/adoption paid GO or Packet A/B scientific acceptance is claimed.
