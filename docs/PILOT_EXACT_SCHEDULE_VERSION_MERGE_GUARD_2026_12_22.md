# Pilot source merge — exact operating schedule version, December 22 Pacific

**Status:** Synthetic source-free engineering only. Parent Git SHA `bce32714baad71eca6d609472736e4e5aa660302`. Timestamp `2026-12-23T05:11:51.485Z` UTC (Tuesday, December 22, 2026 at 9:11:51 PM PST). Implemented in [`server/live/normalize.mjs`](../server/live/normalize.mjs) with regressions in [`tests/live-feed.test.mjs`](../tests/live-feed.test.mjs).

## Concrete observed risk

The existing `mergeLegs` merged provider board responses by flight number + origin + operating service date, tolerating a 30-minute difference between scheduled departures. The winning newer source row also inherited old `actDep` and `actArr` when the newer row omitted them. This can mix observations from different **timetable versions**: a five-minute schedule revision is enough to change both the enrolled prediction cutoff and a delay label, even if the flight number, origin and destination remain the same.

Arrival timetable revisions were not compared at all; an old arrival actual could be scored against a newly revised scheduled arrival. `outcomeOf` can compute a false DOT arrival-delay label from that mixed pair. This is a scientific integrity problem independent of whether the underlying provider's actual event represents BTS gate-out.

## Applied correction

- For records with the same lookup key, compare exact scheduled departure instants. **Any change** is an identity/version conflict, not only differences over 30 minutes.
- Where both source copies supply scheduled arrival, compare them exactly, too. Missing scheduled arrival on one side remains unknown; it is not fabricated as an observed schedule revision.
- Require consistent operating flight code and carrier, plus the already-required origin and destination.
- Identity/version conflicts remain quarantined with `identityConflict=true`, `actDep=null`, `actArr=null`, `taxiOutMin=null` and `reg=null`. The existing downstream score, source-feature and grading guards already refuse them.
- Preserve normal merging of matching exact timetable copies, including retaining an earlier observed actual when a later same-version copy omits it.
- Added three adversarial tests covering five-minute departure changes in either order, 10-minute arrival changes, consistent/missing arrival fields, and conflicting flight numbers.

## Scientific boundaries / remaining direction

This patch **does not** verify the origin provider's immutable flight ID, original issue/receipt time, or genuine T−2/T−6 prediction availability. It may deliberately suppress a legitimate changed flight until independent authoritative timetable-version evidence is available. Never silently pick a convenient revision, fall back to an old outcome, or treat an unknown source as proof of non-disruption.

No new model fitted, Brier/AUC/AP/ECE or advisor-capture improvement measured, protected data opened, paid API called, database or main/UV022 changed. Original BTS fixed-recency six-model source run succeeded; its last conclusion remains a mixed/negative weighting result, not a promotion. Pilot `customerReady=false` and TravelPlex authorization remain open.
