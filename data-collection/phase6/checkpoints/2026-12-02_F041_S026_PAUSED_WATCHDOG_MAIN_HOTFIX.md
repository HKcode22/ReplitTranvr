# F041/S026 production watchdog paid-disarm hotfix — scoped backport

## Evidence and reason for isolation

As of 2026-12-03 00:18:35 UTC, production main `1ac2bc800b470ff70be70fee234cf8789a2b5eba` had repeated [V0087 watchdog run 47002192023](https://github.com/HKcode22/ReplitTranvr/actions/runs/47002192023) failing at `HOLD_P6_LITERAL_GATE_V39_PHASE6_PROCESS_ARMED` before npm, PostgreSQL or provider. Owner readback recorded `P5_CD_GH_PRE_MODE=PHASE6_APPROVED`, `P5_CD_GH_WATCHDOG_ENABLED=1`, `P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED=1` as repository vars; protected overrides and secret values were not visible. The owner previously disarmed paid collection; do not rearm to quiet the watchdog.

PR #996 already implemented and verified this narrow I195/T192 scoped repair (50 passed, 33 skipped, zero failures). PR #997 also extends it to fully paused daily schedule but is stacked upon a 126-file/88-commit #996 release. Owner's [release comment](https://github.com/HKcode22/ReplitTranvr/pull/996#issuecomment-7352735547) requires coordinating additive V0122, Replit and relay pins. Therefore the *same* tested I195/T192 watchdog-only adjustment is backported on old main as an isolated production operational repair. **No new F/I/T/C/S ID.**

## Exact changed scope

- Existing `phase5CdGithubPreReleaseGate_v39.ts`: permit `V39_PHASE6_PROCESS_ARMED=0` **only** for `leaseRecoveryOnly=true` in the Phase6-reviewed branch. All actual PRE issuance, SOURCE collection and POST remain subject to their unchanged arming and independent policy conditions.
- Existing `phase5-cd-github-existing-queue-lease-watchdog.yml`: initial Bash admission permits paid=0 only when existing reviewed current PRE schedule is enabled; preserves STOP, reviewed code and RIGHTS, restricted PRE URL, distinct reaper enable and bounded no-provider operation.
- Existing `tests/phase5_cd_github_lease_watchdog_offline_v39.test.ts`: focused synthetic actual reaper and the **literal existing workflow Bash preflight** executed under paid=0 and negative cases. No new worker, provider, cost, role, schema, secret or workflow.

## Exact acceptance state

CODE_COMPLETE_TEST_PENDING until hotfix PR's exact checks are green. Then owner-approved merge to main needs GitHub's ordinary branch protections and independent review requirements where configured. Do not bypass protection or count owner authorization as an independent human review. Post-merge observe exact new main SHA, reconcile owner-controlled runtime and retention pins, verify restricted roles and actual scheduled reaper result before claiming F041 production recovery. A live credential, role, or pinned SHA mismatch may reveal another HOLD even if this exact shell gate is fixed. No signed PRE or genuine Packet B/POST evidence is claimed.

The source of truth for I195/T192 remains the controlling #996/#997 F/I/T/C/S registers; this document records a narrow deployment backport without creating a duplicate row or changing historical study settings. Paid remains disarmed.

## Exact CI repair: V6 callback-only source pin

The first isolated hotfix source `8c9c705d19e58765c0b238e7bd92c263804b338c` triggered [reviewed callback-only build CI job 143900850616](https://github.com/HKcode22/ReplitTranvr/actions/runs/47003111702/job/143900850616). It failed *only* because `.replit` still pinned older reviewed executable ancestor `2367eab27f4f61e02ba4ca4ab33bf934ba5aaa5f` while this hotfix intentionally changed one server-side executable input. Preserve the strict `git diff PIN..HEAD` guard and the original reviewed build wrapper. Update only the committed `.replit` V6 build argument to exact hotfix source `8c9c705d19e58765c0b238e7bd92c263804b338c`; a subsequent config-only commit has no executable source changes. This source-equivalence correction is an expected part of release, not a new F family or an approval to publish. Exact successor CI still required.
