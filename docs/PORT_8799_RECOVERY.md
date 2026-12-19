# Replit pilot port 8799 occupied — safe alternate launch (Dec 19)

## Actual observed owner state
The old untracked .replit conflict was resolved. The owner backed up the file, fast-forwarded to f0fda808, passed 37/37 tests and obtained 84 canonical TIERS records. Then 8799 refused a second startup (EADDRINUSE), and the existing port returned HTTP 404 from /healthz. We do NOT know which process owns 8799. Replit's Node tools also modified the tracked .replit file. The browser Preview has NOT been confirmed working.

## Safely protect the tracked Replit config before pulling
Use this once from the current pilot workspace. It refuses other tracked edits and staged changes. It stashes only .replit and preserves a separate byte-for-byte file backup; it never kills a process or changes a deployment.

    (
    set -Eeuo pipefail
    cd "$HOME/workspace"
    test "$(git branch --show-current)" = pilot
    node -e 'if(require("./package.json").name!=="travnr-independent-pilot")process.exit(2)'
    git diff --cached --quiet
    OTHER="$(git diff --name-only | grep -v '^\.replit$' || true)"
    test -z "$OTHER"
    test ! -L .replit
    if ! git diff --quiet -- .replit; then
      umask 077
      mkdir -p "$HOME/.travnr-pilot-replit-backups"
      BACKUP="$HOME/.travnr-pilot-replit-backups/tracked-replit-$(date -u +%Y%m%dT%H%M%SZ)-$$"
      cp -- .replit "$BACKUP"
      echo "Preserved: $BACKUP"
      git stash push -m "pilot only - Replit generated config" -- .replit
    fi
    git pull --ff-only origin pilot
    npm test
    npm run tiers
    npm run checkpoint
    )

After this updated helper is installed, future guarded syncs use: npm run pilot:sync. Do not blindly reapply a legacy .replit stash. Never use git reset --hard or git clean to bypass the guard.

## Inspect, never kill, the unknown listener
    cd "$HOME/workspace"
    npm run preview:diagnose
    ss -ltnp '( sport = :8799 )' || true

Diagnosis is only an HTTP GET to local /healthz at 8799 and 8800. It cannot establish process identity. The status HTTP_LISTENER_WITHOUT_CURRENT_HEALTH_ROUTE indicates a live HTTP listener that does not implement the present pilot health endpoint. Do not terminate any PID unless you separately identify an old process you own and intend to stop.

## Use a genuinely independent port
Shell A, keep running:
    cd "$HOME/workspace"
    npm run demo:public

Shell B, while A is running:
    cd "$HOME/workspace"
    npm run preview:check

Expected: PILOT_PREVIEW_PASS, origin http://127.0.0.1:8800, modelVerified true, modelRunId 50011607358, agencyPreview SYNTHETIC_ONLY. Then choose the development Preview for port 8800 if offered. The tracked PILOT .replit NOW maps localPort 8800 to externalPort 80, and its Node-only default Run command starts the historical model on 8800. After a safe sync, select Run Replit App in the development UI; 8800 should be the expected Preview route. The published hamza-live receiver is separate and unchanged.

If both ports are occupied, inspect first. An explicit third choice is npm run demo:public -- 8802 and npm run preview:check -- http://127.0.0.1:8802. Private operator booking port 8801 must not be public.

## CI facts and release limits
[Real registered model on 8799 and 8800 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50464049826); [offline regression — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50464049781). The public /research scoreboard displays newer experimental CatBoost and LightGBM results, while / uses an older verified logistic model. No live provider, booking, T-minus forecast or customer action is approved. A green GitHub job cannot confirm the owner's particular Replit browser Preview.

## Default port updated for the actual owner Replit workspace
The new pilot branch intentionally switches the **development-only** default from port 8799 (occupied by an unidentified listener) to 8800. Now a simple npm run demo:public and npm run preview:check both use 8800; tracked .replit maps 8800 -> 80 for the pilot Run button. Existing 8799 listeners are left untouched. To inspect an 8799 process without changing it, npm run preview:diagnose. The independent CI still tests 8799 explicitly and 8800 as the new default.

### Current default pilot workflow — confirmed in actual CI
Commit `07d7f28` changes the pilot-only tracked .replit localPort to **8800** and keeps externalPort 80, default Run command `npm run demo:public`. The default script and default checker both now use **8800**, not 8799. [Real registered-model CI 50464348583](https://github.com/HKcode22/ReplitTranvr/actions/runs/50464348583) passed on this exact software revision and tested both ports (8799 explicitly, 8800 as default). After safe Git sync, running `npm run demo:public` in one shell and `npm run preview:check` in another no longer requires changing launch arguments. The old listener remains untouched. Successful GitHub CI is NOT proof of the owner's actual browser selection.
