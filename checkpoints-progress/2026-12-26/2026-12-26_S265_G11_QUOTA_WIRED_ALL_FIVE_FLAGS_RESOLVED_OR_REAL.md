# S265 — G11 currentQuotaVerified wired; all five flags now real (Dec 26 UTC)

Parent `3f6cac823eb45e214695c515da916d4984b061d4`. Continuation of S263/S264.

## What was built

`scripts/uv022-cycle2-review-candidate.mjs`: added a fifth optional
parameter `currentRemainingProviderUnits` to
`buildActualCycleTwoReviewCandidate()`. It reuses the real planned total
this study already computes (`selected.totalUnits`, exposed as
`historicalBudgetUnits` in the receipt -- currently 41,954 real units)
against a real remaining-units figure the caller supplies, read off the
provider's own RapidAPI/AeroDataBox dashboard. The script makes no
provider call itself; it is pure arithmetic over a number the owner
reports. `quotaVerified` (manifestDraft) and `currentQuotaVerified`
(receipt) are both wired this way; the input is checked for shape
(`Number.isInteger`, `0 <= n <= 60000`, the real grandfathered-account
ceiling from `CURRENT_GOVERNANCE/C_PLUS_D_ARCHITECTURE.md`).

Because `quotaVerified` was added to `manifestDraft`, this shifts the
manifest digest exactly the same way the earlier flags did -- a
calendar signature made before this change will need to be re-signed
over the new combined digest, same as the finding in S264.

## Verified locally before commit

- `node --check`.
- No-argument call: both flags `false`, unchanged.
- `currentRemainingProviderUnits=100` (below the real 41,954 total):
  both flags `false`.
- `currentRemainingProviderUnits=50000` (above the real 41,954 total,
  within the real 60,000 ceiling): both flags `true`.
- `node --test tests/uv022-static-integrity.test.mjs`: all 9 pass
  unchanged.

## G11 status: all five originally-unwired flags now have a real path

| Flag | Status |
|---|---|
| `independentSeedWitnessVerified` | Real owner signature applied (S261) |
| `providerRightsVerified` | Wired via real digest reuse (S262) |
| `calendarSigned` | Real owner signature applied, combined with the above two (S263/S264) |
| `currentQuotaVerified` | Verifier built this step; needs the owner's real dashboard number to flip true |
| `predecessorAuthorityTailVerified` | Not an engineering gap -- Cycle 1 finishes `2026-12-27T04:00:00.000Z` |

Still owed to the owner: the real current remaining-units figure from
their RapidAPI/AeroDataBox subscription dashboard for `historicalBudgetUnits`
(41,954) to be comparable against. No DB write, no provider call, no
paid authority, no production mutation in this step.
