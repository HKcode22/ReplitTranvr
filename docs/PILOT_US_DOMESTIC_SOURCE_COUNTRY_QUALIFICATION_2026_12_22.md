# Pilot US-domestic input source qualification: fail-closed country evidence

**When:** 2026-12-23T05:13:24.528Z UTC (Tuesday, December 22, 2026 at 9:13:24 PM PST). Parent Git SHA `922039946b7bcbe5758fcd74abb47813b2c01a59`.  
**Scope:** `pilot` synthetic-only engineering, no provider calls from this development session.

## The verified code defect

The live board qualifier previously treated `null` or missing country as `'US'` via `isDomestic`. The airport cache loader also wrote `country:'US'` even when the original provider returned no `countryCode`. This was never an observed country value. Consequently, source rows could enter the BTS domestic model under a fabricated US-country assumption.

The direct flight-number fallback only checked origin/destination codes, so it could bypass the board's domestic country filter. This is important because the pilot's BTS supervision and prior evaluation are **US domestic**, not international.

## Implemented guard

- `isDomestic(leg)` now requires `leg.originCountry === 'US'` **and** `leg.destCountry === 'US'`. Missing/foreign country is unqualified, not US.
- New airport cache entries record original `countryCode` only when the response actually provides a two-letter code. They carry `countryVerified: true` only if that evidence exists; otherwise country is null.
- Old cache entries are **not** rewritten or re-downloaded. They do not have this marker and therefore return an *unknown* country into the pilot runtime, even if their old value said US. A previously inferred US default cannot become scientific proof retroactively. Owner requalification requires an actual provider country receipt before the watch can score.
- Watched flights missing confirmed US status at either airport skip before board/history/aircraft inputs and scoring. `unqualifiedDomesticScopeSkipped` counts the excluded booking-index flights.
- The direct flight-number fallback also requires domestic country evidence, not just matching IATA airport fields.

## Source-free regressions

Three new tests demonstrate unknown destination country excluded on boards; known independent airport facts can supply US, but a source explicitly asserting CA overrides that fallback; old cached defaults remain preserved on disk and refuse scoring without extra paid board/flight calls; and a direct fallback asserting foreign destination is rejected even when both booked airport cache entries are independently US.

These checks only enforce **scope of the supplied data**, not provider authenticity, operating-aircraft ownership, licensed use, independent T−2 issue/receive clocks, actual flight-delay labels or customer consent. They do not provide a model lift, produce new model weights or authorize alerts. Stage A synthetic only; `customerReady=false`.

Sources: [source normalizer](../server/live/normalize.mjs), [feed scope gating](../server/live/feed.mjs), [synthetic tests](../tests/live-feed.test.mjs).
