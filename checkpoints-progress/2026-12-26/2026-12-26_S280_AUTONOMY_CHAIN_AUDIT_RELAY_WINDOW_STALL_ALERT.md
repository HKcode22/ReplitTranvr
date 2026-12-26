# S280 - autonomy chain audit; relay window and stall alert (Dec 26 UTC)
- Read the relay wake path and branch coordinator end to end. Pulses are independent, no replay, durable SQL is authority.
- Found three silent time bombs besides the Cron lease: relay policy window ends 2026-12-29 (60-day cap), rolling
  mode hard stop 2027-01-23, primary mode clock HOLD 2027-02-02 (all inside Cycle 2). Fixed with an owner-set,
  bounded variable (TRAVNR_RELAY_MAX_REVIEW_DAYS=130) plus policy end 2027-03-10. Relay main 9601072, 346/346 tests,
  ticks green on the new commit.
- Added armed pin-stall alert (not armed yet; arm at D-5).
- Mistake noted: first push to relay main failed once again after I had already moved the pin variable (about one
  minute of paused ticks). Order next time: push, verify main moved, then set the pin.
- Remaining audit: line-level defect hunt of production/signed-day/packet/pre-queue (G18-AUDIT).
