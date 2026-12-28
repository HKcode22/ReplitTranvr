# 301. Outcome job wired (2026-12-27)

## Changed
- The post-supply, send, settle and recovery jobs build their route and matching rules from the
  cycle's own values (`scripts/uv022-outcome-inputs.mjs`). Stored values still win.
- The route reviewer's key is now barred from signing a match; the attestation job takes the same
  input, so both compose identical rules.

## Found by the practice run, fixed
- Flight windows longer than 180 minutes were rejected. Cycle 2 mostly uses 240.
- A review lead above 23 hours would break the 24-hour review rule; the setting now rejects it.
- The composed matching rules did not bar the route reviewer, so the send check refused every route.

## Not proven, not switched on
- Sending a request with composed values, the label and the bundle (item 12). Requests stay off
  (`UV022_POST_LIFECYCLE_INTENT_ENABLED` unset) until that practice passes.
