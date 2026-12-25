# S198 — full governance and code audit of UV022 Phase 6B (server/, scripts/, tests/, workflows, register)

Date: 2026-12-25 about 05:30 UTC (2026-12-24 about 21:30 PST). Deadline 2026-12-24 23:59 PST (= 07:59 UTC).
Baseline head: `0899eed` (S197). Native four-job CI run 51728303290 on `0899eed`: regression, pg16-disposable, pg16-authentic-sql-contracts, complete-main-offline all `success`.
No production behavior changed in S198. Repairs in S198 are guards, records and register errata (section 6).

## 0. Bottom line

- **Deployment is not ready, and no gate was closed here.** The closure register's own rules say: a Cycle 1 (C1) operational restart needs every C1_SCOPE gate, and G05 (retention proof) is C1_SCOPE and OPEN. Full predeployment needs G10, G11, G14, G15, G16 and G17 (the six FULL_SCOPE gates, all OPEN; S156 states the full-predeployment deadline for them as Dec 24 23:59 PST).
- **The code does what the governing documents require in the places this audit could check.** Structural integrity is clean: all 242 server/scripts/tests code files and all 12 shell scripts parse; all 485 import edges in server/ and scripts/ resolve; no named import refers to a missing export; no bare import is undeclared; production dependencies have zero npm advisories; every server module is imported by at least one test. The paid provider is reachable only through one client, behind commissioning, live admission, an ACTIVE reservation and a one-use claim before the GET. Destructive SQL is confined to one fenced, count-checked retirement function and to DDL emitters that execute nothing.
- **Real engineering gaps remain, and they sit in the gates that matter most for scientific preservation.** S198-01 (G14/G16): each protected attestation wake attests the same first eligible shard of the same first active day, so other shards and days are not covered. S197 fixed only coverage within a shard. The fix changes either durable state (an owner-installed SQL object) or the shared production PRE reader, so it needs a decision, not a silent change (section 4).
- **The closure register has integrity problems the owner should fix**: a stale summary line, and two gates whose state cell and narrative disagree (S198-09).
- **Live evidence:** all 10 Replit-repo runs cited by CLOSED rows read back as `completed/success`. The 9 relay-repo runs cannot be read from this session (access not enabled), so G02, G03, G04 and G08 rest on register text.

## 1. Scope, method and limits

Method, in order:

1. Governing hierarchy: `CURRENT_GOVERNANCE/DOCUMENT_STATUS_MATRIX.md` and `CONFLICTS_AND_PRECEDENCE.md` (read in full). Precedence: README → status matrix → signed scientific/rights/STOP/budget evidence and current execution evidence → applicable scoped base plan and later adopted correction. Green CI is not deployed operation. Engineering status, protected actor startup and scientific observations are separate things (December 19 interpretation).
2. Gate definitions: `UV022_FINAL_PREDEPLOYMENT_CLOSURE.md` section 3 (main G01–G13 table), the predeployment table at line 138 (G14–G17 and their required closures), and S156.
3. Static audit of every tracked file (682 tracked files; probe in `2026-12-24_S198_static_audit_probe.mjs`, read-only): imports and exports, broken path references, orphan modules, silent-failure patterns, destructive statements, secret-shaped literals, workflow hygiene, syntax, dependency advisories, test reach.
4. Targeted reading of the protected paths: silent catches, catch-to-null validators, the paid provider path, the retirement delete path, the attestation reader and sweep, the enrollment expiry scan, the primary scheduler.
5. Live readback of cited closure runs (GitHub API, read-only).

Limits, stated plainly:
- About 25,000 lines of server/ and scripts/ were not read line by line. The probe covers structure. Targeted reading covered the paths named above.
- Of roughly 45 catch-to-null or catch-to-false sites, about 12 were read. The rest are unreviewed. `receipt.mjs` (7), `signed-day.mjs` (4), `post.mjs` (3), `pre-queue.mjs` (3), `review-wake.mjs` (3), `packet.mjs` (3), `protected-runtime.mjs` (2) and `production.mjs` (1) were not read individually.
- The STOP, budget and rights truth is established by the protected runtime's `liveAdmission`, which is not in this repository. This audit verified the calls, not the admission's outcome.
- The PG16 authentic job runs only in hosted CI. Local tests cannot exercise it.

## 2. Area verdicts

| Area | Verdict | Evidence |
| --- | --- | --- |
| Syntax and structure | PASS | 242/242 code files, 12/12 shell scripts parse |
| Import and export integrity | PASS | 485 edges; 0 missing named exports; 0 undeclared packages; 0 broken relative imports in server/ or scripts/ (the 10 flags in the probe are in tests/: 6 overlay-only `.ts` references, 4 fixture strings; see S198-11) |
| Dependency advisories | PASS | `npm audit --omit=dev`: 0 |
| Test reach | PASS, one gap | every server module is named by a test; 5 scripts are not, 4 of them run only in workflows (S198-12) |
| Silent failures | PARTIAL | 13 empty catches in 9 files, classified (section 5); catch-to-null validators fail closed by construction where read; one real misclassification (S198-04); one semantic risk for scientific review (S198-03) |
| Paid provider path | PASS on structure, UNVERIFIED on live admission | `fids.mjs` is imported only by `production.mjs`; transport awaits `claimDispatchOnce` before `readEntityOnce`; reservation requires custodyReady, liveAdmission, ACTIVE state and review liveness; test seam `requestImpl` is guarded to GitHub Actions with the disposable fixture password and no DATABASE_URL or provider key |
| Destructive operations | PASS | 4 files. One DELETE path (`closed-epoch-retirement.mjs`) holds a fence, verifies authority state, DB clock, inventory and counts, and returns HOLD on any drift. Three DDL emitters contain SQL text only; they call no query, execute, psql or process API |
| Workflow hygiene | PASS | 4 workflows; each has `permissions:`; no `pull_request_target`; no `continue-on-error`; all `uses:` pinned to commit SHAs; `|| true` appears only in two worktree cleanup lines |
| Secrets | PASS with one owner check | no private key blocks, GitHub tokens, AWS or Slack keys in tracked files. Password-shaped literals in `uv022-offline.yml` target localhost CI services (S198-08) |
| Retention and preservation code | PASS on structure, OPEN on evidence | retirement gates present; one-wake runs `PRIVATE_RETENTION` only when the primary is verified. G05 needs host PITR and backup receipts that code cannot produce |
| Closure register | FAIL on integrity | stale summary, two state/narrative conflicts (S198-09) |
| Governance path references | DRIFT | several stale paths in AGENTS.md and the register (S198-10) |

## 3. Gate-by-gate status (register state, what this audit verified, what blocks it)

Register states are quoted. "Verified" means read back from GitHub in this session.

| Gate | Register state | Scope | Verified here | Code present | What blocks it (who acts) |
| --- | --- | --- | --- | --- | --- |
| G01 | CLOSED | C1 | run 51287840910 success | census workflow and scripts | none recorded |
| G02 | CLOSED | C1 | relay run not readable | — | re-verification needs relay access |
| G03 | CLOSED | C1 | relay run not readable | — | same |
| G04 | CLOSED | C1 | relay runs not readable | relay PR48 claim not verified | same |
| G05 | **OPEN** | **C1** | — | retirement fence and gates; one-wake retention gate | host PITR and backup receipts; due-only SQL readback after enable (owner/host). **Blocks any C1 operational restart** |
| G06 | CLOSED | C1 | runs 51280244270, 51366328304 success | offline CI | later heads need their own 4/4 (0899eed is 4/4) |
| G07 | CLOSED in table; narrative says OPEN | C1 | runs 51470135527, 51470170939, 51470170994, 51470171112 success | manual workflow | owner to confirm which state governs (S198-09) |
| G08 | CLOSED (C1 scheduling capability) | C1 | relay runs not readable | primary scheduler (S114/S115), relay native schedule | relay access; narrative conflict (S198-09) |
| G09 | CLOSED (PREPARE) | C1 | runs 51372192770, 51470170994 success | role catalog | none recorded |
| G10 | **OPEN** | FULL | — | POST reservation, claim, transport (`fids.mjs`, `production.mjs`, `post.mjs`, `packet.mjs`) | authentic independent route supply and association policy (independent reviewer); owner install |
| G11 | **OPEN** | FULL | — | Cycle 2 proposal and rollover validators; inert; referenced only by tests | independently signed successor plan, rights, budget, rollover (independent authority and owner) |
| G12 | CLOSED (S125 C1) | C1 | runs 51372192770, 51470135527 success | admission | per-request live admission remains mandatory; later heads need a new exact rebind (runbook) |
| G13 | CLOSED (S125 C1 startup) | C1 | same runs | runtime | same as G12 |
| G14 | **OPEN** | FULL | — | detached PRE attestation (`pre-attestation.mjs`, `pre-attestation-reasons.mjs`, detached sweep, `uv022-pre-attest-execution.mjs`); S197 full-shard page and 4 MiB handoff bound | register: "actual protected PRE attestation and scheduling integration missing". Blockers: independent signer and association policy; scheduling integration; shard fixation S198-01; T-24 and native-tier scope S198-02 |
| G15 | **OPEN** | FULL | — | POST and Packet B code present | independent route supply, exact original-run custody, outcome review, prospective observations (independent and owner) |
| G16 | **OPEN** | FULL | — | retirement (`closed-epoch-retirement.mjs`), retention runtime | "deadline-pressure and protected end-to-end timing proof outstanding"; S198-01 directly affects deadline coverage |
| G17 | **OPEN** | FULL | — | this audit and the S198 guard tests (partial evidence for the call-graph audit) | register: "not a complete historical audit or live successor commissioning" |

Register internal consistency (S198-09): the summary line "S118 CURRENT: 9 OPEN / 4 CLOSED" is stale. The current table shows 10 CLOSED (G01–G04, G06–G09, G12, G13) and 7 OPEN (G05, G10, G11, G14–G17).

## 4. Findings

Severity: High = blocks the scientific or deployment goal; Medium = material gap or integrity issue; Low = hygiene; Info = verified, no action.

### S198-01 — High (G14, G16): attestation coverage stops at the first shard

Verified by reading: the later-PRE reader (`makeLaterPreInput`, `signed-day.mjs`) holds `previousDay`, `previousShards` and `memberCursors` in its closure. Each protected wake is a new process, so all three start empty. The day is therefore always the earliest-deadline active day, and the shard is always the first eligible one (`readSignedDay`: with no `afterShardIndex`, the chosen shard is `eligible[0]`).

Effect: each run attests the first eligible shard of the earliest active day. Other shards and days are not reached while that shard stays eligible. Its members can expire unattested. S197 raised the page to 96 so one shard is covered completely. It cannot reach another shard.

Options (decision required; not implemented here):

- **A. Durable cursor for the attestation lane (recommended).** Store the last (day, shard) per day in a small table, read at wake start, written after a verified issue. Needs an owner-installed SQL object and an independent review of the new state. It does not change the production PRE selector.
- **B. Presence-aware shard skipping in the shared reader.** Skip shards whose live members are all already attested. Stateless, but it changes `readSignedDay` selection, which production PRE also uses, so it needs a reviewed change and PG16 tests.
- **C. Loop within a wake.** Rejected for now. The reader rotates correctly within one process, but a fully attested first shard still consumes the page budget, so other shards stay starved whenever the first shards hold 96 or more members. Fixing that needs a presence filter before the budget, which is option B.

### S198-02 — Medium (G14 scope): T-24 and native-tier members outside the attestation path

Register and S196 F1. The T6 conditional standalone path is the only one attested. Needs a reviewed scoped SQL read (owner install) and a design decision on scope. Not changed.

### S198-03 — Medium (scientific truthfulness; needs a scientific owner): optional-peer read errors become "no observation"

`pre.mjs:439` returns an empty selection when reading optional peer observations fails (`catch{return []}`, with the per-row catch commented as "one optional peer is not authority over independent FIDS"). A transient read error therefore looks like the absence of a real optional observation. The principle in CONFLICTS_AND_PRECEDENCE item 7 and the crosswalk ("missing evidence stays missing") requires that such a failure be recorded as unavailable, with a reason, not as absent. Changing feature status semantics is a scientific decision, so it is not changed here. Decision needed: classify the failure as UNAVAILABLE with a reason code and keep the feature unknown.

### S198-04 — Low (diagnostics; no unsafe effect verified): enrollment clock refusal is reclassified as uncertain

`production.mjs:1110`: `fail("ENROLLMENT_EXPIRY_CLOCK")` runs inside a `try` whose empty `catch{}` swallows it. The code then takes the uncertain path (`uncertain++`, break). Reading the code: no member is counted as expired on this path, and the scan halts, so no unsafe expiry is recorded. The named failure is lost. Not changed: the fix alters a protected enrollment status mapping and must be verified on the hosted PG16 job. Recommended fix: hoist the clock comparison out of the `try`, keeping only the query inside it, and add a PG16 case.

### S198-05 — Low: 13 empty catches in 9 files, classified and ratcheted

All 13 are cleanup, release or best-effort reporting: rollback after a failed transaction, `client.release`, pool end, `git branch` for the report, a JSON parse for an ACK body, and one-wake reporting. Classification and reasons are in the guard test baseline (`tests/uv022-static-integrity.test.mjs`). The guard fails on any new empty catch in server/ or scripts/.

### S198-06 — Low (G08 evidence): a 2xx dispatch with an unparseable body is recorded with a null run ID

`scripts/uv022-primary-cycle-intent-scheduler.mjs:144`. The one-use intent marker (S114) prevents replay, so there is no double dispatch. But G08 requires "two distinct scheduled wake receipts", and a null run ID cannot serve as one. Recommendation: treat a 2xx with no parseable run ID as `DISPATCH_ACK_UNRECEIPTED` and hold for owner review. Not changed in S198 because the status string may be consumed elsewhere.

### S198-07 — Low: one-wake retention report is best-effort

`server/collection/one-wake.mjs:89` swallows a rejected report. The retention decision is not affected: retention runs only when the primary is verified (`verifiedPrimary()`), and the summary is still stored in `safe`.

### S198-08 — Medium (owner check): password-shaped literals in the offline CI workflow

`.github/workflows/uv022-offline.yml` contains `postgresql://` URLs with passwords for the `postgres`, `neondb_owner` and `phase5_fids_pre_writer_cd_ciuser01` roles, all at `localhost:5432` (CI service containers). The values were not printed. Owner to confirm they are throwaway service passwords and match no production credential; rotate if they do.

### S198-09 — Medium (register integrity): stale summary, two state/narrative conflicts

- The summary line "S118 CURRENT: 9 OPEN / 4 CLOSED" predates S125; the current table is 10 CLOSED and 7 OPEN.
- G07 is CLOSED in its state cell, while its own "earlier evidence" text says "G07 remains OPEN until on…". Its newer evidence (runs 51470135527, 51470170939, 51470170994, 51470171112, all success) supports CLOSED, but the owner should confirm.
- G08 is "CLOSED — C1 scheduling capability" while its narrative says the persistent primary is "NOT deployed" and that S123 replaced it with the relay GitHub-native clock. Owner to confirm that the relay clock is the governing mechanism and that its evidence (relay runs) is accepted.

Not edited here: accepted closure text is immutable under the register's rules. These are recorded as errata in this audit and in the S198 register entry.

### S198-10 — Low (documentation drift): stale paths

- `server/runtime.mjs` (AGENTS.md; register) is `server/collection/runtime.mjs` in this tree.
- GOVERNANCE.md links `TIERS/…` relative to its own folder, but the files are in `CURRENT_GOVERNANCE/TIERS/…`.
- `scripts/v39_phase7_preservation_logins_owner_v39.mjs` and `scripts/v39_phase5b_progress_report_v39.mjs` are cited as evidence (register; AGENTS.md). They exist in the original main repository, not in this reduced branch. The branch does not need them, but the register should say so.

### S198-11 — Info: overlay-only test modules

Four `tests/*.mjs` files import `.ts` modules that are not in this branch (`tests/pre-native-parity.mjs`, `tests/physical-native-target.mjs`, `tests/history-native-readback.mjs`, `tests/history-native-pg16.mjs`). They run only in the `complete-main-offline` job, which executes inside the original-main overlay tree (`.uv022-main`). They are not in the local `tests/*.test.mjs` glob. Not a defect; recorded so no one mistakes them for branch tests.

### S198-12 — Low (test reach): four scripts exercised only by workflows

`scripts/uv022-cycle2-native-date-parity.mjs` and three retention native helpers (`scripts/uv022-retention-native/*.mjs`) are run by `uv022-offline.yml` but have no unit test by name. Correction to the first pass: `uv022-branch-post-lifecycle-preflight.mjs` is referenced by `tests/uv022-branch-isolated-release-authority.test.mjs` under its short name, so it is covered.

### S198-13 — Info: Cycle 2 validators are inert

Four Cycle 2 scripts (`uv022-cycle-authority-history.mjs`, `uv022-cycle-calendar-draw-namespace.mjs`, `uv022-cycle-epoch-namespace.mjs`, `uv022-cycle2-proposal-preflight.mjs`, plus `uv022-cycle2-native-calendar-preflight.mjs`) are reached only from tests, consistent with G11 OPEN. The three DDL emitters are guarded by test (no SQL execution, no process start).

### S198-14 — Info (verified): provider egress and the paid path

Provider HTTP exists in one place (`fids.mjs`, function `createFidsTransport`). It is imported only by `production.mjs`. In `createProductionSourcePort` and the POST runtimes, the transport gets a reservation whose `claimDispatchOnce` must succeed before `readEntityOnce`. The reservation port returns HOLD_SCOPE_OR_STOP unless `custodyReady` and `liveAdmission` both return true, the reservation row is ACTIVE, and the review window is live. The `requestImpl` seam is refused unless the process runs under GitHub Actions with the disposable fixture password and no DATABASE_URL or provider key. Relies on: the protected runtime's `liveAdmission` implementing STOP, budget and rights (not in this repository).

### S198-15 — Info (verified): retention deletion

The only JavaScript DELETE is `closed-epoch-retirement.mjs`. Its gates: the exact closed day is the scope; the fence lock is held; the authority row is consistent; the DB clock is monotonic; the packet inventory matches the final closure; counts match; a final clock window applies; it returns HOLD on any mismatch. No retention deletion exists outside it in server/ or scripts/.

### S198-16 — Info (verified): workflow and supply-chain hygiene

Action references are pinned to commit SHAs, workflows set `permissions:`, no `pull_request_target`, no `continue-on-error`. Production dependencies: 0 advisories.

### S198-17 — Info (correction to S197): attestation handoff bound

S197 changed the handoff bound from 200000 to 4194304 bytes after a size argument. The association verifier caps a wire payload at 16000 bytes, so 96 maximum-size wires need about 2.4 MB. The guard test in `tests/uv022-pre-attest-window-coverage.test.mjs` asserts this arithmetic. The estimate uses the verifier cap, not a measured production wire; the first owner run will show the measured size.

## 5. Silent-catch classification (all 13 sites)

| Site | Purpose | Verdict |
| --- | --- | --- |
| `one-wake.mjs:89` | best-effort report | acceptable (S198-07) |
| `original-lanes.mjs:131` | session release | acceptable |
| `production.mjs:102` | rollback after failed transaction | acceptable |
| `production.mjs:435` | receipt check defaults to not verified | fail closed, reason lost; acceptable |
| `production.mjs:1110` | expiry clock refusal | misclassified (S198-04) |
| `signed-day.mjs:1426` | rollback | acceptable |
| `uv022-branch-existing-actors-readonly.mjs:168-169` | release and pool end | acceptable |
| `uv022-operator-audit.mjs:246` | local branch name for the report | acceptable |
| `uv022-primary-cycle-intent-scheduler.mjs:144` | JSON body of a 2xx ACK | recorded as null run ID (S198-06) |
| `uv022-protected-sql-plan-candidate-readonly.mjs:164` | rollback | acceptable |
| `uv022-readonly-role-catalog.mjs:144-145` | rollback and client end | acceptable |

## 6. Repairs made in S198

No production behavior changed. The repairs are:

1. **`tests/uv022-static-integrity.test.mjs` (new, 9 tests).** Guards that fail on: a broken relative import in server/ or scripts/; a named or default import of a missing export; an undeclared bare package; a new empty catch above the reviewed baseline (13 sites); a baseline entry that goes stale; a destructive SQL or filesystem statement outside the reviewed list; a stale reviewed-list entry; and any SQL execution or process start in the three DDL emitters. The first test also asserts that at least 200 import statements parse, so a broken parser cannot pass trivially.
2. **This checkpoint and the probe** `2026-12-24_S198_static_audit_probe.mjs` (read-only; reproduces the static audit).
3. **Register and handoff entries** (S198), with errata for S198-09 and S198-10. Accepted history is not edited.
4. **Runbook** (`RUNBOOK_UV022_OWNER_S197.md`): pre-flight checks added (local suite, relay access check before step 3).

## 7. Decisions taken and why

- **Not changed: S198-01 (shard coverage).** A durable cursor needs an owner-installed SQL object, and a presence-aware reader changes shared production selection. Both need review and PG16 evidence, which cannot be produced inside the remaining window without risking the protected path. Recommended: option A.
- **Not changed: S198-03 (optional peers).** It changes scientific feature status. That is a scientific decision.
- **Not changed: S198-04 and S198-06.** Each alters a protected status mapping and must be verified on hosted PG16 or against consumers of the status string.
- **Not changed: accepted register text.** Errata are recorded instead, per the register's immutability rule.
- **Not changed: CI credentials (S198-08).** Owner action.

## 8. What the owner must decide or do (ordered)

1. Decide S198-01: option A (recommended) or option B. Option A needs an owner-approved SQL install and an independent review. Without a decision, every protected attestation run covers only the first shard of the first active day.
2. Decide S198-03 with the scientific owner: how an unavailable optional observation is recorded.
3. Confirm G07 and G08 states and the stale register summary (S198-09).
4. Confirm the CI database passwords are throwaway (S198-08).
5. Provide relay access (or verify the nine relay runs yourself) so G02, G03, G04 and G08 can be read back.
6. Runbook step 3 (relay pin cut to the final green head) remains an explicit GO decision.
7. Provide G05 receipts: host PITR and backup evidence, and due-only SQL readback after enable. Without them, no C1 operational restart is legal under the register's own rules.

## 9. Verification record (S198)

- Static probe: `2026-12-24_S198_static_audit_probe.mjs` output recorded in this section's source counts (682 tracked; 242 code; 100 server/scripts source; 485 import edges; 0 missing exports; 0 undeclared packages).
- Guard tests: `tests/uv022-static-integrity.test.mjs`, 9 of 9 pass.
- Full local suite on the S198 tree: see the verification line in the S198 register entry for the exact count.
- Syntax: 242/242 code files, 12/12 shell scripts.
- Dependency audit: `npm audit --omit=dev` returns 0 advisories.
- Live readback: 10 Replit-repo runs cited by CLOSED rows (`completed/success`); 9 relay-repo runs not readable from this session.
- Head `0899eed`: native four-job CI run 51728303290, all four `success`.
