# Use-case scene assets: credits and licences

## Which pictures are 3D renders and which came from an image model

Nothing on the site is a photo of a finished build. The site labels these pictures
"Concept image" (「イメージ画像」) and their alt text starts the same way. Screen
content is illustrative. Names and calendar entries are made up.

**Blender renders of the makers' own 3D files** (`scripts/blender/photoreal_scenes.py`,
screens from `scripts/blender/hero_screens.py`; sources and licences in the table below):

- `site/public/body/`: `robot`, `microphone`, `speaker`
- `site/public/tools/`: `esp32-failed-to-connect`, `esp32-usb-driver-finder`, `muse-board-picker`
- `site/public/renders/`: the M5Stack StickS3, StickC Plus2, StopWatch, CoreS3 and StackChan,
  the Seeed reTerminal E1001 and E1002 (one STEP file for both, CC BY-SA 4.0), the Seeed reSpeaker
  Lite with its XIAO ESP32-S3 (CC BY-SA 4.0), the Home Assistant Voice PE (CC BY 4.0) and the
  Waveshare 1.75C. The CC BY and CC BY-SA ones are credited on the device, board and gallery pages
  through `site/lib/render-credits.ts`, and in the footer of every page, which covers listings, build
  plans and tools. The GeekMagic SmallTV Ultra and the Amazon
  Echo Show 5 (1st and 2nd gen) and Echo Show 8 (1st gen) have no published 3D file, so they are
  modelled from their product photos and published sizes. Ports, labels and buttons that a maker's
  file leaves out are ours.
- `site/public/bench/`: the StopWatch counter and SmallTV signal films, with the same models.

**Blender renders of our own models**, built from product photos and published sizes, with no
downloaded 3D file:

- `site/public/teardowns/`: one picture for each teardown whose device is not in the hardware
  library (`scripts/blender/teardowns/`). The Blue Star and Della air conditioners show a typical
  unit, because their authors never named the model.
- `site/public/renders/`: the Philips Hue A19, LCA003 and LCA006 bulbs (`scripts/blender/teardowns/library.py`),
  and 11 circuit boards: Raspberry Pi 4B, 5 and Zero 2 W, Arduino Uno R3, ESP32-DevKitC,
  ESP32-S3, C5 and C6 DevKitC-1, Olimex ESP32-POE, Seeed XIAO nRF54L15 Sense and the Beken BK7258
  board (`scripts/blender/catalog/pcb*.py`). Connectors, chips and board outlines follow the makers'
  photos and drawings. The copper traces are filler, not the real routing.
  The nine local AI boards and computers (`scripts/blender/catalog/ai-boards.json`) are drawn the same way:
  five Jetson kits and computers, two Raspberry Pi AI HATs, the Hailo-8 M.2 module and the Synaptics Coralboard.
  One of them, the Seeed reComputer Super, does start from a download: Seeed's published
  [STEP file](https://files.seeedstudio.com/products/NVIDIA-Jetson/reComputer%20Super%20J401.stp), linked from its
  [wiki page](https://wiki.seeedstudio.com/recomputer_jetson_super_getting_started/) (CC BY-SA 4.0,
  [licence page](https://wiki.seeedstudio.com/License/)) and converted by `recomputer_cad.py`. The STEP file is not
  kept here. It is credited through `site/lib/render-credits.ts` too.
- `site/public/builds/`: the Desk Orb and Voice Node films (`scripts/blender/films/`) and the community
  covers, which are frames of those films. The orb uses the
  Waveshare case built for the scenes above and our own printable stand; the node uses Seeed's
  published STEP files (CC BY-SA 4.0).

**Layered pictures: our Blender device in a retouched room.** All 13 pictures in `site/public/scenes/`,
`site/public/body/camera` and these in `site/public/tools/`: `does-my-board-run-muse`, `esp32-port-finder`,
`3d-print-cost-calculator` and `workbench`. Each one is made in three steps:

1. Blender renders the whole picture at 3200 pixels, plus an outline of the device (`scripts/blender/rooms/*.py`;
   `photoreal_scenes.py` for `ai-charm`, `muse-stopwatch` and `claude-lamp`).
2. An image model (OpenAI's, through the Codex CLI with gpt-6.3-astra) retouches the render to make the room more real.
3. `scripts/blender/rooms/layer.py` lays the rendered device back on top, so its shape, ports, labels and screen are
   the exact render. Only the room around it is retouched.

The voice assistant guide's pictures (`site/public/robot-guides/voice-assistant/`) are plain Blender renders from
`scripts/blender/rooms/voice_guide.py`, with Seeed's STEP files (CC BY-SA 4.0). Its film is recorded from the 3D viewer,
which has its own lighter model of the same parts (`site/scripts/robot-guides/scene.py`).

The Seeed (CC BY-SA 4.0) and Voice PE (CC BY 4.0) credits stay visible on the pages.
The share cards in `site/public/social/<locale>/uses/` use the same scene pictures.

## Layered pictures: device models

The model code is in `scripts/blender/rooms/models/`. Everything not listed as a maker's file is our own model, built
from the maker's published sizes, drawings and photos. No photo is used in a picture.

| Picture | Device | Built from | Licence |
|---|---|---|---|
| fridge-calendar | Seeed reTerminal E1001 | Seeed's STEP file, listed below | CC BY-SA 4.0; credited on the page |
| room-air-sensor | Seeed SenseCAP Indicator | [Indicator_3D.stp](https://files.seeedstudio.com/wiki/SenseCAP_Indicator/Indicator_3D.stp) | CC BY-SA 4.0; credited on the page |
| body camera | Seeed SenseCAP Watcher | Seeed's STEP file, listed below | Apache-2.0 |
| desk-buddy, push-to-talk-remote, muse-stopwatch, claude-lamp | M5Stack CoreS3, StickS3, StopWatch, StickC Plus2 | M5Stack's STL files, listed below | MIT |
| ai-charm | Waveshare ESP32-S3-Touch-AMOLED-1.75C | Waveshare's STEP file and drawing, listed below | none stated |
| touchscreen-chess, plane-radar | Sunton ESP32-2432S028R (micro-USB version) | own model; board and display drawings in [witnessmenow/ESP32-Cheap-Yellow-Display](https://github.com/witnessmenow/ESP32-Cheap-Yellow-Display) | n/a |
| pocket-muse-phone | Waveshare ESP32-P4-WIFI6-Touch-LCD-4.3 | own model; [Waveshare's docs](https://docs.waveshare.com/ESP32-P4-WIFI6-Touch-LCD-4.3) | n/a |
| agent-status-board | Ulanzi TC001 | own model; [Ulanzi's page](https://www.ulanzi.com/products/ulanzi-pixel-smart-clock-2882) | n/a |
| old-echo-muse-speaker | Amazon Echo Show 5 (2nd gen) | own model; published size and review photos | n/a |
| morning-printer | 58 mm receipt printer, no maker's name | own model; [HPRT TP585](https://www.hprt.com/Product/TP585-2-inch-Thermal-Receipt-Printer-TP585-585L.html) sizes | n/a |
| tool pictures | ESP32-DevKitC V4 | own model; Espressif's drawings and photos | n/a |

### Poly Haven assets in these pictures (CC0)

Ids, authors and pages also in `scripts/blender/rooms/props.json`; `fetch_props.py` downloads them.

| Asset | Type | Author | Scene file |
|---|---|---|---|
| [american_walnut_veneer](https://polyhaven.com/a/american_walnut_veneer) | texture | Jenelle van Heerden | `living.py` |
| [book_encyclopedia_set_01](https://polyhaven.com/a/book_encyclopedia_set_01) | model | John Malcolm | `living.py` |
| [chess_set](https://polyhaven.com/a/chess_set) | model | Riley Queen | `living.py` |
| [combination_wrench](https://polyhaven.com/a/combination_wrench) | model | BKS | `desk.py` |
| [comfy_cafe](https://polyhaven.com/a/comfy_cafe) | hdri | Sergej Majboroda | `kitchen.py`, `living.py` |
| [curly_teddy_natural](https://polyhaven.com/a/curly_teddy_natural) | texture | Rico Cilliers, colormass | `living.py` |
| [dining_chair_02](https://polyhaven.com/a/dining_chair_02) | model | James Ray Cock | `living.py` |
| [laminate_floor_02](https://polyhaven.com/a/laminate_floor_02) | texture | Charlotte Baglioni, Dario Barresi | `living.py` |
| [lemon](https://polyhaven.com/a/lemon) | model | Kuutti Siitonen | `kitchen.py` |
| [lythwood_room](https://polyhaven.com/a/lythwood_room) | hdri | Greg Zaal | `desk.py`, `living.py`, `bench.py`, `voice_guide.py` |
| [magnifying_glass_01](https://polyhaven.com/a/magnifying_glass_01) | model | Nazar Borodavka | `bench.py` |
| [metal_toolbox](https://polyhaven.com/a/metal_toolbox) | model | Mateusz Sadek | `desk.py` |
| [modern_arm_chair_01](https://polyhaven.com/a/modern_arm_chair_01) | model | Vibrant Nordic | `living.py` |
| [oak_veneer_01](https://polyhaven.com/a/oak_veneer_01) | texture | Jenelle van Heerden | `kitchen.py`, `desk.py`, `living.py`, `bench.py`, `voice_guide.py` |
| [oak_veneer_03](https://polyhaven.com/a/oak_veneer_03) | texture | Jenelle van Heerden | `desk.py` |
| [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) | texture | Amal Kumar | `desk.py`, `living.py` |
| [potted_plant_02](https://polyhaven.com/a/potted_plant_02) | model | Rico Cilliers | `kitchen.py`, `desk.py`, `living.py` |
| [potted_plant_04](https://polyhaven.com/a/potted_plant_04) | model | James Ray Cock | `desk.py`, `living.py` |
| [rough_linen](https://polyhaven.com/a/rough_linen) | texture | Rico Cilliers, colormass | `living.py` |
| [small_empty_house](https://polyhaven.com/a/small_empty_house) | hdri | Greg Zaal | `desk.py` |
| [small_workshop](https://polyhaven.com/a/small_workshop) | hdri | Dimitrios Savva, Jarod Guest | `desk.py`, `bench.py` |
| [suburban_garden](https://polyhaven.com/a/suburban_garden) | hdri | Dimitrios Savva, Jarod Guest | `desk.py` |
| [suburban_parking_area](https://polyhaven.com/a/suburban_parking_area) | hdri | Jacopo Voltolina | `living.py` |
| [wood_table_worn](https://polyhaven.com/a/wood_table_worn) | texture | Dimitrios Savva, Rico Cilliers | `desk.py`, `bench.py` |
| [wooden_display_shelves_01](https://polyhaven.com/a/wooden_display_shelves_01) | model | James Ray Cock | `living.py` |

## Reference renders (before 2026-12-21)

The rest of this file describes the first set of 3D renders and lists every 3D file,
texture and prop the scripts use. Do not run the scripts' `publish` step: it would write
the old set over the current pictures in `site/public/scenes/` and `site/public/body/`.

The first seven scenes were made by `scripts/blender/photoreal_scenes.py`.
No third-party model or texture file is committed to this repo. Every file is
listed with its download URL and sha256 in `scripts/blender/scene-assets.json`,
and `photoreal_scenes.py fetch` downloads it into a cache outside the repo.

## The six scenes added on 2026-12-19

`pocket-muse-phone`, `morning-printer`, `agent-status-board`, `plane-radar`,
`touchscreen-chess` and `room-air-sensor` are rendered by
`scripts/blender/use_case_scenes.py` from the site's own device models
(`site/public/renders/<device>/model.glb`) and props modelled in that script
(the receipt printer, cables, receipt, stand, chess pieces, books, plant and
mugs). They use no downloaded model, texture, HDRI or photo. The receipt
printer is a generic shape, not a specific product.

## Device models (manufacturer files)

| Scene | Device | Source | Licence |
|---|---|---|---|
| desk-buddy | M5Stack CoreS3 | `Products/K128_CoreS3/Structures/CoreS3.stl`, [m5stack/M5_Hardware](https://github.com/m5stack/M5_Hardware) @ `1f54026e` | MIT, (c) M5Stack |
| push-to-talk-remote | M5Stack StickS3 | `Products/K150_StickS3/Structures/StickS3.stl`, same repo and commit | MIT, (c) M5Stack |
| muse-stopwatch | M5Stack StopWatch (C152) | `Products/C152_StopWatch/Structures/StopWatch.stl`, same repo and commit | MIT, (c) M5Stack |
| claude-lamp | M5Stack StickC Plus2 | `Products/K016-P_StickC-Plus/Structures/StickC-Plus.stl`, same repo and commit | MIT, (c) M5Stack |
| fridge-calendar | Seeed reTerminal E1001 | [reTerminal_E1001_E1002_3D.stp](https://files.seeedstudio.com/wiki/reterminal_e10xx/res/reTerminal_E1001_E1002_3D.stp) | Seeed wiki content is CC BY-SA 4.0 ([licence page](https://wiki.seeedstudio.com/License/)) |
| ai-charm | Waveshare ESP32-S3-Touch-AMOLED-1.75C | [ESP32-S3-Touch-AMOLED-1.75C-2D3D.zip](https://files.waveshare.net/wiki/ESP32-S3-Touch-AMOLED-1.75C/ESP32-S3-Touch-AMOLED-1.75C-2D3D.zip) | No licence stated; published free on Waveshare's docs page for the product, no restriction found |
| body-robot | M5Stack StackChan | CoreS3 and StackChan structure files, [m5stack/M5_Hardware](https://github.com/m5stack/M5_Hardware) | MIT, (c) M5Stack |
| body-microphone, both USB tool pictures, muse-board-picker | Seeed reSpeaker Lite with XIAO ESP32-S3 | Seeed's published STEP files (URLs in `scene-assets.json`) | CC BY-SA 4.0 |
| body-speaker | Home Assistant Voice PE | enclosure files, Nabu Casa / Home Assistant | CC BY 4.0 |
| old-echo-muse-speaker | Amazon Echo Show 5 (2nd gen) | none published; modelled in `rooms/models/amazon_echo_show_5_2nd_gen.py` from the published size (148 x 86 x 73 mm) and product photos | n/a |

Notes:

- M5Stack publishes no StickC Plus2 structure file. The StickC Plus housing
  (same 48 x 24 x 13.5 mm shell, screen window and button opening) is used in
  the Plus2's orange.
- The Waveshare STEP contains the AMOLED module and PCB only. The aluminium
  case is built from the 2D drawing in the same zip (55.0 mm diameter, 15.05 mm
  thick); the port, button, microphone and lanyard positions follow Waveshare's
  product photos.
- The Seeed model is CC BY-SA 4.0 (attribution, share-alike). The renders are
  credited here; if the images are treated as adaptations, they carry the same
  licence.
- Screen content is illustrative, painted for each page's use case. It is not a
  real firmware UI.

## Environments, textures and props (Poly Haven, CC0)

All from [Poly Haven](https://polyhaven.com), CC0 1.0 (public domain); credit
is not required but is given here.

| Asset | Type | Author | Used in |
|---|---|---|---|
| [Small Empty House](https://polyhaven.com/a/small_empty_house) | HDRI | Greg Zaal | fridge-calendar, old-echo-muse-speaker |
| [Lythwood Room](https://polyhaven.com/a/lythwood_room) | HDRI | Greg Zaal | desk-buddy |
| [Lebombo](https://polyhaven.com/a/lebombo) | HDRI | Greg Zaal | ai-charm, muse-stopwatch |
| [Hotel Room](https://polyhaven.com/a/hotel_room) | HDRI | Greg Zaal | claude-lamp, push-to-talk-remote |
| [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) | texture | Jenelle van Heerden | desk-buddy, old-echo-muse-speaker |
| [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) | texture | Jenelle van Heerden | claude-lamp |
| [Natural Walnut Veneer](https://polyhaven.com/a/natural_walnut_veneer) | texture | Jenelle van Heerden | ai-charm |
| [Denim Fabric 04](https://polyhaven.com/a/denim_fabric_04) | texture | Rico Cilliers, colormass | muse-stopwatch |
| [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) | texture | Amal Kumar | walls |
| [Rough Linen](https://polyhaven.com/a/rough_linen) | texture | Rico Cilliers, colormass | lamp shade, felt desk mat (claude-lamp) |
| [Potted Plant 04](https://polyhaven.com/a/potted_plant_04) | model | James Ray Cock | desk-buddy |
| [Stationery Supplies](https://polyhaven.com/a/stationery_supplies) | model | Mateusz Sadek | desk-buddy |
| [Round Spectacles](https://polyhaven.com/a/round_spectacles) | model | Sean Buckley | push-to-talk-remote |
| [Book Encyclopedia Set 01](https://polyhaven.com/a/book_encyclopedia_set_01) | model | John Malcolm | push-to-talk-remote, old-echo-muse-speaker |
| [Potted Plant 02](https://polyhaven.com/a/potted_plant_02) | model | Rico Cilliers | old-echo-muse-speaker |
| [Standing Picture Frame 02](https://polyhaven.com/a/standing_picture_frame_02) | model | James Ray Cock | old-echo-muse-speaker |
| [Painted Wooden Nightstand](https://polyhaven.com/a/painted_wooden_nightstand) | model | Kirill Sannikov | push-to-talk-remote |
| [Studio Small 09](https://polyhaven.com/a/studio_small_09) | HDRI | Sergej Majboroda | /body product shots (reflections) |

Procedural (built in the script, no download): fridge doors and handles,
keyboard, mugs, laptop, keys and split ring, jeans pocket, bedside lamp,
magnets, the printed ledge, and the paper drawing and shopping list.

## Fonts

Screen and paper text is set with macOS system fonts (Helvetica, Bradley Hand,
Marker Felt) when the textures are painted; no font files are shipped.

## /body product shots

The reference renders for the four hero images on `/body` and `/ja/body`
(`site/public/body/{camera,microphone,speaker,robot}.webp`, plus `-960` posters) are studio renders from the same script (slugs `body-camera`, `body-microphone`,
`body-speaker`, `body-robot`), each made from the manufacturer's own 3D model on a seamless grey sweep.
The procedural device renders in `site/public/renders/` are
separate and unchanged.

| Image | Device | Source | Licence |
|---|---|---|---|
| camera | Seeed SenseCAP Watcher | `Hardware/SenseCAP_Watcher-3D-Shell_v1.stp`, [Seeed-Studio/OSHW-SenseCAP-Watcher](https://github.com/Seeed-Studio/OSHW-SenseCAP-Watcher) @ `3ca69aef` (solids 22-45) | Apache-2.0, Seeed Studio |
| microphone | Seeed reSpeaker Lite + XIAO ESP32-S3 | [ReSpeakerLitev1.1.step](https://files.seeedstudio.com/wiki/respeakerv3/ReSpeakerLitev1.1.step) ([wiki](https://wiki.seeedstudio.com/respeaker_lite_faq/)) and [seeed-studio-xiao-esp32s3-3d_model.zip](https://files.seeedstudio.com/wiki/SeeedStudio-XIAO-ESP32S3/res/seeed-studio-xiao-esp32s3-3d_model.zip) | CC BY-SA 4.0, Seeed Studio ([licence page](https://wiki.seeedstudio.com/License/)); credited in the hero caption |
| speaker | Home Assistant Voice Preview Edition | [voice_preview_edition_enclosure_all_parts.stl](https://raw.githubusercontent.com/NabuCasa/support/b64926cd7d0087e3c9a2f22844ab06fdaf542cc4/static/docs/voice/voice_preview_edition_enclosure_all_parts.stl), linked from Nabu Casa's "Enclosure design files" support article | The same enclosure parts are published by the official Home Assistant account on [Printables](https://www.printables.com/model/1110526) under CC BY 4.0; credited in the hero caption. The NabuCasa/support repo itself states no licence. |
| robot | M5Stack StackChan (K151) | `Products/K151_StackChan/Structures/StackChan-{Base,MainBody,ServoBody}.stl`, [m5stack/M5_Hardware](https://github.com/m5stack/M5_Hardware) @ `70fb1272`, with the CoreS3 head from `K128_CoreS3/Structures/CoreS3.stl` @ `1f54026e` | MIT, (c) M5Stack |

Notes:

- Reachy Mini (Pollen Robotics / Hugging Face) was considered for the robot image. Its software is
  Apache 2.0 but its hardware design files are CC BY-NC-SA, and HackShop is a commercial site, so its
  CAD was not used.
- The manufacturers' files are exploded or unassembled. The script seats each part on its mating
  face: the Voice PE lid, dial, LED diffuser, button and feet into the base (dial flush with the lid);
  StackChan's servo disc on the base turntable, the servo column centred in the head shell and the
  CoreS3 on the shell's open front, which matches M5Stack's drawing (54 x 61.5 x 70.5 mm). Its light bars, stickers, ports, label and the
  parts in the open back are ours, from M5Stack's photos (`rooms/models/m5stack_stackchan.py`). The Voice PE
  mic switch position and the dark block standing in for its PCB are approximate.
- Seeed's reSpeaker Lite STEP has the board outline and every part but no copper or silkscreen, and
  most parts carry no colour. Part colours are set by type (capacitor, resistor, IC, connector), and
  the board top (pads under each part's leads, traces between nearby pads, the XIAO castellations, the
  pad rows and labels from Seeed's photos) is painted by `paint_pcbs`. It is an approximation of the
  real artwork, not a copy. The XIAO sits where Seeed's photos show it (left end, USB-C over the edge).
- Screens show an illustrative idle face (Watcher) and the Stack-chan avatar face; they are not
  firmware screenshots. The Voice PE's LED ring is lit blue, as it is when the device is listening.
