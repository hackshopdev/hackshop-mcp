#!/bin/zsh
# Weekly library scan wrapper, copied to ~/Library/Application Support/Hackshop/library-scan/.
# Reads secrets only from runtime.env next to it (chmod 600). Never prints them.
set -euo pipefail
STATE="$HOME/Library/Application Support/Hackshop/library-scan"
REPO="${HACKSHOP_REPO:-$HOME/hackshop-mcp}"
mkdir -p "$STATE/logs" "$STATE/scans"
cd "$REPO"
echo "=== $(date -u +%Y-%m-%dT%H:%M:%SZ) weekly library scan ($(git rev-parse --short HEAD))"
# caffeinate keeps the Mac awake for the ~10-15 minutes of Grok queries.
exec /usr/bin/caffeinate -s node --env-file="$STATE/runtime.env" node_modules/tsx/dist/cli.mjs scripts/library-scan/run.ts --live
