# Travnr pilot final outcome source rights: verified US destination, not inferred from cached metadata

**Engineering:** 2026-12-23T06:36:56.319Z (Tuesday, December 22, 2026 at 10:36:56 PM PST) on `pilot`, parent `81292be2a462bde4110f692e5014af1fcea853d3`.

## Actual issue

The existing watched flight enrollment checks that both origin and destination have independently provider-verified US country. But pending final grading happens after the watchlist is empty, when a saved `grading/pending.json` record can identify its destination without an active enrolled flight. Its `finalPulls` path previously called the paid destination board directly from saved `dest` and a cached timezone, **without repeating the provider-verified domestic scope test**. A malicious or stale pending record or old legacy airport cache that guessed `country='US'` could therefore authorize a paid out-of-scope board.

## Fix and tests

`server/live/feed.mjs` now checks `countryVerified===true` **and** `country==='US'` for the final destination before any paid final flight-board retrieval. Legacy cache rows lacking a verified country marker are not grandfathered. A skipped candidate increments `unqualifiedFinalScopeSkipped` without changing frozen original score bytes or marking a false successful grade. Earlier synthetic United States destination final-outcome recovery remains valid.

Two new source-free tests exercise an actual provider metadata response proving Canada and an old cached record with inferred United States but no `countryVerified`; both fail closed **before** any board call. Provider metadata lookups are simulated, not actually dispatched.

This is a regulatory/source-scope engineering restriction, **not proof** of permitted commercial use, original independent airline-issued schedules, prospective outcome quality, model accuracy improvement or customer readiness.

**Prior exact-head CI:** [offline #51267315842](https://github.com/HKcode22/ReplitTranvr/actions/runs/51267315842) **550/0** and [Mahid+Almurtada #51267315892](https://github.com/HKcode22/ReplitTranvr/actions/runs/51267315892) **98/0**. New-head tests pending at authorship.
