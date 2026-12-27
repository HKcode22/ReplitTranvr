# Original trainer preservation and TravelPlex authenticated sender correction

UTC 2026-12-27T12:26:41.070Z; Pacific Dec 27, 2026, 4:26:41 AM PST; base b98099d36b2ea9d40dffae90e32d566f0de0a1f7.

## Failure and correction
Parent original profile smoke #52108121873 succeeded, but offline #52108121773 failed 5 preservation assertions (963/968), not a model-training failure. The existing original team trainer is immutable in the original PR and relocation manifests. Restore exact original Git blob 5a881e6d007aad27f8f40fdbb0d0218692417ec1 at scripts/combined-round2/train_combined.py, leave manifests and old checkpoints untouched, and use explicit executable successor scripts/combined-round2/train_combined_source_profile.py. The prior report's executable command must use this successor instead. The same opt-in profile, tests, chronology and no-promotion rules remain. No original weights changed. New CI pending.

## Advisor and mailbox privacy
Found exact-address allowlist bypass: authenticated different sender on an allowed domain could supply an approved Reply-To/Sender address and pass the prior sender-domain verification. Strict sender verification now requires actual authenticated From match against the configured address/domain or separately named Travelport source. Added regression against authenticated other@agency.example claiming approved@agency.example. Updated mailbox documentation to reconcile historical hello address and current agency@travnr.com, existing private advisor bridge and strict auth. No mailbox network, no real data, no email or runtime activation.

## Status
Historical two-target source-conditioned workflow #52107828974 launched independently. No new result asserted until exact receipts. Live qualification, partner mailbox and GDS authority, independent outcome evaluation and owner deployment remain outstanding. LIVE_CUSTOMER_HOLD. No AeroDataBox paid calls or main/UV022 changes.
