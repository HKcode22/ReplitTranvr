# UV022: checks that need real flights, and later work

These cannot be done before collection starts. Nothing here is removed from scope; it was moved out
of the pre-deployment list.

## First days of collection

- [ ] First real day published, request stored and expired on time.
- [ ] First real T-6h and T-90m records read back. No 24-hour record is expected in Cycle 2: that path is
      paused (checklist 14 to 16 and 93). A first one is checked only after it is switched on.
- [ ] First Packet B bundle read back before the source copy expires.
- [ ] Read the share of enrolled records kept each day. The alarm emails only below half
      (`config/phase6b/yield-alarm.json`); every miss is counted in the report. Raise the share to what the
      first week shows is normal.
- [ ] Count flights lost to the 15-minute review rule (tier references S024, F033).
- [ ] Real no-leg-ID flights accepted through the conditional route (F005, F027, F030).
- [ ] Scheduled wake runs the worker, not only an acknowledgement (F007, F034, F036, F041).
- [ ] Failure reports show the real cause without private data (F008, F021, F023).
- [ ] No content stays missing data, clocks stay honest, one record per flight and horizon
      (F017, F019, F020, F031).
- [ ] Each component shown working end to end (C001 to C010).

## Phase 7B

- [ ] Dataset manifest: fingerprint, provenance, rights, split.
- [ ] Export of eligible derived records with labels.
- [ ] Feature, label, split and leakage checks (stage P7-0).
- [ ] First baseline model with error, calibration and missing-data report (P7-1).
- [ ] BTS and FAA historical data joined as of the forecast time.

## Later tidying

- [ ] Retire duplicate or unused code once the live path is proven; ask before removing anything.
