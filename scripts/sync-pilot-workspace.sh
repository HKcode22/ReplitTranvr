#!/usr/bin/env bash
# Safe pilot-only update. Diverged commits are NEVER deleted: retain a named local backup.
# Only auto-realign diverged local commits if their changed paths are entirely .replit.
set -Eeuo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ "$(git branch --show-current)" != pilot ]];then echo "SYNC_REFUSED_NOT_PILOT" >&2; exit 2; fi
node -e 'if(require("./package.json").name!=="travnr-independent-pilot")process.exit(2)'
if [[ "$(git ls-files -- .replit)" != .replit ]] || [[ -L .replit ]];then
 echo "SYNC_REFUSED_REPLIT_UNTRACKED_OR_SYMLINK" >&2; exit 2
fi
if ! git diff --cached --quiet;then
 echo "SYNC_REFUSED_STAGED_CHANGES: inspect with git status" >&2; exit 2
fi
OTHER="$(git diff --name-only | grep -v '^\.replit$' || true)"
if [[ -n "$OTHER" ]];then
 echo "SYNC_REFUSED_OTHER_TRACKED_EDITS: $OTHER" >&2; exit 2
fi
if ! git diff --quiet -- .replit;then
 umask 077
 DIR="$HOME/.travnr-pilot-replit-backups"; mkdir -p -- "$DIR"
 BACKUP="$DIR/tracked-replit-$(date -u +%Y%m%dT%H%M%SZ)-$$"
 cp -- .replit "$BACKUP"
 echo "PRESERVED_TRACKED_REPLIT=$BACKUP"
 git stash push -m "pilot-only Replit-generated run config $BACKUP" -- .replit
 echo "LOCAL_REPLIT_EDIT_STASHED=$(git stash list -1 --format='%gd')"
fi
git fetch origin pilot
if git merge-base --is-ancestor HEAD origin/pilot;then
 git merge --ff-only origin/pilot
 echo "PILOT_SYNC_PASS=$(git rev-parse HEAD)"
 exit 0
fi
# A remote-behind, local-ahead checkout has no reason to discard local commits.
if git merge-base --is-ancestor origin/pilot HEAD;then
 echo "PILOT_LOCAL_AHEAD: preserving local commits; no update needed" >&2
 exit 0
fi
BASE="$(git merge-base HEAD origin/pilot)"
if [[ -z "$BASE" ]];then echo "SYNC_REFUSED_UNRELATED_HISTORY" >&2;exit 2;fi
LOCAL_PATHS="$(git diff --name-only "$BASE" HEAD)"
if [[ -z "$LOCAL_PATHS" ]] || [[ "$LOCAL_PATHS" != .replit ]];then
 echo "SYNC_REFUSED_DIVERGED_CODE: local-only commits include non-.replit or multiple paths." >&2
 echo "LOCAL_UNIQUE_COMMITS:" >&2
 git log --oneline origin/pilot..HEAD >&2
 echo "LOCAL_CHANGED_PATHS:" >&2
 echo "$LOCAL_PATHS" >&2
 echo "No branch history changed. Review local commits; do not reset or blindly rebase." >&2
 exit 3
fi
# This exact, narrow case is caused by Replit's platform committing only .replit.
# Preserve the ENTIRE old local branch history as a named branch before movement.
OLD_HEAD="$(git rev-parse HEAD)"
BACKUP_BRANCH="pilot-local-replit-backup-$(date -u +%Y%m%dT%H%M%SZ)-$$"
git branch "$BACKUP_BRANCH" "$OLD_HEAD"
echo "PRESERVED_DIVERGED_BRANCH=$BACKUP_BRANCH"
# No reset --hard; re-point pilot only while detached. Git switch refuses if
# untracked files would be overwritten. Any failure restores the old pilot ref.
git switch --detach --quiet
git branch -f pilot origin/pilot
if ! git switch pilot;then
 echo "SYNC_SWITCH_FAILED: restoring original pilot ref and checkout" >&2
 git branch -f pilot "$OLD_HEAD"
 git switch pilot || echo "Manual recovery: git switch pilot" >&2
 exit 4
fi
echo "PILOT_SYNC_RETAINED_LOCAL_COMMITS=$BACKUP_BRANCH"
echo "PILOT_SYNC_PASS=$(git rev-parse HEAD)"
echo "Do not auto-apply backup .replit over the new Node-only Run/port configuration."
