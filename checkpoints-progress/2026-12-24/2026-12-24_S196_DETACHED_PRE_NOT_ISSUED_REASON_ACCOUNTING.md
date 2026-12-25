# S196 — detached PRE attestation reason accounting; scope and selection gaps exposed

Date: 2026-12-25 03:43 UTC (2026-12-24 19:43 PST).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59 UTC). About 4h16m remained at the start of this checkpoint's verification.
Previous canonical head: `2eff78e8f` (S195, doc-only). Protected pin `TRAVNR_UV022_APPROVED_BRANCH_SHA` remains `165ffd7ba` (not changed here). Relay children stay deferred until the pin is cut to this checkpoint's commit (section 6).

## 1. Reconciliation with the audit and S195

- The audit read S194 as canonical. S195 (`2eff78e8f`) superseded it, and this checkpoint uses S195 as baseline.
- Native CI on `2eff78e8f`: run 51709007663, all four jobs `success`: regression 159848393342, complete-main-offline 159848393588, pg16-disposable 159848393631, pg16-authentic-sql-contracts 159848393715.
- Local baseline on `2eff78e8f` after `npm ci`: `node --test tests/*.test.mjs` = 1294 tests, 1284 pass, 0 fail, 10 skipped. The first local run showed 63 failures, all `Cannot find package 'pg'`, which is an environment gap, not a code defect.

## 2. Engineering change (Stage A)

The detached PRE attestation reader (`server/collection/pre-attestation.mjs`) used to return a bare `null` for each member it refused to attest. The sweep counted these as `unverified` with no reason. This checkpoint replaces the 16 bare refusals with `DETACHED_PRE_ATTESTATION_NOT_ISSUED` objects that carry one code from a closed vocabulary.

- `server/collection/pre-attestation-reasons.mjs` (new, import-free): closed reason list and `reconcileDetachedPreUnverifiedStages`, which requires exact reconciliation to `unverified` and rejects unknown keys, negative or non-integer counts, and non-plain containers.
- `server/collection/pre-attestation.mjs`: 16 refusal sites now return a reason. The attestation scope, admission checks, deadline checks and SQL reads are unchanged.
- `server/collection/signed-day.mjs` (detached sweep): every unverified member is tallied under exactly one reason. Any remainder goes to `NOT_EVALUATED`, so the stage counts always sum to `unverified`.
- `scripts/uv022-pre-attest-execution.mjs`: the issuer-to-publisher handoff carries the optional `unverifiedStages`. Legacy receipts without it still parse. Mismatched counts fail closed with `UV022_PRE_ATTEST_STAGES`, and unknown batch keys are still rejected. The ISSUE console line prints the same counts.
- `tests/production-contract-pg16.mjs`: one assertion changed from `null` to the reason-coded outcome, accepting `NO_COMMITTED_SCOPED_ROW` or `DEADLINE_PRESSURE_BEFORE_SCOPED_READ`. This authentic PostgreSQL test cannot run in this container, so the PG16 CI job on the new head is the verification.
- `tests/uv022-pre-attest-unverified-reasons.test.mjs` (new, 6 tests): closed vocabulary, static guards that every emitted reason is in the vocabulary and that no bare `return null` remains in the reader, exact reconciliation, handoff round trip, legacy compatibility, fail-closed mismatch, and rejection of smuggled keys.

Behavioral effect: an unverified count now also says why. Issuance, publication, status values, exit codes and STOP handling are unchanged.

## 3. Verification

- New tests: 6 of 6 pass.
- Full local suite after the change: 1300 tests, 1290 pass, 0 fail, 10 skipped. The increase is the 6 new tests.
- Not run locally: the authentic PostgreSQL contract (`tests/production-contract-pg16.mjs`). It needs the hosted PG16 job.

## 4. Findings that were not fixed here (evidence, not speculation)

**F1 — Horizon and tier scope gap (G14, "all applicable horizons").** `pre-attestation.mjs` attests only `T-6h` members with `CONDITIONAL_QUERY_FILTERED_SERVICE` and a standalone no-T24 review. Members that are T-24, witnessed T-6h, or native-tier T-6h are refused as `OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH`. The review tick maps unverified members with nothing issued to `SIGNED_REVIEW_ISSUER_PARTIAL` (`review-wake.mjs:124`), and the job exits 2 (`uv022-pre-attest-execution.mjs`). This is therefore visible, not a silent false idle. Closing it needs a new reviewed scoped read, because the installed V0131 function is named `read_detached_t6_pre_commit_v39`, plus owner installation and protected verification. Not started here.

**F2 — Deadline-blind selection (G16).** The attestation sweep requests `limit = 8` per run. The roster reader behind it (`signed-day.mjs`, `makeLaterPreInput`) rotates one active calendar day per wake and uses per-day shard cursors. It does not order members by their attestation deadline, which is the minimum of review not-after, cutoff, evidence not-after and source expiry. Under backlog, a member expiring soon on an unselected day can expire unattested. The same reader serves production PRE execution, so the change needs an owner-reviewed design. Recommended design: deadline-first day selection under a bounded read budget, with a regression test in which a member expiring earlier on a later day is selected first. Not changed here.

**F3 — Pin discipline.** This checkpoint moves branch head. Per S195, the relay pin must be cut to this commit after exact-head four-job CI. Cutting it to `2eff78e8f` would be stale.

## 5. Gate status

No gate closed or reopened. G10, G11, G14, G15, G16 and G17 remain open for the same owner or independent blockers recorded in S194 and S195:
- `UV022_POST_ASSOCIATION_POLICY_SHA256`, `UV022_POST_REVIEWED_ROUTE_*` and `UV022_POST_SETTLEMENT_*` absent.
- `P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64` absent. It must be the independently reviewed reviewer key matching the association policy fingerprint, not an owner-generated key.
- Detached attestation horizon scope (F1) and deadline-aware selection (F2) are open engineering items.

No paid action, provider call, production SQL change, or relay pin change was made in this checkpoint.

## 6. Next critical actions

1. Exact-head four-job native CI on the new head (regression, pg16-disposable, pg16-authentic-sql-contracts, complete-main-offline), including the authentic PG16 assertion change.
2. Relay pin cut to the new head, only after step 1 passes and with an explicit GO for protected children. Children remain deferred until then.
3. Owner: install the independently reviewed attestation signer only through the protected channel, checked against the association policy fingerprint with the command in S195 section 4.
4. Engineering: design and test F2 (deadline-first selection). Decide F1 (new reviewed scoped read for T-24 and native tier) before any SQL work.
