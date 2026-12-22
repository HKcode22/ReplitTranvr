# Why Replit says `npm run repo:audit` is a missing script — verified safe sync

The user's `~/workspace` returned **Missing script** for `repo:audit` and `repo:map`. Both scripts exist in GitHub's current `pilot/package.json`. Therefore the Replit checkout is **outdated or checked out to a different branch**. GitHub commits are not automatically applied to a Replit Shell filesystem; prior GitHub CI cannot verify the local checkout.

## The single guarded command for the existing pilot checkout

This reads the latest already-authorized `origin/pilot` sync script via Git rather than relying on the old local npm commands. It only proceeds on the `pilot` branch and correct pilot package; the existing sync helper refuses to discard source edits, preserves diverged commits, and backs up known `.replit` edits without using `git reset --hard`. No cloning nested folders, provider calls, database writes, deletion, checkout-force or branch switch.

```bash
(
set -Eeuo pipefail
cd "$HOME/workspace"
printf 'LOCAL_BRANCH=%s\nLOCAL_SHA=%s\n' "$(git branch --show-current)" "$(git rev-parse HEAD)"
test "$(git branch --show-current)" = pilot || { echo "STOP: checkout is not pilot; no changes made" >&2; exit 2; }
node -e 'if(require("./package.json").name!=="travnr-independent-pilot")process.exit(2)'
git fetch --no-tags origin pilot
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
git show origin/pilot:scripts/sync-pilot-workspace.sh > "$TMP"
bash -n "$TMP"
bash "$TMP"
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/pilot)"
echo "CURRENT_PILOT=$(git rev-parse HEAD)"
npm run repo:audit
npm run repo:layout
npm test
)
```

If the command refuses because branch is not pilot or local changes diverged, **do not force switch, reset or delete anything**. The refusal protects original work. The current developer connector can push GitHub but cannot execute in Replit's active Shell; a successful GitHub push alone does not update your visible file explorer.

## What should appear after a successful update

Open the top-level `00-PILOT-WORKSPACE/` in Replit. It is an **actual Git-tracked symlink directory tree**, grouped into nine categories. In `06-TEAM-RESEARCH-ROUNDS`, distinct labels separate `round2` science notes from `scripts/round2` source code, original FAA data and separate earlier/held-out results, and saved combined V1, V2, V3 model families.

All 63 navigation links point back to the original content without copied blobs or lost scientific source identity. The original nested folders remain for import/backward compatibility.

This is not a production model deployment, paid AeroDataBox entitlement, GDS integration or independent prospective source proof.
