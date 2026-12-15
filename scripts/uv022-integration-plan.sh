#!/usr/bin/env bash
# Default: read-only review. Optional --stage: exact additive offline tree
# in a new local detached worktree, with no push, DDL, startup or deployment.
set -Eeuo pipefail
set +x
if [ "$#" -ne 2 ] && [ "$#" -ne 4 ]; then
  echo "usage: $0 <reviewed-complete-main-sha> <reviewed-uv022-sha> [--stage <new-worktree-path>]" >&2
  exit 2
fi
BASE=$1
CANDIDATE=$2
[[ "$BASE" =~ ^[0-9a-f]{40}$ && "$CANDIDATE" =~ ^[0-9a-f]{40}$ ]] || exit 2
git cat-file -e "$BASE^{commit}"
git cat-file -e "$CANDIDATE^{commit}"
git cat-file -e "$BASE:package.json"
git cat-file -e "$CANDIDATE:server/collection/runtime.mjs"
echo "=== Review collector path differences only ==="
git diff --stat "$BASE" "$CANDIDATE" -- server/collection/
git diff --name-status "$BASE" "$CANDIDATE" -- server/collection/
if [ "$#" -eq 2 ]; then
  echo "=== Existing application manifests/workflows deliberately not replaced ==="
  git ls-tree --name-only "$BASE"
  echo "=== UV022 supporting test/operator paths for explicit review ==="
  git ls-tree -r --name-only "$CANDIDATE" -- tests/ scripts/ .github/workflows/ migrations/
  echo "NO MERGE, NO CHECKOUT, NO DDL, NO DEPLOYMENT"
  exit 0
fi
test "$3" = "--stage"
test -n "$4"
DEST=$(realpath -m -- "$4")
test ! -e "$DEST" && test ! -L "$DEST"
ROOT=$(git rev-parse --show-toplevel)
# Use the same reviewed additive allowlist as complete-main offline CI.
mapfile -t paths < <(git -C "$ROOT" ls-tree -r --name-only "$CANDIDATE" -- server/collection tests scripts migrations)
added=()
for p in "${paths[@]}"; do
  case "$p" in
    server/collection/*.mjs|scripts/uv022-*.mjs|scripts/uv022-*.sh|tests/*.mjs|tests/*.sh|migrations/disposable/uv022_schema.sql|migrations/staged/V0130__phase5_http_non200_receipt_v39.sql|migrations/staged/V0131__phase7_detached_t6_pre_attestation_read_v39.sql) ;;
    *) continue ;;
  esac
  if git -C "$ROOT" cat-file -e "$BASE:$p" 2>/dev/null; then
    echo "COMPLETE_MAIN_OVERLAY_PATH_COLLISION: $p" >&2
    exit 2
  fi
  test "$(git -C "$ROOT" ls-tree "$CANDIDATE" -- "$p" | cut -d' ' -f1)" = "100644" ||
    test "$(git -C "$ROOT" ls-tree "$CANDIDATE" -- "$p" | cut -d' ' -f1)" = "100755"
  added+=("$p")
done
test "${#added[@]}" -gt 0
# This is a local staging action only. No new branch or commit is pushed.
git -C "$ROOT" worktree add --detach "$DEST" "$BASE"
DEST=$(cd "$DEST" && pwd -P)
for p in "${added[@]}"; do
  git -C "$DEST" restore --source="$CANDIDATE" --staged --worktree -- "$p"
  test "$(git -C "$DEST" rev-parse ":$p")" = "$(git -C "$ROOT" rev-parse "$CANDIDATE:$p")"
done
test -z "$(git -C "$DEST" diff --cached --name-only --diff-filter=CDMRTUXB)"
test -z "$(git -C "$DEST" diff --name-only)"
test "$(git -C "$DEST" rev-parse HEAD)" = "$BASE"
echo "=== Exact staged additions (uncommitted, no deployment) ==="
git -C "$DEST" diff --cached --stat
printf 'STAGED_COMPLETE_MAIN_NO_GO %s %s\n' "$BASE" "$CANDIDATE"
echo "Review the staged tree and actual protected caller integration before adoption."
