# UV022 gate crosswalk — S203 re-audit (December 25, 2026, about 07:30 UTC)

Status: working crosswalk, part of the S203 checkpoint set. It lives under `checkpoints-progress/`,
not `CURRENT_GOVERNANCE/`, because that directory has a strict one-living-register integrity gate
(`scripts/uv022-verify-governance.mjs`) that this file does not weaken or bypass.
Controlling status remains `CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md`.

Verified facts at the time of this crosswalk:
- Branch head `ca2ab14fcd9e930bb6aff46c9a5074fa26443ced` (= relay pin `TRAVNR_UV022_APPROVED_BRANCH_SHA`).
- Hosted offline CI for that head, run `51743633689`: four jobs success. Regression job: 1350 tests,
  1340 pass, 0 fail, 10 skipped (read from the job log).
- Protected role-plan secrets `UV022_PROTECTED_ROLE_PLAN_BASE64` and `UV022_PROTECTED_ROLE_PLAN_SHA256`
  exist in environment `phase6-protected-runtime`, last set 2026-12-25 07:05 UTC. Values are write-only, so
  the installed content is not independently re-read here.
- Pre-install census `51744147984` (07:02 UTC) showed the seven catalog scopes as HOLD. Post-install census
  `51746135858` (07:18 UTC, same head) shows all seven as `READONLY_MATCH_NOT_PAID_GO`. Each scope's JSON
  still carries `SCOPED_ACTOR_CATALOG_READONLY_MATCH_NO_GO`, which is the paid and science gate, not a
  catalog mismatch.
- No `UV022_POST_*` package name, no PRE attestation signer secret and no Cycle 2 secret exists at repository
  or protected-environment scope.
- Run `51744955807` (07:08 UTC, `workflow_dispatch` of "UV022 branch-only manual execution (STOP DEFAULT)" on the
  pinned branch; the dispatcher is not identified in the run metadata) and its child runs ended with
  `UV022_SOURCE_BATCH_PARENT_NOT_PROVIDER_NOT_PAID_GO` and `UV022_ADMISSION_HOLD_SOURCE_BATCH_SOURCE_RIGHTS_BUDGET`.
  That is the designed no-paid outcome, not scientific collection.

## Gate summary

| Gate | Status | Blocked by independent authority? | Engineering still required |
| --- | --- | --- | --- |
| G10 POST authority and execution | OPEN | Yes: six POST packages and commitments absent | Continuous reviewed route supply; bounded paid selection; protected execution commissioning |
| G11 Cycle 2 continuity | OPEN | Yes: signed Cycle 2 plan, budgets, rights approvals | Cycle-aware writers and readers; atomic successor transition; disabled successor admission |
| G14 PRE scientific preservation | OPEN | Yes: PRE attestation signer and reviewed association policy absent | Durable eligibility (P0-C); T24, witnessed T6, native-tier T6, T90 attestation paths |
| G15 POST and Packet B | OPEN | Yes: POST settlement scope and association policy absent | Settlement cursor starvation (S200 residual); deadline-aware settlement |
| G16 deadline-aware retention | OPEN | Partly (protected retention commissioning) | Earliest-expiry ordering for attestation; deadline-pressure proof; 150 s / 180 s budget measured on PG16 |
| G17 recurrence and final acceptance | OPEN | Final commissioning needs the above | Ten skipped tests audit; S198 empty catches and enrollment clock; Phase 7 readiness; exact-release commissioning |

Accepted, not reopened: G01–G09, G12, G13 (documented scopes). G05 closed at the owner-attested seven-day PITR
scope (168 hours), not re-verified from the host console.

## G10 — POST authority and execution

- Requirement: reviewed route supply, bounded paid route selection, original-run custody census, protected
  POST execution with STOP, budget and rights enforcement, recovery, restricted commissioning.
- Existing: S160 candidate selector; bounded inventory (S151) connected to recovery and issuer; route
  preflight, publisher and acquire functions (singleton); code pin present at repository and environment scope.
- Missing: continuous reviewed route supply (the audit records that paid route selection is not continuous);
  independently reviewed packages.
- Native tests: S150, S154 peer isolation; S151 census recovery.
- Protected evidence: no-paid census `51746135858` (POST lanes read as `READONLY_MATCH_NOT_PAID_GO`).
- Independent authority: `UV022_POST_REVIEWED_ROUTE_BASE64`, `UV022_POST_REVIEWED_ROUTE_SHA256`,
  `UV022_POST_SETTLEMENT_SCOPE_BASE64`, `UV022_POST_SETTLEMENT_SCOPE_SHA256`,
  `UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256`, `UV022_POST_ASSOCIATION_POLICY_SHA256`. All absent.
  No values were invented and none will be.
- Owner action: none until an independent reviewer produces the packages. Do not enable
  `P5_POST_AUTO_DISPATCH_ENABLED`, `P6_NATIVE_POST_PRODUCER_ENABLED`, `P6_PRIVATE_POST_PARENT_ENABLED` or
  `P6_CONDITIONAL_POST_RECEIPTS_APPROVED`. Paid acquisition stays manual-only.
- Acceptance: six packages independently reviewed, installed and read back; protected POST census GO;
  commissioning run with exact head.
- Status: OPEN.

## G11 — Cycle 2 continuity

- Requirement: successor plans and signed authority; native writers and readers; atomic rollover; immutable
  predecessor history; independent retention.
- Existing: rollover candidate with non-superuser table-owner boundary (S187, S190); closed-epoch retirement
  cycle and manifest scoped (S155, native-tested); pure plan compiler for the 31 day plans with 20/5/6
  chronological partition; 6,144 original templates confirmed (S158).
- Missing: cycle-aware native writers and readers across every consumer; successor transition under the
  existing singleton authority; disabled successor admission until separate authorization.
- Native tests: S155 30 pure query checks; S190 rollover native fixture (fixed at 1,900 base-cap constraint).
- Independent authority: signed Cycle 2 plan, budgets and rights approvals. None present.
- Owner action: none to engineer; independent signature process needed later.
- Acceptance: all consumers cycle-aware with native tests; atomic rollover native test; signed authority
  present and read back; successor admission disabled until authorized.
- Status: OPEN.

## G14 — PRE scientific preservation

- Requirement: independently authenticated source identity; exact source time and version; cutoff-safe 16-slot
  preservation; T24 witness or separately approved standalone path; PRE attestation; independent durable
  readback; all selected horizons accounted for.
- Existing: detached PRE walk with held-shard coverage (S201, `72317659c`); outage-is-not-absence proof and
  attestation (S201/S202, `a10370190`); reason-coded refusals (S196); protected PRE lane authority secrets
  installed (`P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_*`, `P6_PHASE7_PRE_PROOF_REVIEWER_*`, set 2026-12-24 23:51
  to 2026-12-25 00:46 UTC; provenance not re-verified here); T6 conditional standalone path.
- Missing: durable eligibility (below); T24 attestation; witnessed T6; native-tier T6; T90. The attestation
  signer `P6_PHASE7_PRE_ATTESTATION_*` and reviewed association policy are absent.
- Native tests: S201 held-coverage (4), contract (13), walk (11), runtime (7), issue-bound (6), pre-review
  outage test; authentic PG16 PRE publisher path passes in `51743633689`.
- Independent authority: attestation signer and association policy (independent key custody). Must not be
  generated by this repository or by the owner on the spot.
- Owner action: arrange the independent reviewer for the attestation signer and association policy.
- Acceptance: all horizons attested or explicitly scoped out by governing text; durable eligibility with
  native tests; independent signer and policy readback.
- Status: OPEN.

### G14 P0-C — durable starvation prevention: decision record

Problem: the walk stores nothing across wakes. A wake whose early pages are fully attested spends its examine
budget on them and never reaches later members. The next wake starts at the same pages.

Option A as first written (read-only SQL eligibility selector that excludes verified members) is not
implementable as a pure read-only function. Evidence:
- `signed-day.mjs:1245` derives presence state by logical path.
- `signed-day.mjs:1137` (`preReviewPath`) and `:1458` (`detachedRoutePath`) build the path from
  `sha256(JSON.stringify([kind, runDayIndex, researchDigest(p)]))`.
- `packet.mjs:20` `canonicalResearchBytes` is a custom encoder (key ordering, JavaScript number and string
  forms, Object.is -0 checks). Reproducing it byte-for-byte in PostgreSQL would be fragile, and an independent
  reviewer should not accept that as an exclusion key.

Option B (a persistent watermark per scope) is unsafe. A late-arriving member whose key sorts below the
watermark is never examined.

Chosen design (A-prime): store the member key as a column at write time, then select with an anti-join.
- Add a nullable member-key column to the enrollment packet row and to the attestation row. Writers store the
  JavaScript-computed `researchDigest(p)`.
- Backfill existing rows with a bounded owner-approved job that recomputes the digest from the stored bytes.
- Selector: candidates `NOT EXISTS` a verified attestation with the same key, `ORDER BY` deadline, `LIMIT`
  bounded. No cursor, no ordering dependence, so late arrivals are included.
- Cost: two schema changes, one backfill, one selector, grants, native PG16 tests, independent SQL review, and
  an owner-run protected install.
- Also addresses the POST settlement cursor residual (G15), which has the same shape.

This is a multi-session engineering task with a production schema change. It is not started in S203.

## G15 — POST and Packet B

- Requirement: independently reviewed route supply; exact original-run custody; qualified same-leg evidence;
  independent signer, publisher and receiver; per-member isolation; no-due, unknown-commit and cross-run
  settlement; no replay.
- Existing: peer isolation (S150, S154) native-tested; census recovery (S151) integrated; no-provider census
  (S166); workflow step that settles independent of the acquisition result.
- Missing: settlement cursor starvation (S200 residual: the per-wake cursor can spend page budget on
  earlier-expiring settled rows, unrepaired); continuous route supply (G10); association policy and settlement
  scope packages.
- Independent authority: as G10.
- Owner action: as G10.
- Acceptance: settlement selection excludes verified rows before bounded processing (native test on PG16);
  six packages present and reviewed; protected settlement census GO.
- Status: OPEN.

## G16 — deadline-aware preservation and legal retention

- Requirement: bounded earliest-expiry scheduling; independent cleanup even when science fails; no retention
  extension; cycle and manifest identity; explicit unknowns; no late-read or backfill.
- Existing: cycle-scoped closed-epoch retirement (S155, native-tested); retention inventory; separate legal
  retention workflow.
- Missing: attestation selection is not deadline-ordered (S196 F2); deadline-pressure proof; the 150 s soft
  and 180 s hard budgets measured on authentic PostgreSQL workloads; predecessor authority history wired into
  every retention path.
- Independent authority: protected retention commissioning.
- Owner action: after engineering, a protected retention readback run.
- Acceptance: deadline-ordered selection with native tests; measured budgets recorded; retention readback on
  the exact release.
- Status: OPEN.

## G17 — recurrence prevention and final acceptance

- Requirement: audit of the active call graph; fault tests for success and failure; protected readback and
  rebind; historical defect classes closed.
- Existing: AGENTS.md rules 1–6 (rules 5 and 6 added S201/S202); S198 static guards; hosted baseline
  1350 / 1340 / 0 / 10; exact-release role plan installed and read back for `ca2ab14f` (see verified facts).
- Missing: ten skipped tests audited and classified (5 banner-gated, 3 needing files absent from this tree, 2
  PG16-only, per S200); S198 empty catches; enrollment clock refusal reclassification; G07/G08 narrative
  reconciliation; Phase 7 readiness audit (dataset assembly, leakage tests, reproducible baseline, calibration);
  final exact-release commissioning after the last engineering release.
- Independent authority: Phase 7 readiness is engineering; final commissioning needs the other gates.
- Owner action: none until the last release.
- Acceptance: skipped tests each either restored or justified in governance text; Phase 7 readiness tests
  green on hosted CI; final commissioning run on the exact head.
- Status: OPEN.

## Owner actions, in order

1. Nothing for the role plan: `ca2ab14f` is installed and the census is MATCH.
2. Arrange independent reviewers for the six POST packages and the PRE attestation signer and association policy.
   These are external authorities. Engineering cannot produce them.
3. Decide the Cycle 2 signed plan, budgets and rights approvals with the independent reviewers.
4. Recheck the six POST names and the attestation signer name after any package is produced (names only):

```bash
gh secret list --repo HKcode22/ReplitTranvr --env phase6-protected-runtime | grep -E "UV022_POST|PRE_ATTEST"
```

Expected today: no output.

## Deadline position

Full UV022 deployment acceptance by Friday 25 December 2026 23:59 PST is not achievable. G10, G14 and G15
cannot close without independent packages and signers. G11 cannot close without a signed Cycle 2 authority.
The engineering in G14 P0-C, G15 settlement cursor, G16 ordering, G11 writers and G17 Phase 7 readiness needs
more than one session. A partial, honestly scoped release is possible; full acceptance is not.
