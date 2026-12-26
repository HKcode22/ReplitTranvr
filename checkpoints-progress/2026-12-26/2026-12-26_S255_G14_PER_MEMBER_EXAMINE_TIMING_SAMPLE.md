# S255 — G14 per-member examine cost: one real PG16 sample (Dec 26 UTC)

Parent `8019eb3afb1438a3fe0786ddaf41e2d3951244f1`. S200's residual (2),
"per-member cost is not measured on PG16," has never had a real number
against it. Adds one timed call to `createStoredProductionLaterPreInput`'s
`readReviewedEntries` on the authentic PG16 CI job in
`tests/production-contract-pg16.mjs`, printed as
`UV022_G14_PER_MEMBER_EXAMINE_SAMPLE_MS <ms>`.

This is honestly scoped as a single-call latency sample on a 1-member
fixture, not a load test: it establishes the floor cost one examine call
pays on the CI runner's network path to the hosted PG16 instance, not the
real amortized or worst-case cost of walking 384 members in one wake. It
does not close residual (1) (durable cross-wake skip) or (3) (T-6h re-read
decision D2), and does not claim to establish whether 384 members fits the
150s soft budget in production — that needs a multi-member fixture and a
decision about what counts as representative load, which is not attempted
here.

No production code changed; one test addition only. Local syntax check
passed; the measurement itself only runs on hosted CI's `pg16-disposable`/
`pg16-authentic-sql-contracts` jobs, like its neighbors in the same file.

G14 stays OPEN. G10/G11/G15/G16/G17 unaffected.
