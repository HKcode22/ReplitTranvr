# Hosted Day8 independent settlement candidate — Nov 30 Pacific

## Verified predecessor and observed regression

PR #990 remained draft, production base d01dfe5e28e45a0bc44467d438007b9eff112759. Its prior 8cde548a exact head passed 20/20 returned PR workflows. The first peer-observation fix 4f992ed4bd5076747d79a3c0c6ed3e0a60a9a675 completed 19/20; callback-only build failed in V6 source-equivalence test (run 46575489172, job 142396804037, expected 0, received 2). This is the intended executable-source pin guard, not a reason to weaken it. The candidate's new source commit is 0e3ffcc36e63ec000d27b6a1f2549d73edc89182; this checkpoint and matching .replit/workflow/test pin changes are metadata only. New exact-head CI and separate non-Codex review are still required.

## Changes (candidate, not deployed)

- F026/F027/F042: scan every original peer and validate exact run identity before any new admission, continue authentic successful-peer observation across known failure/pending/unknown custody, preserve no replay and one dispatch per wake. Regression tests cover known failed/pending peers, unknown later slot, and metadata drift.
- F042/F007/F015: staged V0120 and restricted coordinator reuse the exact existing owner operation verifier over a bounded function-only projection; transient derived/private scope never enters logs or durable terminal receipt. Separate reader/publisher transactions check exact migration function bodies and role ACLs. Positive verified operations record redacted, one-use terminal custody, and independently read it back. No owner DB credentials in Actions, no raw provider payload, no direct new private base grants, no new signing roles. Physical gate-out, training eligibility, distinct scientific cohort sufficiency and family closure not certified. V0120 readiness required before new admissions.
- New unit and disposable real-PG16 tests added. No completed tests claimed for the new source yet. Real-PG16 pre-watermark fixture must reject terminal settlement; the later positive branch cannot be claimed exercised before the actual frozen watermark.

## Cutover and scientific boundary

No production main change, migration installation, provider request, Replit publication, Codex usage, or Replit Agent action. Ordinary Phase6 remains paused indefinitely; Dec 1 08:00 Pacific is review only. Original T24 prearm opens Dec 1 18:15 Pacific. Existing bounded cap 32 units, original signed clocks and no replay unchanged. Before any paid validation, verify exact CI, independent review, coordinated release and restricted V0117–V0120 installation/policy/readbacks, V6 actual callback publication, relay cadence, fresh signed preparation, budget and STOP. Production acceptance of F005/F010/F026/F027/F042 and separately recognized physical F029 remains open. Review actual settlement privacy, exact custody, race and real PG behavior before adoption; do not treat fixture success as science.
