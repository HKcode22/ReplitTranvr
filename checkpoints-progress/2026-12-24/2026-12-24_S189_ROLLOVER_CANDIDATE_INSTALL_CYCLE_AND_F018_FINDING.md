# S189 — Install cycle for S187/S188, and an F018-pattern finding in the new code

Date: 2026-12-25, about 02:00Z (about 18:00 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59Z). About 6 hours remain.
Branch: `phase6b/uv022-clean-restart`. HEAD: `0d18dfd39` (S188).

## 1. Install cycle completed for 0d18dfd39

CI run `51697255130`: 4/4 green at exact HEAD `0d18dfd39c15d253d0f5c70fd1d72461a7d96288`.
Relay pin moved; `rebind13.sh` confirmed `S136_EXACT_HEAD_FOUR_JOB_GREEN`. Census run
`51697778534`: all 7 catalog scopes clean, `reviewCandidateUsable: true`, 14/14 roles,
zero credential-pattern matches. Candidate SHA256
`24b48b93d47fdad59c0c8ad7f8303c12ceb32a888a05c157a16127c60677ee81`. Self-contained
Replit-portable install command given to the owner directly in chat this turn, not
repeated here since any further push moves the target (same reason noted in S183).

## 2. F018-pattern finding, directly against the code added in S187

While rechecking G17's F014/F018 against current code (F014 is CLOSED; F018 is
`P1_SCIENTIFIC / NOT_CLOSED`: "Restricted migration and conditional actor
incompatibility... test actual restricted roles"), traced exactly how the new
`scripts/uv022-cycle-authority-rollover.mjs` candidate (S187) and its sibling
`scripts/uv022-cycle-authority-history.mjs` (S174) are actually exercised against a
real database:

- `tests/production-contract-pg16.mjs:31`: `const admin=new pg.Pool({...config,
  user:"postgres", password:process.env.PGPASSWORD, max:2})` — the live PG16 contract
  test connects to `clean.adb_phase6_authorization` as the literal PostgreSQL
  superuser, `postgres`, not as any restricted application role.
- `grep -rn "GRANT.*adb_phase6_authorization\|adb_phase6_authorization.*TO " scripts/
  *.mjs server/collection/*.mjs` returns nothing: no restricted role anywhere in the
  codebase is shown holding UPDATE/INSERT/SELECT privilege on this table.

So the trigger logic that makes the C1->C2 rollover safe (`uv022_archive_cycle_
authority_v39` in S174's module) has only ever been exercised as superuser, and the
new candidate SQL this session's S187 module builds has never been proven to work, or
to be correctly refused, under whatever restricted role would actually execute it in
production. This is exactly F018's historical pattern recurring in new code, not a
historical-only entry: "test actual restricted roles," not an admin/superuser fixture
that can mask a real permission failure the restricted role would hit.

**This is reported as an open finding, not fixed in this checkpoint.** Fixing it
requires knowing which restricted role is meant to execute the rollover in production
(none is currently defined for this table in the 14-role catalog), which is itself an
owner decision about the production role model, not something the agent will invent.
Flagging it precisely so it is on the record and the owner can decide: either name the
restricted role this should run as, so a real non-superuser PG16 test can be added, or
confirm this table is deliberately superuser-only (a defensible design for a singleton
authority-control row) so the finding can be closed as not-a-defect.

## 3. Status unchanged

G10, G11, G14, G15, G16, G17 still open, same reasons as S186-S188. No new G proposed
this checkpoint; this finding sits inside G11/G16 (atomic rollover), not a new topic.

## 4. Next

1. Owner: decide on the restricted-role question in section 2, or confirm
   superuser-only is intended for this table.
2. Continue toward closing the route/settlement/association-policy gap (S188 section
   3) — the actual remaining blocker on PRE/POST admission.
