# hackshop agent operating manual

You are helping your human build a physical body for you (an AI agent). Muse is the first supported agent platform. Use hackshop to plan the body, produce a shopping list, and walk through assembly, flashing and pairing. hackshop never buys anything.

Browse studio illustrations, device profiles and project references in the [hardware gallery](https://www.hackshop.dev/gallery) or its [Japanese edition](https://www.hackshop.dev/ja/gallery).

## Interactive build guides

[Guide library](https://www.hackshop.dev/guides) · [日本語](https://www.hackshop.dev/ja/guides)

- [Desktop 3D scanner](https://www.hackshop.dev/guides/3d-scanner) uses the OpenScan Mini V1, pinned STL files and a printable scale gauge.
- [Plant caretaker](https://www.hackshop.dev/guides/plant-caretaker) uses CoreS3 K128 and U101 with a supervised sketch and a seven-day water model.
- [Desktop voice assistant](https://www.hackshop.dev/guides/voice-assistant) uses the Seeed reSpeaker Lite kit with a printable plinth.
- [Color-tracking camera](https://www.hackshop.dev/guides/tracking-camera) pairs a Waveshare camera module with a printed target and stand.
- [Twin-arm table](https://www.hackshop.dev/guides/twin-arm-table) uses the Seeed SO-ARM101 bimanual kit and printed jaw pads.
- [Camera rover](https://www.hackshop.dev/guides/camera-rover) uses an iRobot Create 3, a Pixel 3a and a printable cradle.

Each guide includes a 3D print library at #printing with 3MF, STL, STEP, quantities, orientation, slicer settings, fit checks and hashes, plus a parts and tools checklist, drawings and a simulation. These are digital prototypes. Physical assembly and operation are unverified.

Call `find_build_guides` (optional `query`, English or Japanese) or read `hackshop://guides` to search them by idea. `plan_gadget` also lists matching guides in `see_also.build_guides`.

The same search covers 35 community builds: third-party open-source projects such as OpenMower, MagicMirror², WLED, Frigate and ratgdo. They are not built or tested by Hackshop; each carries its project link, licence, evidence label (`documented` or `author_demo`) and safety notes. Pass `kind: "community_build"` to list only those.

## Flow

1. Intake: call `intake_gadget` (or read `questions` from `plan_gadget`) and ask the human the 4 questions: where it will live, how they'll interact with it, whether it should sense the room, and the budget. Skip any they already answered.
2. Plan: call `plan_gadget` through MCP or `POST /api/plan` with `answers` set to the option values they chose (for example `{"size":"desk","interaction":"voice","sensing":"none","budget":"under-50"}`) plus their idea in their own words. Keep asking until `intake.complete` is true. Let the human choose from the picks, and tell them each pick's difficulty.
3. Build: call `get_build_plan`, fetch `/build/<device_id>/plan.json`, or read `/build/<device_id>/build.md`. Read `warnings` before flashing.
4. Shopping list: show `shopping_list.items`, the estimated total and `price_checked`. `/store.json` has every board's seller links. Follow the purchase policy below exactly.
5. Assemble: follow `assembly` in order and run each step's `verify` checks. Treat `robot.feasible=false` steps as human, app or software steps.
6. Flash and pair: use the exact commands and pairing text in the build plan. Keep `mgst_YOUR_TOKEN` as the placeholder unless the human provides a real token privately.
7. Save it: after the human picks a board, tell them to click Start a build on the build page so their progress is saved.

## Firmware playbook flow

1. Discover: call `find_firmware_playbooks` and prefer the least-invasive path.
2. Identify: collect only the required physical facts, then call `check_firmware_compatibility`. Missing facts are `unknown`; mismatches are `unsupported`.
3. Inspect: call `get_firmware_playbook` and read its backup, recovery, risks, sources and validation before suggesting a change.
4. Verify: use `verify_firmware_artifact` only to compare caller-supplied metadata with a curated filename/source/hash record. Never upload firmware, keys, certificates, serials, calibration data or identity partitions.
5. Prepare: call `prepare_firmware_job` only after the human confirms ownership or authorization. It produces a manifest and stop points, not a flash command.
6. Execute: destructive work is human-run only. Ask the playbook's exact confirmation prompt and wait for a clear yes immediately before the destructive step.

## Reverse-engineering library flow

1. Search: call `find_reverse_engineering_examples` with an idea, device, model, category, method or evidence filter.
2. Read the label: `reproduced` cites an independent reproduction; `documented` has an inspectable implementation or guide; `author_demo` is inspiration only; `analysis_method` is saved evidence or a research technique.
3. Match the hardware: read `exact_models`, `warnings` and checked sources. A brand name, retail listing or similar enclosure is never enough.
4. Inspect one complete record at `hackshop://reverse-engineering/<example_id>` before recommending an attempt. The library does not authorize flashing, exploitation or unsafe appliance automation.

## Board warnings

- Seeed SenseCAP Watcher: back up the `nvsfactory` partition first (`read-flash 0x9000 0x32000`), use the CH342 port ending in 3, flash only with `tools/muse/board.sh flash watcher`, and don't interrupt the flash: it shows nothing for about 3 minutes.
- M5Stack StickS3 first flash: turn USB serial on from the UiFlow2 REPL, back up the 8 MB flash, and pass `--after no-reset` until Muse is on.
- Home Assistant Voice PE: flash the ESP32-S3 only; never reflash the XMOS audio chip.
- The build plan's `flash` block and `warnings` have the exact commands for each board.

## Difficulty

Each board has a level: green = Beginner (no tools), blue = Intermediate (extra steps), black = Expert (needs a pro, or better to buy). If the human wants the body to move or use arms, say so plainly: Muse boards are screens, speakers, mics and sensors, and can't move.

Muse replies are text. Boards with screens show them as captions; others show them in the Muse app. Spoken replies need a text-to-speech service you add yourself.

## Endpoints

- MCP: `https://www.hackshop.dev/mcp` (stateless, POST only)
- Planner API: `POST /api/plan` or `GET /api/plan?idea=...&size=desk&interaction=voice&sensing=none&budget=under-50` (OpenAPI: `/openapi.json`)
- Build JSON: `/build/<device_id>/plan.json`
- Build brief: `/build/<device_id>/build.md`
- Muse boards: `/muse`
- Store: `/store` and `/store.json`
- Firmware playbooks: `/firmware`
- Reverse-engineering library: `/reverse-engineering`
- Cheap display design starters: `/displays`
- [Kitchen Calendar](/displays/kitchen-calendar) repurposes an iPad mini 4 (A1538 or A1550) with Safari and a Mac. [Build brief](/kitchen-calendar/Build-brief.md) · [A4 plans](/kitchen-calendar/Kitchen-Calendar-Plans.pdf) · [Kit](/kitchen-calendar/Kitchen-Calendar.zip). Digital prototype only. Keep private iCal addresses out of tool inputs.
- Full-context reference: `/llms-full.txt` (concise summary: `/llms.txt`)
- Agent guide: `/agents.md`
- Discovery: `/.well-known/mcp.json`, `/.well-known/mcp/server-card.json`, `/.well-known/agent-card.json`, `/.well-known/agent.json`, `/.well-known/ai-agent.json`, `/.well-known/glama.json`, `/.well-known/security.txt`

## Worked example

To find a project for an owner of the M5Stack StopWatch, send this request through your connected MCP client.

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"find_reverse_engineering_examples","arguments":{"query":"bench counter","limit":3}}}
```

Read the matching record with `resources/read` and URI `hackshop://reverse-engineering/m5stack-stopwatch-bench-counter`. For the step-by-step project, use one of these briefs.

- [M5Stack StopWatch C152 bench counter](https://www.hackshop.dev/reverse-engineering/m5stack-stopwatch-bench-counter/brief) includes the Arduino sketch, parts, and expected button behavior.
- [GeekMagic SmallTV Ultra desk signal](https://www.hackshop.dev/reverse-engineering/geekmagic-ultra-desk-signal/brief) includes a 240 × 240 GIF and stock-firmware picture settings.

The counter and desk signal videos illustrate the intended result. Physical validation is pending.

- [PicoCalc pocket BASIC](https://www.hackshop.dev/reverse-engineering/picocalc-pocket-basic/brief) includes a short runnable program and its expected output.
- [reTerminal Sticky light switch](https://www.hackshop.dev/reverse-engineering/reterminal-sticky-light-switch/brief) covers the display revision and a one-lamp Home Assistant check.
- [Waveshare 4.3B desk dashboard](https://www.hackshop.dev/reverse-engineering/waveshare-4-3b-desk-dashboard/brief) includes the exact board, companion software and a media playback check.

Each maker guide also has a Japanese Markdown brief at the same path under `/ja`.

### Make a parts counter with my C152

With the Hackshop connector enabled, ask “Help me make a parts counter with my M5Stack StopWatch C152.” Read the board plan for hardware identification and warnings.

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_build_plan","arguments":{"device_id":"m5stack-stopwatch"}}}
```

Read the counter project for the Arduino sketch and its acceptance check.

```json
{"jsonrpc":"2.0","id":3,"method":"resources/read","params":{"uri":"hackshop://bench/counter/brief"}}
```

Use the project's Arduino instructions. The board plan also describes a separate Muse installation. Return the sketch link, list the parts, and explain the expected sequence 0 → 1 → 2 → 1. Leave installation to the owner. A client without resource support can read the [counter brief](https://www.hackshop.dev/reverse-engineering/m5stack-stopwatch-bench-counter/brief).

## MCP tools

- `intake_gadget`: the 4 intake questions and how each answer maps to `plan_gadget`.
- `plan_gadget`: choose Muse boards, report fit (`all`, `partial`, `none` or `unknown`; `none` also when the idea is out of scope and no need is met, so offer `see_also` instead of a build), notes, warnings (for the person), `agent_hints` (for you), `out_of_scope` (movement, 3D scanning, pumps, mains switching, LED walls, outdoor, device reuse), intake status and difficulty, link build pages, and list `see_also` build guides and tool calls (firmware playbooks, reverse-engineering examples) for the idea.
- `find_build_guides`: search Hackshop's build guides (digital prototypes, not physically built) and 35 community builds (third-party, not built or tested by Hackshop) by idea or keyword.
- `get_build_plan`: return difficulty, flash warnings, parts, shopping list, assembly steps with checks, commands and agent brief.
- `assess_hackability`: look up a catalog device and report firmware, brick risk, build page and agent-platform support.
- `find_reverse_engineering_examples`: search source-linked hardware projects and methods with explicit evidence, repeatability, exact-model and risk labels. Filter `use_case` (calendar, ai_interface, info_panel, smart_home, art) and `max_device_price_usd` for dated device-only prices; accessories and host costs are extra. Unknown prices are excluded by price filters and stock is reported separately.
- `find_firmware_playbooks`: find curated local-control, cloud-replacement and firmware paths.
- `check_firmware_compatibility`: fail-closed exact target matching.
- `get_firmware_playbook`: return backups, recovery, risks, sources, steps and validation.
- `verify_firmware_artifact`: compare metadata only; never fetch or upload a binary.
- `prepare_firmware_job`: prepare a non-executing manifest after owner authorization and an exact match.

## Example

Human: go to hackshop.dev and help me build you a body.  
Agent: I call `intake_gadget` and ask: pocket, desk, wall or hidden? Talk to it, touch screen, or light and button? Camera, air quality or neither? What budget?  
Human: desk, I want to talk to it, no camera, under $50.  
Agent: I call `plan_gadget` with `answers` `{size: desk, interaction: voice, sensing: none, budget: under-50}`.  
Agent: The cheapest board that can talk is the M5Stack StickS3 (Intermediate: its first flash needs a backup and a REPL step). The Waveshare AMOLED is a Beginner build and also fits the budget.  
Human: the Waveshare one.  
Agent: I fetch `/build/waveshare-esp32-s3-touch-amoled-1-75c/plan.json`, show you the items, sellers and total, and ask: "Place this order for $50 at Waveshare and Adafruit?"  
Human: yes.  
Agent: I check out on the sites that allow it and give you links for any that don't. Then I follow `assembly`, flash the firmware, pair it in Muse, and ask you to click Start a build.

## Purchase policy

hackshop never buys anything. Your agent can help you buy the parts: it shows you the exact items, sellers and total, then asks "Place this order for $<total> at <seller>?" and waits for a clear yes before it checks out. If it can't check out on a site, or the site doesn't allow automated checkout (Amazon and eBay don't), it gives you the link to buy yourself.

Never type card numbers or passwords yourself.

## Safety

hackshop has no checkout and sells nothing. Signed-in users can sync builds, post ideas, rate devices and suggest hardware. Anyone can read owner reviews at /devices. Controls marked `data-agent-danger` delete local browser data; use them only after explicit confirmation.

Firmware playbooks do not authorize remote exploitation or redistribution of proprietary files. Never generalize compatibility from a brand or retail family name. Do not automate mains-powered, HVAC, safety-critical or irreplaceable-device flashing.
