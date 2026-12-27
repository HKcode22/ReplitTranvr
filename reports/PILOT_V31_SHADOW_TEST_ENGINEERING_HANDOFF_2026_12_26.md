# Pilot V3.1 shadow-test engineering handoff

Updated 2026-12-27T02:22:00.025Z (Dec 26, 2026, 6:22:00 PM PST). Scope: pilot only; no paid acquisition, mailbox access, or deployment.

| Workstream | Implemented | Evidence / remaining condition |
|---|---|---|
| V3.1 live feed | Pinned V3 saved artifact, FAA posting-clock quarantine, qualified numerical inbound fields, supervisor binding | 0f622ff; prior regression repaired in 7c53b17; actual Replit readiness unverified |
| Blind-month promotion | Signed pre-registered full-month protocol, matched three-head/three-horizon comparison, exact artifact registry, CI | 7c53b17; successful run 52042606947; admin required-check and independently held review key still needed before any future replacement |
| Advisor rebooking | Same-alert snapshot, manually entered GDS options, rules-engine review, stale result invalidation | 8dcee20; quick-entry numeric/clock regex repaired here; no inventory, fare or ticket action verification |
| TravelPlex intake | agency@travnr.com default, strict source authentication, minimized schedule-only import, synthetic Travelport/Sabre format | 8dcee20; actual mailbox provisioning, source approval, redacted partner samples and consent remain unverified |

Prior exact parent 8dcee20: 937/937 offline regressions (52043074508), team booking integration (52043074535), booking import (52043074569), blind gate (52043074516), preview (52043074570) succeeded. New exact successor CI pending. New zero-paid workflow executes actual saved-weight synthetic scoring, checks both paid locks refuse, checks local mailbox configuration without access, and asserts one frozen record and valid chain.

## Mahid handoff

On clean checkout with no active experiment or unresolved prior state:
```bash
git status --short
git switch pilot
git pull --ff-only origin pilot
git rev-parse HEAD
node scripts/live-feed.mjs --dry-run
node scripts/live-experiment.mjs --check
```
Verify latest exact commit CI, dry-run passed, policy travnr-combined-v3.1-faa-plan and SHA256 49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693. Real --check must return ready true after Mahid verifies authorized locks, approved source rights, remaining shared provider credits, backup readback and email shadow mode. Do not delete or reset prior state or force a different model binding. Mahid alone starts approved --run and manages deployment and spend.

Mailbox separate: node scripts/read-booking-mailbox.mjs check-config. No mailbox or GDS login performed here. Human-operated Travelport/Sabre workflow, not native APIs.

V3.1 is the official shadow policy on existing V3 weights, not new trained weights or a proven blind winner. T24 uses V2-derived weights already in V3; uncertain FAA plan values and unqualified predecessor-origin FAA/weather features remain unknown. No claimed prospective accuracy, and eight-day experiment cannot complete by Monday Dec 28 delivery. LIVE_CUSTOMER_HOLD remains for actual independent outcomes, partner rights and accepted operational product. Mahid's reported comparative results not independently reproduced from exact matched dated artifacts.
