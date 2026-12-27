# UV022: everything left to be production ready

Updated 2026-12-27. **UV022 is not ready yet.** No real airport draw, published day, source
response, PRE record or outcome label exists for Cycle 2.

Tick an item only when its proof exists. Every item has one plain number. Codes such as F026 or
S039 appear only as references into the tier registers.

- **written**: code exists, tests are unit level
- **tested**: proven against a real database in CI
- **live**: ran in production and was read back
- **missing**: not built

## A. Before Cycle 2 collects (Dec 30, 16:00 Pacific)

Without these, data is lost for good.

- [ ] 1. PRE needs a proof of each flight's details. New job that builds and signs it from the
      stored source response, outside the outcome settings. *tested; released (4cbb14ad); not yet
      seen on a real flight*
- [ ] 2. That job runs often enough (a no-leg-ID flight must be proven 15 minutes before cutoff).
      *tested; released; not yet seen on a real flight*
- [x] 3. Each cycle needs its own preservation-rule row in the database. Nothing created it, and
      Cycle 2 had none. *added and read back as MATCH, run 52115112844; switch-on now requires it*
- [x] 4. AeroDataBox sends no leg ID, so every flight depends on the no-leg-ID rules in the cycle
      package. *package rebuilt (run 52113941394) and all 19 values installed; nine restricted
      logins re-audited, run 52113609020*
- [x] 5. Read back whether Cycle 2's stored field rules contain any "needs long-term rights" field.
      *none: run 52113941394 reports an empty list and the proof signer accepts the rules*
- [x] 6. Full practice run on a test database: source response, proof, enrollment, PRE record, with
      no source value kept. *passed, run 52107384255*
- [x] 7. Release the above to the collection branch: all CI green (run 52112358772), code pins and
      role plan rebound to 4cbb14ad.
- [ ] 8. **Your step:** sign the Cycle 2 calendar on your Mac.
- [ ] 9. Switch Cycle 2 on, after items 1 to 8.
- [ ] 10. Keep the outside timer alive: its lease ends Dec 30 08:00 UTC. A read-only check
      (run 52115930168) shows it would renew to Jan 13; the daily automatic renewal (09:23 UTC) did
      not fire on Dec 27. Read back a renewal on Dec 28 or 29, or renew by hand (owner approval
      click).
- [ ] 11. Source copies allow 23 hours of access (fixed from 1 hour); confirm in production.

## B. First days of collection: proof on real flights

- [ ] 12. First real airport draw and day publication.
- [ ] 13. First source request made on time, stored, and expired on time.
- [ ] 14. First real T-6h PRE record, saved before cutoff, read back.
- [ ] 15. First real T-90m PRE record.
- [ ] 16. First Packet B bundle read back before the source copy expires: every field needed later is
      there (the parity check in the Packet A/B boundary).
- [ ] 17. Count flights lost to the 15-minute review rule; if material, adopt the shorter reviewed
      lead the governance allows (S024, F033).

## C. Records the study still cannot produce

- [ ] 18. T-24h sample. No T-24h job runs, so the comparator horizon is lost until built. *missing*
- [ ] 19. Outcome labels: the reviewed outcome request route and settlement settings for Cycle 2.
      *code tested; settings absent*
- [ ] 20. Outcome association rules and signed reviews for Cycle 2. *code tested; settings absent*
- [ ] 21. Outcome recovery for flights whose source copy has expired (S039). *code tested; not live*
- [ ] 22. Cancelled, diverted, unknown and not-yet-due kept as their own states, never as "on time"
      (f.8 section 7, Phase 6B section 8). *code tested; no live label*
- [ ] 23. Real departure time from the gate is not observed by any source (F029). Keep it marked
      unknown and use the separate schedule-revision target. *decision recorded; no work unless a
      qualified source appears*
- [ ] 24. Weather as known at the cutoff (METAR, TAF). Code exists, no job runs it. It must never
      block PRE (Amendment E, S005).
- [ ] 25. Aircraft position and airborne arrival estimate (ADSB.lol, free). Code exists, no job runs
      it. Optional lane (Amendment E section C).
- [ ] 26. Check which of the 16 planned features each record really holds; mark the rest missing with
      the reason (f.8 section 12, field parity audit).

## D. Full automation (Amendment C+D and Phase 6B)

- [ ] 27. A whole day runs with no manual command: draw, prepare, request, enroll, proof, PRE.
- [ ] 28. Watchdog: notice a missed wake or dead worker and recover the work. *missing*
- [ ] 29. Alerts to you on stall, repeated failure, low budget or missed deadline. *GitHub's
      failed-run email; the yield job now fails when a finished day kept nothing or the window is
      open with no cycle on. No stall or deadline alert*
- [ ] 30. Provider balance checked on a schedule. *one live run passed (57,995 of 60,000 units);
      first scheduled run not read back*
- [ ] 31. Daily yield report per day, airport and horizon: planned, attempted, stored, PRE, Packet B,
      labeled, missing and why (Phase 6B section 3). *first part written: per day, planned to
      preserved (`scripts/uv022-collection-yield.mjs`); not yet per airport or horizon, no Packet B or
      labels*
- [ ] 32. Load test of overlapping cutoffs at 1, 2, 4, 8 and 16 lanes (C+D section 8). *missing*
- [ ] 33. Cycle 3 and later start by themselves: package, stage, turnover, preservation row and
      switch-on from one standing authorization. *missing*
- [ ] 34. Deletion runs on its own before every deadline, independent of collection (S040, F015),
      shown with real due items.
- [ ] 35. Confirm the database provider's backups and point-in-time recovery respect the deletion
      deadlines (Packet A; component C010). *missing*
- [ ] 36. No cycle, date or airport facts written into code; recheck when item 33 is built.
- [ ] 37. Remove the temporary ambiguity: a flight with no leg ID but marked "not private, not
      charter" would be filed as a normal flight and could never get a PRE record. The provider does
      not send those markers today; make the code safe if it starts to.

## E. Science rules that need writing before results are looked at

- [ ] 38. Minimum coverage and sample targets per cycle and split (Phase 6B section 3). *missing*
- [ ] 39. Cycle 2's train, validation and test split fixed and recorded (20/5/6 design).
- [ ] 40. No flight or group crosses splits, horizons or cycles (Phase 7B section 3).
- [ ] 41. Current provider rights and retention terms recorded for the model-training use of derived
      records (Packet B; rights review). Collection does not wait on it; long-term use does.

## F. Phase 7B (after the first records)

- [ ] 42. Dataset manifest: fingerprint, provenance, rights, split for each released dataset.
- [ ] 43. Read path that lists and exports eligible derived records with labels.
- [ ] 44. Pipeline checks on features, labels, splits and leakage (stage P7-0).
- [ ] 45. First baseline model and honest error, calibration and missing-data report (P7-1).
- [ ] 46. BTS and FAA historical data joined as of the forecast time.

## G. Simplification (Phase 5B)

- [ ] 47. Optional lanes (weather, aircraft, T-24h, outcomes) never block base PRE (S005, S012,
      S019). Proof with the first real PRE record.
- [ ] 48. Outcomes and deletion do not depend on the PRE source copy still existing (S039, S040).
- [ ] 49. Retire duplicate or unused code and workflows once the live path is proven; ask before
      removing anything.

## H. Tier items still open

The closure matrix lists 38 failure families as not closed. The registers record the engineering
repair as done for each; what is missing is evidence from real collection. Tick each when the
evidence exists.

- [ ] 50. Reservations counted separately from responses actually received (F003, F016 pacing).
- [ ] 51. Real flights with no leg ID are accepted through the conditional route (F005, F027, F030,
      F050 and F053 rights review).
- [ ] 52. Scheduled wake actually runs the worker, not only an acknowledgement (F007, F034, F036,
      F037, F041, F054).
- [ ] 53. Failure reports show the real cause without private data (F008, F021, F023).
- [ ] 54. Original windows are not missed at launch (F010, F026).
- [ ] 55. Restricted database logins can do each real step (F011, F012, F018).
- [ ] 56. Deletion recovers after a failed run and never reports unconfirmed cleanup as success
      (F015, F048).
- [ ] 57. "No content" answers stay missing data, never an empty airport (F017).
- [ ] 58. Clocks stay honest: availability, cutoff, timestamps, effective dates (F019, F031, F033,
      F045).
- [ ] 59. One PRE per flight and horizon even after a retimed schedule (F020).
- [ ] 60. Missing weather never blocks a flight-only record (F024).
- [ ] 61. A later revision never replaces the original; signed bytes are what is used (F038, F039,
      F044).
- [ ] 62. Outcome admission, publication and settlement on a real flight (F042, F051).
- [ ] 63. Physical gate-out stays censored until real evidence exists (F029).
- [ ] 64. T-24h writes carry the signed airport list to the final writer (F060).
- [ ] 65. Release and pause controls cannot be bypassed by an already queued job (F061, F062).

Components, each ticked when the whole chain is shown working together:

- [ ] 66. Original PRE and Packet B (C001).
- [ ] 67. Independent proof, identity and rights (C002).
- [ ] 68. Outcome publication and settlement (C003).
- [ ] 69. Physical and schedule targets kept separate (C004).
- [ ] 70. Restricted roles and database objects (C005).
- [ ] 71. Source requests, clocks and budget (C006).
- [ ] 72. Release and launch admission (C007).
- [ ] 73. Coverage and denominators (C008).
- [ ] 74. Autonomous runtime (C009).
- [ ] 75. Retention and recovery (C010).

## I. Governance records

- [ ] 76. Release register entry for every release (Phase 6B sections 9 and 10).
- [ ] 77. Failure records with IDs for new failures (Phase 6B section 6).
- [ ] 78. A dated progress report in `checkpoints-progress/` for each batch.

## What this list is based on

Read for this update: V3.9 current execution, Phase 6B, Phase 7B, the precedence rules, most of
Phase 5B, the F, C and S tier summaries, parts of Packet A, Packet B, Amendment E and C+D, and the
closure document's current sections. Not read line by line: the full f.8 plan, the large recovery,
simplification and causal registers, and the source library. An item found there gets added here.
The G gates are retired; what they protected is inside sections A to D.
