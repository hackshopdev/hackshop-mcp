# Directory illustrations

Hackshop drew these exterior studies from primitive solids, custom contours and swept curves. Each GLB contains selectable shapes, English and Japanese labels for the illustrated details, and its own materials. Repeated details use a sequence number for identification. Those numbers do not indicate an assembly order. The generator runs offline with the repo's Three.js dependency. It imports no photography, textures, manufacturer CAD files, logos or third-party meshes.

From the repo root, run `node scripts/directory-models/build.mjs` to regenerate the models in `site/public/directory-models/<id>/model.glb`. Add `--id=xgo-duck` to build a single model. Use `node scripts/directory-models/build.mjs --check` to regenerate in memory and verify that the published binaries match. The check reloads each binary through GLTFLoader and verifies its header, embedded buffers, material count, named leaf meshes, normals, triangle areas, bounds and separation.

## Visual references

Product photos, technical documentation and launch coverage informed the silhouettes and visible features.

| Model | References | Features illustrated |
| --- | --- | --- |
| Reachy Mini Wireless | [Pollen Robotics product photos](https://store.pollen-robotics.com/products/reachy-mini-wireless-version) and [Reachy Mini documentation](https://huggingface.co/docs/reachy_mini/en/index) | Swept white shell, two differently sized dark optics, exposed neck links and coiled aerials |
| XGO-Duck Audio & Video Kit | [Luwu Dynamics product photos](https://shop.xgorobot.com/products/xgo-duck-biped-robot-electronics-kit-with-audio-video-arduino-uno-q-not-included) and [hardware reference](https://github.com/LuwuDynamics/xgoduck_hardware/blob/master/BOM.md) | Assembled walking configuration with an arched hood, front lens, open bill, joint covers and yellow feet. The illustration includes printed bodywork. |
| Halo | [Brilliant Labs product photos](https://brilliant.xyz/products/halo) and [Halo documentation](https://docs.brilliant.xyz/halo/halo/) | Tapered rims, tinted lenses, upper optical housing, blue temple insets and rounded ends |
| Omi | [Omi product photos](https://www.omi.me/products/omi) and [developer overview](https://docs.omi.me/doc/get_started/what-is-omi) | Silver pebble, central blue indicator, pale pendant surround and a shortened section of braided chain |
| reSpeaker Clip | [Seeed Studio product page](https://www.seeedstudio.com/respeaker-clip-wearable-ai-recorder.html) and [hardware overview](https://wiki.seeedstudio.com/respeaker_clip/) | Front OLED window, two microphone openings, side key and rear contact area. The waveform is an original illustration. The charging base is omitted. |
| Waveshare ESP32-S3-Touch-AMOLED-1.8 | [Waveshare product](https://www.waveshare.com/esp32-s3-touch-amoled-1.8.htm) and [board guide](https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.8) | Rounded graphite shell, portrait display, side keys, rear label and original watch face |
| TRMNL X | [TRMNL product images and specifications](https://shop.trmnl.com/products/trmnl-x) | Landscape paper panel, dark frame, touch bar and rear stand. The touch area and hinge are schematic. |
| Waveshare ESP32-C6-Touch-AMOLED-2.16 | [Waveshare product](https://www.waveshare.com/esp32-c6-touch-amoled-2.16.htm) and [outline drawing](https://www.waveshare.com/img/devkit/ESP32-C6-Touch-AMOLED-2.16/ESP32-C6-Touch-AMOLED-2.16-details-size.jpg) | Square display, three top keys, side vents and original voice indicator |
| ZECTRIX NOTE4C DevKit | [ZECTRIX product](https://www.zectrix.com/en/note4c.html) and [control map](https://wiki.zectrix.com/en/hardware/note4c/quick-start) | Four-colour e-paper panel, front grille, microphone opening, round button and side keys |
| M5Stack Core2 v1.1 | [M5Stack K010-V11](https://shop.m5stack.com/products/m5stack-core2-esp32-iot-development-kit-v1-1) and [reference photos](https://docs.m5stack.com/en/core/Core2_v1.1) | White shell, black glass, three touch marks, red port and speaker perforations |
| Petoi Bittle X V2 | [Petoi product photos](https://www.petoi.com/products/petoi-robot-dog-bittle-x-voice-controlled) and [V2 guide](https://guide.petoi.com/product/bittle-x-v2) | Tapered yellow muzzle, upturned tail, black joint housings and four open leg links. The walking pose is illustrative. |
| Xiaomi AI Glasses Pro | [Xiaomi product](https://www.mi.com/prod/xiaomi-ai-glasses-pro) and [IT Home frame photos](https://www.ithome.com/1/038/007.htm) | Amber, smaller round variant with circular corner windows, curved temples and narrow tips |
| Qwen N1 Pro | [Qwen](https://device.qianwen.com/), [IT Home launch coverage](https://www.ithome.com/1/012/400.htm) and [launch photos](https://www.cqnews.net/web/content_1559663761900257280.html) | Dark frame, separate nose pads and thicker temple ends. Some launch photos show the N1 family together. The drawing omits any unseen Pro-specific hardware. |
| Qwen Clip | [Qwen](https://device.qianwen.com/), [IT Home case photos](https://www.ithome.com/1/009/846.htm) and [launch photos](https://www.cqnews.net/web/content_1559663761900257280.html) | Deep blue open case, tray and two earphones with curved clips |
| Meta Muse Charm | [Meta product gallery and specs](https://www.meta.com/muse-charm/charm/) | Smoked square housing, round top button, front and rear cameras, circular rear speaker and shortened cord |
| Flipper Zero | [Product gallery](https://flipper.net/pages/flipper-zero) and [controls diagram](https://docs.flipper.net/zero/basics/control) | Wedge-shaped body, directional pad, two round keys and a pixel landscape on the small amber display |

## Limits

The display graphics and coloured key blocks are original examples. They do not show actual sensor readings, firmware screens or pin assignments.

These are unmeasured visual studies. Proportions, contours, colours, fastener details and accessory placement are approximate. Each shape is a drawing element. It may represent a highlight or a display stroke. Separating shapes changes their relative positions for inspection. It does not establish a safe opening sequence, internal layout, part compatibility, wiring or joint travel. Use the maker's own documentation for physical work.

## Gallery models from annotated studies

The second exporter reads the authored parts, colours, openings, dimensions and source URLs from the `atoms`, `lily`, `vision`, `sensing`, `desk` and `interfaces` modules in `site/lib/models/studies/`. It skips Flipper Zero, which has its own illustration above. Each part has an English and Japanese name. Additional drawing elements include original screen graphics, engraved marks and keys. These are approximate functional illustrations. The geometry is unsuitable for fabrication or checking physical clearances.

Run these commands from the repository root with the root and site dependencies installed.

```sh
node --import tsx scripts/directory-models/from-studies.ts --out=site/public/directory-models
node --import tsx scripts/directory-models/from-studies.ts --check
```

Use `--batch=lily` or `--id=<device-id>` for a subset. To test with five existing featured studies, pass `--sample --out=<temporary-directory>` and repeat with `--check` added. A check compares regenerated bytes, reloads each GLB and validates labels, geometry and mobile size limits. The exporter validates the selected batch before writing and refuses to overwrite hand-authored GLBs.
