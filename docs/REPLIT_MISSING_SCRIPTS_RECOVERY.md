# Replit `pilot` local-only divergence — safe owner recovery

The owner's live Replit Shell **actually refused** the earlier sync with `SYNC_REFUSED_DIVERGED_CODE`, and listed local commits `f768152` (Published your App), `76685f0` (research dependency), `cd79859` (package lock and Replit configuration). Their only distinct local tracked paths were `.replit`, `package-lock.json` and `scripts/requirements-research.txt`. These are real local-only work and must be preserved; *do not* reset, force checkout, delete, force pull, or pretend this checkout is updated.

**Now there is a guarded purpose-built source-controlled recovery script:** `scripts/recover-pilot-local-divergence.sh`, with a disposable local Git regression that models three exact owner-side local changes and remote pilot progress. It:

1. Refuses uncommitted or untracked files, wrong branch/package, unrelated history and unexpected source changes.
2. Saves a **named local backup branch** pointing to the old original local HEAD and separate original file-byte copies in `$HOME/.travnr-pilot-local-backups/`.
3. Switches non-forcibly to actual fetched `origin/pilot` and updates only the *local* `pilot` branch pointer. The former local commits remain retrievable via the named backup; their `.replit` publication config and local dependency files are not discarded.
4. Keeps the GitHub-controlled `.replit` configuration rather than silently reinstalling an obsolete deployment config. Local package-lock/requirements changes remain separately preserved for deliberate future reconciliation.

## Single owner Replit Shell command

```bash
(
set -Eeuo pipefail
cd "$HOME/workspace"
test "$(git branch --show-current)" = pilot
git fetch --no-tags origin pilot
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
git show origin/pilot:scripts/recover-pilot-local-divergence.sh > "$TMP"
bash -n "$TMP"
bash "$TMP"
npm run repo:audit
npm run repo:layout
npm run repo:rounds
npm test
)
```

This command updates the owner's **existing** checkout after recording a backup of all known local-only commits. It does not change GitHub remote branch history, paid sources or production data. If any check refuses, **do not force it**; share its exact refusal and local `git status --short`. Run this once only if the local checkout is still divergent.
