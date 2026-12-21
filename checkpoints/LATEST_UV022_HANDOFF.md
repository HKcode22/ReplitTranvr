# UV022 — ALWAYS READ THIS FIRST — CURRENT ENGINEERING HANDOFF
**Updated 2026-12-21 Pacific.** This file is the single continuation source for every new GPT session; paired durable source checkpoint: [S065/S066 relay cutover and owner release](2026-12-21_S065_S066_RELAY_CUTOVER_OWNER_HANDOFF.md).

## Non-negotiable target and what is *actually* done
- Only `HKcode22/ReplitTranvr` **`phase6b/uv022-clean-restart`** is the UV022 deployment source. Do not merge UV022 into `main` or modify `pilot`; existing original-main PRIMARY_RETENTION must remain independently working.
- Previous **green** candidate SHA: `6f671271fddd9e6f0c31d0bc5f827d62e22dc36d`. [Four-job exact-head CI #50797416561](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797416561): all green (Node 1089 pass/0 fail/5 skip, disposable PG16, authentic PG16, complete-main). **Current SHA may be newer** because of this very handoff and owner script: always `gh api repos/HKcode22/ReplitTranvr/git/ref/heads/phase6b/uv022-clean-restart --jq '.object.sha'` and use a green CI with that exact SHA; never claim previous CI verifies latest commit.
- Built branch-owned independent guarded ROOT → SOURCE batch/PREPARE/T−6/T−90/read-only detached POST custody recovery. Source/role/rights/cutoff checks remain in children. Existing branch workflow path `.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml` registered on default main for manual dispatch at the clean-branch ref. **No paid GO inferred.**
- External relay tested cutover candidate is [TravnrClockRelay PR #47](https://github.com/HKcode22/TravnrClockRelay/pull/47), head `d7fa45a1fdcbea9af98d65997cd56bc080fce088` ([relay CI #50802024125](https://github.com/HKcode22/TravnrClockRelay/actions/runs/50802024125) green). Active original relay main last seen `540fddfdee5615ea0348da5a4aa893482bfbd08e`. In cutover mode it dispatches only branch root plus original-main PRIMARY_RETENTION; old paid fanout suppressed within this relay. It is **not promoted** without coordinated executable pin changes. No second clock.
- Script: [`scripts/uv022-owner-release-cutover.sh`](../scripts/uv022-owner-release-cutover.sh) for owner in existing Replit Shell. `--audit` checks without mutation; `--apply` is protected coordinated cutover and immediate run dispatch, not a source rights grant.
- **NOT DEPLOYED:** relay main has not yet been promoted; the true GitHub protected actor role plan/code-secret values and current signed scopes have not been independently verified; the last real role preflight tried earlier SHA and found role-plan secrets blank. Branch paid POST acquisition and independently signed POST settlement are still **Stage A OPEN**. Do not confuse read-only POST recovery with these two operations.

## Explicit release stages, so no repeated rabbit holes
**Stage A — engineering**: finish signed paid POST acquisition + separate independent signed settlement under guarded branch workflow, test with disposable/authentic PostgreSQL 16; existing SOURCE/PREPARE/PRE and POST read-only recovery already green on previous SHA. Full CI for current head needed.

**Stage B — protected startup**: owner's existing Replit Shell checks actual authenticated GH protected secret names, exact reviewed role plan SHA bound to current code, real Replit PostgreSQL restricted actors/TLS/ACL, applicable signed calendar, rights, budget, STOP, retention, no unknown active paid original, and then executes coordinated existing-relay PR cutover. The owner script cannot reveal GitHub secrets or impersonate independent reviewers; fail-closed `UV022_RELEASE_HOLD` is an actual owner-side datum to resolve. Actual child attempts/admission, relay original-main retention and branch SHA readbacks are required.

**Stage C — only available prospectively**: authentic SOURCE/POST, T6 cutoff yield, physical gate-out, full 16-source-backed feature parity, Packet B acceptance, model-ready data and real expiry observations. Missing these before genuine operation is **not** software incompletion.

## Exact work list for the NEXT GPT
1. Fetch new current branch HEAD, latest exact-head CI and jobs, relay PR #47 CI, and existing relay live main; read this handoff before repeating old tests. **Update this file and an immutable timestamped checkpoint on every consequential commit**.
2. Finish protected branch-owned signed paid POST acquisition and separate signed settlement (the actual code exists in `server/collection/production.mjs`, `signed-day.mjs`, `packet.mjs`, `protected-runtime.mjs`); connect only existing restricted roles and signed route/policy; no fabricated reviewer/signer or replay.
3. Use owner shell script in this repo for cutover, distinguish missing owner-only credentials from software; preserve independent retention. If GitHub cannot read production secret values or Replit PostgreSQL from connected APIs, **give the owner the exact single pinned Replit Shell command** instead of repeating explanations.
4. After verified startup, record actual run IDs and statuses, custody readbacks, STOP/budget/rights proofs, and incident/rollback facts. Do not declare `deployed` until branch root was genuinely dispatched and child protected actors independently admitted. Do not declare `scientific PASS` from a green GitHub job.

## Latest immutable checkpoint and external links
- [This S065/S066 release checkpoint](2026-12-21_S065_S066_RELAY_CUTOVER_OWNER_HANDOFF.md).
- [Previous S064 POST custody checkpoint](2026-12-21_0420_PST_S064_I451_T447_BRANCH_SIGNED_POST_CUSTODY.md).
- [Travnr UV022 exact-head CI list](https://github.com/HKcode22/ReplitTranvr/actions?query=branch%3Aphase6b%2Fuv022-clean-restart).
- [External relay live jobs](https://github.com/HKcode22/TravnrClockRelay/actions).
- [Current scoped governance](../CURRENT_GOVERNANCE/README.md) and [canonical TIERS](../CURRENT_GOVERNANCE/TIERS/README.md).
