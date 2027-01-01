# UV022 checkpoint — Dec 31 Pacific: destination weather prediction-time availability

Parent fb383c8fb560730f7c446c157c4c537b34be4799. Canonical e70f04b61dd34f082592aadf0cced1e1c378f1b6; candidate branch c01b10e5 integration 53103241904 and canonical 53102576170 running at observation. New canonical wake 53103813793 succeeded at 06:58:33 UTC; child modes queued/pending, not preservation evidence. No new provider call, database mutation, approval pin or main change.

## Reproduced code defect / scientific risk

refreshDestinationWeather cached the request start timestamp as at, although retrieval and JSON parsing happen asynchronously. destinationWeatherFeatures used Math.abs(anchorMs-report.at), allowing future cache timestamps. Therefore a report published before a cutoff but fetched only afterward could satisfy the cache check; issue clock alone is not proof of availability. This is a reproducible code condition, not proof any live saved row is contaminated. Destination fields are optional; do not fail the core record.

## Repair

New weather-availability.mjs uses strict finite timestamps, completed retrieval >= start, completed retrieval <= anchor and age <= 30 minutes. Refresh stamps the full batch completion conservatively; clock reversal refuses the new cache. Existing METAR observation and TAF issue checks are preserved. No change to source rights, allowed fields, retention, STOP or paid scope. Added integrated destination test using an injected completion clock for a response that crosses the cutoff. Eleven isolated Node22.16.0 helper tests executed and passed (before/exact/after cutoff, stale, freshness boundary, missing and malformed times, late completion, clock reversal, nonfinite anchor). Integrated repo test not yet executed; real weather availability and coverage unverified.

## Acceptance

New item 193 P0; 193 total, 108 done, 85 open. Inspect persisted prior destination values for proof of availability; if unavailable, scientific qualification must exclude suspect inputs instead of asserting historical leakage-free status. Preserve lawful durable originals and do not reconstruct provider identities. Existing 17/60/92/158/190 remain open. No independent new branch. Commit prepared on candidate chain, do not cancel current exact CI just to trigger another run. Canonical integration under 189 remains outstanding.