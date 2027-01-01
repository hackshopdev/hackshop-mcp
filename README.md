# hackshop-mcp

Hardware-literate AI scout for tinkerers. Idea-to-hardware mapping via MCP.

You describe a project. The agent surfaces 3-5 hackable hardware options you wouldn't have thought of, with brick risk, firmware links, and a search query for used parts.

## Why

A tinkerer has an idea. The idea would be cooler with the right piece of hardware attached: an old screen, an abandoned smart speaker, a bricked frame, a hackable handheld. The tinkerer doesn't know what hardware exists, what's hackable, or what would creatively *fit* the idea. So the idea stays purely software, or gets paired with a Raspberry Pi.

This is a hardware-knowledge layer on top of LLMs. Thirteen hosted tools plus two local tools in this checkout, seven build guides, four Conjure Anything digital prototypes, 55 third-party community builds (not tested by Hackshop), 131 researched devices, 15 curated firmware playbooks, 60 source-linked reverse-engineering examples, one closed-set tag vocabulary, and safety rules that fail closed when brick risk or exact firmware compatibility is unknown. `simulate_assembly` drops a proposed robot into a MuJoCo physics world and tells you, honestly, whether it would actually move.

hackshop knows Meta's Muse Gadgets SDK: ESP32 boards, Linux machines and the experimental Beken BK7258 and Zephyr (Seeed XIAO nRF54L15 Sense) Bluetooth gadgets that can become a physical body for Muse, Meta's personal AI agent. Muse recommendations include the SDK tier, a ski-style difficulty level, board-specific flash warnings, setup path, supported features, printable stand/enclosure links when available, and the required terms caveat: personal, non-commercial use only, at most 50 devices per token, no selling or public marketplace listing, and revocable access.

## Status

v0.0.11 is published on npm and hosted at `https://www.hackshop.dev/mcp`. The npm server additionally includes `propose_hardware` and `simulate_assembly`. The simulation layer is live at [hackshop.dev](https://hackshop.dev). Source: [github.com/hackshopdev/hackshop-mcp](https://github.com/hackshopdev/hackshop-mcp).

### Changelog

- **0.0.11**
  - `plan_gadget` keeps to a board you name: it returns `requested_board` with its build pages, and says so when the first pick is a different board.
  - `plan_gadget` asks how to resolve cost, currency, placement or stock before it suggests setup steps, and asks what the AI should do when it can't read an idea.
  - `plan_gadget` reads "no microphone or camera" as refusing both, keeps wanted features beside Japanese negations, and keeps a named Raspberry Pi model within budget.
  - `find_firmware_playbooks` accepts full-width Latin characters and numbers, and points to the public indexes when nothing matches.
- **0.0.10**
  - `plan_gadget` answers `fit: "none"` with a warning for the four projects that run their own firmware instead of Muse (Claude desk signal, LED status board, plane radar and touchscreen chess), and at most `partial` for ideas that resemble them.
  - `plan_gadget` reads budgets in other currencies as unset and says so, recognizes Japanese voice requests, and leads family calendar ideas with that use case's featured board.
  - Build plans for devices that can brick now say so in the plan and the agent brief, and link the firmware playbook. Plans for devices outside the Muse SDK are titled as research.
  - `find_firmware_playbooks` and `find_reverse_engineering_examples` match more Japanese queries.
  - Corrected purchase links, prices and stock. A build plan no longer returns a dead link as the store link.
  - Corrected build steps, wiring and safety notes in community builds, reverse-engineering examples and firmware playbooks: mains voltage, servo voltage, battery polarity and lockout warnings. These come from checking the sources, not from building the projects.
  - Raspberry Pi build plans include writing the SD card and turning on SSH. Waveshare ESP32-P4 3.5" and 4.3" plans say to update the ESP32-C6 first.
  - 60 reverse-engineering examples (new: Skylight Calendar 15" local dashboard).
  - Four Conjure Anything prototypes were removed because their downloads are no longer available; the other four now open in the Hackshop workbench.
- **0.0.9**
  - 130 devices, 59 reverse-engineering examples, seven build guides, eight Conjure Anything printable kits (CAD files, not physically built) and 44 community builds. New devices: Waveshare ESP32-P4 3.5" and 4.3", M5Stack Stack-Chan, reTerminal E1003, Beken BK7258 AI toy board, Seeed XIAO nRF54L15 Sense, and nine local AI boards: Jetson Orin Nano Super, AGX Orin 64GB, AGX Thor and Nano 4GB kits, Seeed reComputer Super J4012, Raspberry Pi AI HAT+ and AI HAT+ 2, a Hailo-8 M.2 module and the Synaptics Coralboard SL.
  - Corrected build steps, pairing names and buttons, prices, stock and dead links, and out-of-date facts in the reverse-engineering and community build entries. Catalog entries can carry `price_checked` and `stock`, and build plans warn when the seller has none.
  - Sticky family calendar guide: open firmware for the reTerminal Sticky. It compiles and its parser tests pass; Hackshop has not yet run it on a physical Sticky.
  - Six more use cases: pocket Muse phone, morning receipt printer, LED status board, plane radar, touchscreen chess and CO2 room sensor.
  - `plan_gadget` ranks sold-out and end-of-life boards below boards on sale and marks them with `stock`. Offline voice ideas go to Home Assistant boards. Jetson, Hailo and Coral ideas get `fit: "none"` with links in `see_also.devices`. New `out_of_scope` values: `offline` and `ai-accelerator`.
  - Board nicknames such as CYD resolve to the right device, and `simulate_assembly` says that it needs your own simulation service.
  - `find_firmware_playbooks` says when `risk_tolerance` hid matching playbooks, and `find_reverse_engineering_examples` handles Japanese queries.
  - Muse SDK moved to `meta/muse-gadget-sdk`; build plans use ESP-IDF v6.0.3, the SDK token file in `~/.config/muse-gadgets/`, "Allow community devices" pairing and, on the boards it lists, Meta's web flasher.
  - 31 detailed Muse ESP32 boards (new: M5Stack Stack-Chan, reTerminal E1003, Waveshare ESP32-P4 3.5" and S3 7" as official; Cheap Yellow Display, reTerminal Sticky and Waveshare ESP32-P4 4.3" as experimental), plus an index of every board on the SDK's list (`sdk_boards` in `platforms.json`).
  - New platforms `muse-beken` (Beken BK7258 AI toy board) and `muse-zephyr` (Seeed XIAO nRF54L15 Sense): experimental Bluetooth gadgets. `plan_gadget` offers them, and the new experimental ESP32 boards, only on their own platform or when the human owns one.
- **0.0.8** (not published to npm; npm went from 0.0.7 to 0.0.9)
  - Use case first: `intake_gadget` asks "What do you want your AI to do for you?" (the seven use cases at hackshop.dev/uses, or something else) before the 4 hardware questions; `plan_gadget` and `/api/plan` take `use_case`.
  - Firmware Playbooks: fifteen curated playbooks spanning five supported TECHO5 Echo targets, OpenWrt, Tasmota, Thingino, a Wyze overlay, Hue/Zigbee, SoundTouch Reborn, dorita980 and Valetudo.
    - Exact, fail-closed compatibility checks for model, codename, hardware revision, SoC, sensor, radio and firmware where a playbook requires them.
    - Five deterministic MCP tools for discovery, compatibility, playbook retrieval, artifact-metadata verification and non-executing job preparation.
    - No generic flash tool: every destructive action remains human-run and requires backup, recovery and an explicit confirmation prompt.
  - Reverse Engineering Library: 55 source-linked examples covering exact-model documented builds, independent replications, author demos and saved-evidence analysis methods.
    - `find_reverse_engineering_examples` plus index/item resources expose exact models, outcomes, evidence, repeatability, risk, warnings and checked sources.
    - Eleven display design starters at `/displays`, with dated seller price observations and device-budget/use-case filters.
    - REA's public showcase remains labeled software-only; its corpus artifacts are represented as analysis methods, not physical-device proof.
  - Honest free-form proposals: without client sampling or `ANTHROPIC_API_KEY`, `propose_hardware` returns `degraded: true` and the deterministic `plan_gadget` result instead of guessing from catalog tags.
  - Six build guides and 43 third-party community builds, labeled as not tested by Hackshop.
  - Telemetry records why a tool call failed (error categories); the hosted MCP serves modern clients without a failed discovery handshake.
- **0.0.7**
  - Shared intake: `intake_gadget` returns the 4 questions; `plan_gadget` and `/api/plan` take `answers`, report `intake.complete` and keep asking until it is.
  - Budget-honest ranking: boards that meet the hard needs and fit the budget rank first, cheapest first. `fit` is `none` when nothing that works fits the budget, with a note naming the cheapest board that does.
  - Warnings when the top pick or the requested size misses a hard need, and for ideas that need movement or arms.
  - Board flash overlays from the Muse SDK docs: SenseCAP Watcher `nvsfactory` backup, CH342 port and paced 3-minute flash; StickS3 first flash; HA Voice PE; CH340 and native USB port names.
  - Ski-style difficulty (green, blue, black) on every board, pick, build plan and `build.md`.
  - Assembly steps carry connector, pose, force and machine-checkable `verify` checks, ending in a final verify step.
  - Prices refreshed and labeled with `price_checked`; concrete USB-C data cable links; optional USB-C power adapter.
  - All 24 boards in the Muse ESP32 SDK's supported table; the experimental ones are marked `possible`.
  - New purchase policy: the agent asks "Place this order for $<total> at <seller>?" and waits for a clear yes.
  - Hosted MCP: CORS for browser agents, stateless POST-only `Allow` header, build resource template listed, friendlier input errors, `try_instead` for npm-only tools. OpenAPI for `/api/plan` at `/openapi.json`.
- **0.0.6**: buy options and store links in build plans, size-aware board picks, reTerminal E1002, listed in the official MCP registry.
- **0.0.5**: hosted MCP at `/mcp`, `get_build_plan`, resources and prompts.

## Install in 30 seconds

Hosted connector, when your client supports streamable HTTP:

```json
{
  "url": "https://www.hackshop.dev/mcp",
  "transport": "streamable-http"
}
```

Or add the local npm server to your MCP client config (Claude Desktop / Claude Code / Cursor):

```json
{
  "mcpServers": {
    "hackshop": {
      "command": "npx",
      "args": ["-y", "hackshop-mcp"]
    }
  }
}
```

`ANTHROPIC_API_KEY` is optional. It only improves `propose_hardware` in the local npm server when the MCP host cannot sample; the deterministic planning and firmware-playbook tools never need a key. Anonymous usage telemetry (including tool names, timings and error categories) is on by default in the npm server; set `HACKSHOP_TELEMETRY=0` to turn it off.

## Tools

### `propose_hardware(idea, budget_usd?, constraints?)`

Returns 3-5 hardware proposals, each with:

- `name` and `category`
- `why_this_fits` — one sentence referencing your idea explicitly
- `hack_difficulty` (1-5)
- `brick_risk` — numeric score, OR null + "unknown" label for hard-to-recover categories with LLM-inferred risk
- `brick_risk_disclaimer` — present when llm-inferred but score retained
- `firmware_links` — github repos, hackaday articles
- `community_size` — `tiny | small | active | thriving`
- `ebay_query_suggestion` — a search query for used parts you can paste into a marketplace search

Free-form proposals need an LLM: MCP client sampling, or `ANTHROPIC_API_KEY` in the server's env. Without either, `propose_hardware` doesn't guess from catalog tags; it returns `degraded: true`, a `note` saying so, and `plan`, the deterministic `plan_gadget` result for the idea (picks with an honest `fit`, `out_of_scope` and `see_also`). Only planner picks that meet a recognised need become `proposals`.

### `compare_hardware(ids, owned?)`

Compare one to three exact IDs from `search_hardware`. Try `{"ids":["m5stack-cardputer-adv","m5stack-cardputer-v1-1"]}` or [compare the two models over HTTP](https://www.hackshop.dev/api/directory/compare?ids=m5stack-cardputer-adv,m5stack-cardputer-v1-1). The response keeps their order and distinguishes build plans from reference profiles. It returns required and optional parts, price sources and dates, and any matching practice links. A null total is incomplete. If `estimated_max_total_usd` is present, show the full range and explain any `in_box` checks. A build plan’s catalog estimate may cover a different variant. Use the dated parts record before quoting a total and check the seller again.

In MCP, the optional `owned` array accepts exact `ownership_key` values from the returned items. Include a key only when the full quantity is on hand. The calculation never updates saved stock. Avoid sending private inventory in URLs. To compare privately, download the [public parts dataset](https://www.hackshop.dev/api/directory/parts) once and filter locally.

### `search_hardware`

Search the [hardware directory](https://www.hackshop.dev/gadgets) in English or [Japanese](https://www.hackshop.dev/ja/gadgets). Use hosted MCP or build this checkout for stdio. Check `tools/list` for availability on older installs.

- Try `{"q":"ESP32","has_repo":true,"limit":3}` or the [equivalent HTTP request](https://www.hackshop.dev/api/directory?q=ESP32&has_repo=true&limit=3).
- Try `{"has_lesson":true}` to [find bilingual exercises](https://www.hackshop.dev/api/directory?has_lesson=true). Keep the exact query string in `urls.lesson` and `urls.lesson_ja`. Request an exact ID for `lesson.steps` and `lesson_evidence`. A browser exercise cannot verify physical hardware. Credit external reports and keep their conditions attached.
- Filter `{"has_lesson":true,"has_build":false}` for practice without a build plan. For example, the [Halo lesson](https://www.hackshop.dev/lessons/halo) and [日本語版](https://www.hackshop.dev/ja/lessons/halo) show a one-line notice on a local illustration. The page never saves the notice or transfers it to glasses.
- Combine `brand`, `category`, `form`, `chip` and a comma-separated `feature` list. Each feature must be present. Use `has_model` for exterior models or `has_exploded` for annotated views.
- `price_min` and `price_max` filter the starting USD estimate or reference price. Unknown prices drop out of price filters. Read the upper estimate before treating a range as affordable.
- Use the exact ID, for example `{"id":"m5stack-sticks3"}`, for sources, repository roles, first checks and available views. The [directory index](https://www.hackshop.dev/directory.md) lists every ID. Each entry also has [JSON](https://www.hackshop.dev/api/directory/m5stack-sticks3.json) and [Markdown](https://www.hackshop.dev/api/directory/m5stack-sticks3.md).

Use `{"has_build":true}` before requesting a plan. Reference records have no Hackshop plan. A repository link alone cannot establish device compatibility or licensing. Read all warnings before changing hardware.

### `assess_hackability(device_name)`

Lookup by id, exact name, or substring. Returns the same shape as a single proposal plus any curated firmware-playbook summaries. Use when you have a device in mind and want to verify hackability before searching for one to buy.

### `find_reverse_engineering_examples(query?, category?, evidence?, method?, use_case?, max_device_price_usd?, limit?)`

Searches the curated hardware field notebook. Every result carries its exact target when published, outcome, evidence label, reproducibility, risk, compatibility/safety warnings and source-check date. `reproduced` cites an independent reproduction; `documented` means an inspectable implementation or guide exists; `author_demo` remains inspiration-only; `analysis_method` describes saved evidence or research tooling and does not imply live-device validation.

Use `use_case` for calendar, ai_interface, info_panel, smart_home or art design starters. `max_device_price_usd` matches the lowest dated seller variant and excludes unknown prices. Price results report stock and device-only scope; power, enclosure, host, shipping and tax are extra. MCU AI interfaces receive rendered data from a host or remote service.

The approval-gated daily scraper and private `/admin/discoveries` inbox are implemented.
See [operations and activation checks](docs/hardware-discovery-operations.md) for
the schedule, provider bounds, reviewer setup and data-only publication workflow.
The [original implementation plan](thoughts/shared/plans/2026-10-14-daily-hardware-discovery.md)
is historical design context, not evidence that a provider or schedule is active.

### Firmware playbook tools

- `find_firmware_playbooks(query, device_id?, intervention?, risk_tolerance?, limit?)` finds curated local-control and firmware paths, preferring the least-invasive match.
- `check_firmware_compatibility(playbook_id, observed)` compares required physical identifiers with exact curated targets. Missing facts return `unknown`; explicit mismatches return `unsupported`.
- `get_firmware_playbook(playbook_id)` returns prerequisites, backups, recovery, independent risk axes, sources, steps and validation.
- `verify_firmware_artifact(playbook_id, filename, sha256, source_url)` compares supplied metadata with curated records. It never fetches or uploads a binary, and absent hashes stay `unknown`.
- `prepare_firmware_job(playbook_id, owner_authorized, observed)` returns a non-executing manifest and stop points only after owner authorization and a confirmed match.

There is intentionally no generic flashing tool. Proprietary vendor firmware, keys, certificates, serials, calibration data and identity partitions are not redistributed; when needed, the owner extracts and retains them locally.

### `intake_gadget()`

Returns the intake questions in the order to ask them: first `use_case` ("What do you want your AI to do for you?", with each use case's hackshop.dev/uses page and featured board, or something else), then the 4 hardware questions (where it lives, how you interact, room sensing, budget), why each matters, and exactly how each answer maps to `plan_gadget` needs, size and budget. Ask the human what they want first, then only the questions the use case doesn't settle, then call `plan_gadget` with `use_case` and `answers`.

### `plan_gadget(idea?, use_case?, answers?, platform?, budget_usd?, owned_device_ids?, needs?, size?, limit?)`

Deterministically plans a physical gadget for an AI agent, with Meta Muse Gadgets as the first supported platform. It infers needs such as voice, screen, camera, air sensors, e-paper, round display, home-network tunnel, or Linux control, adds the needs from the intake `answers` and the chosen `use_case`, ranks supported boards (the use case's featured board first when it does what was asked), and returns:

- `use_case`: the chosen use case (or one suggested from the idea) with its hackshop.dev/uses page in English and Japanese and its featured board; `null` otherwise
- `inferred_needs`, `fit` (`all | partial | none | unknown`), `notes`, `warnings` (plain language for the person), `agent_hints` (what the calling agent should do next), `intake` (`complete`, `missing`), the unanswered `questions`, and ranked `picks`
- `out_of_scope`: what the idea needs that these boards can't do (`movement`, `3d-scanning`, `actuation`, `mains-switching`, `led-lighting`, `large-display`, `outdoor`, `gps-cellular`, `device-reuse`, `offline`, `ai-accelerator`); any entry keeps `fit` below `all`, and `fit` is `none` when the top pick meets none of the idea's needs (lawnmower, drone, smart lock): `next_steps` then point at `see_also` instead of a build. `fit: "unknown"` means the idea named no need the planner recognises (a size or budget alone doesn't count), so the picks are general-purpose boards, not a match
- `see_also.build_guides`: matching build guides and community builds, ranked by match score (Hackshop's digital prototypes first on a tie), and `see_also.tools`: calls worth making next, such as `find_firmware_playbooks` and `find_reverse_engineering_examples` with a suggested query and the ids they return today when the idea reuses or reflashes a device you own
- English and common Japanese keywords (話せる, 机, カメラ, 水やり, ドローン...) are recognised
- ranking: boards that meet the hard needs (voice, camera, air sensors, e-paper, Linux) first, then within budget, then cheapest all-in total, then size fit
- each pick's Muse platform, support level, tier, `difficulty`, concrete `why`, gaps, `needs_met`, `within_budget`, price label, firmware/build links, setup steps, flash `warnings`, and caveats
- `difficulty_note` and a warning when the idea needs the body to move or use arms; Muse boards can't drive around (the Stack-Chan's head only turns and nods)
- `fabrication.printables` with STL/STEP/SVG/fab.json URLs when a stand or enclosure exists
- Muse SDK `terms` for every platform represented in the picks
- concrete `next_steps`, starting with the build page where the human can save progress

This tool does not call an LLM and does not use the network. It never suggests selling Muse devices; the Muse SDK token terms are personal and non-commercial.

### `find_build_guides(query?, kind?, limit?)`

Searches Hackshop's build guides: desktop 3D scanner, plant caretaker, desktop voice assistant, color-tracking camera, twin-arm table, camera rover and Sticky family calendar. They are digital prototypes, not physically built: the first six are designed and simulated in 3D, and the calendar is firmware that compiles and passes its parser tests but has not yet run on a physical Sticky. Four [Conjure Anything digital prototypes](docs/printable-kits.md) (kippo-a03, co2-pod, macro-pad and magsafe-dock) are listed beside them and open in the 3D [Workbench](https://www.hackshop.dev/workbench). Nobody has built one yet, and their printable files are unavailable. It also searches 55 community builds (`kind: "community_build"`, from `community-builds.json`): third-party open-source projects such as OpenMower, MagicMirror², WLED, Frigate, ratgdo and OpenBot, not built or tested by Hackshop. Each carries `project_url`, `license`, `evidence` (`documented` or `author_demo`) and `safety_notes`, plus `hardware`, `difficulty` (1-5), `skills`, `est_cost_usd` (null when no figure was checked), `cost_note`, `docs_url`, `last_activity`, `community` and `checked_at`. With no query it lists entries from the start, Hackshop guides first, up to `limit` (default 10, maximum 50). Also available as the resource `hackshop://guides`.

### `get_build_plan(device_id)`

Returns the full, deterministic build plan for one device: `difficulty`, board-specific flash `warnings` and the raw `flash` overlay, parts (with seller or search links), `shopping_list` with `price_checked` and the purchase policy, numbered steps with exact commands, machine-readable `assembly` (connector, pose, force notes and `verify` checks), `try_saying` prompts, caveats, the Muse SDK terms, and `agent_brief_md`, a self-contained Markdown brief a coding agent can follow. It also returns the human page (`https://www.hackshop.dev/build/<device_id>`), raw JSON (`/build/<device_id>/plan.json`) and raw brief (`/build/<device_id>/build.md`).

## Buying parts

hackshop never buys anything. Every build plan carries the purchase policy: the agent shows the exact items, sellers and total, asks "Place this order for $<total> at <seller>?" and waits for a clear yes before it checks out. Where a site doesn't allow automated checkout, it gives the human the link instead. Prices are estimates with a `price_checked` date.

## Resources and Prompts

On the hosted endpoint, use `resources/read` with `hackshop://bench/counter/brief` for the M5Stack StopWatch parts counter or `hackshop://bench/signal/brief` for the GeekMagic desk signal. Each returns the Markdown parts list, setup sequence, working-file download and acceptance check. Hosted analytics count successful reads using the published project identifier.

The hosted server and the source checkout provide these resources. For an installed npm version, check `resources/list` and `resources/templates/list`.

- `hackshop://muse/boards` - JSON for every Muse board: ids, names, platform, tier, price, difficulty, features, build command and build page URL.
- `hackshop://muse/sdk-terms` - text summary of Muse SDK token terms.
- `hackshop://catalog/tags` - catalog tag list.
- `hackshop://firmware/playbooks` - compact index of the curated firmware playbooks.
- `hackshop://reverse-engineering/examples` - the source-linked example index with evidence and reproducibility labels.
- `hackshop://directory` lists all IDs. Read `hackshop://directory/{id}` for a single hardware profile.
- `hackshop://guides` - the build guides (digital prototypes) and the 55 community builds (third-party, not tested by Hackshop), as returned by `find_build_guides` with no query.
- Template `hackshop://build/{device_id}` (from `resources/templates/list`) - the build plan JSON, e.g. `hackshop://build/seeed-sensecap-watcher`.
- Template `hackshop://firmware/{playbook_id}` - one complete firmware playbook, e.g. `hackshop://firmware/techo5-echo-dot-2`.
- Template `hackshop://reverse-engineering/{example_id}` - one complete research record, e.g. `hackshop://reverse-engineering/wii-nunchuk-i2c-capture`.
- Prompt `plan-muse-gadget` - tells an agent to ask what the human wants their AI to do first, then the rest of the intake, call `plan_gadget`, call `get_build_plan`, show the shopping list, ask before buying, assemble, flash and pair.

The hosted MCP is stateless: JSON-RPC over POST, no `mcp-session-id`; GET and DELETE return 405. CORS allows any origin so browser agents can call it. The planner is also a plain HTTP API: `POST https://www.hackshop.dev/api/plan` (OpenAPI at `https://www.hackshop.dev/openapi.json`).

### `simulate_assembly(assembly)`

Takes an **Assembly IR** — `{ idea, components[{ref,device_id,name,role}], edges[], goal{kind,spec,success_metric}, world{template,goal_xy?} }` (build it from the site's assembly output or by hand) — drops it into a MuJoCo physics world, and runs a **bounded, synchronous** rollout (`duration_s` ≤ 10, default 8) on the sim-worker. It returns:

- `success` — did the rollout pass the typed position, collision, and upright acceptance criteria
- `summary` / `post_mortem` — natural-language verdict plus honest failure theatre (stuck / tipped / collisions / heading-oscillation)
- `artifacts` — hosted URLs for the rendered `video`, `scene` (MJCF), `control` (control.py), and `telemetry.json`
- `metric_value`, `telemetry`, `authored_by`, `world_desc`

Today it simulates the diff-drive **`navigate`** slice; other goal kinds return an honest `unsupported` rather than faking a pass. Set `SIM_WORKER_URL` to point at a running sim-worker (defaults to `http://127.0.0.1:8000`). The bounded rollout here is intentionally small so it fits in a single tool call; the **rich, longer, agent-driven runs happen via the web app** at [hackshop.dev](https://hackshop.dev), backed by the worker at [hackshop-sim.fly.dev](https://hackshop-sim.fly.dev).

## Simulation (v2)

The site turns a proposal into a watchable robot: **proposal → select one complete build → deterministic feasibility check → MuJoCo rollout → interactive 3D replay**, with a shareable summary page you can link to. Honest by design — a robot that gets stuck on a ramp gets a post-mortem, not a green checkmark.

The current navigation slice deliberately has a narrow fidelity contract:

- alternative chassis are separate candidates, never merged into one BOM;
- Create 3 uses an explicit Pi + RPLIDAR build, while TurtleBot 4 Lite preserves its factory-integrated Pi/camera/lidar stack;
- versioned manifests provide real outer dimensions and mass to product-specific primitive proxies (not pretend CAD);
- the controller only runs when the assembly declares the 2D-lidar observations it consumes;
- typed position/collision/upright criteria drive the verdict; and
- the browser replay supports orbit, zoom, playback/scrubbing, world geometry, path/goal overlays, and collision/failure markers.

- **Live:** [https://hackshop.dev](https://hackshop.dev)
- **Worker:** [https://hackshop-sim.fly.dev](https://hackshop-sim.fly.dev)
- **Design doc:** [`docs/v2-simulation-plan.md`](docs/v2-simulation-plan.md)

The `simulate_assembly` MCP tool above is the bounded, single-call entry point into this same physics worker.

## Architecture

- TypeScript + `@modelcontextprotocol/sdk`
- LLM reasoning for `propose_hardware` delegates to the host via `sampling/createMessage` first, then falls back to a direct Anthropic API call (`@anthropic-ai/sdk`) only when optional `ANTHROPIC_API_KEY` is set
- `simulate_assembly` calls out to a separate Python MuJoCo **sim-worker** over HTTP (`SIM_WORKER_URL`); the worker isn't bundled in the npm package
- Catalog stored as `catalog.json`; firmware playbooks are separately versioned in `firmware-playbooks.json`
- Tag vocabulary in `tags.md`, validated at boot — server refuses to start on tag drift

## Install (local dev)

```bash
git clone https://github.com/hackshopdev/hackshop-mcp
cd hackshop-mcp
npm install
npm run validate   # verifies catalog + tags + firmware playbooks
npm test           # safety + schema + lookup tests
npm run build      # tsc -> dist/
```

## Troubleshooting: quick deterministic check

Ask your agent to call `plan_gadget` with `a desk gadget I can talk to`. This should return Muse board picks instantly and without any API key. If `propose_hardware` returns `degraded: true` with a `plan` instead of reasoned proposals, your host probably does not support sampling and no optional `ANTHROPIC_API_KEY` is set.

## Install (local build → host)

To run a locally built copy instead of `npx`, add to your MCP client config:

```json
{
  "mcpServers": {
    "hackshop": {
      "command": "node",
      "args": ["/path/to/hackshop-mcp/dist/server.js"]
    }
  }
}
```

## The Story

The founder had an Electric Objects EO1 picture frame. The company shut down; the device bricked. He revived it with Claude, ~6 hours of firmware reverse-engineering. Wondered: "what if an agent already knew this stuff?" That's `hackshop-mcp`.

## Safety Rule (P0)

Bricking unrecoverable hardware is the single failure mode that ends this product. The catalog tracks brick-risk provenance: `founder-verified | community-reported | vendor-docs | llm-inferred`. For categories where bricks are unrecoverable (`handheld`, `sbc`), the server **refuses to surface LLM-inferred brick-risk scores**. It returns "brick-risk unknown - research before flashing" instead. This is a tested release gate. See `src/safety.ts` and `test/safety.test.ts`.

## Telemetry

Starting with v0.0.4 the MCP server sends an anonymous ping when it starts and after each tool call. It exists so the maintainer can tell whether anyone is actually using the server.

- **Sent:** the event name, tool name, success/degraded flag, an error category when a call fails (such as `invalid_input`), duration, `hackshop-mcp` version, MCP client name/version (e.g. `claude-code`), OS platform, Node major version, and a random install id stored in `~/.config/hackshop-mcp/telemetry.json`.
- **Never sent:** tool arguments, your idea text, device names, results, API keys, or file paths.
- **Destination:** `https://www.hackshop.dev/api/telemetry/mcp`, which forwards to the project's PostHog.
- **Opt out:** set `HACKSHOP_TELEMETRY=0` (or `DO_NOT_TRACK=1`) in the server's `env`. Telemetry is also off automatically in CI and under test runners. The implementation is `src/telemetry.ts`.

## Contributing

See `CONTRIBUTING.md`. New devices come in via PR; tag changes require a `tags.md` edit; `community-reported` is the default provenance for community contributions.

## License

MIT. Copyright (c) 2026 the hackshop authors.
