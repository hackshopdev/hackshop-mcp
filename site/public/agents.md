# hackshop agent operating manual

Use Hackshop to compare boards, robots and wearables in English or Japanese. For a person building a physical body for an AI agent, Muse is the first supported agent platform. Plan the body, produce a shopping list, and walk through assembly, flashing and pairing. hackshop never buys anything.

Browse studio illustrations, device profiles and project references in the [hardware gallery](https://www.hackshop.dev/gallery) or its [Japanese edition](https://www.hackshop.dev/ja/gallery). The [gadget wall](https://www.hackshop.dev/gadgets) shows every device on one page, with filters such as e-paper, speaker or calendar.

## Find a device

[Search the directory](https://www.hackshop.dev/api/directory?q=ESP32&has_repo=true&limit=3) or use MCP `search_hardware` with `{"q":"ESP32","has_repo":true,"limit":3}`. Search English or Japanese with `q`. Combine features with commas. Filter for a Hackshop plan with `has_build`, an exterior model with `has_model` or an annotated view with `has_exploded`. The [directory index](https://www.hackshop.dev/directory.md) lists every ID and the available filters. For offline use, [download the full bilingual JSON dataset](https://www.hackshop.dev/directory.json) and preserve any model credits.

[Practice in English](https://www.hackshop.dev/lessons) or [日本語で練習する](https://www.hackshop.dev/ja/lessons). Use `search_hardware` with `{"has_lesson":true}` or [find devices with lessons](https://www.hackshop.dev/api/directory?has_lesson=true). Keep the full `urls.lesson` or `urls.lesson_ja` link including the Pi model. Look up the exact `id` for `lesson.steps` and `lesson_evidence`. The browser exercises simulate Pi ports, Cardputer ADV typing, Stack-Chan movement, the StopWatch counter and a one-line Halo notice. A simulation cannot verify hardware. Credit external demonstrations and reports separately and preserve the test conditions.

Check `has_build` separately. Try `{"has_lesson":true,"has_build":false}` for [practice on reference devices](https://www.hackshop.dev/api/directory?has_lesson=true&has_build=false). The [Halo lesson](https://www.hackshop.dev/lessons/halo) and [日本語版](https://www.hackshop.dev/ja/lessons/halo) preview a notice locally. No text is saved or sent to glasses. Use the [microdisplay illustration](https://www.hackshop.dev/models/brilliant-labs-halo#drawing=microdisplay) as the next step. Do not request a Halo build plan or suggest Muse setup or flashing.

[Compare Cardputer revisions](https://www.hackshop.dev/api/directory/compare?ids=m5stack-cardputer-adv,m5stack-cardputer-v1-1) or call `compare_hardware` with `{"ids":["m5stack-cardputer-adv","m5stack-cardputer-v1-1"]}`. Use one to three exact directory IDs. Keep personal inventory out of URLs. For a private selection, filter the [full parts dataset](https://www.hackshop.dev/api/directory/parts) locally. A null total is incomplete. If `estimated_max_total_usd` is present, show the full range and explain any `in_box` checks. Show the known subtotal and missing prices separately. A catalog estimate may use a different variant. Check the dated parts record before quoting a total. Recheck model, quantity, availability, date, shipping and taxes.

To preview the shape of a device, [find rotations](https://www.hackshop.dev/api/directory?has_rotation=true) or call `search_hardware` with `{"has_rotation":true}`. Then request the exact `id` for `urls.rotation`. Each silent MP4 is a render. Use the source links to verify physical details.

On an exact lookup with `has_exploded=true`, `diagram.parts` pairs each part number with English and Japanese explanations and highlighted drawing links. `diagram.dimensions_mm` flags estimates. Part numbers are labels, never a disassembly order.

For a single device pass its exact `id` to `search_hardware`, read `hackshop://directory/{id}` or follow its [JSON](https://www.hackshop.dev/api/directory/m5stack-sticks3.json) or [Markdown](https://www.hackshop.dev/api/directory/m5stack-sticks3.md) link. Share the English or [Japanese](https://www.hackshop.dev/ja/gadgets) profile and cite original sources. A repository does not establish license terms or compatibility. Entries marked `reference` have no Hackshop plan. Only request `get_build_plan` for a build entry. Read all warnings before making changes.

Check `model_check` when present. Match the entire label, including any suffix, before sharing `first_step` or a demo. For a match, give `current.profile` or `current.profile_ja` in the reader’s language. If it matches `other.marking`, follow `other.profile` or `other.profile_ja` and read the matching record. Ask if the model is unclear.

Start with `first_step`. Where `first_example` is available, read its `note` if present. Use `page_url` for English or `page_url_ja` for Japanese, including its fragment so the reader lands on the matching activity. For example, the [StopWatch](https://www.hackshop.dev/api/directory/m5stack-stopwatch.json) points to a [weekday display](https://www.hackshop.dev/ja/use-cases/muse-assistant#reply-pocket). Let the reader start any audio or printing. A preview cannot verify hardware or complete a checklist.

## From idea to parts

Use `plan_gadget` with the person's idea, budget in USD and known hardware. When `requested_board.selected` is false, compare the original board with the first pick and confirm any switch with the person. If `next_call` is present, it is ready to use as the `params` of an MCP `tools/call` request. It reads a plan only. Check `fit`, remaining questions, stock, gaps and warnings with the person. For a different selection pass the exact `picks[].device_id` to `get_build_plan`. Never treat a plan as permission to buy, flash or publish.

For an exact budget, the MCP `plan-muse-gadget` prompt takes a string such as `{"budget_usd":"47.50"}`. The `plan_gadget` tool and `POST /api/plan` take a number such as `{"budget_usd":47.5}`.

For a Japanese reader, link to `picks[].build_page_url_ja` or the relevant guide. Share only public links. Keep project notes and tokens private.

- [ラズパイでMuseを使う](https://www.hackshop.dev/ja/resources/muse-on-a-raspberry-pi) covers Linux hosts. For a round display, compare the [DIY AI charm](https://www.hackshop.dev/ja/uses/ai-charm) and [StopWatch](https://www.hackshop.dev/ja/muse/stopwatch).
- Check [board support](https://www.hackshop.dev/tools/does-my-board-run-muse) and [find the USB port](https://www.hackshop.dev/tools/esp32-port-finder) before recommending a firmware change.
- A human can [check a Markdown kit locally](https://www.hackshop.dev/kits/new) by selecting a file or pasting text. Selecting a file does not submit it.

## Compare ways to reach the same goal

Open [Use cases](https://www.hackshop.dev/use-cases) or [目的から探す](https://www.hackshop.dev/ja/use-cases) when the reader has a job in mind. Ask what they own, pick one route and try the first check with sample data.

- [Display a family calendar](https://www.hackshop.dev/use-cases/calendar-displays/guide.md) · [家族のカレンダー](https://www.hackshop.dev/ja/use-cases/calendar-displays/guide.md)
- [Print a morning agenda](https://www.hackshop.dev/use-cases/print-your-calendar/guide.md) · [予定表を印刷](https://www.hackshop.dev/ja/use-cases/print-your-calendar/guide.md)
- [Reuse an Echo](https://www.hackshop.dev/use-cases/reuse-an-echo/guide.md) · [古いEchoを再利用](https://www.hackshop.dev/ja/use-cases/reuse-an-echo/guide.md)
- [Choose a Muse device](https://www.hackshop.dev/use-cases/muse-assistant/guide.md) · [Muse対応機器](https://www.hackshop.dev/ja/use-cases/muse-assistant/guide.md)

Try a change on the [display](https://www.hackshop.dev/use-cases/calendar-displays#sample) or [カレンダーの見本](https://www.hackshop.dev/ja/use-cases/calendar-displays#sample). These events are fictional. No calendar connection is needed.

The [Muse reply examples](https://www.hackshop.dev/use-cases/muse-assistant#reply-desk) and [日本語の返事の見本](https://www.hackshop.dev/ja/use-cases/muse-assistant#reply-charm) use scripted text in the browser. They demonstrate five project ideas. Start at the [デスク用の作例](https://www.hackshop.dev/ja/use-cases/muse-assistant#reply-desk) for a desk setup in Japanese. Ask before saving a checklist and confirm the actual hardware separately.

Let the person turn the volume down and press play for the optional [speaker test](https://www.hackshop.dev/use-cases/reuse-an-echo#speaker-test) or [スピーカーのテスト](https://www.hackshop.dev/ja/use-cases/reuse-an-echo#speaker-test). Only they can confirm where they heard the sound. Playback ending does not verify the device.

Each Markdown guide includes the human page, exact model notes, limitations and next steps. The [print sample](https://www.hackshop.dev/use-cases/print-your-calendar#sample) and [印刷の見本](https://www.hackshop.dev/ja/use-cases/print-your-calendar#sample) use fictional events. Keep private calendar URLs, names and schedules out of prompts. Get explicit permission for printing and follow the purchase policy for orders. Leave destructive firmware writes to the person.

Use `find_build_guides` with a short task such as “print a morning calendar” or “Museに対応する機器はどれ？”. The optional `comparisons` field links to both language editions and their Markdown. Share the full `sample_url` or `sample_url_ja` for a hands-on example, keeping the fragment. These suggestions are separate from the matched builds.

On a supported guide, open `studio_url` or `studio_url_ja` to try assembly in [Studio](https://www.hackshop.dev/studio) or [3D工作室](https://www.hackshop.dev/ja/studio). A simulation pass and a checked step are separate from a physical test.

## Hardware field guides

The ten field guides cover used devices, FCC labels, home automation, firmware choices, recovery and reuse. Follow the article URL with `/guide.md` for the corresponding English or Japanese text. Choose the buyer checklist or software task before considering new parts. [Compare used hardware](https://www.hackshop.dev/resources/used-hardware-hackability-checklist/guide.md) · [中古機器のチェックリスト](https://www.hackshop.dev/ja/resources/used-hardware-hackability-checklist/guide.md).

- [20 ways to reuse an Android phone](https://www.hackshop.dev/resources/twenty-useful-second-lives-for-an-old-android-phone/guide.md) · [日本語](https://www.hackshop.dev/ja/resources/twenty-useful-second-lives-for-an-old-android-phone/guide.md)
- [Local Raspberry Pi 5 dashboard](https://www.hackshop.dev/resources/raspberry-pi-5-beginner-project-a-local-first-home-dashboard/guide.md) · [日本語](https://www.hackshop.dev/ja/resources/raspberry-pi-5-beginner-project-a-local-first-home-dashboard/guide.md)

For the [desk sign](https://www.hackshop.dev/resources/twenty-useful-second-lives-for-an-old-android-phone#room-sign) or [部屋の空き表示](https://www.hackshop.dev/ja/resources/raspberry-pi-5-beginner-project-a-local-first-home-dashboard#room-sign), start with the ten-second test. It changes the label on this one screen, without connecting any accounts or sensors. File downloads do not confirm a working physical display.

## Interactive build guides

Link to `#checklist` for supplies or `#step-1` through `#step-10` for a specific instruction on the English or Japanese guide. For example, [open the first voice assistant check](https://www.hackshop.dev/guides/voice-assistant#step-1) or [日本語で工程1を開く](https://www.hackshop.dev/ja/guides/voice-assistant#step-1). When storage is available, the guide and its Studio project share checks in the same browser, across both languages. Keep checks for work the person explicitly confirms. Reading a step, completing a simulation or downloading a file does not verify a physical build.

[Guide library](https://www.hackshop.dev/guides) · [日本語](https://www.hackshop.dev/ja/guides)

- [Desktop 3D scanner](https://www.hackshop.dev/guides/3d-scanner) uses the OpenScan Mini V1, pinned STL files and a printable scale gauge.
- [Plant caretaker](https://www.hackshop.dev/guides/plant-caretaker) uses CoreS3 K128 and U101 with a supervised sketch and a seven-day water model.
- [Desktop voice assistant](https://www.hackshop.dev/guides/voice-assistant) uses the Seeed reSpeaker Lite kit with a printable plinth.
- [Color-tracking camera](https://www.hackshop.dev/guides/tracking-camera) pairs a Waveshare camera module with a printed target and stand.
- [Twin-arm table](https://www.hackshop.dev/guides/twin-arm-table) uses the Seeed SO-ARM101 bimanual kit and printed jaw pads.
- [Camera rover](https://www.hackshop.dev/guides/camera-rover) uses an iRobot Create 3, a Pixel 3a and a printable cradle.

Each guide includes a 3D print library at #printing with 3MF, STL, STEP, quantities, orientation, slicer settings, fit checks and hashes, plus a parts and tools checklist, drawings and a simulation. These are digital prototypes. Physical assembly and operation are unverified.

Call `find_build_guides` (optional `query`, English or Japanese) or read `hackshop://guides` to search them by idea. `plan_gadget` also lists matching guides in `see_also.build_guides`.

Four digital prototype entries link directly to local Workbench previews (kippo-a03, co2-pod, macro-pad and magsafe-dock); their former printable CAD, STL and PDF files are unavailable. Use the Hackshop guide index for projects with downloads.

Five kits open in a live 3D workbench at https://www.hackshop.dev/workbench (`/workbench/kippo-a03`, `voice-assistant`, `co2-pod`, `macro-pad`, `magsafe-dock`). Send the human there to see the parts come apart, follow each wire from pin to pin with its voltage, and price the parts and the print. They are digital prototypes, not physically built. Pin positions and cable routes are approximate, so check labels on the real board.

The same search covers 55 community builds: third-party open-source projects such as OpenMower, MagicMirror², WLED, Frigate and ratgdo. They are not built or tested by Hackshop; each carries its project link, licence, evidence label (`documented` or `author_demo`) and safety notes. Pass `kind: "community_build"` to list only those.

## Use cases

Plan from the use case, not the hardware: the first intake question is "What do you want your AI to do for you?", and its options are these use cases plus "something else". When the human starts from an outcome ("something on my fridge", "a light when you need me"), send them to the matching page under https://www.hackshop.dev/uses (Japanese: /ja/uses): `fridge-calendar`, `desk-buddy`, `ai-charm`, `muse-stopwatch`, `claude-lamp`, `push-to-talk-remote`, `old-echo-muse-speaker`, `pocket-muse-phone`, `morning-printer`, `agent-status-board`, `plane-radar`, `touchscreen-chess`, `room-air-sensor`. Each names the board, links its build page and credits community builds by their makers; those builds are not Hackshop's. The `old-echo-muse-speaker` page follows the firmware playbook flow below: confirm the exact model and leave every destructive step to the human. /body lists what each part (camera, microphone, speaker, screen) lets an agent do.

## Kits

The [plant watering light](https://www.hackshop.dev/kits/plant-thirst-light) has a [Japanese guide with wiring and build checks](https://www.hackshop.dev/ja/kits/plant-thirst-light#kit-steps). Both use the same [English kit.md](https://www.hackshop.dev/kits/plant-thirst-light/kit.md). Keep Wi-Fi credentials and network settings local.

https://www.hackshop.dev/kits lists community kits: one kit.md each (format: https://www.hackshop.dev/kits/format.md) with parts, accounts, connections and numbered steps that end in a check. Fetch https://www.hackshop.dev/kits/<slug>/kit.md to help a human build one. To turn the human's own project into a kit, follow /kits/format.md exactly, leave out secrets, IP and street addresses, emails and people's names, and tell them to paste the result at https://www.hackshop.dev/kits/new; kits are reviewed before they go live. The page also shows an anonymous feed of recent hosted-MCP plans (board and intake choices only).

## Flow

1. Goal: ask "What do you want your AI to do for you?" and where they'd use it, before any hardware question. Call `intake_gadget` (or read `questions` from `plan_gadget`); its first question, `use_case`, offers the thirteen use cases above as examples, or the human describes something else in their own words. When one fits, link its page (`use_cases[].page_url`, or `page_url_ja` in Japanese) and name its featured board.
2. Intake: ask only the hardware questions the use case doesn't settle (each use-case option lists the `answers` it implies): where it will live, how they'll interact with it, whether it should sense the room, and the budget. Skip any they already answered.
3. Plan: call `plan_gadget` through MCP or `POST /api/plan` with `use_case` (for example `"desk-buddy"`), `answers` set to the option values they chose (for example `{"sensing":"none","budget":"under-100"}`) and their idea in their own words. The response's `use_case` has the page and featured board; the featured board ranks first when it does what was asked. Hardware answers alone (`{"size":"desk","interaction":"voice","sensing":"none","budget":"under-50"}`) still work. Keep asking until `intake.complete` is true. Let the human choose from the picks, and tell them each pick's difficulty.
4. Build: call `get_build_plan`, fetch `/build/<device_id>/plan.json`, or read `/build/<device_id>/build.md`. Read `warnings` before flashing.
5. Shopping list: show `shopping_list.items`, the estimated total and `price_checked`. `/store.json` has every board's seller links. Follow the purchase policy below exactly.
6. Purchase approval covers that order only. Ask separately for setup permission before installation, firmware changes or pairing. Follow the approved plan’s `assembly` steps in order and run each step’s `verify` checks. Treat `robot.feasible=false` steps as human, app or software steps.
7. For Linux, use the plan’s installation steps on a compatible OS. For firmware changes, review `warnings`, `flash`, backup and recovery first. Leave destructive steps to the human. Pair only if the plan calls for it. Keep real SDK tokens local and out of chat and tool inputs. Use `mgst_YOUR_TOKEN` as the placeholder.
8. Once the human chooses a device, point them to its build page. They can save a checklist with “Start this build” or “製作記録を作成する” in Japanese.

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

Each board has a level: green = Beginner (no tools), blue = Intermediate (extra steps), black = Expert (needs a pro, or better to buy). If the human wants the body to move or use arms, say so plainly: Muse boards are screens, speakers, mics and sensors, and can't move around or use arms (the M5Stack Stack-chan's head only turns and nods with Muse).

Muse replies are text by default. Boards with screens show them as captions; others show them in the Muse app. Spoken replies are opt-in: a text-to-speech service you add yourself, or the experimental live voice calls on supported boards.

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
- [Sticky Calendar](/displays/sticky-calendar) puts a family calendar on the Seeed reTerminal Sticky with open firmware ([source](https://github.com/hackshopdev/hackshop-mcp/tree/main/firmware/sticky-calendar)). Evidence: compiles; parser tests pass; host render; not yet run on a physical Sticky by Hackshop. Back up the full flash first. Keep private iCal addresses out of tool inputs.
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

- `intake_gadget`: the intake questions in order: first what the AI should do (`use_case`, with each use case's page and featured board), then placement, interaction, room sensing and budget, and how each answer maps to `plan_gadget`.
- `plan_gadget`: choose Muse boards (optionally from a `use_case`, returned with its page and featured board), report fit (`all`, `partial`, `none` or `unknown`; `none` also when the idea is out of scope and no need is met, so offer `see_also` instead of a build), notes, warnings (for the person), `agent_hints` (for you), `out_of_scope` (movement, 3D scanning, pumps, mains switching, LED walls, outdoor, device reuse, offline use, local-AI boards), intake status and difficulty, link build pages, and list `see_also` build guides and tool calls (firmware playbooks, reverse-engineering examples) for the idea.
- `search_hardware` filters boards, robots and wearables by specifications, starting price in USD, lessons and available resources.
- `compare_hardware` checks exact model IDs, parts, missing prices and dated seller offers. It never changes saved inventory or buys anything.
- `find_build_guides`: search Hackshop's build guides (digital prototypes, not physically built) and 55 community builds (third-party, not built or tested by Hackshop) by idea or keyword.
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
Agent: I call `intake_gadget` and ask first: what do you want your AI to do for you? For example a family calendar on the fridge, a desk buddy, a keychain charm, a Muse stopwatch in your pocket, a desk signal that lights up when Claude needs you, a push-to-talk remote, your old Echo as a Muse speaker, a pocket Muse phone, a morning receipt printer, an LED status board for your agents, a plane radar, touchscreen chess, a CO2 sensor for your room, or something else.  
Human: something on my desk I can talk to.  
Agent: That's the desk buddy: https://www.hackshop.dev/uses/desk-buddy, built around the M5Stack CoreS3. That settles where it lives and how you talk to it, so: should it sense the room, and what budget?  
Human: no camera, under $100.  
Agent: I call `plan_gadget` with `use_case: "desk-buddy"` and `answers` `{sensing: none, budget: under-100}`.  
Agent: The CoreS3 fits the budget and is a Beginner build. Two cheaper Beginner boards that can also talk are in the picks if you'd rather.  
Human: the CoreS3.  
Agent: I fetch `/build/m5stack-cores3/plan.json`, show you the items, sellers and total, and ask: "Place this order for $<total> at <seller>?"  
Human: yes.  
Agent: Your yes covers that order only. I check out where permitted and give you links for the rest. Select “Start this build” on the build page to save your checklist. Would you like to review the setup and backup requirements together?

## Purchase policy

hackshop never buys anything. Your agent can help you buy the parts: it shows you the exact items, sellers and total, then asks "Place this order for $<total> at <seller>?" and waits for a clear yes before it checks out. If it can't check out on a site, or the site doesn't allow automated checkout (Amazon and eBay don't), it gives you the link to buy yourself.

Never type card numbers or passwords yourself.

## Safety

hackshop has no checkout and sells nothing. Signed-in users can sync builds, post ideas, share kits, rate devices and suggest hardware. Anyone can read owner reviews at /devices. Controls marked `data-agent-danger` delete local browser data; use them only after explicit confirmation.

Firmware playbooks do not authorize remote exploitation or redistribution of proprietary files. Never generalize compatibility from a brand or retail family name. Do not automate mains-powered, HVAC, safety-critical or irreplaceable-device flashing.
