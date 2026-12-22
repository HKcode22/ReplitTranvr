# UV022 I410/T407 — detached POST configuration isolation
December 19, 2026 Pacific | `HKcode22/ReplitTranvr` | `phase6b/uv022-clean-restart`

## Branch / exact evidence
Previous HEAD: `bbc74c84353191998a573e18610c56d996bfb3be`.
Previous exact-head offline [run #50576404742](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576404742): Node job 156059661462, disposable PG16 156059661446, authentic SQL 156059661210, complete-main 156059661432 (all passed). New commit: this checkpoint's containing Git commit on the authorized branch; read its exact SHA from the branch after publishing. Successor CI is **not verified** by predecessor tests.

## Implementation and why
An absent detached POST role/configuration previously overrode the whole bounded owner's success status even though independently configured SOURCE/PREPARE/PRE/retention ran. Changed `server/collection/runtime.mjs`, `server/collection/one-wake.mjs`, `server/collection/protected-runtime.mjs` and `scripts/uv022-one-wake-runtime.mjs` to share a single aggregate reporting predicate. A detached POST *configuration* hold cannot globally veto an actually assembled base SOURCE/PREPARE/PRE/retention lane, but a POST-only owner remains held. An actual POST failure, UNKNOWN_NO_REPLAY, incomplete source or retention check still fails its applicable boundary.

Added positive and adverse regression coverage in `tests/one-wake.test.mjs` and `tests/uv022-runtime-report-boundary.test.mjs`. Updated canonical Recovery, Causal, Simplification and Repair/Release registers as I410/T407, W210/H210 and existing S044; all four exact blob SHA pins updated in `CURRENT_GOVERNANCE/MANIFEST.json` atomically.

## Authority and scope
Phase 5B simplicity, Phase 6B independent workers and partial preservation, C+D, Packet A/B and Amendment E. Reporting-only change: no new provider, scheduler, database, DDL, role grant, signer, review, paid original, cutoff change, retries or data/rights/STOP/retention relaxation. No main/pilot changes or protected deployment.

## Verification and next tasks
Offline local Node/PG16 tests could not be executed from the connected GitHub-only code path; exact-head hosted four-job CI is required, and any failure must be repaired before verification. An additive full-main overlay is **not** live adoption. Restricted installed roles, target/relay/STOP/budget/signed prospective window and no-replay are selected-actor commissioning checks; authentic SOURCE/PRE/POST, feature coverage, physical labels and science yield are only measurable on actual eligible collection. Continue the existing owner-controlled protected full-main handoff, not a standalone stripped-branch rollout.
