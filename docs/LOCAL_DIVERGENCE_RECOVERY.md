# Pilot owner recovery: local Git divergence, missing new npm scripts and duplicate server

## What user logs actually prove
On December 19, npm run pilot:sync fetched a newer origin/pilot but aborted with "Not possible to fast-forward". The owner's local HEAD was 1142e49f479313733ce4e22e5c9d0a3edd8f28b8, not the current GitHub pilot. Passing 44 tests only verified that older local checkout. The owner subsequently called npm run sunday:check and npm run shadow:example; both returned "Missing script" because the sync was aborted, not because those scripts were absent from GitHub.

Separately, npm run preview:check returned PILOT_PREVIEW_PASS with the actual registered historical model on localhost port 8800. Therefore a second attempt to bind 8800 with npm run demo:public reports EADDRINUSE: a verified pilot service already exists. Do not kill it or try to launch it twice.

## One-time bootstrap of the UPDATED guarded sync helper

The old local sync script cannot fast-forward divergent history. Fetch the new version directly from the already authorized origin/pilot Git object, without installing a new app or overwriting local files. Run from the existing pilot Shell:

~~~bash
(
set -Eeuo pipefail
cd "$HOME/workspace"
test "$(git branch --show-current)" = pilot
node -e 'if(require("./package.json").name!=="travnr-independent-pilot")process.exit(2)'
git diff --cached --quiet
git fetch origin pilot
umask 077
mkdir -p "$HOME/.travnr-pilot-replit-backups"
SCRIPT="$HOME/.travnr-pilot-replit-backups/sync-latest-$(date -u +%Y%m%dT%H%M%SZ)-$$.sh"
git show origin/pilot:scripts/sync-pilot-workspace.sh > "$SCRIPT"
bash -n "$SCRIPT"
bash "$SCRIPT"
npm run checkpoint
npm run targets:example
npm run shadow:audit
)
~~~

### Guardrails built into the updated script
- Refuses wrong Git branch/package, staged changes, other tracked modifications, symlinked or untracked pilot .replit.
- Saves a backup and stashes only a modified tracked .replit before syncing, preserving its original bytes.
- If the remote is ahead with no divergence: only a fast-forward.
- If local and remote have diverged: only realigns automatically if local-only commits changed EXCLUSIVELY .replit. It creates a named backup BRANCH preserving the entire prior local commit chain before moving the pilot ref.
- If local-only commits changed application code, scripts, other docs, etc., it refuses with SYNC_REFUSED_DIVERGED_CODE, showing the actual local commits/paths. Do not auto-delete or auto-rebase them; manually review their diff and reconcile. The old user commit contents cannot be inferred from a SHA.
- Git checkout refuses collisions with untracked paths. In a checkout failure the script restores the pilot branch pointer to its original local HEAD. No git reset --hard or git clean is used.
- Replit's UI-selected "Start application" workflow is a separate platform setting. Choose "Run Replit App" if it still invokes tsx. Git commits cannot select the user interface control.

## Once synced: the existing registered model is already serving
~~~bash
cd "$HOME/workspace"
npm test
npm run tiers
npm run checkpoint
npm run preview:check
npm run sunday:check
npm run shadow:audit
~~~

Do NOT run npm run demo:public again while a process is already serving a verified registered model at 8800. Updated start-demo.sh now says PILOT_ALREADY_RUNNING for a verified existing server instead of attributing that condition to a missing model or an unknown process. It never stops any listener. Do not confuse the successfully running Node model with the Replit Run-button workflow, nor modify hamza-live, main, UV022, paid ADB, live PostgreSQL or published deployment.

## Exact engineering verification
- [Offline CI 50466736004](https://github.com/HKcode22/ReplitTranvr/actions/runs/50466736004): PASSED disposable real-Git divergence scenarios. It preserved local-only .replit commits as a backup and refused unrelated local application edits.
- [Registered historical model smoke 50466735895](https://github.com/HKcode22/ReplitTranvr/actions/runs/50466735895): PASSED.
- [Offline prospective journal audit 50466784370](https://github.com/HKcode22/ReplitTranvr/actions/runs/50466784370): PASSED, rejects tampered capture/qualifying flags.
- [Registered model after prospective audit 50466784412](https://github.com/HKcode22/ReplitTranvr/actions/runs/50466784412): PASSED.

These GitHub CI results do not verify the private contents of the owner's unique local 1142e49 commit or the Replit browser Preview selection.
