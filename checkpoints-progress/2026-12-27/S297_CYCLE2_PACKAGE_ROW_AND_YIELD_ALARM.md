# S297: Cycle 2 package and preservation row in place; daily yield alarm added

2026-12-27. UV022 is **not ready yet**: no real flight has been preserved for Cycle 2.

## Read back in production

| Step | Result | Run |
|---|---|---|
| Release 4cbb14ad, five CI jobs | all green | 52112358772 |
| Nine restricted logins with the rebound role plan | match | 52113609020 |
| Cycle 2 package rebuilt with the no-leg-ID rules | 19 values installed | 52113941394 |
| Stored field rules needing long-term rights | none | 52113941394 |
| Cycle 2 preservation-rule row | was absent; added once; MATCH | 52115112844 |
| Switch-on check (read-only) | ready except the calendar signature; staged and off | 52115373655 |

Without that row Cycle 2 would have collected flights and kept none. Whether Cycle 1 had a row was
not checked.

## Added in this batch

- `scripts/uv022-collection-yield.mjs` and job `protected-branch-collection-yield`: read-only,
  runs beside the quota audit, fails when a finished day kept nothing at any step, or when the
  collection window is open and no cycle is on. Expect failure emails from Dec 29 until Cycle 2 is
  switched on.

## Open before Dec 30 16:00 Pacific

1. Owner signs the Cycle 2 calendar.
2. Switch Cycle 2 on.
3. Backup timer lease (ends Dec 30 08:00 UTC): automatic renewal not yet seen. The manual renewal
   needs the owner's approval click; a run waiting for it was cancelled so it would not block the
   automatic one.

No provider call, no paid action, nothing removed.
