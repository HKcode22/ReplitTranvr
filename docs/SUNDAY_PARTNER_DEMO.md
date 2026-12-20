# Travnr Sunday December 20 — operator-led, independently checkable pilot demonstration

## Minimum result that counts
Show a verified historical disruption model website, honest research evidence, a synthetic agency itinerary preview and a local demonstration that two fictional email formats can become three sanitized flight-leg records without duplicate insertion. **Never** claim genuine booking feed, production GDS connectivity, customer intervention, live flight-risk forecast or FlightAware superiority.

## Preparation
1. Use the actual existing Replit pilot project root `$HOME/workspace`, branch `pilot`, not `main`, `hamza-live` or UV022. If Replit has modified tracked `.replit`, preserve it via `npm run pilot:sync` (available after the first successful pull). Do not delete the original config or run hard reset.
2. `npm test && npm run tiers && npm run checkpoint` — exact code, one canonical status register.
3. In the Replit editor choose **Run Replit App** in the Run-button dropdown, **not** the old saved `Start application` workflow invoking unavailable `tsx`. If the user has already started the Node server in Shell, it is not necessary to start a duplicate one.
4. The pilot `.replit` maps 8800 to development Preview external port 80. Its Node command is `npm run demo:public`. Never choose Publish; the published hamza-live receiver is a different project state.

## Five-minute demo in the correct order
- Open the public development Preview `/`. Demonstrate a fictional/anonymous schedule, and read the displayed **historical** outcome description. The served model is the original verified logistic baseline trained in GitHub run 50011607358.
- Open `/research`. Show the actual CPU CatBoost/LightGBM comparisons and separate cancellation/severity experiment links. The newer research candidates have **not** replaced the historical model shown on the homepage.
- Open `/agency-preview`. Show invented trip schedules, a list/table presentation based on main-branch design, and clear notices that no Travelport mailbox or live flight status exists.
- While the Node service is still running, in a separate Replit Shell execute `npm run sunday:check`. Expect `SUNDAY_PROOF_PASS_IN_LOCAL_NODE_SERVER`, model verified run 50011607358, two synthetic itineraries / three legs and duplicate prevention. The script creates and cleans up an ephemeral private local index; there are no long-lived customer details.
- Optional behind-the-scenes: `npm run shadow:example` captures a generated fully fictional schedule **now**, labels a near-six-hour observation window, but explicitly marks its source unverified and not eligible for a T−6 model. This is preliminary research architecture, not a customer deliverable.

## Exact command block (in the pilot root)
    cd "$HOME/workspace"
    npm run checkpoint
    npm run preview:check
    npm run sunday:check

## Failure classifications
- If `npm run preview:check` succeeds and the Replit Run button still crashes on `tsx`: the **local pilot Node server works** and the selected Replit **Run workflow** needs to be switched in the editor to **Run Replit App**. A code commit cannot control that UI selection. See [REPLIT_RUN_WORKFLOW.md](REPLIT_RUN_WORKFLOW.md).
- If 8800 is occupied, run `npm run preview:diagnose` and inspect actual local service; never kill unknown processes. Duplicate launches may conflict.
- If CI passes but Browser Preview fails, report browser/Ports/Run workflow separately; do not label science or model training as failed.
- If `npm run sunday:check` fails, distinguish local HTTP from synthetic booking parse failure; the real model and booking security remain separate systems.

## Partner-dependent blockers that do NOT fit Sunday without approvals
TravelPlex's actual itinerary email template, an authorized receiving address and mailbox, data-sharing consent/rights and hosting review, Travelport admin and account manager, sandbox credentials and production certification. None were provided. No real contacts, PNR, traveler name or ticket details belong in the public repo.

## What matters for subsequent ML research
Prioritize prospective original schedule/flight-status receipts with real UTC issue/receipt clocks, issued weather validity and independently verified prior-aircraft links. BTS final rows alone do not provide historical T−24/T−6/T−90 observations. The new [prospective observation journal](PROSPECTIVE_HORIZON_CAPTURE.md) records operator-entered schedule capture times only; no live model or retrospective fake source receipts.

## Actually executed CI evidence
[Full registered-model Sunday synthetic demonstration **50465147671**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50465147671) PASSED: one real Node server and verified historical model artifact, two invented emails/three schedule legs, duplicate prevention and temporary index, /research and /agency-preview. [50-test offline **50465147674**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50465147674) PASSED. This does **not** prove the Replit Run button dropdown was switched or any real TravelPlex email format works.

## New verified owner integration issue
The owner proved the historical model already responds on 8800. Their old pilot:sync could not fast-forward a diverged local branch, so Sunday and shadow scripts were missing locally despite GitHub availability. Run the guarded remote-script bootstrap in LOCAL_DIVERGENCE_RECOVERY.md, then npm run sunday:check against the ALREADY RUNNING Node model. Do not start a second app or modify the old production Replit deployment.


## December 19 operator report — offline tests green, Node server down
The owner submitted a real console log: 55/55 Node regression tests passed; the checkpoint was `94aa5e2e1e8f01ca8e1e8e0c46b3f80263c66841` and showed a platform-modified tracked `.replit`. The local private research journal was **empty**, which means no real prospective source evidence yet. Both `npm run preview:check` and `npm run sunday:check` failed with `fetch failed` against localhost port 8800. This means the HTTP process was **not accessible**, not that the tests or research model failed. Earlier successful localhost proof is not proof the process remained alive. Do not install tsx, kill an unknown listener or change production.

New command `npm run sunday:selftest` is a self-contained LOCAL readiness check. If port 8800 is vacant, it temporarily launches the pinned, SHA-verified historical model with the existing startup script, checks /healthz, model, scoring, research UI and two fictional booking formats, then terminates only the process it created. If a verified current pilot is already serving, it reuses it without restarting. If a foreign/unverified listener occupies the port, it refuses to alter that process. **This check does not keep a browser server alive**; for the partner Preview use the normal foreground `npm run demo:public` in one dedicated Shell, then run `npm run preview:check && npm run sunday:check` from another. Replit's separate Run dropdown must still select **Run Replit App**.

After safeguarding the modified `.replit` and updating the pilot with `npm run pilot:sync`, run `npm run sunday:selftest` first. The new selftest may use the already-downloaded registered model or the existing `gh` artifact download code, not a new training run. It does not claim customer acceptance, live T−6 forecasting or browser UI verification.

## Actual 09:54 owner verification — temporary test PASSED, subsequent checks expected to fail
The owner's Replit log verified **fast-forward sync to f768da3**, **71 of 71 Node tests passed**, and both 8799 and 8800 had no listener. `npm run sunday:selftest` then successfully started the verified registered model on 8800, checked HTTP/scoring and both fictional booking layouts, reported `PILOT_SUNDAY_SELFTEST_PASS`, and deliberately stopped the **temporary** Node process it created (`ownedProcessStoppedAfterChecks: true`). Therefore the immediately repeated `npm run preview:check` and `npm run sunday:check` connection failures are **expected**, not a new engineering regression. The command now explicitly prints whether the website is still running and the exact persistent launch/second-shell check commands. For a browser demo, run `npm run demo:public` in one dedicated Shell **without exiting it**; then run the two checks in another Shell. Do not mistake a successful selftest for a permanently running service or publish hamza-live.

## Local browser check — 2026-12-20 UTC

A local Chrome session against the registered historical artifact exercised the invented scenario, comparison and synthetic decision table. The preset uses a fixed development-date example, not an observed flight; any selected date is illustrative, not a live forecast. The decision table is keyboard-focusable and scrolls sideways at narrow widths. An advisor still verifies status, availability, fares and policy. This check is not a Replit Run/browser test, prospective validation, customer acceptance or a new model metric. Actual Replit browser verification remains open.
