# Library queue operations

A weekly scan finds candidate additions for the hackshop library (boards, builds, desk robots,
reverse-engineering, firmware, sensors, software, agent use cases) and queues them for owner review at
`/admin/library-queue`. Nothing is published automatically: approval produces a draft entry and a
GitHub issue body; a human opens the data PR.

Modeled on the owner's scout system in explainertools/madebywho: a scanner that can only deliver
(dedicated ingest token, POST only), immutable scan receipts (same key + same digest = duplicate,
changed digest = conflict), a private Supabase queue with service-role-only RPCs, a Clerk-allowlisted
review page with version checks, and a separate step that writes verified records.

## Pieces

| Piece | Where |
| --- | --- |
| Scanner (Grok X search, RSS/Atom feeds, GitHub search, curl verification, dedupe, scoring) | `scripts/library-scan/` (`npm run library-scan`) |
| Owner-review seed (additions-2026-12-15 + Lamp hackathon) | `scripts/library-scan/seeds/`, `supabase/seed/library_queue_owner_review_2026_12_15.sql` |
| Queue tables + RPCs | `supabase/migrations/20261215195641_library_queue.sql` |
| Contract, dedupe, scoring, review rules, publish drafts | `site/lib/library-queue/` |
| Ingest endpoint (scanner only) | `POST /api/library-queue/ingest` |
| Review page and actions (Clerk reviewer allowlist) | `/admin/library-queue`, `POST /api/admin/library-queue/[id]`, `GET /api/admin/library-queue/export` |
| Weekly schedule (launchd, not installed) | `scripts/library-scan/launchd/` |

It reuses the hackshop discovery stack: the same Supabase project, `SUPABASE_SECRET_KEY`,
`DISCOVERY_REVIEWER_IDS`, and same-origin rules. Reverse-engineering leads can be sent to the existing
`/admin/discoveries` inbox ("Send to discovery inbox"), which owns RE drafts and claim resolution.

## One-time setup (owner)

1. Apply `supabase/migrations/20261215195641_library_queue.sql` to the hackshop Supabase project
   (`gcmrtdevzgwvhdzromda`): `supabase db push` from this repo, or paste it into the SQL editor.
2. Load the seed: run `supabase/seed/library_queue_owner_review_2026_12_15.sql` in the SQL editor
   (idempotent; a second run returns `"status": "duplicate"`).
3. Generate an ingest token (`openssl rand -base64 48`) and set `LIBRARY_QUEUE_INGEST_TOKEN` in Vercel
   (Production) for the hackshop project. It must differ from `DISCOVERY_WORKER_TOKEN`. Redeploy.
4. Install the weekly job (below) and put the same token in its `runtime.env`.

## Running by hand

```sh
npm run library-scan -- --out=/tmp/scan.json                   # dry run, all sources, nothing sent
npm run library-scan -- --grok-queries=3 --no-github --out=…   # cheaper dry run
npm run library-scan -- --live                                  # freeze then POST (needs the token)
npm run library-scan -- --resend=<frozen scan.json>             # retry an ambiguous delivery unchanged
npm run library-scan:seed                                       # rebuild the owner-review seed files
```

Grok must run outside any sandbox (the signed-in CLI calls `cli-chat-proxy.grok.com`). Each query costs
about $0.6 and 60-90 s as reported by the CLI; the full weekly run is 9 queries (roughly $5-6).
Grok normally loads the user's `~/.claude` rules and skills and the MCP servers in `~/.cursor/mcp.json`
(including a Supabase management server). Because post text is untrusted, every query runs with a
throwaway `HOME` that only links `~/.grok` (sign-in), an empty working directory, built-in local tools
removed (`--disallowed-tools`, no subagents, no memory), and the scan aborts if `grok mcp list` in that
home shows any MCP server. Grok can only use its server-side web and X search.

Rules the scanner enforces: every URL must return 2xx through curl (redirects followed, final URL kept);
leads with no resolving URL are dropped and listed in the report; likes/reposts are copied only as the
source reported them (Grok X tools, GitHub API stars, or the owner's review) and never estimated;
prices are never recorded; items already in `catalog.json`, `catalog-candidates.json`,
`community-builds.json`, `build-guides.json`, `firmware-playbooks.json`,
`reverse-engineering-examples.json`, `site/premium-catalog.json` or the live `llms-full.txt` are skipped.

## Weekly schedule

Mondays 07:37 local time via launchd (mirrors the owner's local `com.myprivacyagent.*` agents):

```sh
zsh scripts/library-scan/launchd/install.sh     # copies run-weekly.sh, creates runtime.env (chmod 600), loads the agent
$EDITOR "$HOME/Library/Application Support/Hackshop/library-scan/runtime.env"   # set LIBRARY_QUEUE_INGEST_TOKEN
launchctl kickstart "gui/$(id -u)/dev.hackshop.library-scan"                   # optional first run
```

The job runs from its own clone at `~/Library/Application Support/Hackshop/library-scan/repo`, which it moves to the latest `origin/main` and reinstalls before each run (set `HACKSHOP_REPO` to use another checkout instead), writes frozen scans to
`~/Library/Application Support/Hackshop/library-scan/scans/` and logs to `.../logs/`. Uninstall:
`launchctl bootout gui/$(id -u)/dev.hackshop.library-scan && rm ~/Library/LaunchAgents/dev.hackshop.library-scan.plist`.

## Reviewing

Pending is sorted by score (kind fit, theme matches, engagement, primary source, corroboration,
recency, confidence; hover the score for the breakdown). Actions: approve, reject (reason), snooze
7/30/90 days, edit title/summary/why/kind/target (scanner evidence is kept beside the edits),
private note, reopen, send RE leads to the discovery inbox, and mark published with the PR URL.
Approving stores a publish artifact: draft JSON for the target file (catalog leads go to
`catalog-candidates.json` staging), the fields still to verify, and a prefilled GitHub issue. Editing
an approved lead returns it to pending. A later scan refreshes evidence only on pending/snoozed leads.
