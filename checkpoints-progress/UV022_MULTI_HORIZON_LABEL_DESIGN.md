# UV022 — Multi-horizon outcome labels: design note (item 210)

Written 2027-01-01 21:20 PT. For Cycle 3; not for Cycle 2. The signed Cycle 2 scientific policy and its target stay as they are.

## What exists today
Cycle 2 buys outcomes only for the 6-hour horizon (`config/phase6b/outcome-requests.json`, `"horizon":"T-6h"`). A bought outcome is matched to the 6-hour prediction record of the same flight, signed under that release's code ID, and written as one labelled bundle. 24-hour and 90-minute records are collected and preserved but never labelled.

## Why T24 and T90 are unlabelled by design
1. **One outcome, one association.** The current association policy links one outcome to one prediction row. The row carries `horizon` and the attestation matches by horizon.
2. **Budget.** Buying three outcomes per flight triples the spend. Cycle 2's signed budget does not cover that.
3. **Provider rights.** Each outcome purchase is a paid request under the current rights. Reusing one result across three rows is either fine (public facts about the flight) or a rights change (derived-work scope). The answer depends on the target definition below.

## The target question
A single flight outcome carries two things that behave differently at three horizons:

- **Physical outcomes** — did the flight actually leave late, arrive late, get cancelled or get diverted. These are facts about the flight, not the forecast. One ground truth can label all three horizon records, because each horizon is a forecast of the same physical fact.
- **Schedule-revision targets** — was the schedule changed after the prediction, and by how much. This is horizon-specific: the revision measured against a 24-hour-old schedule is not the revision measured against a 6-hour-old schedule.

The current T-6h target is a schedule-revision target (the `reviewLeadHours:12, settleHours:6` window says "what changed after the prediction"). That is why extending it to T24 and T90 would not be sound without a change.

## Three options for Cycle 3

### Option A — physical-outcome target, one outcome labels three rows
- New signed target: "physical departure delay ≥ 15 minutes" (or similar). Same value for the same flight across T24, T6, T90.
- One outcome purchase per flight. Association policy allows a `horizon` field on the link row; attestation checks by flight, not by horizon.
- Budget does not grow. Rights review: the outcome is a public fact about the flight, reused for three scientific records, which is usually permitted but the provider agreement for the chosen outcome source must say so.
- Cleanest, but redefines the target. Best for Cycle 3.

### Option B — one outcome per horizon
- Keep the schedule-revision target. Buy three outcomes per flight, one per horizon.
- Budget grows to roughly 3× for the outcome line; rights stay as today.
- Matches the current design semantics but is costly. Only take this if the schedule-revision target is scientifically required.

### Option C — T6 labelled, T24 and T90 used as auxiliary inputs
- Keep T6 as the only labelled target. Use T24 and T90 records as features of the same flight (what was being said earlier) or for unsupervised and self-supervised work.
- No rights, budget or policy change. Matches Cycle 2 as it stands.

## What is needed to pick an option (owner-only)
- Signed Cycle 3 target definition (physical or schedule-revision).
- Cycle 3 budget line for outcomes (× number of flights × horizons).
- Provider rights check for the chosen outcome source: does the agreement allow one paid outcome to label three scientific records?
- Updated association policy that states the horizon rule (one-to-one vs one-to-many).

## What **not** to do
- Do not change the signed Cycle 2 target retroactively.
- Do not reuse a Cycle 2 schedule-revision outcome to label T24 or T90 without a rights check and a new association policy.
- Do not add a multi-horizon label path that weakens the existing horizon attestation check.

## Recommendation
Option A for Cycle 3, drafted and signed before February 14 (the Cycle 3 gate). Option C for now (no change to Cycle 2; use T24 and T90 as features and for unsupervised and self-supervised work). Option B only if the signed target stays schedule-revision.
