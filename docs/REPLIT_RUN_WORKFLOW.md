# Replit Run still crashes with tsx even though HTTP pilot passes

## Owner-observed truth, December 19, 2026
- The owner safely updated the pilot to commit 293113e; 44/44 local Node tests passed, 95 canonical tier entries validated and .replit clean. Git and test recovery is complete.
- `npm run demo:public` started the real registered model and explicitly bound `0.0.0.0:8800` in the owner Shell.
- The owner separately ran `npm run preview:check`: **PILOT_PREVIEW_PASS**, origin 127.0.0.1:8800, verified training run 50011607358, historical-only score and synthetic-only agency page. HTTP is working locally.
- The same Replit UI nevertheless reported `bash: ./node_modules/.bin/tsx: No such file or directory`. This line is not emitted by the Node pilot code. It is consistent with a separately selected legacy `Start application` Run workflow; the workflow selection and exact task were NOT available in the shell log.
- `npm run targets:example` initially returned missing-script **before** the owner fast-forwarded from the older commit. The subsequent updated package has that command; no source-code regression was established.

## The single remaining UI-only step (NOT fixable by another Git commit)
1. In the Replit Project Editor, select Stop to stop the failing **Start application** Run task. Do not stop unidentified other ports/processes or trigger Publish.
2. Open the small dropdown next to **Run**. Choose **Run Replit App**, not the saved legacy **Start application** workflow. This selection instructs Replit to use the root `.replit` Run command `npm run demo:public`.
3. If no dropdown is obvious, open the **Workflows** tool from the tools sidebar or `Command+K` / `Ctrl+K`, then inspect which workflow is assigned to Run. Select the default **Run Replit App**. Do NOT modify a production receiver workflow shared with the old hamza-live app.
4. Click Run once with the new selection. The Console should show `travnr-independent-pilot`, `MODEL_VERIFY_PASS`, then `listening on http://0.0.0.0:8800` (or the platform's occupied-port error if another pilot process is still running). The browser development Preview must target **port 8800**, which is mapped to externalPort 80 by the tracked pilot `.replit`.
5. If HTTP already serves on 8800, you can simply open Replit **Preview** and use its current development port instead of starting a duplicate Node process. From the same Replit workspace run `npm run preview:check` to verify the model and pages. A green HTTP probe does not automatically change the Run selector.

Official platform documentation: https://docs.replit.com/features/workspace-tools/workflows under **Assign Workflow to Run Button** specifically documents that a saved workflow overrides the default `.replit` Run, and selecting **Run Replit App** restores the default.

## Diagnostics that do not mutate anything
    cd "$HOME/workspace"
    npm run preview:diagnose
    npm run preview:check
    git status --short
    grep -E '^(run|localPort|externalPort) *=' .replit

Do not run `npm install tsx` merely to appease an obsolete workflow. Do not edit main, the hamza-live V39 reviewed deployment, its database or published build pin, and do not add a second server/scheduler. We intentionally avoid Replit Agent.

## What is DONE vs not
**DONE:** pilot checkout, model bytes, backend process, HTTP home/agency/research/scoring via localhost, standalone GitHub CI. **NOT VERIFIED:** which saved workflow Replit's Run button selects or whether the owner successfully opens the Preview UI pane using that workflow. **Not claimed:** live Travelport inbox, real customer booking rights, future T−6 model, production deployment.

## Compact combined local acceptance
With the verified public pilot service already running at 8800, execute `npm run sunday:check`. This proves both synthetic email-import formats and the anonymous historical model website in one run using an ephemeral temp index and random key. It does not read actual customer bookings or fix the Replit UI selection. If it passes while the Replit Run button still crashes, select **Run Replit App** from the Run dropdown. Never install `tsx` solely for the old workflow.

## Port 8800 occupied after PILOT_PREVIEW_PASS
The registered model already owns port 8800. Do not launch another demo server; use the existing Preview and check it with npm run preview:check. The updated start-demo.sh recognizes this exact live historical model and reports PILOT_ALREADY_RUNNING. The separate Replit saved Run workflow can still invoke obsolete tsx; select Run Replit App if needed. To fix local missing npm scripts from diverged Git, use docs/LOCAL_DIVERGENCE_RECOVERY.md without deleting local commits.
