> **ACTIVE FOR THE OWNER'S CURRENT REPLIT ROOT:** Do **not** clone into a nested folder. The current pilot lives in `$HOME/workspace`. Your untracked `.replit` blocked a fast-forward; use the [safe recovery procedure](REPLIT_PREVIEW_RECOVERY.md) before trusting the old 29-test and 55-tier output. A separate historic `hamza-live` deployment is out of scope. The older nested-folder instructions below are only for *other teammates with different Replit app roots*.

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

## Preview (anonymous research demo; no token needed)
Only anonymous schedule fields are accepted. No bookings, customer records, external API, database or live alerts. You may use the explicitly public demo mode without a token. This does not publish an app automatically.

    cd "$HOME/workspace/travnr-pilot" || exit 1
    npm run demo:public

The helper downloads the registered artifact only if absent, verifies both hashes, and starts the server on port 8799. To choose a different port: npm run demo:public -- 8800.

Open the Replit web preview for port 8799. Ctrl+C stops it. Use another free port if needed. Optional private mode remains available by omitting --public-demo and using a token. Do not enter passenger details. The model-evidence card verifies the adjacent manifest against the registry; unknown or modified artifacts have no verified metrics.

## Replit Run button / root checkout (Dec 18)
The latest shell output confirms your pilot is at `$HOME/workspace`, not in the nested folder. The verified model launched on 8799; the separate `./node_modules/.bin/tsx` error comes from a legacy Run command, not the Node-only pilot. The pilot now tracks `.replit` with `run = "npm run demo:public"` and a port mapping. Stop the old Run workflow using Replit's Stop button, inspect `.replit` and use the pilot Run command. If Replit has a saved custom workflow, select/edit it in the Run dropdown; a checked-in `.replit` does not guarantee a saved workspace workflow changes. No tsx dependency is needed. Never install legacy main dependencies or delete other processes just to hide the error. Use `curl -fsS http://127.0.0.1:8799/api/model-info` in a second shell to distinguish the pilot listener from the old Run workflow. If root is already pilot, do not clone another copy.

## Sunday operator-supplied itinerary email demo
The pilot root is $HOME/workspace, not a nested clone. Public model at port 8799 now links to /agency-preview with only synthetic sample trips. For a separate private booking review, set BOOKING_IMPORT_KEY and PILOT_BOOKING_TOKEN as unrelated persistent Replit Secrets, run npm run booking:example to import a fictional two-leg .eml, then npm run booking:review on loopback port 8801. No real PNR/contact fields are persisted. A browser on the user's own laptop cannot directly visit Replit's loopback; use in-Replit shell curl for private proof. Do not publish localhost Basic auth through Replit port forwarding. No real Travelport email template support or automatic inbox connection is claimed. See [Travelport plan](../governance/TRAVELPORT_CONNECTION.md).

### Verified artifact publication
The downloader verifies the staged bytes before publishing and verifies the selected path again afterwards. On macOS and Linux, a new run path is an atomic, no-clobber relative symlink to a sibling `.download-*` directory under `pilot-artifacts`. Keep both the link and its backing directory together; removing the hidden directory breaks the published path. Existing directories, files, and dangling links are preserved and must pass verification rather than being overwritten.

An interruption or a losing concurrent download can leave an unreferenced stage. Do not blindly delete `.download-*` directories: inspect all run links and active download processes first, and remove a stage only after confirming it is unreferenced. Verification detects byte changes; this mechanism is not a signed registry or protection against an adversary with write access to the artifact directory.
