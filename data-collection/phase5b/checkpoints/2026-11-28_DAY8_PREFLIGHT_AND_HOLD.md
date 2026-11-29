# Phase5B — Day8 plan preflight and production hold

**Checkpoint:** 2026-11-28 23:26 PST / 2026-11-29 07:26Z  
**Recovery PR:** [#987](https://github.com/HKcode22/ReplitTranvr/pull/987), draft  
**Candidate commit:** `af70d06759727c46b3d60bbd2443443b6c127516`  
**Production main / relay observed from GitHub:** `b7ca27f81d85525a0f473b25859748b5b68ab854` / `4a061e1521c786d579dec1ccfa32ed0adec83a34`

## Result

Added a read-only exact-byte preflight for the reviewed Day8 plan at `scripts/v39_phase6_day08_plan_preflight.mjs`, with five positive/negative tests in `tests/phase6_day08_plan_preflight.test.ts`. It validates the 192 frozen templates, three horizons, both paired two-hour service windows, four strata and eight original request/cutoff points per window, plus the original 15-minute cutoff relation. It reports only planning readiness: signed draw, identity eligibility, SOURCE admissions, Packet B evidence and paid GO all remain false/zero.

The exact Day8 plan hash is `5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb`. First-window dispatch/cutoff pairs are T24 `2026-12-02 03:45Z / 04:00Z`, T6 `21:45Z / 22:00Z`, and T90 `2026-12-03 02:15Z / 02:30Z`. The plan is a two-segment `PAIR_REPLAY`; those future times do not prove its signed draw, witness, preparation or eligibility.

This does **not** implement a Day8 paid runner or establish that the Day5 owner runner can run Day8. Existing production-completion, SOURCE and conditional POST owner helpers are explicitly Day5-bound. No owner workflow, provider call, production database write, route change, publication or deployment was performed in this checkpoint.

## Current evidence and causes

- At `2026-11-29T07:50Z`, a separate Replit Build Shell read-only check returned `/home/runner/workspace`, clean local `main` at `f8054d43a76db5ca0c9217a2851017196ba165b0`, and local `origin/main` at `c8e065d665ccacb6d2575070e94c5500b7583044`. Git reported `main...origin/main [ahead 1, behind 4]` with merge base `dfa7221990e21deacb45fdbacbaadc64a73bc907`; the local tip is `Add phase 6 safe gate script` (`phase6_next_safe_gates.sh`, 97 added lines). The checkout was not fetched, reset, switched, published or used for a production command. Its local commit must be preserved. This source readback does not identify the code serving either public endpoint or reconcile those endpoints to current GitHub main.
- GitHub still reports production main and relay at the SHAs above. A public `GET /__v39/workspace-runtime` at `2026-11-29T07:26Z` returned `PASS` from both `https://travnr.com` and the published Replit hostname, but the first reported `git_head=56e1bad0861db1c68403e5b4dc8c34adf4e8325a` (`server/index.ts+server/routes_v3.ts`) and the second `git_head=c3c3050e12c4e327f9c82c35c95f856f3c1cbd20` (`server/phase2gCallbackOnly.ts+server/routes_v3.ts`). Neither matches GitHub production main. The two public endpoints also disagree with each other. Health `PASS` is not a source-binding match; production acquisition remains HOLD until this conflict is reconciled.
- The monitored preparation workflow run `46237390059` on main `b7ca27f8` completed `skipped`. Both jobs (`141266336943` offline admission/day selection and `141266374580` protected nonpaid prepare) had empty step arrays. This is evidence the observed launch did not execute the preparation stages, not evidence of an AeroDataBox or scientific-data failure. No paid SOURCE/POST run was observed in that run.
- Historical owner startup stopped at `ACTIVE_METADATA_MALFORMED` during the read-only precheck, before fresh commissioning, preparation or paid SOURCE. The exact hidden rejected response is unavailable, so its underlying parser/input cause remains unknown. Do not infer it from a later valid empty response.
- The current recovery register remains **59 F / 160 I / 157 T / 10 C**, with 22 narrow F-family closures and 37 not closed. The six scientific P0 families remain open: F005 eligible identity tier; F010 repeated prospective acquisition; F026 cutoff-safe PRE/lawful Packet B; F027 SOURCE→review→witness→admission→committed preservation; F029 genuine same-leg physical gate-out; F042 independent publication→distinct original paid POST→signature→durable settlement. The observed causal boundaries are internal: acquisition was not admitted, required jobs were skipped, the attempted startup stopped before dispatch, and downstream scientific/physical/settlement evidence consequently does not exist. Provider-side causation is not established for these observations. The underlying cause of `ACTIVE_METADATA_MALFORMED` and the older F017 HTTP 204/entitlement incident remains unresolved.

## Spend, validation and next gate

The existing narrow authorization envelope remains at most 12 SOURCE GETs / 24 units plus at most four conditional POST GETs / 8 units, or 32 units total. A fresh account/budget reconciliation is not available in this checkpoint; therefore this is a ceiling, not available balance or paid GO. No provider call or database write was made here.

Verified locally on this candidate:

- `npm test -- --run tests/phase6_day08_plan_preflight.test.ts` — 5 passed.
- `node --test tests/phase5b_production_completion_986_owner_v39.test.mjs tests/phase5b_prospective_source_pilot_owner_v39.test.mjs tests/phase5b_conditional_post_pilot_owner_v39.test.mjs` — 295 passed.
- Day8 CLI emitted `EXACT_DAY8_SCHEDULE_PREFLIGHT_ONLY_NO_SOURCE_NO_PAID_GO`; `git diff --check` and `node --check` passed.

The Replit screen attempt did not produce a shell command receipt; the workspace showed its Starter limit notice. No Replit Agent or connector was used, and no upgrade is proposed. Production does not yet match this candidate. Resolve the public runtime binding conflict and build/test a Day8-specific, exact-plan-bound execution path before any prospective owner action. At the planned Tuesday review, leave Phase6 paused unless independent readiness, current protected budget/STOP/identity evidence, exact deployment binding, actual lawful PRE/Packet B and all applicable physical/POST evidence support the exercised scope. The review date alone is not a restart or paid authorization.
