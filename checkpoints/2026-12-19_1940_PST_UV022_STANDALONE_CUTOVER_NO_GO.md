# UV022 standalone replacement / UV021 retirement assessment — December 19, 2026 Pacific

**Status: NO_GO for stopping UV021 or running UV022 directly as the only production collector.** This is a direct, read-only engineering inventory of Git objects and completed GitHub job receipts, not an additional approval or scientific-release gate.

- Clean branch: `phase6b/uv022-clean-restart`, HEAD `b45178030c538c0b78c9ae8fef753fe1262925df`.
- Exact-head [offline CI #50574066496](https://github.com/HKcode22/ReplitTranvr/actions/runs/50574066496): 4/4 PASS, Node 941/943 pass with two skips; auth SQL PG16, disposable PG16 and complete-main PASS.
- Exact full-main staging proof tree: `c7cf896fb9ced7b77a420088b2fad7c589f87d4e`; the real owner `--stage` script produced a matching tree in CI. This is an **additive main integration** build, not a standalone runtime.
- At this HEAD, `.github/workflows/` contains ONLY `uv022-offline.yml` and `uv022-focused.yml`; neither is a paid SOURCE/PRE/POST/retention production scheduler. No `.replit`, no `client/`, no complete app configuration on this clean branch. Do not infer automatic operations merely from executable scripts in `scripts/`.
- Independently fetched main HEAD `7c17d960b1188ae5ef48dc0cb3021007d9402016`: it does contain the complete application, `.replit`, active-shaped existing scheduled PRE (`phase5-cd-github-bounded-pre-tick.yml`), watchdog (`phase5-cd-github-existing-queue-lease-watchdog.yml`), expiry (`phase5-primary-fids-expiry-no-provider.yml`) and signed SOURCE child dispatch (`phase5-one-signed-day-source-child-dispatch.yml`).
- Real main Actions receipts: [SOURCE #50569488631](https://github.com/HKcode22/ReplitTranvr/actions/runs/50569488631), private child job 156037843818 SUCCESS and log `P6_SOURCE_DIAG HTTP_NO_CONTENT` (a true no-content outcome, NOT a verified original); separate [scheduled PRE enrollment #50569939480](https://github.com/HKcode22/ReplitTranvr/actions/runs/50569939480), native day and T24 jobs SUCCESS. GitHub job success does not prove every DB/rights/retention detail, but it proves there is still a real main-side control plane that would be jeopardized by blind shutdown.
- No verified UV022 protected role plan, exact installed ACL/circuit/retention audit, real end-to-end deployment readback, scoped active scheduler/relay pin, or demonstrated rollback. We cannot confirm the user's actual Replit process state through the accessible connector (the Travnr app is not exposed in the connected Replit app inventory). The previous `mktemp` staging shell command was **NONDEPLOYING**; a refreshed terminal is not a GO/NO_GO receipt and does not mean anything was installed.

## Three separate readiness claims

**A. Engineering:** The exact *additive full-main candidate* passes offline tests and staging parity. This does **not** demonstrate all conceivable failures are impossible; no finite suite can. Tests are partial and historical failures remain represented in TIERS.

**B. Production startup/cutover:** Needs one reviewed full application target/pins and retained rights/STOP/budget, actual scoped roles, working SOURCE/PREPARE/T24/T6/T90/POST and retention/relay controllers, independent no-replay reconciliation and an operator-compatible rollback. These are genuine installation/operational prerequisites, not extra scientific evidence. Avoid duplicate paid dispatcher activation; keep legacy lawful expiry running until replacement is individually verified.

**C. Observations after actual lawful operation:** Real HTTP/source/custody yield, source-backed 16 feature coverage, physical gate-out qualified actual labels and timing/cutoff distributions are generated prospectively. They are NOT prerequisites for compiling or adopting the software; preserve truthful missingness/partial results without falsely accepting Phase 7B.

## Implementation route without adding another scheduler or database

1. Keep `main` and the existing lawful UV021 collector/retention operational. Never remove the GitHub main branch, drop roles or disable primary/private/research expiry just because the candidate CI passed.
2. Use the already-tested **additive full-main** integration recipe as a scoped reviewed release artifact; do not deploy the stripped clean branch tree in place of the full application.
3. At the protected target, perform actual read-only code/role/rights/STOP/budget/expiry/runner and rollback checks, then nonpaid actor dry-runs. If the approved actual scope allows a next future original, run a tiny bounded paid one-use canary only through the existing owner admission; independently verify custody and PRE and preserve STOP.
4. Switch **only overlapping collector dispatchers** using reviewed owner controls once replacements are actually present and no older work is in flight; compare scheduled wake and retention continuity. Roll back without replaying unknown paid attempts. Retain main app/frontend, historical evidence, database and independent retention.
5. Measure C evidence on real flights, with per-horizon independent failure records; scientific and Phase 7B acceptance follow separately.

No paid request, production DB write, scheduler dispatch, deployment, shutdown, role grant or new authorization was performed in this audit. This checkpoint is not a blanket policy pause and does not amend any frozen document.
