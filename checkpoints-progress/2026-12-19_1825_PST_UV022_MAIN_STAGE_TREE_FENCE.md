# UV022 reviewed main baseline and exact hosted tree handoff — December 19 Pacific

Branch: `phase6b/uv022-clean-restart`. Predecessor: `802619c61a31726ddabcf644e089564ffb3b3e97`. **I400/T397, W200/H200, S043, C007**.

The already-existing read-only owner-local additive integration script now refuses `--stage` when the requested main base is not `7c17d960b1188ae5ef48dc0cb3021007d9402016`, the exact historical main baseline pinned in the hosted complete-main CI. After all staged path and governance validations, an optional `--expected-tree <40-character hosted-tree-sha>` verifies byte-for-byte Git tree identity against the independently built hosted overlay for the *same candidate*. A mismatch is `UV022_STAGE_HOSTED_TREE_MISMATCH_NO_GO`, not permission to merge either tree. The script's default two-argument mode remains read-only and cannot stage.

Tests added for wrong-baseline and bad expected SHA refusal **before worktree creation**, plus ordering of the final staged-tree equality assertion. No new shell command is required from the owner at this point; this is engineering and must pass successor exact-head CI.

Predecessor [4/4 passing CI #50569951177](https://github.com/HKcode22/ReplitTranvr/actions/runs/50569951177) produced `COMPLETE_MAIN_OVERLAY_TREE aab12cf1470f4508c16c12a083fa9277b93f6bae`. That tree SHA is predecessor-specific; **do not use it for this new successor candidate**. Only after the successor has passed should the owner use the SHA emitted by its own hosted complete-main CI.

Unchanged: `main`, `pilot`, live PostgreSQL, currently deployed workflows, provider contracts, role grants, paid collection and protected STOP. This is not role commissioning, source acceptance, Packet A/B release or physical gate-out proof. Remaining governed 26-workstream acceptance continues unchanged.
