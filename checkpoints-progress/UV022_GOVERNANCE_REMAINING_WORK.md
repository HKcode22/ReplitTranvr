# UV022: work left before deployment

Updated 2026-12-27. **UV022 is not ready.** Cycle 2 is switched on. Its first provider request is
due 2027-01-02 00:00 UTC. Nothing has been collected from a real flight yet.

"Before deployment" means: must work before that first request, or the data from those days is lost
and cannot be rebuilt. Checks that can only be made on real flights are in
[UV022_AFTER_DEPLOYMENT_CHECKS.md](UV022_AFTER_DEPLOYMENT_CHECKS.md).

Tick an item only when its proof exists. **written**: code and unit tests. **tested**: run against a
real database in CI. **live**: run in production and read back. **missing**: not built.

## 1. Dates that cannot move

- [ ] 1. Approve the two backup-timer renewal runs (your click). The lease ends Dec 30 08:00 UTC.
      Runs 52120490893, then 52120500048.
- [ ] 2. Airport draw, due Dec 30 16:00 Pacific. Runs on its own; read back that it happened.
- [ ] 3. Day 1 prepared and published before Jan 2. *tested; not live*

## 2. Outcome labels (largest gap)

Without a label a record cannot be used for supervised training. A label must be joined to its
record while the flight's identity still exists, about a day. Pieces exist (route draft builder,
signer and publisher, request, settlement, Packet B writer, all unit tested). No Cycle 2 settings
exist and nothing drives them.

- [ ] 4. Packet B rules for Cycle 2: the features and labels kept, with rights and expiry
      (Packet B; f.8 section 12.2). *missing*
- [ ] 5. Outcome matching rules: which provider outcome belongs to which record, and the label.
      Primary label: schedule revision. Real gate-out stays marked unknown (Amendment E). *missing*
- [ ] 6. Cancelled, diverted, unknown and not-yet-due stored as their own states, never "on time"
      (f.8 section 7.3 to 7.4; Phase 6B section 8). *written*
- [ ] 7. Cycle package builder for the settlement settings (scope, matching rules, Packet B rules),
      made from the signed package the way the collection settings are. *missing*
- [ ] 8. Daily job that builds the outcome request routes from each published day, signs and
      publishes them before their window. *builder, signer, publisher written; the job is missing*
- [ ] 9. Confirm Cycle 2's budget funds the outcome requests, then arm them. *missing*
- [ ] 10. Outcome request, matching and Packet B write run on their own from the wake. *written;
      switches off*
- [ ] 11. Recover outcomes when the source copy has expired. *written*
- [ ] 12. Practice run on a test database: PRE record, outcome request, label, Packet B bundle, no
      source value kept. *missing*
- [ ] 13. Field check: each planned feature and label is in Packet B or marked missing with the
      reason, before anything expires (Packet A/B boundary; f.8 section 12). *missing*

## 3. The 24-hour horizon

2,048 of Cycle 2's 6,144 planned requests are for it.

- [ ] 14. Build the 24-hour record path: its own witness step, enrollment and PRE record
      (f.8 section 5.2). The writer accepts 24-hour records only with that witness. *missing job*
- [ ] 15. A 24-hour failure never blocks 6-hour or 90-minute records. *check with item 16*
- [ ] 16. Practice run for the 24-hour path. *missing*

## 4. Weather and aircraft inputs

- [ ] 17. Weather as known at the cutoff (METAR, TAF), stored with its time, never blocking PRE
      (f.8 section 10; Amendment E). *code exists; no job*
- [ ] 18. Aircraft position and airborne arrival estimate from ADSB.lol, optional
      (Amendment E section C). *code exists; no job*

## 5. Running without you

- [x] 19. Deletion runs on its own. *live: read back clear about every 10 minutes on Dec 27*
- [x] 20. A failed or refused request does not stop the cycle. *read from the code: the outcome is
      recorded and the next request goes ahead; only an unresolved deletion failure stops requests*
- [x] 21. Provider balance checked about every six hours, free. *live*
- [ ] 22. Balance and yield also checked right after each paid request. *written*
- [ ] 23. Alerts for a finished day that kept nothing, an overdue request and an unpublished day.
      *written; GitHub's failed-run email*
- [ ] 24. Recover a missed wake or dead worker without you (Amendment C+D). Today the next wake
      retries what is still due; a request past its window is lost. Needs a test that kills each step.
- [ ] 25. Load test of overlapping cutoffs at 1, 2, 4, 8 and 16 lanes (C+D section 8). *missing*
- [ ] 26. The daily day-preparation, request, enrollment, proof and PRE jobs shown running in
      sequence on the real schedule with no manual command. *each tested; sequence not live*

## 6. Rules fixed before any result is seen

- [ ] 27. Minimum coverage and sample targets per cycle and split (Phase 6B section 3).
- [ ] 28. Train, validation and test split for Cycle 2 recorded (20/5/6).
- [ ] 29. No flight or group crosses splits, horizons or cycles (Phase 7B section 3).
- [ ] 30. Provider rights and retention for training on derived records written down (Packet B).

## 7. Safety and records

- [ ] 31. Database backups and point-in-time recovery respect the deletion deadlines
      (f.8 gate P; Packet A). Needs a check in your database provider's settings. *missing*
- [ ] 32. A flight with no leg ID but marked "not private, not charter" would never get a record.
      The provider does not send those markers today; make the code safe if it starts.
- [ ] 33. Release register entry for every release (Phase 6B sections 9 and 10).

## 8. Before Cycle 3 (not before Jan 2)

- [ ] 34. Package, stage, turnover, preservation row and switch-on for later cycles from one
      standing authorization.

## Done

- [x] T-6h chain practice run: response, proof, enrollment, record, no source value kept.
- [x] Cycle 2 package with the no-leg-ID rules installed; no stored field needs long-term rights.
- [x] Cycle 2 preservation-rule row added (it was absent).
- [x] Cycle 2 calendar signed by you and switched on (run 52123038487).

## Sources for this list

V3.9 current execution and the full f.8 plan (section headings, gates, deliverables and guards),
Phase 6B, Phase 7B, precedence rules, most of Phase 5B, tier summaries, parts of Packet A, Packet B,
Amendment E and C+D. The large recovery, simplification and causal registers and the source library
were not read line by line.
