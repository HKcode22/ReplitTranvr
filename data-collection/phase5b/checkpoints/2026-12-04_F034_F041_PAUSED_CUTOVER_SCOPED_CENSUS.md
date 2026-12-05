# Dec 4 — F034/F041 paused cutover scoped census and native retention independence

## Actual owner incident
PR #1017 head 9314286260bc52135e571c3347990c6c2c9481c8 completed 34/34 workflows, 38/38 required checks, 22 gated skips and zero failures. Owner shell output verified exact candidate CI and successful full retention baseline 47457157207 on current main 7c866e10. The coordinated cutover stopped at FRESH_PAUSED_CUSTODY / POST_PAUSE_ACTIVE_SNAPSHOT after three repository-level INCOMPLETE_PAGE responses for in_progress. The helper reported routes_verified=true and zero variable writes attempted or confirmed. No merge or migration is inferred from this output.

## Actual executable correction
580f9d345de0c9007fce35ae8e49e1a8fa4a2ad7 extends the existing postmerge recovery workflow-specific census fallback to the read-only paused verification path after one fresh whole-snapshot retry. The same five admission/publication workflows, complete-page shape and identity predicates are reused. An incomplete or foreign scoped response and API error still HOLD; relevant active child rows remain draining. Mutation modes retain the original rules. No new workflow, secret, provider or release framework. Regression cases cover the observed post-pause failure, relevant child retention, scoped failure and oversized unrelated inventory.

The two legacy live published expiry jobs now require native full retention backstop explicitly false; enabled or unknown backstop refuses those live routes. Offline transport contract tests remain enabled. The current scheduled/native GitHub retention and independent relay stay enabled; historical public receiver observations and offline build/source equivalence are not evidence of a required Replit republish. No claim is made about unrelated UI hosting or closed historical gates.

## Closure and deployment
F007/F023/F042/F048 previous exact engineering scopes passed. F034/F041 cutover repair and F015 legacy route guard are CODE_COMPLETE_TEST_PENDING on successor. No new scientific observation, paid rearm, policy seed, backfill, provider call, deployment or schema installation claimed. Canonical full-family closure remains 24/60; engineering scopes and genuine operational/scientific acceptance remain distinct. Preserve the exact successor scope before adopting.
