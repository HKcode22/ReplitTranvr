# E12 — saved departures-board per-flight observation recency safety

**December 29, 2026 Pacific. Branch: `pilot`. Source-only coding implemented; exact successor CI pending.** Scope: private advisor alternatives created from saved departures-board files. No new provider calls, paid authorization, genuine GDS queries, client/ticket records or model changes.

## Reproducible bug in existing production code

The live feed's `pullBoard` stores a new `pulledAt` after fetching a board but produces its rows with `mergeVisibleLegs([...(old?.legs ?? []),...legs], receivedAt)`. Rows absent from the new response may remain in that saved board, with their original `seenAt` unchanged. The old `boardAlternatives` accepted any saved board with `pulledAt <= now` and its merged legs as long as `seenAt <= pulledAt`, without a **maximum source age**. A board recently fetched could therefore make an old observed flight look like a current, still-eligible nonstop. The original UI printed the container `boardReadAt`, not the individual row's `seenAt`. Merely labeling it "schedule only" does not repair temporal coherence.

## Implemented fail-closed local guard

- `server/live/board-alternatives.mjs`: fixed `BOARD_MAX_OBSERVATION_AGE_MINUTES=120` (normal board refresh is 30 minutes). Exclude board envelopes older than 120 minutes, separately exclude merged legs whose `seenAt` is absent, invalid, future relative to board/current clock, or older than 120 minutes. The absence of any current envelope produces `NO_RECENT_ORIGIN_BOARD`; lack of any re-observed leg produces `NO_RECENT_SOURCE_LEGS`. Other previous route, schedule, terminal status, cancelled/uncertain, prior-departure and same-flight refusal conditions stay in force.
- Every surviving option now has both `details[].boardReadAt` (enclosing board) and `details[].legObservedAt` (actual source-row observation). The private advisor UI reports `legObservedAt` wherever supplied and renders explicit "too old or not source-timestamped" guidance on stale evidence, directing the human advisor to verify flights and seat availability in their authorized GDS. Current board data still NEVER establishes fare, seats, airline issued schedule, waiver, ticket membership or booking permission.
- `tests/advisor-board-alternatives.test.mjs`: new adversarial tests inject a recent wrapper with a 3-hour-old merged leg and fresh leg, a leg with no clock, a future source clock, a wholly 3-hour-old board, recovery through a genuinely newer source observation, and the browser stale-data message. The existing real private HTTP test is extended to prove an old leg copied into a new board file does not appear in options. No actual network to any airline/GDS/provider.

The two-hour receiver-clock limit is a conservative local **board presentation policy**, not scientific proof of a historical prediction-time `as-issued` source receipt and not evidence that no flight exists. The source-only fallback is to have the human advisor search their approved provider. Expired rows remain preserved in the original log/files for permitted scientific audit; the change only stops suggesting them as current rebooking candidates.

## Same marketed flight/day may have multiple schedule versions

The original saved-board browser `fillFromBoard()` deduplicated candidate alternatives with `carrier + flightNumber + date` alone, while `matchingBoardOptionIds()` on the server compares **carrier, flight number, date, origin, destination, local departure and local arrival**. These are materially different identities: an advisor's typed older departure or unrelated route sharing the same marketed number/day could hide a newer board source candidate. The backend would still refuse unverified inventory, but the UI would omit useful different schedule evidence.

Fixed the browser's merge signature to match the full server segment schedule identity. This preserves typed `OPTION-*` drafts, adds the new distinct `BOARD-*` observation without overwriting user input, and still deduplicates exact repeated rows or second clicks. New source-free browser regression injects one same marketed number/date with **different departure time**, another with **different destination**, then the actual saved-board schedule and a repeated fetch. All three distinct options must remain with null/unverified fare/seats for the saved-board entry. This is only a **draft distinction**, not authorization to book multiple versions of the same service or a claim about airline-issued current schedule.

## Exact verified completed code and integrated CI

The initial [E12 source-readback implementation 68e4bae](https://github.com/HKcode22/ReplitTranvr/commit/68e4bae3709c85ddc9e5aabd7e1bf7346a7faf25) had SUCCESS [full offline 52552216859](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552216859), [ML governance 52552216946](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552216946), [blind guard 52552216850](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552216850), [V3.1 shadow 52552216864](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552216864) and [public preview 52552216868](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552216868); its separate combined integration run was pending during the first status review. The later complete exact-head [E12 schedule-version successor `2126ba3b78c863c1b2b79488eadd57ac6f65790a`](https://github.com/HKcode22/ReplitTranvr/commit/2126ba3b78c863c1b2b79488eadd57ac6f65790a) includes **both safety fixes** and passed **all six** independently triggered workflows:

| Exact successor workflow | Result |
|---|---|
| [Full source-free offline regression 52552932134](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552932134) | SUCCESS |
| [Combined Raya/Mahid synthetic advisor 52552932226](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552932226) | SUCCESS |
| [ML governance 52552932171](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552932171) | SUCCESS |
| [Blind model-promotion guard 52552932473](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552932473) | SUCCESS |
| [V3.1 shadow readiness 52552932132](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552932132) | SUCCESS |
| [Public preview smoke test 52552932140](https://github.com/HKcode22/ReplitTranvr/actions/runs/52552932140) | SUCCESS |

Both canonical plans now check off **only** per-leg cached-source observation recency and alternative schedule-version-preserving browser merge. A successful simulated advisor handoff is **not** a genuine approved TravelPlex partner acceptance or independent customer capability. No passenger notification, ticket change, newly acquired paid provider original or serving-model promotion happened.

## Evidence and acceptance boundary

Verify original exact-head full offline tests, model governance and blind guard after pushing. Keep the task unchecked until those CI runs succeed. Earlier [E12 private agency revision freshness](PILOT_E12_AGENCY_REVISION_FRESHNESS_2026_12_29.md) remains separate and intact: the two independent guards now cover both booking revisions and saved-board source-row recency. No production customer GO: real airline issue/received clocks, provider rights, current ticket/waiver/seat evidence, partner-authorized opt-in and prospective model evaluation remain OPEN.

**Release: LIVE_CUSTOMER_HOLD.**
