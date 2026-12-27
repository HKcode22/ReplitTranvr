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
