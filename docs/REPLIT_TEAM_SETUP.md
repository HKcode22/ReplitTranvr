# Team Replit setup — safe pilot checkout and preview

The shared Replit copy is a different filesystem. A failed cd in an ordinary shell does not stop the subsequent commands: the old rest-express Vitest test suite ran in the unrelated workspace. Do not change the UV022 checkout, disable its exact-clean-tracked-code checks, or delete team files to force a Git import. No Replit AI Agent needed.

## Install into a visible folder within a shared workspace
Open the intended teammate-shared Replit and its Shell. Paste the entire block (subshell exits on the FIRST error). It uses public GitHub clone with shallow pilot history, leaving the existing root untouched. This is a subproject; it does not convert the whole old workspace into a clean pilot. For a fully clean root, create a separate Replit project by importing the GitHub repository on pilot, if the import supports branch choice, or clone into a fresh empty workspace. Do not overwrite the existing project.

    (
    set -Eeuo pipefail
    cd "$HOME/workspace"
    DIR="$PWD/travnr-pilot"
    if [ -d "$DIR/.git" ]; then
      cd "$DIR"
      test "$(git branch --show-current)" = pilot
      git pull --ff-only origin pilot
    elif [ ! -e "$DIR" ]; then
      git clone --depth 1 --single-branch --branch pilot https://github.com/HKcode22/ReplitTranvr.git "$DIR"
      cd "$DIR"
    else
      echo "Existing non-Git directory; refusing to overwrite." >&2
      exit 1
    fi
    test "$(git branch --show-current)" = pilot
    node -e 'if(require("./package.json").name!=="travnr-independent-pilot")process.exit(1)'
    npm test
    npm run inspect
    echo "PILOT_CHECKOUT=$PWD"
    )

The file explorer now has travnr-pilot/ if the clone succeeds. The old root remains. Open that subdirectory to inspect docs, source, tests and governance. The pilot test suite uses node --test; the 5,294-test rest-express suite is not the pilot.

## Get exact completed model, without downloading 9 GB of source CSVs
In the newly cloned pilot directory:

    (
    set -Eeuo pipefail
    cd "$HOME/workspace/travnr-pilot"
    test "$(git branch --show-current)" = pilot
    RUN=50011607358
    OUT="pilot-artifacts/runs/$RUN"
    if [ ! -s "$OUT/model.json" ] || [ ! -s "$OUT/manifest.json" ]; then
      bash scripts/download-model.sh "$RUN" travnr-pilot-bts-2024-2026-multiseason
    fi
    node scripts/verify-model.mjs "$RUN" "$OUT/model.json" "$OUT/manifest.json"
    node scripts/score.mjs "$OUT/model.json" examples/flight.json
    )

Requires authenticated gh CLI (or download the artifact from Actions and extract into the exact run folder). The helper downloads a registered artifact into temporary storage and verifies its model/manifest SHA before installation; rerunning verifies an existing complete copy without overwriting it. An existing incomplete directory is preserved. If necessary, move it aside under a distinct name before retrying. The downloaded model predates training-domain support metadata, so current scoring marks it LEGACY_MODEL_SUPPORT_NOT_RECORDED, research-only.

## Preview
Set a strong PILOT_DEMO_TOKEN (at least 24 characters) in Replit Secrets and restrict the preview to teammates. Do not expose or publish this experimental app publicly. Do not use a passenger name, PNR or customer record.

    cd "$HOME/workspace/travnr-pilot" || exit 1
    test "$(git branch --show-current)" = pilot || exit 1
    : "${PILOT_DEMO_TOKEN:?Set a private preview token in Replit Secrets first}"
    npm run demo -- --model pilot-artifacts/runs/50011607358/model.json --host 0.0.0.0 --port 8799

Open the private Replit web preview for port 8799; enter the token in the demo form. Use a different free port if occupied, never kill an unknown process. Ctrl+C stops the server. Local-only alternative: omit --host; Replit external preview may not route to loopback. The port is just an HTTP listener, not ML training, database or flight-data collection. No provider or database writes.

The GitHub connector can change the pilot branch but cannot directly import this shared Replit filesystem without a supported workspace action. The setup is executed by the teammate in that workspace. Avoid Replit Agent, copying paid credentials or changing the root run configuration of an unrelated app.
