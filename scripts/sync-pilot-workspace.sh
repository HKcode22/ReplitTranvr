#!/usr/bin/env bash
# Protect a Replit-generated tracked .replit edit before a pilot-only fast-forward.
# This NEVER edits main, hamza-live, UV022, a database, a deployment or paid collector.
set -Eeuo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ "$(git branch --show-current)" != "pilot" ]];then
 echo "Refusing sync: git branch is not pilot." >&2; exit 2
fi
node -e 'if(JSON.parse(require("node:fs").readFileSync("package.json")).name!=="travnr-independent-pilot")process.exit(2)'
if [[ "$(git ls-files -- .replit)" != ".replit" ]];then
 echo "The tracked pilot .replit is missing. Use the original recovery guide, not this updater." >&2; exit 2
fi
if [[ -L .replit ]];then echo "Refusing symlinked .replit." >&2; exit 2; fi
if ! git diff --cached --quiet;then
 echo "Staged changes exist; inspect before syncing." >&2; exit 2
fi
OTHER="$(git diff --name-only | grep -v '^\.replit$' || true)"
if [[ -n "$OTHER" ]];then
 echo "Other tracked changes present; refusing automatic stash. Files:" >&2
 echo "$OTHER" >&2
 exit 2
fi
if ! git diff --quiet -- .replit;then
 umask 077
 DIR="$HOME/.travnr-pilot-replit-backups"
 mkdir -p -- "$DIR"
 BACKUP="$DIR/tracked-replit-$(date -u +%Y%m%dT%H%M%SZ)-$$"
 cp -- .replit "$BACKUP"
 echo "PRESERVED_TRACKED_REPLIT=$BACKUP"
 git stash push -m "pilot-only Replit-generated run config $BACKUP" -- .replit
 echo "LOCAL_REPLIT_EDIT_STASHED=$(git stash list -1 --format='%gd')"
 echo "Do not blindly apply the old .replit stash over the new pilot Run configuration."
fi
git pull --ff-only origin pilot
test "$(git branch --show-current)" = pilot
echo "PILOT_SYNC_PASS=$(git rev-parse HEAD)"
echo "The platform may regenerate .replit when installing tools; run npm run checkpoint to inspect."
