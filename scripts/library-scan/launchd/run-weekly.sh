#!/bin/zsh
# Weekly library scan wrapper, copied to ~/Library/Application Support/Hackshop/library-scan/.
# Reads secrets only from runtime.env next to it (chmod 600). Never prints them.
set -euo pipefail
STATE="$HOME/Library/Application Support/Hackshop/library-scan"
RUNNER="$STATE/repo"
REPO="${HACKSHOP_REPO:-$RUNNER}"
mkdir -p "$STATE/logs" "$STATE/scans"
# By default the job keeps its own clean clone and moves it to the latest main
# before each run, so it never depends on (or touches) a working checkout.
if [[ "$REPO" == "$RUNNER" ]]; then
  [[ -d "$RUNNER/.git" ]] || git clone --quiet https://github.com/hackshopdev/hackshop-mcp.git "$RUNNER"
  git -C "$RUNNER" fetch --quiet origin main
  git -C "$RUNNER" checkout --quiet --detach FETCH_HEAD
  (cd "$RUNNER" && npm ci --no-audit --no-fund --loglevel=error >/dev/null)
fi
cd "$REPO"
echo "=== $(date -u +%Y-%m-%dT%H:%M:%SZ) weekly library scan ($(git rev-parse --short HEAD))"
# caffeinate keeps the Mac awake for the ~10-15 minutes of Grok queries.
exec /usr/bin/caffeinate -s node --env-file="$STATE/runtime.env" node_modules/tsx/dist/cli.mjs scripts/library-scan/run.ts --live
