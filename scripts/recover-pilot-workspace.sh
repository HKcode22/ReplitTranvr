#!/usr/bin/env bash
# Safe one-time fix for an OLD UNTRACKED .replit blocking git pull in the pilot.
# Never affects main, hamza-live, UV022 production, a database or deployment.
set -Eeuo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ "$(git branch --show-current)" != pilot ]]; then
  echo "Refusing: this checkout is not on pilot." >&2; exit 2
fi
node -e 'if(JSON.parse(require("node:fs").readFileSync("package.json")).name!=="travnr-independent-pilot")process.exit(2)'
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Tracked local changes exist. Resolve them deliberately; no automatic stash/reset." >&2; exit 2
fi
if [[ -L .replit ]]; then
  echo "Refusing to relocate a symlinked .replit." >&2; exit 2
fi
if [[ -e .replit ]] && [[ -z "$(git ls-files -- .replit)" ]]; then
  DIR="$HOME/.travnr-pilot-replit-backups"
  umask 077
  mkdir -p -- "$DIR"
  BACKUP="$DIR/legacy-replit-$(date -u +%Y%m%dT%H%M%SZ)-$$"
  # Exact bytes preserved outside the Git working tree, never overwritten.
  mv -- .replit "$BACKUP"
  echo "PRESERVED_LEGACY_REPLIT=$BACKUP"
fi
git pull --ff-only origin pilot
test "$(git branch --show-current)" = pilot
test "$(git ls-files -- .replit)" = .replit
grep -Eq '^run = "npm run demo:public"$' .replit
node -e 'if(JSON.parse(require("node:fs").readFileSync("package.json")).name!=="travnr-independent-pilot")process.exit(2)'
echo "PILOT_SYNC_OK $(git rev-parse HEAD)"
echo "RUN_CONFIG=$(grep '^run = ' .replit)"
echo "NEXT: npm test && npm run tiers && npm run checkpoint"
echo "NEXT: npm run demo:public (one shell); npm run preview:check (a second shell)"
echo "Replit Run dropdown: select Run Replit App; do NOT select legacy tsx workflow."
echo "The old hamza-live deployment/pin was NOT touched."
