# Use-case scene assets: credits and licences

The seven use-case images in `site/public/scenes/` (`/uses/<slug>` pages and the
homepage hero) are 3D renders made by `scripts/blender/photoreal_scenes.py`.
No third-party model or texture file is committed to this repo. Every file is
listed with its download URL and sha256 in `scripts/blender/scene-assets.json`,
and `photoreal_scenes.py fetch` downloads it into a cache outside the repo.

## Device models (manufacturer files)

| Scene | Device | Source | Licence |
|---|---|---|---|
| desk-buddy | M5Stack CoreS3 | `Products/K128_CoreS3/Structures/CoreS3.stl`, [m5stack/M5_Hardware](https://github.com/m5stack/M5_Hardware) @ `1f54026e` | MIT, (c) M5Stack |
| push-to-talk-remote | M5Stack StickS3 | `Products/K150_StickS3/Structures/StickS3.stl`, same repo and commit | MIT, (c) M5Stack |
| muse-stopwatch | M5Stack StopWatch (C152) | `Products/C152_StopWatch/Structures/StopWatch.stl`, same repo and commit | MIT, (c) M5Stack |
| claude-lamp | M5Stack StickC Plus2 | `Products/K016-P_StickC-Plus/Structures/StickC-Plus.stl`, same repo and commit | MIT, (c) M5Stack |
| fridge-calendar | Seeed reTerminal E1001 | [reTerminal_E1001_E1002_3D.stp](https://files.seeedstudio.com/wiki/reterminal_e10xx/res/reTerminal_E1001_E1002_3D.stp) | Seeed wiki content is CC BY-SA 4.0 ([licence page](https://wiki.seeedstudio.com/License/)) |
| ai-charm | Waveshare ESP32-S3-Touch-AMOLED-1.75C | [ESP32-S3-Touch-AMOLED-1.75C-2D3D.zip](https://files.waveshare.net/wiki/ESP32-S3-Touch-AMOLED-1.75C/ESP32-S3-Touch-AMOLED-1.75C-2D3D.zip) | No licence stated; published free on Waveshare's docs page for the product, no restriction found |
| old-echo-muse-speaker | Amazon Echo Show 5 (2nd gen) | none published; modelled in `photoreal_scenes.py` from the published size (148 x 86 x 73 mm) and product photos | n/a |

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

Procedural (built in the script, no download): fridge doors and handles,
keyboard, mugs, laptop, keys and split ring, jeans pocket, bedside lamp,
magnets, the printed ledge, and the paper drawing and shopping list.

## Fonts

Screen and paper text is set with macOS system fonts (Helvetica, Bradley Hand,
Marker Felt) when the textures are painted; no font files are shipped.
