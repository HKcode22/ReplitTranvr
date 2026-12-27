# Pilot — orphaned frozen flight outcome recovery without unverifiable source guesses

**Engineering timestamp:** 2026-12-23T06:35:25.847Z UTC (Tuesday, December 22, 2026 at 10:35:25 PM PST). **Authorized branch:** `pilot`. **Parent:** `713357dae6a9afdf811c11fa5bb88f8ffe13e0fd`.

## Additional real defect found

The prior fix recovered final labels after a watchlist became empty, but it still depended on `grading/pending.json` already containing a destination. The old `gradeAll` only created that pending record when a matching original airport-board log leg existed. If an eligible frozen prediction survived but its board and pending cache were missing (e.g., interrupted persistence/migration), there was **no final board request**. Worse, at the first idle run more than three days after departure, `gradeAll` would mark the flight `no-outcome` before it had the chance to try a permitted final retrieval.

## Implemented science and engineering changes

- Newly frozen research scores now include the **exact scheduled arrival observed in the original provider leg**, inside the append-only hash-chained immutable score itself. If no original scheduled arrival existed, record `null`; never invent an arrival three hours after departure.
- During grade recovery, a new score with absent log may nominate a final board **only when** its frozen flight key, operating flight/origin/destination/date, predeparture score clock and bounded original departure/arrival times all agree. Legacy frozen rows without this metadata never authorize a paid lookup.
- Multiple original frozen horizons that conflict on scheduled arrival or destination quarantine the candidate final request instead of selecting one by processing order.
- An empty-active cycle first registers safely eligible pending candidates **without applying the three-day censor**, attempts already-due destination final pulls once, then grades or censors from the resulting evidence. A non-due or absent candidate does not trigger any provider call.
- Added three synthetic/zero-network tests: recovered genuine frozen event after removal of board and pending files even four days later; source-free legacy missing arrival fail-closed; conflicting original horizon schedule fail-closed with no paid calls.

This enhances *outcome ascertainment* and denominator integrity. It does NOT establish independent actual airline labels, licensed rights, actual physical gate-out, or measured predictive lift. The saved Mahid and Almurtada model weights and historical score files were not changed.

## Prior exact-head evidence

Parent `713357dae6a9afdf811c11fa5bb88f8ffe13e0fd`: [offline #51265714652](https://github.com/HKcode22/ReplitTranvr/actions/runs/51265714652) **547 passed/0 failures**, [Mahid + Almurtada #51265714606](https://github.com/HKcode22/ReplitTranvr/actions/runs/51265714606) **95 passed/0 failures**. New exact-head CI is pending at file authorship.

**Scientific hold:** Do not promote any research model, send customer alerts, pay providers, or infer commercial readiness from these synthetic results. `customerReady=false`.
