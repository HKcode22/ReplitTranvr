#!/usr/bin/env bash
# Preserve every local-only Replit commit before moving the local pilot branch
# to the independently verified remote pilot head. No git reset, force checkout,
# push, or local file deletion. Only allow known owner-side Replit configuration.
set -Eeuo pipefail
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
if [[ "$(git branch --show-current)" != pilot ]]; then
 echo "PILOT_RECOVERY_REFUSED_WRONG_BRANCH" >&2; exit 2
fi
if [[ -n "$(git status --porcelain)" ]]; then
 echo "PILOT_RECOVERY_REFUSED_UNCOMMITTED_OR_UNTRACKED_FILES" >&2
 git status --short >&2; exit 2
fi
if ! node -e 'if(require("./package.json").name!=="travnr-independent-pilot")process.exit(2)'; then
 echo "PILOT_RECOVERY_REFUSED_WRONG_PACKAGE" >&2; exit 2
fi
git fetch --no-tags origin pilot
LOCAL="$(git rev-parse HEAD)"
REMOTE="$(git rev-parse origin/pilot)"
if [[ "$LOCAL" == "$REMOTE" ]]; then
 echo "PILOT_LOCAL_ALREADY_CURRENT=$REMOTE"; exit 0
fi
if git merge-base --is-ancestor "$LOCAL" "$REMOTE";then
 git merge --ff-only "$REMOTE"
 echo "PILOT_LOCAL_FAST_FORWARD=$REMOTE"
 exit 0
fi
BASE="$(git merge-base "$LOCAL" "$REMOTE")" || {
 echo "PILOT_RECOVERY_REFUSED_UNRELATED_HISTORY" >&2; exit 3;
}
if git merge-base --is-ancestor "$REMOTE" "$LOCAL";then
 echo "PILOT_RECOVERY_REFUSED_LOCAL_AHEAD_ONLY: no remote update needed" >&2; exit 3
fi
UNSAFE="$(git diff --name-only "$BASE" "$LOCAL" | grep -Ev '^(\.replit|package-lock\.json|scripts/requirements-research\.txt)$' || true)"
if [[ -n "$UNSAFE" ]];then
 echo "PILOT_RECOVERY_REFUSED_DIVERGED_SOURCE_CODE: $UNSAFE" >&2
 git log --oneline "$REMOTE".."$LOCAL" >&2
 exit 3
fi
STAMP="$(date -u +%Y%m%dT%H%M%SZ)-$$"
BACKUP_BRANCH="pilot-replit-local-preserved-$STAMP"
umask 077
DIR="$HOME/.travnr-pilot-local-backups/$STAMP"
mkdir -p "$DIR/scripts"
for p in .replit package-lock.json scripts/requirements-research.txt;do
 if git cat-file -e "$LOCAL:$p" 2>/dev/null;then
  git show "$LOCAL:$p" > "$DIR/$p"
 fi
done
printf '%s\n' "$LOCAL" > "$DIR/local-original-sha"
printf '%s\n' "$REMOTE" > "$DIR/remote-new-sha"
git branch "$BACKUP_BRANCH" "$LOCAL"
echo "PILOT_ORIGINAL_LOCAL_COMMITS_PRESERVED=$BACKUP_BRANCH"
echo "PILOT_ORIGINAL_LOCAL_CONFIG_BACKUPS=$DIR"
# Non-forced checkout. An untracked-file conflict stops Git before any overwrite.
git switch --detach "$REMOTE"
# Only the *local* branch reference is adjusted. Original local branch history
# remains permanently reachable through BACKUP_BRANCH and its copied files.
git branch -f pilot "$REMOTE"
git switch pilot
if [[ "$(git rev-parse HEAD)" != "$REMOTE" ]];then
 echo "PILOT_RECOVERY_NOT_AT_REMOTE_HEAD" >&2; exit 4
fi
# The historical package-lock was generated only on the old Replit checkout.
# Preserve it in the external backup; do not replace the remote pilot lockfile.
if [[ -f "$DIR/package-lock.json" && ! -e package-lock.json ]];then
 cp -- "$DIR/package-lock.json" package-lock.json
 echo "OWNER_LOCAL_PACKAGE_LOCK_RESTORED_AS_UNTRACKED=package-lock.json"
fi
echo "PILOT_SYNC_COMPLETE=$REMOTE"
echo "ORIGINAL_LOCAL_HISTORY=$BACKUP_BRANCH"
echo "LOCAL_OWNER_DIFFERENCES_RETAINED_IN=$DIR"
echo "This does not deploy or activate a paid provider."
