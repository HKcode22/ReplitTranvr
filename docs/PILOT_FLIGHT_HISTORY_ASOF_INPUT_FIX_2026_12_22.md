# Pilot feature engineering: flight-number source identity and as-of outcomes

**When:** 2026-12-23T05:33:09.344Z UTC (Tuesday, December 22, 2026 at 9:33:09 PM PST). Branch `pilot`; original parent `bef097aeafdd763a5b6cd1556921aaa800c40aee`. Research/synthetic-only, no paid API used in this change.

## What the original code actually did

The saved v2/combined model reads `input.recent.n` and `input.recent.disrupted` as `recent_rate` and `recent_log_n`. The upstream `flightHistory` function looped over `history` without validating the returned row's `flight`, `carrier`, `origin`, or `dest` against the enrolled target. Meanwhile `cachedHistory` checked only origin, so a provider flight-number search returning a different operating flight or route could contaminate the feature. Unlike a strict original-source roster, a search endpoint is not proof that every returned row is the same flight.

The recent denominator also admitted `outcomeOf(l)` where an arrival label existed but **no known departure event**: that wrongly counts an unknown departure as a negative for a departure disruption target. An `actDep` later than the cutoff or later than the source receipt could be counted as an already-observed departure.

## Engineering applied

- Export `sameFlightHistory(target,row)`: exact operating `flight`, `carrier`, `origin`, `dest`, no identity-conflict flag, finite earlier scheduled departure. Codeshare/route changes are excluded, not guessed to have equivalent operating risk.
- Filter both new history responses **and already-cached legacy responses** through this predicate *in memory*, before collecting registration-specific aircraft details. Do not rewrite the old cache, re-download paid source, or invent missing values.
- In `flightHistory`, require history source row `seenAt<=T`. The recent label denominator admits only observed cancellation or observed departure with finite `actDep<=seenAt` and `actDep<=T`. Arrival-only, future-event and late-receipt departure records are unknown rather than negative.
- `known` means at least one valid prior-time, same operating flight/route record was actually seen; unrelated history no longer claims evidence. Earlier valid aircraft metadata remains usable.
- Added two synthetic tests for unrelated source flights, wrong origin/destination, same-day/future identities, after-cutoff records, arrival-only outcomes, cancellation, and departure event after receiver time.

## Limitations and next experimental question

The feature now has more defensible denominators; it does **not** establish that provider revised departure is genuine BTS physical gate-out. That existing target mapping remains unverified. We must measure whether the corrected feature materially improves or hurts prospective outcomes once actual original receipts and an untouched comparison window exist, rather than retroactively claiming uplift. No model re-trained, weights changed, outcome label imputed, traveler data handled, or TravelPlex approval granted. This work does not change `main`, UV022, existing Replit PostgreSQL or paid budget controls.

[Input source](../server/live/inputs.mjs) · [feed input filtering](../server/live/feed.mjs) · [tests](../tests/live-feed.test.mjs)

## CI correction of an outdated expectation

[Offline #51257270269](https://github.com/HKcode22/ReplitTranvr/actions/runs/51257270269) initially failed 1 of 528 because an older visibility regression treated a different inbound operating flight as same-flight-number feature support. The correct distinction is source receipt visible versus same-flight original identity. The subsequent test-only change now asserts both branches without changing the production guard. New exact-head CI is pending at authoring.
