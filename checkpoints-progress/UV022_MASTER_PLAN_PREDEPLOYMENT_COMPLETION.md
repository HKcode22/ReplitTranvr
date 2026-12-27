# UV022 MASTER PLAN: finish every pre-deployment gate (MP-1)

Created 2026-12-26 UTC at owner direction. This file is the master prompt for
all further UV022 work. Read it first in every session; update it in place
(status column and changelog only) whenever a task changes state. New
evidence still goes in NEW dated checkpoint files, never rewrites of old ones.

## 0. Master prompt (paste at the start of any new session)

> You are finishing UV022 pre-deployment work on branch
> `phase6b/uv022-clean-restart` of `HKcode22/ReplitTranvr` (relay
> `HKcode22/TravnrClockRelay`). Read
> `checkpoints-progress/UV022_MASTER_PLAN_PREDEPLOYMENT_COMPLETION.md` and do
> the next task on the critical path (section 6) whose state is TODO and whose
> owner is ME. Work in batches, do not stop to ask unless a task is marked
> OWNER or a rule in section 1 blocks you. Never invent policy, route, rights
> or settlement content. Every owner step is a complete, copy-paste Replit
> Shell command block placed in chat. Write a new checkpoint for every
> finished task. Hard deadline: 2026-12-28 23:59 PST (= 2026-12-29 07:59 UTC).

## 1. Fixed rules (owner standing instructions; do not re-litigate)

- Never print or log secret values or private keys. Public-key fingerprints may
  be printed when the owner directs it (done in S268-S270 with the 0->g, 1->h
  encoding because GitHub masks every `0` and `1`).
- The assistant never generates or installs a signing key or approval flag on
  its own initiative. The OWNER generates keys in their own Replit Shell and
  sets approval flags themselves (done for G10 reviewer, G11 seed witness,
  G11 calendar signer, G15 PRE association reviewer).
- No invented POST route, settlement scope, Packet B review or association
  policy text. No automatic POST acquisition. No UV020 paid operations. No
  merge to main. No force-push or history rewrite. Do not touch the pilot
  branch or the relay's managed Cron backup. Existing Replit PostgreSQL only.
  No production schema migration without the owner's explicit yes in chat,
  and never against a structure that has not been read back first.
- Owner may override any rule above by saying so in chat; record the override
  in the changelog (section 11).
- Never ask the owner to create Replit Secrets. GitHub Actions secrets and
  variables are set by `gh` (assistant for variables and code pins, owner for
  anything that is an approval or key).

## 2. Ground truth (update the head line each release cycle)

- Repo head at plan creation: `c1987f81c5302f9e1e37be7699ebf7887781b0f7`
  (S270 checkpoint). Last fully verified head (4/4 CI, relay pin, role plan,
  8/8 scopes MATCH): `2104be65e1833ad29c6344b950b9935c4fa5f9ed`
  (CI 51937847394, census 51938476966).
- Role-contract baseline: run `51861786958`, sha
  `88d866d03f00a450c9f1e66660bafb2c14bcf163` (compared against on every refresh).
- Cycle 1's last service end is `2026-12-27T04:00:00.000Z`
  (= 2026-12-26 20:00 PST). Cycle 2 first request `2026-12-31T23:45:00.000Z`.
- Provider quota last read `2026-12-26T10:04:34Z`: 58,115 of 60,000 units left,
  resets `2027-01-04T02:21:21Z`. Cycle 2 plan needs 41,954. Cycle 1 keeps
  spending until Dec 27, so this MUST be re-read at final assembly.
- Real fingerprints (public): G10 POST reviewer `6d8ced21d756...bb9`; G11 seed
  witness `822dbc1967ff...a7c`; G11 calendar signer `36cd0bb1aa0f...617`; G15
  PRE association reviewer `3395903a08c8...aa4`; SOURCE day reviewer
  `60538d4035f3...e67`; SOURCE query reviewer `80d59db77bec...5b2`. Full
  values live in checkpoints S256, S261, S264, S270.

## 3. Release cycle (the assistant runs this; owner does nothing)

Every pushed commit needs it, because the relay defers UV022 children unless
branch head equals the pinned head. Batch several tasks per cycle.

1. `git fetch`, confirm nobody else committed, push.
2. Dispatch `uv022-offline.yml`; need 4/4 green (`regression`,
   `pg16-disposable`, `pg16-authentic-sql-contracts`, `complete-main-offline`).
3. Set relay variable `TRAVNR_UV022_APPROVED_BRANCH_SHA` to the head; run
   `scripts/uv022-owner-rebind-branch-code-pins.sh` (fetched from that head).
4. From the census run's artifact, verify the role plan with
   `scripts/uv022-owner-identical-role-refresh.mjs` against the baseline; it
   must print `ROLE_REFRESH_IDENTICAL_CONTRACTS_REVIEWED_BASELINE_MATCH_NO_GO`.
5. Install `UV022_PROTECTED_ROLE_PLAN_BASE64` and `_SHA256` into the
   `phase6-protected-runtime` environment; re-dispatch the census
   (`confirm=UV022_AUDIT_EXISTING_ACTORS_NO_PAID`); require 8/8
   `READONLY_MATCH_NOT_PAID_GO`.

Cost is about 15 minutes per cycle, so plan commits in batches.

## 4. Amendment of gate meaning (owner directive 2026-12-26)

Owner direction: gates must contain only work that can be completed BEFORE
deployment. Precedent: S254 already rescoped G10 this way. Each gate below is
therefore closed on **pre-deployment evidence**: code, tests (disposable PG16
and offline), protected read-only readback, owner-held signatures over real
documents, and read-only database shape checks. Anything that can only exist
once the system runs in production or once an independent reviewer authors a
document is moved to the **Deployment commissioning register** (section 8).
It is not a gate and does not block closure, but the affected capability stays
DISABLED at deployment until its register item is done.

This amendment must be written into
`CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md` (task GOV-1) with the
owner's confirmation of the exact wording. Until then the existing rows stand.

Accepted deviation (owner decision, recorded here so claims stay honest): the
owner is the sole custodian of every signing key used so far. The earlier
crosswalk said the PRE attestation signer and association policy must come
from independent custody. Under this plan the owner holds them, so no
document may describe these reviews as "independent third party" reviews.

## 5. Honest status and the answer to "when are we done?"

Engineering that exists and is verified: UV022 code on 4/4 CI; protected
workflow wiring; role census 8/8; G10 reviewer trust and audit mode; G11 seed
witness, rights, calendar-signature and quota verifiers plus four real owner
attestations; G14 scoped-role read-only check passed on production; G16
150/180 s PG16 timing test green on every run.

Not done, and why it feels endless: (a) several gate rows demanded evidence
that only exists after deployment (G14 live PRE rows, G16 live timing, G10
live POST); (b) G15 needs documents nobody has written; (c) G11 and G17 have
a real time gate (Cycle 1 ends Dec 26 20:00 PST) and G17's migration must wait
for G11's final signed hashes; (d) each commit costs a 15 minute cycle.

Target: all tasks owned by ME complete and all gates closable by
**2026-12-27 evening PST**, leaving the whole of Dec 28 as buffer before the
deadline. The critical path is G11-5 -> G11-6 -> G17-4 (section 6).

## 6. Critical path

```
Dec 26 (now)        Phase A: all ME audits/builds, one batched release cycle
Dec 26 20:00 PST    Cycle 1 ends (time gate T1 = 2026-12-27T04:00Z)
Dec 26 20:00-24:00  Phase B: tail verified, quota re-read, final C2 package,
                    owner signs calendar LAST, rollover candidate built
Dec 27 daytime PST  Phase C: owner-approved migration, read-back, G16/G17 tests
Dec 27 evening PST  Phase D: governance amendment, freeze, final cycle, close
Dec 28              buffer only; deadline 23:59 PST
```

## 7. Task list by gate

Legend: ME = assistant; OWNER = owner shell/decision; TIME = waits for a clock.
State: DONE / TODO / BLOCKED(reason).

### G10 POST authority and execution (amended closure: pre-deployment only)

Done when: protected POST workflow wired, reviewer trust installed and
verified in audit mode, census 8/8, code tests green. No live route or paid
POST is required for closure.

| ID | Task | Who | State |
|---|---|---|---|
| G10-1 | Real owner-signed review assembled and self-verified (S256) | OWNER | DONE |
| G10-2 | `protected-branch-post-supply` wiring, 8 approvals, code pin, reviewer trust and key installed (S257) | ME+OWNER | DONE |
| G10-3 | Hosted audit run: `POST_REVIEWER_KEY_MATCH_READ_ONLY_NO_GO`, reviewerMatch true | ME | DONE |
| G10-4 | Re-run audit at the FINAL head after the code pin moves | ME | TODO (Phase D) |
| G10-5 | Real route supply, issue/publish, paid POST | OWNER | MOVED to register D-1 |

### G11 Cycle 2 continuity

Done when: the Cycle 2 package has all flags true on real evidence, the owner
signature covers the final bytes, and the successor stays disabled.

| ID | Task | Who | State |
|---|---|---|---|
| G11-1 | `independentSeedWitnessVerified` verifier and real owner signature (S260/S261) | ME+OWNER | DONE |
| G11-2 | `providerRightsVerified` via exact digest of the reviewed rights document (S262) | ME | DONE |
| G11-3 | `calendarSigned` verifier (S263) | ME | DONE |
| G11-4 | `currentQuotaVerified` verifier and real 58,115-unit read (S265/S266) | ME+OWNER | DONE (re-read at G11-6) |
| G11-5 | Build `predecessorAuthorityTailVerified`: design the verified fact (Cycle 1 service ended and no due Cycle 1 work remains, from existing read-only readers and the clock), implement with negative tests, wire as an optional parameter like the others. Code and tests DONE (S271); value needs the reading after T1 | ME | DONE (code); value TIME |
| G11-6 | Final assembly after T1: re-read quota (OWNER shell), verify tail, build package with ALL attestations, compute final manifest digest, owner signs calendar LAST (OWNER, command in section 9), record final package digest | ME+OWNER+TIME | BLOCKED(T1) |
| G11-7 | Audit every Cycle 2 consumer for cycle-awareness (writers, readers, retention, census); fix gaps with native tests; confirm successor admission stays disabled | ME | DONE (S278): runtime consumers key on cycle_namespace + manifest_sha256; no baked-in Cycle 1 dates in server/; only owner scripts are cycle-specific by design |

### G14 PRE scientific preservation (amended)

Done when: every PRE attestation path has code plus passing tests, the scoped
role is shape-verified on production, the association signer identity is
fixed, and no live PRE row is required.

| ID | Task | Who | State |
|---|---|---|---|
| G14-1 | Read-only production check of scoped role `phase7_post_scoped_prod20261120` (S259) | OWNER | DONE |
| G14-2 | Inventory: T24 (`original-lanes.mjs`, `pre.mjs`, `association.mjs`, tests `original-lanes`, `signed-source`, `packet`), T6 (`fids.mjs`, `packet.mjs`, `signed-source.mjs`, tests `pre`, `pre-selection`), T90 (`pre-queue.mjs`, `pre.mjs`, `signed-day.mjs`, tests `pre-queue`, `uv022-branch-pre-attest-runtime`); P0-C S203/S205/S213. All pass in the 1442-test run | ME | DONE |
| G14-3 | PRE association reviewer identity fixed: `3395903a...` (S270). Private key stays only in the owner's shell | OWNER | DONE |
| G14-4 | Live PRE attestation rows from a real flight | n/a | MOVED to register D-2 |

### G15 POST and Packet B (amended)

Done when: settlement and association code paths are complete and tested,
signer identities are fixed, and the tooling that turns owner documents into
the six protected values exists and is tested, so that commissioning is one
command once the documents exist.

| ID | Task | Who | State |
|---|---|---|---|
| G15-1 | Signer identities assembled; forbidden list read back (S268-S270) | ME+OWNER | DONE |
| G15-2 | Settlement cursor starvation and deadline-aware settlement: already built, S204 cursor seed + S209 deadline-weighted start, 9 tests in `uv022-post-settlement-cursor-seed.test.mjs` pass | ME | DONE |
| G15-3 | `scripts/uv022-owner-settlement-scope-assemble.mjs` + test: builds the four protected values from owner-supplied content and self-verifies with the production validator | ME | DONE |
| G15-4 | Author Packet B review set, conditional-association policy text, association-rights review, time window | OWNER/reviewer | MOVED to register D-3 |

Consequence of G15-4 moving: POST and Packet B stay disabled at deployment
(`P5_POST_AUTO_DISPATCH_ENABLED`, `P6_NATIVE_POST_PRODUCER_ENABLED`,
`P6_PRIVATE_POST_PARENT_ENABLED`, `P6_CONDITIONAL_POST_RECEIPTS_APPROVED`
stay off). PRE and SOURCE science proceed without them.

### G16 Deadline-aware preservation and retention (amended)

| ID | Task | Who | State |
|---|---|---|---|
| G16-1 | 150/180 s budget measured on authentic PG16 (already in CI, S267) | ME | DONE |
| G16-2 | Earliest-expiry ordering and fairness: already built, deadline-sorted scans (`production.mjs`, `signed-day.mjs`, S209) and 14 `research-expiry.test.mjs` tests pass incl. peer-starvation cases. Pressure proof on PG16 still to confirm in the batch audit | ME | DONE (code/tests) |
| G16-3 | Cycle plus manifest identity across dependency and authority transitions, tested after G17-4 | ME | BLOCKED(G17-4) |
| G16-4 | Live end-to-end timing under production load | n/a | MOVED to register D-4 |

### G17 Recurrence prevention and commissioning (amended)

| ID | Task | Who | State |
|---|---|---|---|
| G17-1 | Audit the ten skipped tests (S271): all condition-based; 5 active in CI lanes, 5 legacy-layout tests that do not apply on this branch | ME | DONE |
| G17-2 | All 14 baseline empty catches reviewed (S273): 13 are cleanup/release/rollback/best-effort reporting; the enrollment clock catch falls through to `uncertain++; break` (fail-closed). No change needed | ME | DONE |
| G17-3 | Phase 7 readiness consumes collected data, so it cannot be proven before collection runs. Moved to register D-6 | n/a | MOVED to register D-6 |
| G17-4 | Rollover migration. Order: (a) G11-6 final hashes; (b) build `buildCycleAuthorityHistoryCandidate` with the real C1/C2 hashes and the rollover grant for owner role `neondb_owner`; (c) rehearse on disposable PG16 in CI; (d) owner reviews and says yes; (e) owner applies in one transaction (commands issued at that point, with read-only pre-check and post-check). The migration is irreversible because it pins hashes in CHECK constraints | ME+OWNER | BLOCKED(G11-6) |
| G17-5 | UV001-UV020 recurrence mapping already exists in RECOVERY_REGISTER (2,809 lines), REPAIR_RELEASE_REGISTER (1,621) and WHY_HOW_CAUSAL_REGISTER, enforced by governance verifier and static tests. Rebuilding would duplicate; closed by reference | ME | DONE |
| G17-6 | Exact-release commissioning: freeze head, pin, role plan, census 8/8, final checkpoint | ME | BLOCKED(all) |

### Governance

| ID | Task | Who | State |
|---|---|---|---|
| GOV-1 | Section 4 amendment written into the closure document (S272) | ME | DONE |

## 8. Deployment commissioning register (NOT gates; capability stays disabled until done)

| ID | Item | Needed for |
|---|---|---|
| D-1 | Reviewed POST route supply, issue/publish, paid POST execution | POST science |
| D-2 | Real PRE attestation rows from live flights; PRE attestation signer installed as a protected slot | PRE attestation |
| D-3 | Packet B review set, conditional-association policy, association-rights review, time window; produce the six `UV022_POST_*` protected values with the G15-3 assembler | Packet B / POST settlement |
| D-4 | Live deadline and retention timing proof; protected end-to-end timing | operational acceptance |
| D-7 | Freshness watchdog wiring (G18-F1): reviewed read-only actor runs `FRESHNESS_SQL`, evaluator output feeds the relay stall alert; arm with `TRAVNR_STALL_ALERT_ARMED=1` | go-live blocker (monitoring) |
| D-6 | Phase 7 readiness check on collected data | Phase 7B |
| D-5 | Cycle 2 successor admission enabled by a separate explicit owner authorization | Cycle 2 paid operation |

## 9. Owner command pack (everything the owner will ever need, in order)

Known now:

1. Before T1 nothing is required.
2. After `2026-12-27T04:00Z` (Dec 26 20:00 PST), re-read the provider quota:

```bash
cd ~/workspace
gh api repos/HKcode22/ReplitTranvr/contents/scripts/v39_phase5_free_quota_exact_pinned_isolated_replit_once.sh?ref=c91757057 --jq '.content' | base64 --decode > /tmp/freequota.sh
git hash-object /tmp/freequota.sh
bash /tmp/freequota.sh
```

   The hash must print `e02ea40cc438c46307bf2ec19a7aa60662f5ab6c`. Paste the
   `apiUnitsRemaining` value back.
3. Final calendar signing: the assistant posts one command block containing the
   final digests; run it with the key at `/tmp/uv022-calendar-signer.pem`
   (generate again with `openssl genpkey -algorithm Ed25519` if the file is gone;
   a new key is fine, it only has to be the same one used for the final signature).
4. Migration apply: the assistant posts the exact `psql` block only after
   section 7 task G17-4 steps (a)-(c) pass and the owner says yes in chat.

Generated later by the assistant, because they depend on final digests:
the calendar-signing block, the migration block with its pre-check and
post-check, and any final approvals.

## 10. Risk and decision log

- Re-signing: any flag change shifts the manifest digest, so the calendar is
  signed last and only once the final flags are fixed (finding S264).
- Quota can drop below 41,954 if Cycle 1 spends heavily; re-read at G11-6. If it
  does, Cycle 2 must wait for the Jan 4 reset: that is an owner scheduling
  decision, not an engineering one.
- A docs-only commit still costs a full release cycle; batch.
- Independence: owner-held keys (section 4). The GitHub log masks every `0` and
  `1`; print hashes with an encoding when needed.

## 12. Phase 5B simplification (owner directive 2026-12-26)

Owner confirmed section 4 and told me not to ask again: GOV-1 is DONE as governance amendment S272. Correction: S254 already fixed the real conditional-policy document (`STOP_APPROVAL_2026-11-22.md`), so G15 is not missing that text.

Measured config: 100 repo secrets, 54 vars, 78 + 16 protected-environment items. Root causes of the drag: (1) gates demanded post-deployment evidence; (2) one approval flag or secret per sub-decision; (3) a 15 minute cycle per commit; (4) a new checkpoint file per step (302). Rules now: freeze (no new gate/role/secret/workflow); one checkpoint per batch; batch commits.

Next consolidation work (ME, no behavior change, each needs a test): (a) classify all 248 config items as used / unused / duplicate by grepping workflows and scripts, and produce a delete list for the owner to approve; (b) collapse the one-character approval flags into one reviewed approval record; (c) archive superseded checkpoints. Nothing is deleted without owner approval of the list.

## 13. Go-live conditions (owner directive 2026-12-26) and tonight's command block

**Owner rule:** UV022 is NOT deployed or enabled until the pre-deployment scientific, architectural and operational work works correctly, so the preserved data is usable for Phase 7B. Nothing has been enabled: no auto POST dispatch, no paid acquisition, no Cycle 2 admission. Closing the gates (section 7) is necessary, not sufficient. Correction to section 4: the commissioning items D-1 to D-5 that the science needs are **go-live blockers**, not optional. Enabling order: (1) all gates closed; (2) D-2 PRE attestation signer installed and read back; (3) D-3 Packet B review set and association policy produced with the G15-3 assembler; (4) D-1 reviewed route for POST; (5) owner's explicit enable for Cycle 2 (D-5). D-4/D-6 are measured during the first live days with collection kept bounded.

**Tonight, after 2026-12-27T04:00Z (20:00 PST) - the only owner step:**

```bash
cd ~/workspace && git pull origin phase6b/uv022-clean-restart
bash /tmp/freequota.sh | grep apiUnitsRemaining
node scripts/uv022-owner-cycle2-final-assemble.mjs <UNITS_FROM_ABOVE>
```

Step 1 prints the five flags (predecessorAuthorityTailVerified must be true) and the two digests. Then sign and verify:

```bash
[ -f /tmp/uv022-calendar-signer.pem ] || openssl genpkey -algorithm ed25519 -out /tmp/uv022-calendar-signer.pem
node -e 'const fs=require("fs");const d=JSON.parse(fs.readFileSync("/tmp/uv022-c2-final-digests.json"));fs.writeFileSync("/tmp/uv022-c2-cfg.json",JSON.stringify({signerKeyPem:fs.readFileSync("/tmp/uv022-calendar-signer.pem","utf8"),...d,excludedSignerFingerprints:["6d8ced21d7566cba8e3af96e3ab91ac5704dc5e85f90080d6cf33ed44007abb9"]}))'
node scripts/uv022-owner-calendar-sign.mjs /tmp/uv022-c2-cfg.json > /tmp/uv022-c2-signed.json
node scripts/uv022-owner-cycle2-final-assemble.mjs <UNITS> /tmp/uv022-c2-signed.json
```

All five flags must read true. Paste the last output back. Paid GO stays false throughout.

## 14. Autonomy audit (S275)

Daily operation is autonomous once enabled: the clock relay ticks about every 10 minutes and dispatches due work. Per-cycle owner steps (every 31 days): signed Cycle package, rollover. Defects found and fixed: (1) hard-coded Cycle 1 rights end in the role plan (would break all refreshes after 2026-12-27T04:00Z and leave Cycle 2 without a window) now Cycle 2 end; (2) tail rule waived for abandoned Cycle 1. Still open: relay Cron lease ends 2026-12-30T08:00Z (renew); relay pin must equal branch head, so freeze commits at go-live or every commit pauses UV022 children.

## 15. Cycle 1 reality, Cron fix, and AUTO-1 standing authorization (S276)

**Cycle 1 is not empty.** Owner-run read-only row counts (Dec 26, 13:5x UTC): 61,782 population rows, 316 PRE fragments, 276 T24 post-commit witnesses, 938 bound originals, 1,338 physical FIDS attempts, 955 FIDS responses, 352 flight snapshots, 31 calendar days. Cycle 1's authorization is still `enabled = true` and runs to 2026-12-27T04:00Z. Whether this is usable for Phase 7B is a separate question (POST and Packet B were never enabled, so no association); it is NOT "no data". Do not revoke Cycle 1 early: it keeps preserving, and Cycle 2's first run is 2027-01-02, so waiting for the natural end costs no Cycle 2 day.

**CRON-1 DONE (relay main `a5febdc`, tests 342/342).** The managed Cron leases are deliberately capped to 32 days and the old renewal was a one-shot hard-coded Dec 12-19 window, so the clock would have stopped 2026-12-30T08:00Z, before Cycle 2 starts. New daily `cron-lease-rolling` workflow reads each job's live expiry, renews by 14 days only within 7 days of lapsing using the exact-readback primitive, never past `TRAVNR_CRON_LEASE_CEILING_UTC` (set to 2027-02-21T08:00Z: the owner's one-time standing authorization; raise it to extend). Armed. Live read-only dry run on main proved access (both jobs planned to 2027-01-13). First real renewal runs 2026-12-27 09:23Z. `P6_RELAY_APPROVED_EXECUTABLE_SHA` was moved to the new main; any future relay main change must move it in the same step.

**AUTO-1 (owner directive: one-time standing authorization, no per-cycle owner work).** Design: the owner signs ONCE a standing authorization binding: provider rights review digest and expiry, per-cycle unit cap and quota floor, the deterministic calendar generator (code SHA lineage), maximum cycle count / end date, STOP rules. Each successor cycle is then produced and admitted by a scheduled protected job with no human step: (1) seed from a public verifiable randomness beacon fixed to a round after geometry freeze (replaces the per-cycle independent-witness signature); (2) calendar compiled deterministically by the pinned compiler (replaces the per-cycle calendar signature); (3) quota read by the free account-metadata call at admission (replaces the owner shell step); (4) predecessor tail checked by clock plus authority-row read; (5) rollover applied by the non-superuser owner role in one transaction with the existing constraints. The hard-coded `sourceEndUtc` and rights end are replaced by values read from the active authorization row. Cycle 2 stays manual (one last time); AUTO-1 is built during Cycle 2 (Jan 2 - Feb 14) and in place before Cycle 3. Open design decision for the owner: randomness beacon choice, and the cap on how many cycles one signature covers.

## 16. AUTO-1 build status (owner delegated all decisions, 2026-12-26)

Decisions made: randomness = drand default chain (hash 8990e7a9...b2ce, 30 s rounds), round fixed as first round at/after geometry freeze + 600 s, accepted only if two independent relays (api.drand.sh, drand.cloudflare.com) return identical round, signature and randomness and randomness = sha256(signature); one signature covers at most 3 cycles (3..5) and at most 365 days; per-cycle unit cap 45,000 (project ceiling 50,000); quota floor 5,000 units after the plan; max gap between cycles 72 h; any change to the generator files invalidates the authorization until re-signed.

| ID | Task | State |
|---|---|---|
| AUTO-1a | `server/collection/cycle-seed-beacon.mjs`: round rule, cross-relay agreement, seed derivation (4 tests, real relay fixture) | DONE (S277) |
| AUTO-1b | `server/collection/standing-authorization.mjs` + owner signer + generator digest: pure admission policy with named refusal reasons (4 tests) | DONE (S277) |
| AUTO-1c | Successor package assembler: beacon seed in place of witness signature, compiler output, flags mapped from policy | TODO |
| AUTO-1d | Scheduled protected job: read facts (clock, quota via free metadata call, predecessor row), evaluate, rollover in one transaction as non-superuser owner | TODO |
| AUTO-1e | Replace hard-coded `sourceEndUtc` / rights end with values read from the active authorization | TODO |
| AUTO-1g | Generalize authority namespace beyond {1,2} (CHECK `cycle_namespace IN (1,2)` and pins in `uv022-cycle-authority-history.mjs` are two-cycle only); required before any Cycle 3 rollover; owner-role migration, rehearse on PG16 | TODO (found by G11-7) |
| AUTO-1g-scope | Two-namespace artifacts to generalize together (not piecemeal; each pins hashes and is PG16-rehearsed): `uv022-cycle-authority-history.mjs`, `uv022-cycle-authority-rollover.mjs`, `uv022-cycle-calendar-draw-namespace.mjs`, `uv022-cycle-epoch-namespace.mjs` (plus retention candidate). Proposed shape: insert-only pin table per namespace written by the owner-role rollover job in the same transaction, replacing fixed CHECK pins. Do NOT retrofit the Cycle 2 migrations now: they are reviewed, rehearsed and pinned; change only after Cycle 2 is admitted or as a separate additive migration | TODO |
| AUTO-1f | PG16 rehearsal of the whole path in CI, then one owner signature | TODO |

Cycle 2 stays on the manual path. Target: AUTO-1c..f complete and rehearsed before Cycle 2 ends (2027-02-14), so Cycle 3 needs only the one-time owner signature.

## 17. Autonomy and chain-failure audit (S280, owner override: decide and fix)

Chain of automation (verified in code): cron-job.org (2 jobs, ~10 min) -> relay `external-clock.yml` -> `independent-wake` (UV022 route + primary retention) -> branch coordinator `protected-branch-one-wake-dispatch` (no secrets) -> protected child jobs (SOURCE/PREPARE/PRE/POST) with signed rights, STOP, budget, one-use reservation. Each pulse is an independent intent; HTTP/ACK uncertainty never replays inside a wake; durable SQL tasks are the only authority. A failed pulse does not poison the next (isolated by design).

Single points that stop collection SILENTLY (the real "loss" risks), and decisions taken:

| # | Stall point | Decision / state |
|---|---|---|
| 1 | Cron job leases expire (<=32 d by design; one-shot renewal was spent) | FIXED S276: daily rolling renewal, ceiling var 2027-02-21 |
| 2 | Relay policy window and mode-clock hard-coded to 60 days (policy end 2026-12-29; primary mode clock would HOLD 2027-02-02; hard stop 2027-01-23) | FIXED S280: `TRAVNR_RELAY_MAX_REVIEW_DAYS=130` (bounded 60..400, default 60); `TRAVNR_ROLLING_POLICY_UNTIL_UTC=2027-03-10T00:00Z`. Relay main `9601072`, 346 tests |
| 3 | Branch head != relay pin: coordinator defers forever, nobody told | MITIGATED S280: `UV022_BRANCH_PIN_STALLED_ALERT` fails the tick (GitHub notifies) when unpinned head older than grace (120 min default); armed by `TRAVNR_STALL_ALERT_ARMED=1` at go-live (D-5), NOT yet armed. Rule: freeze branch at go-live; every later commit needs the pin cycle |
| 4 | ReplitTranvr MAIN moves (relay holds `TARGET_MAIN_DRIFT`, run goes red) | Known; already loud. Rule: no commits to main during collection |
| 5 | Cron audit compares live lease to `TRAVNR_CRON_*_UNTIL_UTC` vars; renewals will diverge | Audit-only (no collection impact); update vars after each renewal or relax audit (TODO CRON-2) |
| 6 | Cycle admission needs owner signatures every 31 days | AUTO-1 (S277..); Cycle 3+ blocked also by AUTO-1g namespace limit |
| 7 | Transient Replit DB restart (SOURCE `ACTOR_SESSION_HELD`) | Self-clears next pulse; observed once |

Not yet audited line-by-line: the 14.4k lines of server/collection beyond the paths above. A full defect hunt of production.mjs, signed-day.mjs, packet.mjs, pre-queue.mjs is scheduled as G18-AUDIT (see below).

## 18. G18 server-file audit (S281)

Method: pattern sweeps across production.mjs, signed-day.mjs, packet.mjs, pre-queue.mjs (swallowed errors, catch-return, wall-clock use, timers, unguarded JSON.parse, Promise.all fan-out), then reading each hit; plus the repo verifiers.

Results:
- No wall-clock trust: runtime uses the DB clock inside the transaction (`clock_timestamp()`); only 3 `Date.now()` sites in the four files.
- All 3 empty `catch{}` are cleanup-only (ROLLBACK after failure, optional readback); every other catch converts to a named `*_NO_REPLAY`/`*_UNAVAILABLE` hold. No silent success paths found.
- Every `Promise.all` body catches its own errors (no sibling result loss); `signed-day` uses `allSettled`.
- JSON.parse sites are byte-bounded and inside guards or hold paths.
- Statement/lock timeouts (12 s / 2 s) and SERIALIZABLE writes yield holds, not partial writes.
- Governance verifier: pass (crosswalk 47, root pinned 132, link pages 51, restored index 45). Wiring audit: code map verified, NOT live (`cronLiveVerified:false`, `primaryInstalled:false`). `uv022-verify-automation-coverage` is built for the full main tree and refuses on this branch by design.

Findings and decisions:
| ID | Finding | Decision |
|---|---|---|
| G18-F1 | No check that DATA actually landed; relay ACK and heartbeat prove only dispatch/governance | Built `server/collection/freshness.mjs` (+5 tests): per-day coverage, missed-day and silence classification from read-only rows, `FRESHNESS_SQL`. Wiring (read-only actor + scheduled trigger + alert) = D-7, needs reviewed role grant; not wired |
| G18-F2 | Runtime transaction guard requires Postgres major 16 exactly (`ver>=160000 && ver<170000`); any DB major upgrade halts all lanes (fail closed, quiet) | RULE: do not upgrade the Replit/Neon Postgres during collection; freshness alert (D-7) covers detection; version-bump needs a reviewed code change first |
| G18-F3 | `inWindow` excludes 23:50-24:00 UTC of each run day | By design (cutoff margin); documented |
| G18-F4 | Automation coverage verifier cannot run on this branch | Run against main tree at go-live (D-5 checklist) |

Not claimed: formal proof of absence of defects. 1,442 offline tests and CI PG16 contracts are the evidence base.

## 19. Before Cycle 2 collects (S285 correction; replaces every G gate)

**Superseded by [UV022_REMAINING_WORK_TO_GO_LIVE.md](UV022_REMAINING_WORK_TO_GO_LIVE.md) (S286).** Owner kept the Cycle 2 dates.

Built and verified offline: the consuming collection code and tests, PG16 contracts, role census,
relay clock and lease renewal, the signed Cycle 2 package (manifest 271b98b9..., calendar
18651d86...), cycle-switch SQL builders.

**Cycle 2 cannot collect today.** UV022 has no producer (S285). The signed package's first draw is
due 2026-12-31T00:00Z. Recommended and awaiting the owner: move the start and build the producer
first.

| # | Item | Why it matters | Who |
|---|---|---|---|
| 0a | Producer: calendar stage and budget, airport draws, day preparation, signed day publication (today only on `main`, disabled) | Nothing is collected without it | Claude builds; owner approves production runs |
| 0b | Cycle namespace for calendar, draw and claim tables applied to production | Cycle 1 rows occupy run days 1..31 | owner's explicit yes, after PG16 rehearsal |
| 0c | Cycle 2 day plans committed, and Cycle 2 trust, daily policy and hash secrets | The runtimes admit only the pinned cycle | Claude prepares; owner signs |
| 1 | POST values: reviewed route, settlement scope, policy review, association policy, recovery references. The 4 database URLs already exist as repository secrets (logins not verified) | Without them flights get features and never a delay label | Claude drafts; owner approves content |
| 1b | Packet B policy set bound to the Cycle 2 manifest | The PRE job refuses a policy for another manifest | Claude drafts; owner approves |
| 2 | PRE attestation on time: signer secret installed; the job also needs item 1's settlement values | A fragment with no on-time attestation can never be labelled | follows item 1 |
| 3 | A command that applies the cycle switch (the files only build SQL) | Cycle 2 cannot run without it | Claude builds; owner runs |
| 4 | Freshness alert wired (D-7) and stall alert armed | A silent stop is otherwise unnoticed | Claude; reviewed read-only access |

Everything else (live timing proof, Phase 7 readiness, standing authorization for Cycle 3 onward) happens during or after collection.

## 11. Changelog

- 2026-12-26 S285: no producer on UV022; section 19 corrected; day-plan folder now chosen by signed policy.
- 2026-12-26 S282: G gates retired by owner; section 19 governs.
- 2026-12-26 S281: G18 server audit; freshness evaluator built; PG16-pin rule.
- 2026-12-26 S280: autonomy/chain audit; relay review window + stall alert live.
- 2026-12-26 S278: G11-7 cycle-awareness audit DONE; AUTO-1g found.
- 2026-12-26 S277: AUTO-1a beacon seed and AUTO-1b standing authorization built and tested.
- 2026-12-26 S276: Cycle 1 data reality, rolling Cron lease (CRON-1 done), AUTO-1 design.
- 2026-12-26 S275: Cycle 1 abandoned, tail rule amended, rights window moved to Cycle 2, autonomy audit.
- 2026-12-26 S274: go-live rule recorded, G11-6 one-command assembler built.
- 2026-12-26 S273b: G17-2 and G17-5 closed; G17-3 moved to D-6.
- 2026-12-26 S273: G14-2 inventory and G15-3 assembler done.
- 2026-12-26 S272: GOV-1 done, freeze and Phase 5B rules added.
- 2026-12-26 S271b: G15-2, G16-2 confirmed already built; G14-2 partial.
- 2026-12-26 S271: G11-5 code done, G17-1 audit done.
- 2026-12-26 MP-1 created at owner direction; section 4 amendment pending GOV-1.

## 20. Governance-to-code audit (S283, December 26) and the open label decision

**Scope:** precedence, status matrix, scientific goal, Amendment E, Packet A/B, Phase 5B/6B newest sections and the adopted target were read against `server/collection` and `scripts`, with a reachability trace from the workflows. The long tier registers and the full f.8 text were searched, not read line by line.

**Matches the documents:** 16 feature names with explicit missingness; review lead comes from a hash-pinned policy per horizon; chronological train days 1–20, validation 21–25, test sealed; only a one-bit conditional label is stored and `physicalGateOutVerified` stays false.

**Does not yet match:**
1. **Label may be unlearnable.** The adopted target is `provider_schedule_revision_abs_ge_15_min`, which compares `scheduledTime` only. Amendment D1 section 2 warns revisions "may be very rare"; the one recorded measurement had 0 positive of 36. A delay shown in `revisedTime` does not count.
2. **Amendment E's primary target (actual gate-out delay in minutes) cannot be produced** from the current source. Nothing in the code can create it. Models from this data must be described as schedule-revision models.
3. **Label side not installed** (section 19, item 1).
4. **Freshness check is built and not wired** (section 19, item 4).
5. **Minor:** `policy.mjs` keeps a fixed 900-second review floor and a 180-second default execution window. Both are stricter or historical values, not looser ones; left unchanged because signed behaviour depends on them.

**Decision needed before Cycle 2 collects:** measure first with `scripts/uv022-owner-label-prevalence-readonly.sh` (read-only, counts only). If `revised_differs_15m` is far above `scheduled_time_moved_15m`, add a second, separately named binary label from `revisedTime`. It would be a provider-reported estimate (Amendment E Tier C), never an actual delay. The existing label stays unchanged. This is a prospective change to the target and packet schema, so it needs the owner's explicit yes and a rights review of the extra bit before any code writes it.
