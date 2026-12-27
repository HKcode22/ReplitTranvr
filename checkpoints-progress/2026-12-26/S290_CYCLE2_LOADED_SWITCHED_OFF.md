# S290: Cycle 2 loaded into production, switched off (2026-12-26, owner approved)

Released commit `4757fb7f8`. No provider call. No flight data touched.

| Step | Run | Result |
|---|---|---|
| disable | 52051921608 | Cycle 1 (`AUTH-20261119-P5INERTFREEZE`) switched off |
| turnover | 52054155989 | batch `daffa5c2-362a-48a4-b753-973d222d8dc0`: 1 authorization, 31 days, 112 draws, 23 claims |
| calendar, readback | 52054291436, 52054335423 | 31 days, independent match |
| cost, readback | 52054411465, 52054515790 | ceilings frozen, independent match |
| check-enable | 52054585802 | ready except the owner's signature |

Stage digest `1a6015a8...`, cost digest `f73f4956...`. Production writes: the switch-off record,
the new `uv022_history` schema, the moved rows and the Cycle 2 rows. Cycle 2 is not switched on.
