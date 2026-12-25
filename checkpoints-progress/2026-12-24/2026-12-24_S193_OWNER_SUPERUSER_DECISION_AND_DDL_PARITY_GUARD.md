# S193 — owner superuser-only decision recorded; authentic DDL parity guard for successor limits

Date: 2026-12-25, about 02:20 UTC (about 18:20 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59 UTC). About 5.5 hours remain.
Previous canonical HEAD: `c61b1fb4b` (S192, hosted CI `51702933907` 4/4 SUCCESS, verified this session).
Result: this checkpoint's commit (to be pushed on top of `c61b1fb4b`).

## 1. Owner decision on the S189 finding

S189 found that `clean.adb_phase6_authorization` was only exercised as the literal
PostgreSQL superuser `postgres`, with no restricted application role holding any grant
on it. The owner answered: "Superuser-only is fine." Recorded here.

**Conflict to resolve with the owner (not resolved by the agent):** the S190 rollover
guard written by the other agent (commit `e5ec5f5be`, carried in `c61b1fb4b`) refuses
to run unless the executing login is a NON-superuser table owner:
`NOT EXISTS(... r.rolname=current_user AND NOT r.rolsuper)` → raises
`UV022_ROLLOVER_EXISTING_NON_SUPERUSER_OWNER_REQUIRED`. The owner's words ("superuser-only
is fine") read as permitting a superuser path, but the guard refuses superuser.
These two statements can both be true only if "superuser-only" meant "not an
application role" and the owner-login (`neondb_owner`, non-superuser per the fixture
identity check in `tests/cycle-authority-owner-pg16.mjs`) is the intended executor.
The agent did not change the guard. Owner must confirm which reading is intended.

## 2. Audit: successor limits vs authentic B0062 CHECK constraints

Source: frozen baseline `migrations/baseline/B0062__v39_schema_baseline_20261001.sql`
at commit `d0739c63a` (ancestor of HEAD); SHA256 pinned by
`tests/production-contract-pg16.sh` as `d23d08926c9622276d9421b41362635a6a0b03d97f5b87e481f73f488185c314`.

Authentic constraints on `clean.adb_phase6_authorization` (14 CHECKs in baseline) and the
candidate's `successorLimits` (`scripts/uv022-cycle-authority-rollover.mjs`):

| column | authentic DDL allows | candidate accepts | verdict |
|---|---|---|---|
| alert_cap_per_parent_day | `= 1900` (base_cap_1900, NOT VALID) and `> 0` | `[1900,1900]` | match |
| unsettled_burst_margin_credits | `>= 0` | `[0,1899]` | candidate stricter; no DDL issue |
| protected_alert_floor | `>= 1000` | `[1000,57900]` | candidate stricter; 57900 is governed ceiling (`MAX_DESIGN_CEILING=57900`, `V3.9_IMPLEMENTATION_LOG.md`) |
| phase6_alert_spend_ceiling | `1..57900` (safety_values) | `[1,57900]` | match |
| daily_soft_stop_margin_credits | `0..1899` (safety_values) and `>= unsettled_burst_margin` | `[0,1899]` + covers unsettled | match |
| production_reconcile_tolerance_credits | `>= 0` | `[0,2147483647]` | match |
| safety_watchdog_poll_ms | `250..60000` | `[250,60000]` | match |
| settlement_initial_wait_seconds | `>= 0` | `[0,2147483647]` | match |
| settlement_poll_interval_seconds | `> 0` | `[1,2147483647]` | match |
| settlement_stable_read_count | `>= 3` | `[3,2147483647]` | match |
| settlement_timeout_seconds | `> 0` | `[1,2147483647]` | match |
| start_admission_tolerance_seconds | `>= 0` | `[0,2147483647]` | match |

Conclusion: no candidate range permits a value the authentic DDL refuses. The S190/S191
failures (1800 base cap) were the only mismatch in this class, and S192 corrected them.
Since that class is cheap to regress silently, it is now guarded (section 3).

## 3. Change: native live-catalog parity guard

- `scripts/uv022-cycle-authority-rollover.mjs`: adds one export line,
  `export {limits as successorLimits, fields as successorFields};`. No behavior change.
- `tests/authority-ddl-parity-pg16.mjs` (new): after the frozen baseline loads into the
  disposable native database, reads `pg_get_constraintdef` for every CHECK on
  `clean.adb_phase6_authorization` and asserts (a) every candidate field is a real
  column, (b) `alert_cap_per_parent_day` DDL range is exactly `[1900,1900]` (positive
  control that the parser sees the base cap), (c) every candidate successor range lies
  inside the DDL-permitted range. Fails closed with `CANDIDATE_RANGE_EXCEEDS_DDL:<col>`.
- `tests/production-contract-pg16.sh`: runs `node tests/authority-ddl-parity-pg16.mjs`
  immediately after the baseline load, in the authentic PG16 job.

## 4. Tests run locally in this session

- Local cluster: Homebrew PostgreSQL 14.20 (CI requires PG16 — the authentic CI job is the
  gate, this local run is a logic check only). Loaded the exact frozen baseline with
  `psql -v ON_ERROR_STOP=1`, exit 0, 14 authority CHECK constraints present.
- `tests/authority-ddl-parity-pg16.mjs` against that cluster: PASS
  (`UV022_F018_AUTHORITY_DDL_PARITY_CANDIDATE_LIMITS_INSIDE_LIVE_CHECKS_PASS_NO_PROVIDER`).
- Negative control: temporarily widened `alert_cap_per_parent_day` to `[1800,1900]` in a
  scratch copy → FAIL with `CANDIDATE_RANGE_EXCEEDS_DDL:alert_cap_per_parent_day:[1800,1900] vs [1900,1900]`.
  Scratch files removed; repo clean apart from the intended changes.
- `bash -n tests/production-contract-pg16.sh`: SYNTAX_OK.
- `node --test tests/uv022-cycle-authority-rollover.test.mjs`: 2/2 pass (the S190 tests
  from the other agent remain green).

## 5. Git-state note (honest record)

Earlier in this session I ran `git reset --hard origin/phase6b/uv022-clean-restart` to
sync my worktree to the other agent's `e5ec5f5be`. That discarded my local owner-decision
checkpoint commit `8594eeea0` from the branch (still in the reflog). This file restores
its substance as S193 with the conflict now stated plainly. No remote history was lost;
no force push was used.

## 6. Gate and tier crosswalk

- G11/G16 (authority rollover): owner superuser-boundary question open (section 1).
  Parity guard is Stage A native regression coverage for the successor field envelope.
- G17 (recurrence prevention): F018 pattern — owner decision recorded; the new parity
  check addresses the lesson-B constraint class (native DDL parity before fixtures).
- No gate closed or reopened by this checkpoint.

## 7. Status of open gates (unchanged by this checkpoint)

- G10: POST route supply still needs authentic independently reviewed route, settlement
  scope, settlement policy review and association policy digest (S188 section 3,
  confirmed again by the S191 PRE attestation runtime dependency list).
- G11: signed Cycle 2 plan, all seven category budgets, rights approval, owner
  superuser-boundary decision (section 1).
- G14: PRE attestation signer `P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64` is still
  not installed. Owner must generate and install it; the agent does not create signers.
- G15: POST route/settlement/association supply (same as G10).
- G16: earliest-expiry scheduling and protected end-to-end timing proof outstanding.
- G17: F014 CLOSED; F018 instance closed by owner decision (section 1); F051 not
  reproduced (S188); remaining NOT_CLOSED entries unchanged.

## 8. Known red runs (triaged, not new defects)

- `51700644548` (`94196b73b`), `51701938379`/`51701938403` and similar "main-only real READ
  ONLY" dispatches: `protected-branch-source-batch-no-provider` exits 2 with
  `UV022_BRANCH_SOURCE_BATCH_REFUSED_NO_REPLAY`. This is the relay's repeated dispatch
  hitting the no-replay guard (same class as S184/S185). Expected behavior; the guard is
  not weakened.
- `51702371579` (`e5ec5f5be`) and `51702780971` (`c8955366e`): authentic PG16 failed on
  `adb_phase6_authorization_base_cap_1900` (1800 fixture). Fixed by S192 (`c61b1fb4b`),
  which is green on the same job.

## 9. Next

1. Push this commit, run exact-head four-job CI, rebind relay and code pins, produce the
   role-plan candidate for the new HEAD, give the owner a self-contained install command.
2. Owner: answer the superuser-boundary question (section 1).
3. Owner: generate and install `P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64` (G14) when
   ready — exact commands will be given in chat, Replit-portable.
