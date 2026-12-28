# 300. Field rules confirmed, release pinned (2026-12-27)

## Proven
- Release `8d9924d244cbde8face1aa1081e88fd048333a0d`: offline run 52214106784 and practice run
  52214107608 passed; relay and code pins and role plan moved to it; actor audit 52217052504 passed.
- Read-only check of the stored Cycle 2 field rules (run 52217243915): all 16 frozen features are
  allowed, none needs new rights. Item 48 is done. The 10 uncollected features are building work
  only (items 17, 18, 47).

## Written, not released, not switched on
- Outcome draft: a day's draft now stays identical after its send times arrive. Before, the job that
  sends a request rebuilt the draft without that request.
- Outcome draft: all jobs pick the same day (`selectOutcomeDay`).

## Not done
- The four POST jobs do not build these inputs yet, and no practice run covers the POST chain.
  No outcome request is armed. The first one is due after the 2027-01-02 windows.
