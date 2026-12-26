# S275 — Cycle 1 abandoned by owner; rights-window time bomb fixed; autonomy audit (Dec 26 UTC)

- Run history audit: this branch has had ~800 manual dispatches and no scheduled collection; the clock relay is alive
  (ticks about every 10 minutes, currently deferring). UV022 has never collected autonomously; this branch is a test rig.
- Time bomb: `sourceEndUtc` = Cycle 1 end was baked into the role plan (`rightsNotAfterUtc`) and into lane checks. After
  2026-12-27T04:00Z every refresh fails (`EXPIRED_EXISTING_SCOPE`, lanes false). Now 2027-02-14T06:00Z (Cycle 2 end).
  Verifier accepts only that exact pinned rebase (3 new/updated tests).
- Tail rule: owner-abandoned path added (disabled authority read + dated declaration); 4 tests. New final manifest
  digest with tail true: `fd2c826683e7831298fc7924f7f5d2c13e54363164e092253fdaa30ea254a300`; it needs a fresh owner
  calendar signature and the owner's read of `enabled` for Cycle 1.
- Open autonomy items: relay Cron lease 2026-12-30T08:00Z; freeze commits at go-live (pin == head).
