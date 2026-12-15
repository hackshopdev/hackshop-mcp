#!/bin/zsh
# Installs (does not run) the weekly library scan. Run by hand: zsh scripts/library-scan/launchd/install.sh
set -euo pipefail
HERE="${0:A:h}"
STATE="$HOME/Library/Application Support/Hackshop/library-scan"
PLIST="$HOME/Library/LaunchAgents/dev.hackshop.library-scan.plist"
mkdir -p "$STATE/logs" "$STATE/scans"
install -m 755 "$HERE/run-weekly.sh" "$STATE/run-weekly.sh"
if [[ ! -f "$STATE/runtime.env" ]]; then
  umask 077
  printf '%s\n' '# Weekly library scan secrets (chmod 600).' \
    'LIBRARY_QUEUE_INGEST_TOKEN=' 'LIBRARY_QUEUE_URL=https://www.hackshop.dev' '# GITHUB_TOKEN= (optional, raises the search rate limit)' > "$STATE/runtime.env"
  echo "Created $STATE/runtime.env - fill in LIBRARY_QUEUE_INGEST_TOKEN before the first run."
fi
sed "s|__HOME__|$HOME|g" "$HERE/dev.hackshop.library-scan.plist" > "$PLIST"
plutil -lint "$PLIST"
launchctl bootout "gui/$(id -u)/dev.hackshop.library-scan" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Installed. Next run: Monday 07:37. Run now with: launchctl kickstart gui/$(id -u)/dev.hackshop.library-scan"
