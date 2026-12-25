# S198 — full governance and code audit of UV022 Phase 6B (server/, scripts/, tests/, workflows, register)

Date: 2026-12-25 UTC, before 06:00 (2026-12-24 PST). Deadline 2026-12-24 23:59 PST (= 2026-12-25 07:59 UTC).

- Baseline head `0899eed` (S197): native four-job CI run 51728303290, all four `success`.
- First S198 commit `858cf27`: native CI run 51730141614 **failed**. `regression`, `pg16-disposable` and `pg16-authentic-sql-contracts` passed; `complete-main-offline` failed on two overlay-scoped guard assertions (S198-18). The fix is in the next S198 commit. No head is accepted until its four-job CI is green.
- No product or protected behavior changed in S198. Changes: one guard test (two source-scope ratchets scoped to the branch tree), records, register and handoff errata, and a runbook pre-flight.

## 0. Bottom line

- **Deployment is not ready. No gate was closed here.** A Cycle 1 (C1) operational restart requires every C1_SCOPE gate (register status definitions). G05 is C1_SCOPE and OPEN. Full predeployment requires G10 and G11 (labelled FULL_SCOPE) and G14–G17 (the S156 full-predeployment gates). All six are OPEN.
- **Where this audit could check mechanically or by targeted reading, the code matches the governing requirements.** Every import in server/ and scripts/ resolves, every named import is exported by its target, every bare import is declared, every server module is named by a test, and production dependencies have zero npm advisories. The paid provider is reached through one client (`fids.mjs`) that claims a one-use reservation before any GET. The STOP, budget and rights outcome comes from the protected runtime, outside this repository. Destructive SQL is confined to one fenced, count-checked retirement function and to DDL emitters that execute nothing. No shell script contains destructive SQL or calls a provider.
- **Real gaps:** (1) S198-01 (G14/G16): each protected attestation wake attests the same first eligible shard of the same first active day, so other shards are not reached. This needs an owner decision. (2) S198-19: ten tests skip in the branch tree, five of them keyed to an `AGENTS.md` banner the file no longer starts with. (3) The first S198 commit failed CI (S198-18); its fix must be proven green.
- **Live evidence:** the ten Replit-repo runs cited by CLOSED rows read back as `completed/success`. The nine relay-repo runs cannot be read from this session. The relay repository is public and readable by git, but its Actions run data needs API access, which returns HTTP 403 here. G02, G03, G04 and G08 therefore rest on register text.

## 1. Scope, method and limits

Method, in order:
1. Governing hierarchy: `CURRENT_GOVERNANCE/README.md`, `DOCUMENT_STATUS_MATRIX.md` and `CONFLICTS_AND_PRECEDENCE.md` (its "December 19" section is the stage-specific Phase 6B interpretation). Signed scientific, rights and STOP evidence, and current execution evidence, sit above the base plan. Green CI is not deployed operation.
2. Gate definitions: `UV022_FINAL_PREDEPLOYMENT_CLOSURE.md` status definitions, the state table (G01–G13), the predeployment table (G14–G17) and S156.
3. Static probe over the 682 tracked files (`2026-12-24_S198_static_audit_probe.mjs`, read-only): imports and exports, path references, silent-failure patterns, destructive statements, secret-shaped literals, workflow hygiene, test reach.
4. Targeted reading of protected paths: the empty catches, the paid provider path, the retirement delete path, the attestation reader, the enrollment expiry scan, the primary scheduler, and the owner shell scripts' fallbacks.
5. Live readback of cited runs through the GitHub API. The relay repository is not readable from this session.
6. Hygiene greps: workflow pinning and permissions, shell fallbacks, secret-shaped literals (values never printed), test skip reasons and test reach.

Limits:
- About 25,000 server and scripts lines were not read line by line. The probe covers structure; targeted reading covers the sites named here.
- The probe counts catch-to-null and catch-to-false patterns in 20 files. Those were spot-checked, not read one by one.
- STOP, budget and rights admission (`liveAdmission`) lives in the protected runtime. This audit verified the calls, not the admission's outcome.
- The PG16 authentic job runs only in hosted CI.
- The complete-main overlay's main-origin files were not audited line by line. The guard test that scans them was scoped instead (S198-18).

## 2. Area verdicts

| Area | Verdict | Evidence |
| --- | --- | --- |
| Syntax and structure | PASS | 242 code files pass `node --check`; 12 shell scripts pass `bash -n` |
| Import and export integrity | PASS | 485 import edges scanned; 0 missing named exports; 0 undeclared packages; 0 unresolved imports in server/ or scripts/. The 11 unresolved edges are all in tests/: 7 point at overlay-only `.ts` modules (6 static, 1 dynamic) and 4 are string fixtures (S198-11) |
| Dependency advisories | PASS | `npm audit --omit=dev`: 0 |
| Test reach | PASS for server/; gaps for scripts/ | every server module is named by a test; 8 scripts are named by no test (4 `.mjs`, 4 `.sh`) (S198-12) |
| Silent failures | PARTIAL | 14 empty catches in 10 files: 13 in `.mjs`/`.js` (under the ratchet) and 1 rollback in a shell script (outside it). One misclassification (S198-04); one scientific-semantics question (S198-03) |
| Paid provider path | PASS on structure; live admission UNVERIFIED here | the provider host names appear only in `fids.mjs`. The transport awaits a one-use claim before the GET; the reservation port requires custody, live admission, an ACTIVE row and a live review window (S198-14) |
| Destructive operations | PASS | 4 files contain destructive statements. The one DELETE path (`closed-epoch-retirement.mjs`) is fenced and count-checked; the three DDL emitters contain SQL text only. No shell script contains destructive SQL (case-insensitive check) |
| Workflow hygiene | PASS | 4 workflows; one `permissions:` block each; no `pull_request_target`; no `continue-on-error`; all 68 `uses:` lines pinned to 40-character SHAs. In workflows, `|| true` appears only in two worktree-cleanup lines |
| Shell fallbacks | REVIEWED, fail closed (S198-20) | across scripts and workflows: 11 `|| true` lines and 12 `2>/dev/null` lines. The reviewed fallbacks feed fail-closed checks |
| Secrets | PASS with owner checks | no private-key blocks, GitHub tokens, AWS or Slack keys in tracked files. 17 files contain password-bearing URL literals; 3 pair a password with a production-style role name (S198-08) |
| Retention and preservation code | PASS on structure, OPEN on evidence | retirement gates present; one-wake runs `PRIVATE_RETENTION` only when the primary is verified. G05 needs host PITR and backup receipts that code cannot produce |
| Test skips | FAIL for coverage | 10 tests skip in the branch tree: 2 need the PG16 disposable environment, 3 need files this tree lacks, 5 are keyed to an `AGENTS.md` banner it no longer carries (S198-19) |
| Closure register | CONFLICTS | G07 and G08 state cells disagree with their own rows. A failed run cited by the OPEN G05 row is described there as a preserved historical incident (S198-09) |
| Governance path references | DRIFT | 20 path references do not resolve in this tree: 9 in the overlay-only workflow (by design), 11 in governance and agent documents (S198-10) |
| Guard tests | PASS on the branch tree; CI failure fixed | 9 tests. The two source-scope ratchets are scoped to the branch tree after the overlay failure (S198-18) |

## 3. Gate status

Register states are quoted from the register. A run "read back" means the GitHub API returned it in this session: `success` means `completed/success`. "Relay, not readable" means the relay repository's API returns HTTP 403 here.

| Gate | Register state | Scope | Cited runs | What blocks it |
| --- | --- | --- | --- | --- |
| G01 | CLOSED | C1_SCOPE | 51287840910 success | none recorded in row |
| G02 | CLOSED | C1_SCOPE | 51261770028 relay, not readable | relay read access to confirm |
| G03 | CLOSED | C1_SCOPE | 51232842545, 51465383737 relay, not readable | same |
| G04 | CLOSED | C1_SCOPE | 51290477550, 51290477657, 51292468646, 51466736651, 51470090958 relay, not readable | same |
| G05 | **OPEN** | C1_SCOPE | 51470136116 success; 51439733600 failure, described in its row as the preserved historical 408-due-packet incident | host PITR and backup receipts; due-only SQL readback after enable (owner and host). **Blocks any C1 operational restart** |
| G06 | CLOSED (S125) | C1_SCOPE | 51280244270, 51366328304 success | later heads need their own four-job CI; `858cf27` does not pass (S198-18) |
| G07 | CLOSED | C1_SCOPE | 51288999047, 51470135527, 51470170939, 51470170994, 51470171112 success | its row says "G07 remains OPEN until one actual `UV022_BRANCH_ONE_WAKE_NO_PROVIDER` execution" (S198-09) |
| G08 | CLOSED (C1 scheduling capability) | C1_SCOPE | 51424263164, 51466736651 relay, not readable | its row says "No new PR51 native receipt yet; no paid reservation inferred" (S198-09) |
| G09 | CLOSED (PREPARE) | C1_SCOPE for PREPARE; FULL for other POST | 51372192770, 51470170994 success | the row's own scope split |
| G10 | OPEN | FULL_SCOPE | 51372192770 success (SQL catalog matched) | the row records that the signed POST acquisition route and settlement admission are not yet established; association policy and independent reviewer (owner and reviewer) |
| G11 | OPEN | FULL_SCOPE, not a C1 veto | none cited | "authentic independently signed successor plan, rights, budget, rollover still absent" (register) |
| G12 | CLOSED (S125 C1) | C1_SCOPE | 51282199942, 51372192770, 51470135527 success | per-request live admission remains mandatory (protected runtime) |
| G13 | CLOSED (S125 C1 startup) | C1_SCOPE | none cited in row | none recorded |
| G14 | OPEN | FULL (S156) | none | "actual protected PRE attestation and scheduling integration missing" (register). S198-01 coverage; S198-02 T-24 scope; independent signer and association policy (owner and reviewer) |
| G15 | OPEN | FULL (S156) | none | register: "later settlement integration, authentic applicable packages and live ACL/comm…" (the row continues) |
| G16 | OPEN | FULL (S156) | none | register: "deadline-pressure and protected end-to-end timing proof outstanding". S198-01 limits deadline coverage |
| G17 | OPEN | FULL (S156) | none | register: "not a complete historical audit or live successor commissioning" |

Scope facts: G10 and G11 are labelled FULL_SCOPE in the register. G14–G17 appear in the predeployment table and in S156 as the full-predeployment gates; their rows carry status only.

## 4. Findings

Severity: High = blocks the scientific or deployment goal; Medium = material gap or integrity issue; Low = hygiene; Info = verified, no action.

### S198-01 — High (G14, G16): attestation coverage stops at the first shard

Verified by reading. The later-PRE reader (`makeLaterPreInput`, `signed-day.mjs`) keeps `previousDay`, `previousShards` and `memberCursors` in a closure. Each protected wake is a new process, so all three start empty. The day is therefore always the first active day in the reader's order, and the shard is always the first eligible one (in `readSignedDay`, with no `afterShardIndex`, the chosen shard is `eligible[0]`).

Effect: each run attests the first eligible shard of the first active day. Other shards and days are not reached while that shard stays eligible, so their members can expire unattested. S197 raised the page to 96 members, which covers one whole shard per wake. It cannot reach another shard.

Options (owner or reviewer decision; not implemented):
- **A. Durable cursor for the attestation lane (recommended).** Store the last (day, shard) per day in a small table; read it at wake start; write it after a verified issue. Needs an owner-installed SQL object and an independent review of the new state. Does not change the production PRE selector.
- **B. Presence-aware shard skipping in the shared reader.** Skip shards whose live members are all attested already. Stateless, but it changes `readSignedDay`, which production PRE also uses, so it needs a reviewed change and PG16 tests.
- **C. Loop within a wake.** Rejected for now. A fully attested first shard still uses the page budget, so later shards starve whenever the first shard holds 96 or more members. Fixing that needs a presence filter before the budget, which is option B.

### S198-02 — Medium (G14 scope): T-24 and native-tier members sit outside the attestation path

Register and S196 F1. The T6 conditional standalone path is the only one attested. Needs a reviewed scoped SQL read (owner install) and a scope decision. Not changed.

### S198-03 — Medium (scientific semantics; scientific owner decision): optional-peer read errors become absence

`pre.mjs` has two catches on the optional-peer path. The inner per-row catch skips one peer, with the comment `One optional peer is not authority over independent FIDS.`. The outer catch returns `[]` for the whole read. A read failure therefore looks like the absence of an optional observation.

The governing text does not settle this case directly. The nearest rule is the status matrix requirement to distinguish unknown from absent (row E: "honestly distinguish physical observation from schedule proxy and unknown"). Whether a failed optional read becomes UNAVAILABLE with a reason, or stays absent, is a scientific decision. Not changed.

### S198-04 — Low (diagnostics; fix pending hosted PG16): the enrollment clock refusal is reclassified as uncertain

`server/collection/production.mjs:1110`: `fail("ENROLLMENT_EXPIRY_CLOCK")` runs inside a `try` whose empty `catch{}` swallows the refusal. Control then reaches `uncertain++` and `break` (line 1113). Verified by reading: no expiry is recorded on this path, and the scan halts. The named failure is lost, so the diagnosis is wrong even though the outcome is safe. Not changed here: the fix alters a protected status path and must be verified on hosted PG16. Recommended: move the clock comparison out of the `try`, keep only the query inside it, and add a PG16 case.

### S198-05 — Low: 14 empty catches, classified

The ratchet covers 13 sites in `.mjs`/`.js` files (9 files). Eleven are cleanup, release, report, or a parse of a 2xx ACK body. `production.mjs:435` is a receipt read: a failure sets `verified=false`, which holds the run (fail closed, reason lost). `production.mjs:1110` is the misclassified clock refusal (S198-04). A fourteenth site, a rollback in `scripts/uv022-maintenance-owner-pause-and-audit.sh:119`, sits in a shell script the ratchet does not scan. Section 5 lists each site.

### S198-06 — Low (G08 evidence): a 2xx dispatch with an unparseable body is recorded with a null run ID

`scripts/uv022-primary-cycle-intent-scheduler.mjs:144`: `let data=null;try{data=await response.json()}catch{}`. The one-use intent marker (S114) prevents replay, so there is no double dispatch. But a null run ID is not a usable receipt. G08's row asks for "original scheduled slots, cross-process restart/no-replay discipline" evidence. Recommendation: treat a 2xx without a parseable run ID as an unreceipted acknowledgement and hold for owner review. Not changed: the status string may be consumed elsewhere.

### S198-07 — Low: one-wake retention report is best-effort

`server/collection/one-wake.mjs:89` swallows a rejected report. Retention does not depend on it: retention runs only when the primary is verified (`verifiedPrimary()`), otherwise `PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD`.

### S198-08 — Medium (owner check): password-bearing URL literals in 17 files

The probe finds password-bearing `postgres://` URL literals in 17 files: the workflow, one script and 15 tests. Values were not printed; the check reported only the user, host, password length and character classes.
- Most are localhost CI service containers (`localhost:5432`, roles `postgres`, `neondb_owner`, `phase5_fids_pre_writer_cd_ciuser01`), RFC 2606 placeholder domains (`example`, `invalid`), or Neon-style hosts with placeholder names (`ep-example`, `ep-demo-pooler`).
- Three pair a password with a production-style role name and a template host: `tests/operator-configured-plan.test.mjs:152` (`phase7_expiry_reader_prod20261120`) and `tests/uv022-branch-retention-runtime.test.mjs:8` (`phase5_primary_fids_expiry_prod20261116` and `phase5_retention_reader_prod20261114`).

Owner to confirm: the CI passwords are throwaway service values matching no production credential (rotate if not), and the three production-named literals are fixture values. If any was ever a real password, rotate that role.

### S198-09 — Medium (register integrity): two state-versus-narrative conflicts

- **G07** is CLOSED in its state cell. Its own row says "G07 remains OPEN until one actual `UV022_BRANCH_ONE_WAKE_NO_PROVIDER` execution". Its later runs (51470135527, 51470170939, 51470170994, 51470171112) read back as success. Owner to confirm which governs.
- **G08** is CLOSED ("C1 scheduling capability"). Its row says "No new PR51 native receipt yet; no paid reservation inferred", and its earlier-evidence text still asks for primary-scheduler commissioning on a persistent process. Owner to confirm the closure basis.
- **G05** (OPEN) cites run 51439733600, which read back as `failure`. The row describes it as the preserved historical 408-due-packet incident, so it is evidence of that incident, not a current failure.

Not an error: the "S118 CURRENT: 9 OPEN / 4 CLOSED" line is a correctly labelled historical snapshot in the S118 section. An earlier draft of this audit called it stale; that was wrong.

### S198-10 — Low (documentation drift): 20 path references do not resolve in this tree

- `.github/workflows/uv022-offline.yml`: 9 references to overlay-only paths (`migrations/staged/V0079…V0106`, `scripts/v39_phase6_empty_private_schema_owner_chain_v39.mjs`, and one test). By design: they resolve only in the complete-main overlay.
- `AGENTS.md`: 4 references: `server/runtime.mjs` (the live path is `server/collection/runtime.mjs`), `scripts/v39_phase7_preservation_logins_owner_v39.mjs` (2) and `scripts/v39_phase5b_progress_report_v39.mjs`.
- `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md`: 4 references: `server/runtime.mjs` (2), `scripts/v39_phase7_preservation_logins_owner_v39.mjs` and `TIERS/README.md`. Historical register entries are not edited.
- `GOVERNANCE.md`: 3 `TIERS/…` links relative to `CURRENT_GOVERNANCE/`. The files are at `CURRENT_GOVERNANCE/TIERS/…`.

The `v39_*` scripts are cited as main evidence and are absent from this branch tree.

### S198-11 — Info: the 11 unresolved import edges are all in tests/

- Overlay-only `.ts` modules (7): `tests/pre-native-parity.mjs` (3), `tests/physical-native-target.mjs` (2), `tests/history-native-readback.mjs` (1), and `tests/history-native-pg16.mjs` (1, a dynamic import). These four files run only in `complete-main-offline`, inside `.uv022-main`.
- String fixtures (4): `tests/one-wake.test.mjs` (2, `./scripts/uv022-one-wake-runtime.mjs`) and `tests/uv022-branch-release-audit.test.mjs` (2, `../server/b.mjs`, `../server/missing.mjs`).

### S198-12 — Low (test reach): 8 scripts are named by no test

- `.mjs` (4): `scripts/uv022-cycle2-native-date-parity.mjs` and three `scripts/uv022-retention-native/v39_*.mjs`. All four are run by the offline workflow (`uv022-offline.yml` lines 172 and 187).
- `.sh` (4): `scripts/uv022-maintenance-owner-pause-and-audit.sh`, `scripts/uv022-owner-enable-branch-only-offline-ci.sh`, `scripts/uv022-owner-preserve-cron-clock.sh` and `scripts/uv022-owner-reject-pending-cron-disable.sh`. These are owner scripts with no test by name. They concern the Cron and pending-disable state that G02 and G08 rely on.

Corrections: `uv022-branch-post-lifecycle-preflight.mjs` is named by `tests/uv022-branch-isolated-release-authority.test.mjs`, so it is covered. Every server module is named by at least one test.

### S198-13 — Info: Cycle 2 and scheduler modules are referenced only by tests

The probe lists 13 modules referenced only by tests, including the Cycle 2 planners, the DDL emitters and `scripts/uv022-primary-cycle-intent-scheduler.mjs`. This is consistent with G11 OPEN. The scheduler's production status is part of G08's open question (S198-09).

### S198-14 — Info (verified by reading): provider egress and the paid path

Provider HTTP exists in one file: `server/collection/fids.mjs` (`createFidsTransport`, `readEntityOnce`). A search of server/ and scripts/ for the provider names (`aerodatabox`, `rapidapi`, `adsbexchange`, `api.weather`, `noaa.gov`) matches only `fids.mjs`. No shell script calls `curl` or `wget`. The transport is imported only by `production.mjs`. Before any GET, the transport awaits `claimDispatchOnce` from the reservation port. The reservation port returns HOLD_SCOPE_OR_STOP unless custody and `liveAdmission` both pass, the row is ACTIVE, and the review window is live. The `requestImpl` test seam is refused unless the process runs under GitHub Actions with the disposable fixture password and no DATABASE_URL or provider key.

Not verified here: the internal outcome of `liveAdmission`, which is in the protected runtime.

### S198-15 — Info (verified by reading): destructive operations

The only JavaScript DELETE is in `server/collection/closed-epoch-retirement.mjs`. Its gates: the exact closed day is the scope; the fence lock is held; the authority row is consistent; the DB clock is monotonic; the packet inventory matches the final closure; counts match; a final clock window applies; any mismatch returns HOLD. The three DDL emitters contain SQL text only (test-guarded). No shell script contains destructive SQL. The only shell `rm -rf` calls remove temporary directories created by `mktemp`.

### S198-16 — Info (verified): workflow and supply-chain hygiene

Four workflows, each with one `permissions:` block; no `pull_request_target`; no `continue-on-error`; 68 `uses:` lines, all pinned to 40-character SHAs. No secret-shaped strings (private-key blocks, GitHub tokens, AWS or Slack keys) in tracked files. No `TODO`, `FIXME` or `debugger` in server/, scripts/ or tests/ (`.mjs`, `.js`, `.sh`). Production dependencies: 0 advisories.

### S198-17 — Info (correction to S197): attestation handoff bound

S197 raised the handoff bound from 200000 to 4194304 bytes. The association verifier caps a wire payload at 16000 bytes, so 96 maximum-size wires need about 2.4 MB. Test 5 of `tests/uv022-pre-attest-window-coverage.test.mjs` checks the arithmetic. The estimate uses the verifier cap, not a measured production wire; the first owner run will show the measured size.

### S198-18 — High (CI gate; fixed in the next S198 commit): the overlay job failed on the first S198 commit

Evidence: run 51730141614 on `858cf27`. `regression`, `pg16-disposable` and `pg16-authentic-sql-contracts` passed. `complete-main-offline` (job 159917023152) failed on two assertions in `tests/uv022-static-integrity.test.mjs`, run inside `.uv022-main`:
- the empty-catch ratchet found empty catches in main-origin files (for example `scripts/v39_phase5_replit_receiver_deployment_readonly_once.mjs`, 3) that the branch baseline does not list;
- the destructive-statement allowlist found main-origin files (for example `scripts/v39_phase6_closed_epoch_retirement_v39.mjs`) that the branch list does not list.

Cause: the two ratchets scan `server/` and `scripts/` in whatever tree they run in. The overlay tree contains the original main's code, which the branch's reviewed lists do not cover. The guard was not scoped to branch-owned files.

Fix: the two source-scope ratchets now skip when the test file runs under a `.uv022-main` path, and the skip reason shows in the output. They still run in the regression job on the branch tree. Checks: branch tree, 9 of 9 pass; overlay-shaped copy, 7 pass, 2 skipped (the two ratchets), 0 fail. The other seven guards run in both places.

Process note: my first CI wait printed `exit 0`, but that status came from the shell's last command (`tail`), not from `gh`. The run had failed. That notification was misleading.

### S198-19 — Medium (test coverage): ten tests skip in the branch tree

- **2 need the PG16 disposable environment**: `tests/original-lanes-pg16.test.mjs` (`active` is `process.env[name] === "1"`). They run in the `pg16-disposable` job.
- **3 need files this tree lacks**: two in `tests/source-native-bridge.test.mjs` (they skip when the native or workflow paths are absent) and one in `tests/uv022-automation-coverage.test.mjs` (it skips when `.replit` is absent, and the branch tree has no `.replit`). They run only where those files exist.
- **5 are keyed to an `AGENTS.md` banner**: `tests/uv022-branch-admission-observations.test.mjs` (2, the S075 checks) and `tests/uv022-checkpoints-progress.test.mjs` (3, the S076 checks) run only if `AGENTS.md` starts with `> **MANDATORY NEXT-GPT CONTINUATION HANDOFF`. The branch's `AGENTS.md` starts with `# S192 …`, so these five never run in the branch tree. Whether they run in the overlay depends on the main `AGENTS.md`, which this audit did not read.

These five cover checkpoint-archive and governance-navigation assertions. They are not fixed here: changing the gate changes what they assert, which is an engineering decision. Options: re-key the gate to the current handoff format and review what fails, or remove the gate and update the assertions.

### S198-20 — Low (owner scripts; reviewed): shell fallbacks fail closed

- Across scripts and workflows: 11 `|| true` lines (2 in workflows, 9 in scripts) and 12 `2>/dev/null` lines.
- `uv022-replit-owner-review.sh` (the runbook's step 0): the hosted-tree read and the release-path read each fall back to empty. An empty tree pin or a mismatched path triggers HOLD, so both fail closed. Its temporary directories come from `mktemp`.
- `uv022-retention-relay-cutover.sh`, `uv022-owner-enable-manual-protected-probe.sh` and `uv022-maintenance-owner-pause-and-audit.sh`: each fallback feeds a fail-closed comparison (`stop`, `HOLD`, or a required match).
- `uv022-owner-release-cutover.sh`: the `prior` read (line 139) only counts preserved scopes. The `value` read (line 155) fails closed: any value other than `false` is reported as requiring `false`. How the counted `prior` is used later in the script was not traced.
- `uv022-owner-rebind-branch-code-pins.sh` (the runbook's step 4) contains no fallbacks.

## 5. Empty-catch classification (14 sites)

| Site | Purpose | Verdict |
| --- | --- | --- |
| `server/collection/one-wake.mjs:89` | best-effort report | acceptable (S198-07) |
| `server/collection/original-lanes.mjs:131` | session release | acceptable |
| `server/collection/production.mjs:102` | rollback after failed transaction | acceptable |
| `server/collection/production.mjs:435` | receipt read; failure sets verified=false and holds the run | fail closed, reason lost |
| `server/collection/production.mjs:1110` | expiry clock refusal | misclassified (S198-04) |
| `server/collection/signed-day.mjs:1426` | rollback | acceptable |
| `scripts/uv022-branch-existing-actors-readonly.mjs:168-169` | release and pool end | acceptable |
| `scripts/uv022-operator-audit.mjs:246` | local branch name for the report | acceptable |
| `scripts/uv022-primary-cycle-intent-scheduler.mjs:144` | JSON body of a 2xx ACK | null run ID (S198-06) |
| `scripts/uv022-protected-sql-plan-candidate-readonly.mjs:164` | rollback | acceptable |
| `scripts/uv022-readonly-role-catalog.mjs:144-145` | rollback and client end | acceptable |
| `scripts/uv022-maintenance-owner-pause-and-audit.sh:119` (shell; outside the ratchet) | rollback | acceptable |

## 6. Repairs made in S198

No product or protected behavior changed. Changes:
1. `tests/uv022-static-integrity.test.mjs` (new, 9 tests): broken imports, missing exports, undeclared packages, the empty-catch ratchet and its stale-baseline check, the destructive-statement allowlist and its stale-entry check, and the no-execution check for the DDL emitters. The first test asserts at least 200 import statements parse, so a broken parser cannot pass trivially. The two source-scope ratchets are scoped to the branch tree (S198-18).
2. This checkpoint and the read-only probe `2026-12-24_S198_static_audit_probe.mjs`.
3. Register and handoff S198 entries, with errata (S198-09, S198-10). Accepted history is not edited.
4. Runbook `RUNBOOK_UV022_OWNER_S197.md`: pre-flight checks (local suite, relay access check) before step 3.

## 7. Decisions taken and why

- **Not changed: S198-01 (attestation coverage).** A durable cursor needs an owner-installed SQL object, and a presence-aware reader changes shared production selection. Both need review and PG16 evidence. Recommended: option A.
- **Not changed: S198-03 (optional peers).** It changes scientific feature status, which is a scientific decision.
- **Not changed: S198-04 and S198-06.** Each changes a protected status mapping and must be verified on hosted PG16, or against the consumers of the status string.
- **Not changed: S198-19 (inactive tests).** Re-keying a gate changes what the tests assert.
- **Not changed: accepted register text.** Errata are recorded instead.
- **Changed: S198-18.** The two ratchets that failed in the overlay are scoped to the branch tree, which is the scope they were written for.

## 8. What the owner must decide or do (ordered)

1. Decide S198-01: option A (recommended) or B. Option A needs an owner-approved SQL install and independent review. Without a decision, each protected attestation run covers only the first shard of the first active day.
2. Decide S198-03 with the scientific owner: how an unavailable optional observation is recorded.
3. Confirm the G07 and G08 states (S198-09).
4. Confirm the password literals (S198-08): the CI service passwords are throwaway, and the three production-named literals are fixtures. Rotate any that are not.
5. Decide S198-19: re-key or remove the five banner-gated tests.
6. Provide relay Actions read access (or verify the nine relay runs directly), so G02, G03, G04 and G08 can be read back.
7. Runbook step 3 (pin cut to the final green head) remains an explicit owner GO decision.
8. G05 needs host PITR and backup receipts, and due-only SQL readback after enable. Without them, no C1 operational restart is legal under the register's rules.

## 9. Verification record (S198)

- Static probe (`2026-12-24_S198_static_audit_probe.mjs`): 682 tracked files; 242 code files; 100 server and scripts source files; 485 import edges; 0 missing exports; 0 undeclared packages; 0 zero-reference source files; 11 unresolved edges, all in tests/ (S198-11); 20 path references (S198-10); 17 password-bearing URL files (S198-08).
- Guard tests (`tests/uv022-static-integrity.test.mjs`): branch tree 9 of 9 pass. Overlay-shaped copy: 7 pass, 2 skipped, 0 fail.
- Full local suite on the final tree: the count is recorded in the register's S198 entry.
- Syntax: 242 code files (`node --check`); 12 shell scripts (`bash -n`).
- Dependency audit: `npm audit --omit=dev`: 0 advisories.
- Live readback (Replit repository): 10 runs cited by CLOSED rows read back `completed/success`. G05's cited runs: 51470136116 success; 51439733600 failure (historical, per its row).
- Relay repository: 9 runs cited by CLOSED rows are not readable (API HTTP 403; public git read only).
- Native CI: `0899eed`, run 51728303290: four jobs success. `858cf27`, run 51730141614: three jobs success, `complete-main-offline` failure (S198-18). The final S198 head's run is listed in the S198 chat summary and on the branch's Actions page.
