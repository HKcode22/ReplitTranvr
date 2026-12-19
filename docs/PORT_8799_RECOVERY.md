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
    npm run demo:alternate

Shell B, while A is running:
    cd "$HOME/workspace"
    npm run preview:alternate

Expected: PILOT_PREVIEW_PASS, origin http://127.0.0.1:8800, modelVerified true, modelRunId 50011607358, agencyPreview SYNTHETIC_ONLY. Then choose the development Preview for port 8800 if offered. The tracked .replit still maps 8799 to external 80, so launching 8800 does not automatically redirect the existing preview URL. If Replit does not offer 8800, examine its development Ports panel or configure only the separate pilot dev preview after review; never alter the published hamza-live receiver.

If both ports are occupied, inspect first. An explicit third choice is npm run demo:public -- 8802 and npm run preview:check -- http://127.0.0.1:8802. Private operator booking port 8801 must not be public.

## CI facts and release limits
[Real registered model on 8799 and 8800 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50464049826); [offline regression — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50464049781). The public /research scoreboard displays newer experimental CatBoost and LightGBM results, while / uses an older verified logistic model. No live provider, booking, T-minus forecast or customer action is approved. A green GitHub job cannot confirm the owner's particular Replit browser Preview.
