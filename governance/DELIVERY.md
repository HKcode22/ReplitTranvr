# Pilot delivery — human-in-the-loop shadow evaluation

**Purpose:** show an agency advisor whether a bounded historical risk signal can help prioritize disruption review, and gather feedback without changing any bookings or disrupting the separately running Phase 6B. This is a simple experiment, not a promise to prevent stranding.

## Stage 0: experimental offline model
- Public U.S. BTS historical training, currently June–October 2026 (the repository includes downloader, estimator, evaluation, source SHA manifest and synthetic CI). No AeroDataBox quota or credits.
- Model output is a retrospective, static risk proxy; it does not receive a live flight status. The 0.35/0.55 review bands are illustrative, not calibrated operational thresholds.
- Keep the chronological test set sealed and do not tune on it. Establish validation performance and a naive historical prevalence baseline. Exclude any post-outcome input fields.
- Front end: local preview shared with advisor by screen share, not publicly deployed; no itinerary PII or PNR.

## Stage 1: 4–5 opt-in travelers, shadow mode only
- Obtain agency permission, purpose, ownership, retention policy, and limited traveler consent before importing real itineraries. First subset: U.S. domestic single-leg flights, with permissioned status source.
- Simplest ingestion: manually enter anonymous flight code, date, route, scheduled time and safe audit reference. Avoid direct Travelport/Sabre/Concur/GDS ticket writes; use the agency's existing approved Power Automate/status feed if terms permit.
- Capture issued-at UTC, frozen schedule and predictions at genuinely observed T-24/T-6 and 2h comparison points. Static model may give the same score across cutoffs: never claim it updated dynamically.
- Advisors approve notifications and verify fare/waiver/corporate policy manually. Alternative airline usually means new ticket unless actual agreements prove otherwise. Waiver is unknown until an authorized source verifies exact applicability.
- Log prospectively: eligible flight count, watch capture time, sent/unsent notices, confidence, actual outcome source/time, alert lead time, advisor action, missed/false alerts and missingness. No outcome yet = not_due, not negative. Keep customer roster and identity separately restricted.
- **No** autonomous rebooking, ticket cancellation or airline inventory/price claims. Never present sample trip options as actual ticket availability.

## Stage 2: prospective feasibility decision
- After initial shadow flights, compare against the agency's current workflow (time first useful notice, accuracy and human effort) with actual timestamped evidence; n=4–5 is a usability/feasibility check, not credible accuracy validation.
- A larger 60-day pilot and any price quote depend on documented agreement, API rights, privacy, allowed booking feeds, supported operating hours and measured provider cost. Do not copy unverified deck costs into commercial commitments.
- Escalate only if missed alerts and false alerts can be described honestly and live data quality is sufficient. At no point should a static BTS score alone prompt guaranteed proactive rebooking.

## Reuse decisions
- Reuse existing Replit PostgreSQL *instance* only after reviewed, customer-scoped tables/roles/retention are approved. No new Neon project and no paid collector schema changes. Current pilot is deliberately file-based.
- Reuse Phase 5B failure tolerance and scientific guardrails: source provenance, as-of UTC, distinct targets, independently useful partial success, missingness, versioned models, immutable splits, no leakage or fabricated labels.
- Do NOT override Phase 6B source admission, independent rights, protected retention or studies; do not merge reduced UV022 worktree into main.
- Keep all customer meeting notes, travel names, booking credentials, PNRs, private rates and vendor contracts out of a public GitHub branch. Store only generic execution templates here.

## Review dependencies
A customer-backed 4–5 traveler shadow pilot requires permission to use itinerary details and a live status feed; neither is established by BTS training or this repository. Customer-facing staff must avoid stating a pending forecast or rebooking recommendation as verified.
