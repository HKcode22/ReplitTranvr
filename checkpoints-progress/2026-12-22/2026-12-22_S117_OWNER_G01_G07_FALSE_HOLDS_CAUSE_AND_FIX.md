# S117 — genuine owner G01 false GREEN and G07 false HOLD, precise source-level repairs

**When:** 2026-12-22 Pacific / 2026-12-23 UTC. **Branch:** `phase6b/uv022-clean-restart`, directly edited; no changes to `main`, `pilot`, existing external Cron account, SQL, provider, role or protected approvals.

## Owner evidence received verbatim and accurately scoped
The owner's Replit Shell ran the previous S116 one-shot action on exact green `486af1ce7e160cb5a759c49ec3b562c644ad3428`, independently confirmed all four exact-head jobs passed, and fetched three existing helper scripts from that exact SHA. G01 printed:
- Node **`SyntaxError: Unexpected identifier 'REGISTERED_MANUAL_ORIGINAL_MAIN_NOT_INERT'`**, triggered when `node - ... <<'CHECK_MANUAL' ||` on the line before the heredoc body caused the subsequent Bash `hold` text to be parsed as JavaScript **instead of executed as the fail-closed validator**.
- Nevertheless its following summary claimed **415 registered workflows / 75 pilot-active / UV022 CI active / manual & legal retention exceptions accounted for**, and `G01_AUDIT_MAIN_PAID_STOPPED_PILOT_AND_UV022_CI_ACTIVE=TRUE`. **That was a false-green due to the skipped validation and is NOT independently acceptable for closing G01.**
- The following G07 helper printed `S109_MANUAL_BRANCH_PROBE_BEGIN` then `HOLD_NO_MANUAL_DISPATCH`. It **never reached enable or dispatch**, and due to the outer `set -e` the G05 retention helper was **not invoked**. Therefore G01, G07 and G05 all remain OPEN.

## Independent authenticated source verification
- GitHub exact previous CI [#51284134452](https://github.com/HKcode22/ReplitTranvr/actions/runs/51284134452), SHA `486af1ce7e160cb5a759c49ec3b562c644ad3428`, all **4/4 completed success**.
- Registered manual workflow ID **418997269** remains **disabled_manually** at time of read. Its **original main** source starts `on:` + `  workflow_dispatch:` and is main-only reader-only; its **UV022** source starts `on:` + `  workflow_dispatch:` with one nonpaid branch probe. Neither has an active schedule/push trigger. No owner needs to recreate a missing workflow.
- Registered independent original legal no-provider expiry workflow ID **420741885** remains **disabled_manually**; do not claim G05 retention applied.
- The G07's original check `printf '%s\\n' "$source" | grep -q '^  workflow_dispatch:'` with `set -o pipefail` **can fail with exit 141 (SIGPIPE)** on the 1,216-line UV022 branch YAML: grep finds the 17th line and exits before printf finishes the huge pipe. Thus the fallback `HOLD_NO_MANUAL_DISPATCH` was a **false HOLD**, not a missing dispatch event. Local reproduction: the same pipeline returns **141** on synthetic long workflow; the equivalent `grep -q ... <<< "$source"` returns **0**.

## Actual code changes
1. `scripts/uv022-owner-verify-main-pilot-pause-readonly.sh` — correct Node here-document ownership and fail-closed `if node ... <<'CHECK_MANUAL' / body / CHECK_MANUAL / then true / else hold / fi`; explicitly mark successful **main+branch manual-only source validation** before allowing final G01 TRUE.
2. `scripts/uv022-owner-enable-manual-protected-probe.sh` — replace three shell pipelines into `grep -q` with Bash `grep -q <<< "$source"`, including main/branch event checks and inert input. No GitHub route, paid admission, workflow state or token change.
3. `tests/uv022-owner-main-pause-audit.test.mjs` — added **real Bash subprocess** positive/negative tests for the exact source G01 Node heredoc block (good manual-only, hostile main native schedule, missing inert branch input). Added **large 1,250-line actual source G07 grep subprocess** tests (manual present, forbidden schedule, absent dispatch) with `pipefail` on. It verifies the previously missed behavior, beyond only `bash -n`.
4. `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md` — records both witnessed failures; **NO premature OPEN→CLOSED change**. **G02, G03, G06 remain accepted CLOSED, 10 OPEN.**
5. This immutable checkpoint, latest handoff and `AGENTS.md` navigation links are updated together.

## Action and evidence gate
Trigger exactly **one new 4-job `uv022-offline.yml` for S117 final exact HEAD** after checkpoint/docs. Only after every hosted job is verified success, owner may rerun the **already repaired** three-helper Replit Shell at the **new SHA**, in order: G01 read-only full audit; G07 registered manual-only nonpaid branch probe; G05 pre-existing no-provider lawful original expiry. Confirm independent workflow state and protected run jobs before closing G07; actual protected SQL due-only/backup/PITR readback before closing G05. If any new HOLD, inspect it rather than override it.

No new scientific study signature, original Cycle 1 schedule rebuild, role reapproval, provider GET, database write, Cron disable or shared-main schedule enable occurred in this fix.
