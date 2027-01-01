# Directory illustrations

Hackshop drew these five exterior studies from primitive solids, custom contours and swept curves. Each GLB contains selectable shapes, English and Japanese labels for the illustrated details, and its own materials. Repeated details use a sequence number for identification. Those numbers do not indicate an assembly order. The generator runs offline with the repo's Three.js dependency. It imports no photography, textures, manufacturer CAD files, logos or third-party meshes.

From the repo root, run `node scripts/directory-models/build.mjs` to regenerate the models in `site/public/directory-models/<id>/model.glb`. Add `--id=xgo-duck` to build a single model. Use `node scripts/directory-models/build.mjs --check` to regenerate in memory and verify that the published binaries match. The check reloads each binary through GLTFLoader and verifies its header, embedded buffers, material count, named leaf meshes, normals, triangle areas, bounds and separation.

## Visual references

The makers' product photos and documentation informed the silhouettes and visible features.

| Model | References | Features illustrated |
| --- | --- | --- |
| Reachy Mini Wireless | [Pollen Robotics product photos](https://store.pollen-robotics.com/products/reachy-mini-wireless-version) and [Reachy Mini documentation](https://huggingface.co/docs/reachy_mini/en/index) | Swept white shell, two differently sized dark optics, exposed neck links and coiled aerials |
| XGO-Duck Audio & Video Kit | [Luwu Dynamics product photos](https://shop.xgorobot.com/products/xgo-duck-biped-robot-electronics-kit-with-audio-video-arduino-uno-q-not-included) and [hardware reference](https://github.com/LuwuDynamics/xgoduck_hardware/blob/master/BOM.md) | Assembled walking configuration with an arched hood, front lens, open bill, joint covers and yellow feet. The illustration includes printed bodywork. |
| Halo | [Brilliant Labs product photos](https://brilliant.xyz/products/halo) and [Halo documentation](https://docs.brilliant.xyz/halo/halo/) | Tapered rims, tinted lenses, upper optical housing, blue temple insets and rounded ends |
| Omi | [Omi product photos](https://www.omi.me/products/omi) and [developer overview](https://docs.omi.me/doc/get_started/what-is-omi) | Silver pebble, central blue indicator, pale pendant surround and a shortened section of braided chain |
| reSpeaker Clip | [Seeed Studio product page](https://www.seeedstudio.com/respeaker-clip-wearable-ai-recorder.html) and [hardware overview](https://wiki.seeedstudio.com/respeaker_clip/) | Front OLED window, two microphone openings, side key and rear contact area. The waveform is an original illustration. The charging base is omitted. |

## Limits

These are unmeasured visual studies. Proportions, contours, colours, fastener details and accessory placement are approximate. Each shape is a drawing element. It may represent a highlight or a display stroke. Separating shapes changes their relative positions for inspection. It does not establish a safe opening sequence, internal layout, part compatibility, wiring or joint travel. Use the maker's own documentation for physical work.
