# S281 - G18 server-file audit and freshness evaluator (Dec 26 UTC)
Audited production/signed-day/packet/pre-queue for swallowed errors, wall-clock use, fan-out result loss, unbounded parse.
No silent-success path found; all failures convert to named no-replay holds. New code: server/collection/freshness.mjs
(5 tests) answers whether data actually landed (per-day coverage, silence). Findings F1-F4 in master plan section 18.
Rule recorded: Postgres major version is pinned to 16 by the runtime guard; do not upgrade during collection.
Wiring of the watchdog is commissioning item D-7 (needs reviewed read-only actor); not wired, not claimed.
