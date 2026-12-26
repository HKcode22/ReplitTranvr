# Owner runbook — G11 Cycle 2 frame refresh and unsigned review package

This covers the mechanical, already-built parts of the C2 prep sequence in
`config/phase6b/SUCCESSOR_CYCLES_2_3_PLAN.md`. Run both in your Replit Shell
(real `DATABASE_URL` set, not GitHub Actions), on `phase6b/uv022-clean-restart`.

## Step 1 — refresh the current eligible frame (read-only, no writes)

The Dec 25 frame counts (S223) are stale per the plan doc. This re-runs the
exact same read-only, single-transaction, `REPEATABLE READ READ ONLY` query
against your real database and tells you whether the 20 paired slots (4 HUB,
8 MID, 8 REGIONAL = 5 pairs × 4 slots) are still eligible right now:

```
node scripts/uv022-cycle2-frame-readonly.mjs --once \
  config/phase6b/cycle-02/unsigned-date-geometry.json \
  3bfa31a861533a2ea5db74282025245ded25a53d3203956d6a17b7542db2a0c8
```

It prints one JSON report and exits 0 only if `status` is
`CYCLE2_FRAME_PAIR_ELIGIBILITY_MATCH_REVIEW_REQUIRED` (all 20 paired slots
dual-eligible, frame hash consistent, no mismatches). Any other exit code
means HOLD — send me the exact JSON it printed, not a summary. This makes no
database writes and calls no provider.

If it passes, save the JSON as
`checkpoints-progress/2026-12-26/S255_CYCLE2_OWNER_FRAME_READBACK.json` (new
file — never overwrite the Dec 25 one) and send it to me so I can refresh the
S223 budget-sensitivity numbers against it.

## Step 2 — the 21 ordinary airport slots (real decision, not scriptable)

The geometry file's 21 non-paired days still have no airport chosen
(`ordinaryAirportSelectionsCreated: 0`). This genuinely needs you (or your
named independent reviewer) to pick 21 real airports from the refreshed
eligible frame under a predeclared method decided in advance of seeing any
result — I can't pick these for you without secretly becoming the "outcome
selection" the governance text explicitly forbids (`selectedUsingOutcomeOrCost
must stay false`). Tell me the predeclared method (e.g. "stratified random by
tier, seeded from X") and I can write the deterministic selector script
against it, but the method itself is your call.

## Step 3 — compile the unsigned review package (already built, run only after 1 and 2)

```
node -e "import('./scripts/uv022-cycle2-review-candidate.mjs').then(m=>console.log(JSON.stringify(m.buildActualCycleTwoReviewCandidate(),null,2).slice(0,2000)))"
```

This produces the full 31-day, 6144-template unsigned review package
(calendar draft, config draft, manifest draft, budget) from real existing
inputs — no fabrication, already tested. It currently still requires the
frame/seed files this runbook produces in steps 1-2 before it validates
cleanly end to end.

## Step 4 — the parts that are not scriptable at all

Independently witnessing the seed, and actually signing the manifest/
calendar with real rights/budget/quota/STOP authority, requires a human
reviewer distinct from you who freezes the treatment seed before results are
known, and your own signature as the account holder. There is no shell
command for this — it's the actual scientific-integrity control the gate
exists to enforce.
