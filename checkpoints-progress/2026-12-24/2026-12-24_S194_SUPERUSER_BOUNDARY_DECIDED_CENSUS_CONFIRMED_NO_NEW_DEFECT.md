# S194 — superuser boundary decided; install confirmed by census; no new defect found

Date: 2026-12-25, about 02:15 UTC (about 18:15 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59 UTC). About 5.7 hours remain.
Pinned protected code SHA: `165ffd7ba4fcfa652e64a1893e91c96b08df1aab` (S193).
Doc-only commit on top of it: this checkpoint. No code change, no pin move.

## 1. Owner delegation and decision

Owner answered the S193 question with: "im not sure whats right so i give u the
authroity to choose whatever u think is right". The decision is made here.

**Decision: the authority rollover is permitted only to the authority table's own
non-superuser owner login.** The S190 guard stays unchanged:
`scripts/uv022-cycle-authority-rollover.mjs` refuses unless `current_user = session_user`,
the database is `neondb`, the session is writable and not in recovery, and the table owner
is the current user and not a superuser.

Reasons, from evidence in this repo:
- `AGENTS.md:490` records that superuser-only migration CI missed the real non-superuser
  schema owner: V0112 failed with SQLSTATE 42501 in production despite green superuser
  tests. Superuser-only validation is a documented failure mode here.
- Every production identity verifier already requires the non-superuser owner
  `neondb_owner` on `neondb`: `server/collection/pre-attestation.mjs:27`,
  `server/collection/closed-epoch-retirement.mjs:207`, `server/collection/epoch-retirement-runtime.mjs:111`,
  `server/collection/research-expiry.mjs:20`. The authentic fixture asserts
  `rolsuper:false` for `neondb_owner` (`tests/cycle-authority-owner-pg16.mjs:10`).
- The guard is owner-name agnostic: it checks `relowner` against `current_user` at run
  time, so it does not need the production role name written into the code.
- The role plan lists 14 restricted application logins and none owns the authority
  table (checked in the census artifact). "Superuser-only" therefore cannot mean an
  application role. It can only mean the owner-level login.

Residual risk, stated plainly: literal `postgres` superuser is refused by design. If the
owner wants literal superuser permitted, that is a one-line guard change and a new
checkpoint, not an agent decision.

## 2. Owner installation confirmed by census

Owner installed `UV022_PROTECTED_ROLE_PLAN_BASE64` and `UV022_PROTECTED_ROLE_PLAN_SHA256` for
`165ffd7ba` from `gh run download 51705008694` (pasted receipts: two `✓ Set Actions secret`
lines, `phase6-protected-runtime`).

Fresh no-paid census on `165ffd7ba`, run `51705747492`, job
`protected-branch-existing-actors-readonly`: `conclusion: success`, status
`EXISTING_ACTOR_SESSION_CENSUS_NOT_PAID_GO`. Catalog scopes, all `READONLY_MATCH_NOT_PAID_GO`:
- SOURCE, PREPARE, PRE, POST_ACQUIRE (lanes)
- POST_REVIEW_ISSUE, POST_REVIEW_PUBLISH, POST_SETTLE (science)

## 3. Relay dispatch evidence (pin vs. HEAD)

Recent branch-child runs all report `headSha 165ffd7ba` and succeeded:
`51705008694` (census, rebind), `51705690202`, `51705715595`, `51705715799`,
`51705715860`, `51705747492`. The relay's UV022 children run at the pinned SHA. The
rebind script (`scripts/uv022-owner-rebind-branch-code-pins.sh`) sets only the pin variable.
The protected executor binds `plan.reviewedCodeSha` to the checked-out `git rev-parse HEAD`
of the dispatched run (`scripts/uv022-pre-attest-execution.mjs` line 33, `run()`).

Because this checkpoint moves branch HEAD and not the pin, the expected result is that
children keep running at `165ffd7ba`. This is verified after the push in section 6,
not assumed.

## 4. Audits with no defect found

- **F011 (SOURCE actor lacked POST metadata access):** covered natively.
  `tests/production-contract-pg16.mjs:125` builds `sourcePool` as
  `makeRole(phase5_fids_source_prod_20261107, phase5_p5_source_login_20261108)`, a restricted
  login, not a superuser. The POST custody census runs through that pool (`:823`, `:976`).
- **F012 (sequence and trigger privileges for the restricted writer):** the SOURCE writes in
  the same native file run under the restricted login, not an admin fixture. No gap found.
- **Database name `neondb` in the rollover guard:** consistent with every production verifier
  (section 1). One comment in `scripts/uv022-prepare-runtime.mjs:120` says Replit PostgreSQL
  "does not promise... a database named neondb". That comment is about host-matching, not
  the production contract. Governance names `neondb` in 24 files and `replitdb` in none, and
  `SIMPLIFICATION_REGISTER.md:1405` records an earlier fix that removed an over-strict
  vendor-host requirement from the PREPARE adapter, not from the identity guards.

## 5. Gate status (unchanged)

- G10, G15: POST route, settlement scope, settlement policy review and association policy
  digest are still absent. Owner four-scope inventory (S154, S166) stands. No values invented.
- G11: signed Cycle 2 plan, all seven category budgets and rights approval still owner and
  scientific inputs. Authority boundary decided (section 1).
- G14: `P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64` still not installed. Owner-only key
  generation. The agent will not create this signer.
- G16: deadline-aware retention and the protected end-to-end timing proof outstanding.
- G17: F011 and F012 covered natively (section 4). F014 closed. F018 instance closed
  (S190 owner decision). F051 not reproduced (S188).
- No gate closed or reopened by this checkpoint.

## 6. Post-push verification to record

After this push, check that the next relay-dispatched UV022 child runs still report
`headSha 165ffd7ba`. Result will be appended to the chat reply, not to a second commit, to
avoid moving HEAD again.

## 7. Next

1. Owner: install `P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64` for G14 when ready.
   Exact Replit-portable commands will be given in chat.
2. Owner: POST route, settlement scope, settlement policy review and association policy
   digest (G10/G15). Not code-closable.
3. Agent: the next substantive engineering batch will be cut only after a real defect is
   reproduced or an owner input arrives, so pins move once per batch.
