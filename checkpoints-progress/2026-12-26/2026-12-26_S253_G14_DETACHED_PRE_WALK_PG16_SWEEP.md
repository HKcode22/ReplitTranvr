# S253 — G14: detached PRE walk now exercised against real PG16

The canonical closure doc's own S198-01 residual list named five concrete gaps. This
closes one of them without touching production SQL or the open durable cross-wake
skip design: "the sweep against PG16 is not exercised locally."

`walkLaterPreInputPages` (`server/collection/detached-pre-walk.mjs`) had only ever been
driven by synthetic in-memory readers in its own unit tests. `tests/production-contract-pg16.mjs`
already builds a real signed later-PRE roster and exercises `createStoredProductionLaterPreInput`
with one direct `readReviewedEntries` call. This adds a second block, reusing that same
fixture, that instead drives the real reader through the actual multi-page sweep loop,
proving the walk's own page/issue/examine bookkeeping end to end against the real
PG16-backed reader used in production, not a fixture double.

## Still open (unchanged, not attempted here)

1. Durable cross-wake examine-skip for attested members — every protected wake is a
   fresh process, so the reader's in-process `memberCursors` rotation (added in signed-day.mjs)
   does not survive between wakes; closing this needs a real persisted read-cursor design,
   which is genuine schema-risk territory and was not attempted blind here.
2. Per-member cost not measured on PG16.
3. T-6h members refused on tier/standalone flags are still re-read every wake (D2).
4. G15's POST settlement page cursor/budget was read, not changed.

## Verification

Syntax-checked locally (`node --check`); the test itself requires the disposable PG16
fixture and runs only in the hosted `pg16-disposable` CI job, same as its neighbors in
this file. No production SQL, schema, role grant, or secret touched.
