# Pilot V3.1 — actual shadow feed and supervisor integration

**UTC:** 2026-12-27T02:04:58.988Z  
**Pacific:** Dec 26, 2026, 6:04:58 PM PST  
**Base:** `9a32f9b935c33531a90185c3d0df0193c1c3d33f`

## Decision and actual implementation

One combined team model direction. V3.1 means the exact existing V3 model artifact set `49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693` plus a conservative plan-clock feature policy, not new weights. The existing [draft PR 1108](https://github.com/HKcode22/ReplitTranvr/pull/1108) review #52041278087 succeeded; its independent scorer/test files are retained additively. Instead of merging its stale tree, implement on the current pilot base. Model bytes loaded and verified before any provider transport; no silent fallback to V2; all three plan fields are null when original posting evidence is unqualified. Numerical predecessor fields derive only from the already-qualified rotation and bounded original seen/actual clocks. Negative actual departure delay retained; overdue uses observed floor, not extrapolation; unknown stays unknown. Predecessor-origin FAA/NWS historical cutoff unavailable, withheld. T24 inherited V2 weights in V3 manifest. Full original live parity not established.

Supervisor --check reports actual V3 weights + V3.1 policy and catches artifact or persisted experiment mismatch. --run binds fresh state to policy and exact artifact hash and passes them to child. Existing unbound/different state holds, no ledger reset or deletion; child validates before provider calls and supervisor checks actual new cycle receipt. Frozen record and advisor alert carry version and plan status; frozen input is the sanitized input actually scored. All prior model artifacts untouched. No paid lock changes, emails, mailbox access, deployment, actual customer data or provider requests in this work. Synthetic fixture assertions cover exact loaded identity, plan exclusion, inbound clocks, pre-call mismatch refusal, single freeze and no customer qualification. New exact CI required.

## Scope and remaining work

Mahid's reported cross-team result remains unverified without exact dated weights, roster and scores; combined model is team-selected for shadow, not a scientifically certified promotion. A blind-month promotion gate for future model replacement and TravelPlex option/intake integration are separate next implementation requirements. Existing runtime authorization, retention, backup, source availability, and deployment remain owner/teammate-controlled. Eight-day test cannot mature by Dec 28 delivery. LIVE_CUSTOMER_HOLD. No claims of independent live accuracy, no automatic activation.
