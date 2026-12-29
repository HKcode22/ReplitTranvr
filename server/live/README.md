# Research-only flight and source adapters

| Source and safety | Code |
|---|---|
| AeroDataBox ingestion and operating identity | [aerodatabox.mjs](aerodatabox.mjs), [normalize.mjs](normalize.mjs) |
| FAA, NWS, original issued weather | [faa.mjs](faa.mjs), [nws.mjs](nws.mjs), [weather.mjs](weather.mjs) |
| As-of features and research scoring | [inputs.mjs](inputs.mjs), [scoring.mjs](scoring.mjs) |
| Research cycle, advisor alerts and grades | [feed.mjs](feed.mjs), [alerts.mjs](alerts.mjs), [grading.mjs](grading.mjs) |
| Local storage, lease and no-paid fixtures | [store.mjs](store.mjs), [lease.mjs](lease.mjs), [fake-sources.mjs](fake-sources.mjs) |
| Advisor interface | [advisor.html](advisor.html) |

[Live-source scientific limitations](../../docs/LIVE_FEED_AND_ADVISOR_ALERTS.md). Real receipt clocks, paid rights and commercial customer consent remain unverified.

Current owner/team walkthrough: [what the dry run does and what actual live testing requires](../../docs/PILOT_LIVE_TEST_OWNER_GUIDE.md).

### Same-day selection denominator (engineering)

The same-day lane emits an aggregate `travnr-sameday-selection-census-v1` log after committing its watchlist. For each examined airport window it counts normalized board rows, lead-eligible unique merged legs, model-supported and unsupported legs, registration-known/missing among supported legs, original picker cap exclusions, already enrolled/added, available and selected. The existing registration condition, picker cap, first available selection, budget and rotation are unchanged. Repeated airport windows are not a unique-flight population; unseen/unnormalized board rows and unexamined airports are not included. This is **not** all-scheduled coverage, certified original receipt evidence, feed ingestion or independent outcome truth. No extra provider calls, storage of registrations/flight identifiers in the new aggregate, retention change or real customer admission. Older logs cannot retroactively establish this denominator.


Read an authorized existing supervisor log offline with `node scripts/pilot-sameday-selection-report.mjs < /path/to/existing.log`. The report checks the selection census schema, funnel arithmetic and false authority flags, rejects conflicting same-timestamp records, and suppresses byte-identical duplicate timestamped log records. Aggregate rates use repeated examined airport-window counts, never unique flights or all-scheduled coverage. Empty denominator is null. No raw log lines, identifiers, paid calls, writes, deployment, or outcome claim. New script regression CI pending at checkpoint 664.
