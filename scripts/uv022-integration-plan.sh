#!/usr/bin/env bash
# Read-only plan: never merge the intentionally reduced UV022 tree wholesale.
set -Eeuo pipefail
set +x
if [ "$#" -ne 2 ]; then echo "usage: $0 <reviewed-complete-main-sha> <reviewed-uv022-sha>" >&2; exit 2; fi
BASE=$1
CANDIDATE=$2
[[ "$BASE" =~ ^[0-9a-f]{40}$ && "$CANDIDATE" =~ ^[0-9a-f]{40}$ ]] || exit 2
git cat-file -e "$BASE^{commit}"
git cat-file -e "$CANDIDATE^{commit}"
git cat-file -e "$BASE:package.json"
git cat-file -e "$CANDIDATE:server/collection/runtime.mjs"
echo "=== Review collector path differences only; no write ==="
git diff --stat "$BASE" "$CANDIDATE" -- server/collection/
git diff --name-status "$BASE" "$CANDIDATE" -- server/collection/
echo "=== Existing application manifests/workflows deliberately not replaced ==="
git ls-tree --name-only "$BASE"
echo "=== UV022 supporting test/operator paths for explicit review ==="
git ls-tree -r --name-only "$CANDIDATE" -- tests/ scripts/ .github/workflows/ migrations/
echo "NO MERGE, NO CHECKOUT, NO DDL, NO DEPLOYMENT"
