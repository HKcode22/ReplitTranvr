# What is the demo? Start here if you're new to software engineering

A demo is a small interactive **web application for demonstrating what our software does now**, before it is connected to actual customers. It is not a presentation deck, a second machine-learning model, a data collection service or a database. It does not magically train a new model when you click a button.

## What happens when you open it
Your browser displays HTML (the page structure), CSS (the appearance), and JavaScript (the interaction). A small Node.js HTTP server reads an already trained model.json from disk when it starts. When you fill the form, the browser POSTs anonymous schedule values to /score. The server validates the input, calls the same assessFlight() function as the command-line scorer, computes a historical probability using the stored weights, and returns JSON. Browser JavaScript displays it, including historical model provenance and missing evidence. The model isn't retrained, no current flight is looked up, no paid API or PostgreSQL connection is made.

| Piece | Where to read |
|---|---|
| Page layout | [server/ui/demo.html](../server/ui/demo.html) |
| Styling | [server/ui/demo.css](../server/ui/demo.css) |
| Browser interactions | [server/ui/demo.js](../server/ui/demo.js) |
| HTTP endpoints /score and /api/model-info | [server/demo-server.mjs](../server/demo-server.mjs) |
| Model and manifest checksum validation | [server/demo/metadata.mjs](../server/demo/metadata.mjs) |
| The actual inference and checks | [server/ml/assessment.mjs](../server/ml/assessment.mjs), [server/ml/model.mjs](../server/ml/model.mjs) |
| Startup script | [scripts/start-demo.sh](../scripts/start-demo.sh) |

Port 8800 is the tracked pilot Replit development Preview port as of December 19, 2026 (8799 was occupied in the owner's workspace). It is not the PostgreSQL port, a model version or an API purchase. Replit forwards its browser preview to that server. Stopping the server with Ctrl+C stops the demo, not the historical model artifact.

## What to do in the demo
1. Read the model evidence card: data source months, fit sample size, reference run and validation loss. It checks the actual artifact hashes; it is not the newer Python challenger's result.
2. Pick a sample schedule or enter airline, route, date, local departure time and distance. Click Analyze scenario.
3. Examine the historical estimate. It is a probability of the BTS composite outcome, not a live forecast, not a severity estimate or ETA. Open the mathematical score explanation for additive hashed log-odds terms.
4. Enter an alternate carrier/time to compare two hypothetical schedules. No real airline availability, fares, waiver or exact itinerary is verified. A lower score does NOT authorize a change.
5. Read the advisor workbench. Missing live evidence, policy and fare checks must be verified before real intervention. This shows what the future product is intended to do and what is not yet implemented.

## Run it in the teammate-shared Replit checkout
Follow [REPLIT_TEAM_SETUP.md](REPLIT_TEAM_SETUP.md). In the pilot directory (not the old app root), run:

    (
    set -Eeuo pipefail
    cd "$HOME/workspace/travnr-pilot"
    test "$(git branch --show-current)" = pilot
    git pull --ff-only origin pilot
    npm test
    npm run demo:public
    )

Open Replit development Preview on port 8800, mapped to external port 80 in the tracked `.replit`. If `npm run preview:check` already passes on 8800, reuse that healthy service instead of starting another process. If the Replit Run button still invokes obsolete `tsx`, follow [REPLIT_RUN_WORKFLOW.md](REPLIT_RUN_WORKFLOW.md) to select **Run Replit App**; do not install `tsx` or kill unidentified listeners. Anonymous mode requires no token. No private booking data or real customer use. A working web page and passing regression tests do not certify predictive accuracy or deployment. This is a demonstration of current software and proposed workflow, not a live trial.

## Why the new decision lab exists
The demo now includes five explicitly invented cases with a two-review limit. A risk-only ranking selects high-probability cases even when a preventive window is closed. The alternative example considers hypothetical impact, estimated review cost and action constraints. These are made-up numbers to explain the product concept, not outputs of our trained flight model, and not FlightAware predictions. No purchase, alert or real eligibility verification is performed.
