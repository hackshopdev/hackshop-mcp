# Blender product renders (prototype)

Offline, photoreal renders of hackshop's gadget models (hero still, turntable
video, poster) made from the **same procedural three.js models the site uses**,
so there is no second model to keep in sync.

```
site/lib/models/** (buildBoard)  ──export-glb.ts──▶  model.glb  ──render_product.py (Cycles)──▶  hero.png / hero.webp
  + site/public/cad/**/desk-stand.stl                (metres, named parts,                      turntable.mp4 / .webm
                                                       glTF extras)                              poster.webp
```

| File | What it does |
| --- | --- |
| `render.sh` | One command: installs Node deps into a scratch dir, bundles + runs the exporter, runs Blender. |
| `export-glb.ts` | Builds any board model (`--model <device-id>`, `boards` = every id in `site/lib/models/boards/index.ts`) and the Muse Desk Orb assembly with `buildBoard()`, swaps in the real desk-stand STL, exports binary glTF with three's `GLTFExporter` plus a `<slug>.parts.json` sidecar. |
| `render_product.py` | Blender (bpy) script: imports the GLB, runs the detail pass, upgrades materials, bevels primitives, builds a procedural studio, renders with Cycles, flattens onto a backdrop and encodes video. |
| `detail.py` | Generic detail pass driven by part kind/shape/size (no per-board code): filleted shell rims, USB-C receptacles, cable plugs with strain reliefs, button caps. |
| `runpod.sh` | Batch-renders every board on one RunPod NVIDIA pod (OptiX) and publishes the results. |
| `publish_renders.py` | Copies web outputs into `site/public/renders/<id>/` and writes `site/public/renders/manifest.json`. |

## Quick start (macOS, Apple Silicon)

```bash
# validation pass (~2 min on an M3 Max GPU)
scripts/blender/render.sh --samples 64 --res 800x600 --frames 72 --turntable-res 480x360 --turntable-samples 32

# final pass (~10 min): 1600x1200 hero at 256 spp with f/8 depth of field, 72-frame 960x720 turntable
scripts/blender/render.sh --model board --samples 256 --res 1600x1200 --dof 8 \
  --frames 72 --turntable-res 960x720 --turntable-samples 48
```

Outputs land in `$OUT/<slug>/` (default `$TMPDIR/hackshop-blender-out`), GLBs in
`$OUT/glb/`. `--model orb` (default) renders the Muse Desk Orb recipe assembly
(sealed purchased orb + printed stand + cable); `--model board` renders the
board model (cover glass over the AMOLED, internals inside the case). `--model <device-id>` renders any
board in `site/lib/models/boards/index.ts`; `render.sh --export-only` just
writes every GLB.

Requirements: Node 20+, npm, Blender 4.2+ (developed on 5.3), ffmpeg with
libx264/libvpx-vp9 (optional; without it the flattened frames are left in
`frames-flat/`).

### Running the pieces by hand

```bash
DEPS=$TMPDIR/hackshop-blender-deps            # anything outside the repo
npm install --prefix "$DEPS" three@0.185.1 esbuild @napi-rs/canvas
DEPS=$(cd "$DEPS" && pwd -P)                   # realpath: avoids two copies of three in the bundle
NODE_PATH=$DEPS/node_modules $DEPS/node_modules/.bin/esbuild scripts/blender/export-glb.ts \
  --bundle --platform=node --format=esm --external:@napi-rs/canvas --outfile=$DEPS/export-glb.mjs
node $DEPS/export-glb.mjs --out /tmp/renders/glb --model boards,orb  # board | orb | all | boards | <device-id>[,...]

blender -b --factory-startup -P scripts/blender/render_product.py -- \
  --in /tmp/renders/glb/muse-desk-orb.glb --out /tmp/renders/orb \
  --samples 128 --res 1600x1200 --frames 72
```

Why the exporter is bundled rather than run with `npx tsx`: the repo root is
`"type": "module"` but `site/` is not, so tsx loads `site/lib/models/*.ts` as
CommonJS. They then get three's CJS build while the exporter gets the ESM
build (two copies of THREE, and `require(esm)` link errors on
`three/examples/jsm`). An esbuild bundle has exactly one copy. Bundling also
means nothing has to be added to either `package.json`.

## export-glb.ts details

- Node polyfills: `FileReader` (GLTFExporter's binary path) and, via
  `@napi-rs/canvas`, `OffscreenCanvas`/`ImageData`.
- The AMOLED UI ("Hold to talk" avatar) and PCB textures are `CanvasTexture`s.
  When `@napi-rs/canvas` imports, they are drawn at 2x (`--texture-scale`) and
  embedded in the GLB. napi canvases have a `data()` method that makes
  GLTFExporter treat them as DataTextures (all-zero PNGs), so the exporter
  swaps each canvas for its RGBA pixels (rows pre-flipped) before export.
  Without `@napi-rs/canvas` the screen exports untextured and Blender
  substitutes a procedural purple emissive glow.
- Object names are the model part ids (`case`, `glass`, `amoled`,
  `amoled-face`, `printed-stand`, `usb-c-data-cable`, ...). Each mesh carries
  glTF extras `partId, kind, shape, source, finish, partName, approx, detail`,
  which Blender imports as custom properties. Materials are named
  `<partId>__<finish>`.
- Units: millimetres are scaled to metres; the lowest point sits on y = 0 and
  the footprint is centred. A `<slug>.parts.json` sidecar lists every part
  (`sizeMm`, `positionMm`) plus the model `name`, `orientation`
  (`upright`/`flat`) and `outerMm`. Mesh extras also carry `external, sizeMm,
  axis, radiusMm, thicknessMm, hollow, wallMm, cutouts, color` for the detail
  pass.

## render_product.py details

- **Materials** (by `kind`/`finish` extras, falling back to name and colour):
  case and metal buttons -> anodised aluminium (metallic, radial-tangent
  anisotropy for a spun finish, faint oxide coat, micro bump); cover glass ->
  transmission 1, IOR 1.5, roughness 0.03 (shadow casting off, since Cycles
  renders glass shadows as solid without caustics); screen face -> the
  exported UI image as emission (`--screen`, default 1.5) under a thin coat;
  stand -> matte PLA with procedural 0.2 mm layer lines; PCB -> coated solder
  mask keeping the exported colour/texture; chips -> epoxy; cable/plugs -> TPE;
  ports -> plated steel; port openings -> matte black.
- **Geometry**: welds the three.js primitive seams, rebuilds normals by angle,
  runs the detail pass (below), then adds a 0.35 mm (0.2 mm on glass, 0.3 mm
  on the STL; 0.06-0.1 mm on detail-pass meshes) angle-limited bevel with
  harden normals so edges catch highlights. The detail pass's boolean cuts
  are applied before rendering so turntable frames do not re-run the solver.
- **Detail pass** (`detail.py`, skip with `--no-detail`; decisions go into
  `render-report.json` under `geometry.detail`):
  - shells (`kind` shell-*): 4-segment round fillet on the outer edges, 0.8 mm
    on metal and 0.6 mm on plastic (clamped to the wall and thickness), plus
    a 0.55 mm polished chamfer on the front rim of metal shells. Bevels that
    escape the part's bounds are rolled back (sliver-triangle guard).
  - USB-C ports (a port whose face is 6.5-10.5 mm long with a 2-3.8 aspect):
    flared stadium receptacle with the 0.7 mm tongue and 12 gold contacts per
    side, and a stadium opening cut (exact boolean) into every overlapping
    shell. The flat opening decal is removed.
  - cable ends: rounded overmold, tapered ribbed strain-relief boot and a
    USB-C metal tip (unless the end sits in a receptacle).
  - buttons: domed caps with a shadow groove when the cap stands proud of the
    shell; small front-facing box buttons become a tact switch with a round
    plunger.
- **Surface detail**: metal shells get a procedural machining bump in Cycles,
  concentric lathe rings on cylinders and directional brushing on boxes.
  Plastic shells get a faint micro bump.
- **Studio**: procedural world gradient (no HDRI download), five rectangular
  area lights (key, fill, two rim strips, top) scaled to the model's bounds
  (`--light` multiplier), shadow-catcher ground, AgX view transform with the
  Medium High Contrast look, transparent film.
- **Camera**: 85 mm, fitted to the actual mesh vertices from
  `--azimuth/--elevation` (default elevation 18 deg for upright models and 34 deg
  for flat boards, from the sidecar's `orientation`) and re-centred on the silhouette (`--margin`);
  optional depth of field (`--dof <f-stop>` is a minimum: the script stops
  down, up to f/32, until the depth of field covers ~85% of the product's
  depth, because small products sit close to the 85 mm lens). The
  turntable keeps the camera fixed and rotates the product (lights stay put),
  framed on the swept cylinder so nothing leaves the frame.
- **Device**: `--cycles-device AUTO` tries OPTIX, CUDA, METAL, HIP, ONEAPI and
  falls back to CPU. `--require-device` exits non-zero unless the chosen
  device is the requested backend (no silent CPU fallback on a render farm).
  OpenImageDenoise is always on (GPU denoise when offered).
- **Outputs**: `hero.png` (RGBA with shadow, for compositing on the site),
  `hero.webp` and `poster.webp` flattened onto a radial backdrop
  (`--backdrop dark|light|#rrggbb`), `turntable.mp4` (H.264, yuv420p,
  faststart) and `turntable.webm` (VP9), raw `frames/`, flattened
  `frames-flat/`, and `render-report.json` (device, timings, per-object
  material and geometry decisions). `--save-blend` also writes `scene.blend`.
  `--reflatten --out DIR [--backdrop light]` redoes only the backdrop
  composite and the encodes from existing RGBA renders (no re-render). The
  backdrop gets +-0.5 LSB of noise so the dark gradient does not band.

Note for sandboxed shells on macOS: Seatbelt sandboxes can hide the Metal GPU
from Blender (Cycles then only lists the CPU). The script still runs, just on
the CPU.

## Batch render on a RunPod GPU (headless)

`scripts/blender/runpod.sh` is the exact workflow used to render every board
for `site/public/renders/`. The header of the script lists the pod settings.
In short:

1. Create one on-demand pod: 1x NVIDIA GeForce RTX 4090, Secure Cloud,
   image `runpod/pytorch:1.0.2-cu1281-torch280-ubuntu2404`, 40 GB container
   disk, port `22/tcp`, env `PUBLIC_KEY=<~/.ssh/id_ed25519.pub>` and
   `NVIDIA_DRIVER_CAPABILITIES=all`. Note the public IP and the port mapped
   to 22.
2. `scripts/blender/runpod.sh all <ip> <port>`, or step by step:
   `export` (local GLBs) -> `upload` (scp GLBs, sidecars, scripts) -> `setup`
   (apt ffmpeg + libs, Blender 5.3.0 tarball from download.blender.org
   checked against a pinned sha256, OptiX check that fails loudly) ->
   `render` (detached job on the pod, every board with `--cycles-device
   OPTIX --require-device`, hero 1600x1200 @ 256 spp f/8 + turntable 72
   frames 960x720 @ 64 spp; timings in `out/timings.tsv`) -> `fetch` (web
   outputs and reports only) -> `publish`.
3. Terminate the pod. Nothing on it is needed afterwards.

`publish` copies `hero.webp`, `poster.webp`, `turntable.mp4` and
`turntable.webm` into `site/public/renders/<device-id>/` (never `hero.png`)
and rebuilds `site/public/renders/manifest.json`. For each board the manifest
lists the files with width/height/codec/frames and byte sizes, the sha256 of
the source GLB, and the render device and timings. It warns when a folder is
over 1.5 MB.

A single render by hand works the same way on any NVIDIA box:

```bash
$BLENDER -b --factory-startup -P scripts/blender/render_product.py -- \
  --in glb/<device-id>.glb --out out/<device-id> --cycles-device OPTIX --require-device \
  --samples 256 --res 1600x1200 --dof 8 --frames 72 --turntable-res 960x720 --turntable-samples 64
```

## Pale gallery stills for these boards (`catalog/legacy-batch.py`)

Every published still uses the pale studio in `catalog/studio.py`: a matte
colored sweep (one color per gallery group), three disk lamps, AgX at -0.65
stops and an orthographic camera. `catalog/render.py` uses it for the catalog
models; `catalog/legacy-render.py` uses it for the 15 boards exported by
`export-glb.ts`, with the geometry and materials of `render_product.py`. The
dark studio above is no longer published.

```bash
OUT=/tmp/hackshop-studio scripts/blender/render.sh --export-only
python3 scripts/blender/catalog/legacy-batch.py /tmp/hackshop-studio/glb /tmp/hackshop-studio/pale   # [device ...] [--no-turntable]
python3 scripts/blender/publish_renders.py --from /tmp/hackshop-studio/pale \
  --glb /tmp/hackshop-studio/glb --dest site/public/renders
```

- `catalog/legacy_screens.py` paints one demo screen per device with Pillow.
  They only appear in these renders; the site's 3D viewer draws its own.
- Hackshop's printed desk stand and its cable are left out, so the device
  fills the frame.
- One Blender at a time by default (`--jobs`); allow about two minutes a board
  on an M3 Max GPU.

## Use-case scenes (`photoreal_scenes.py`)

One in-context render per `/uses/<slug>` page and homepage hero item, made to
look like a photograph of the real device. Each scene uses the manufacturer's
own 3D model (M5Stack STL from `m5stack/M5_Hardware`, Seeed and Waveshare
STEP), dressed with Poly Haven (CC0) HDRIs, scanned PBR textures and props,
and shot with a 35-85 mm lens, shallow depth of field, AgX and Cycles. Screen
content is painted with Pillow and mapped onto the panel (the e-paper is
reflective, not emissive). Every third-party file is listed with its URL,
licence and sha256 in `scripts/blender/scene-assets.json`; nothing third-party
is committed. Credits and licences: `docs/scene-asset-credits.md`.

Still a 3D render of a possible setup, not a photo of a finished build. The
Echo Show 5 has no published CAD, so it is modelled from its published size and
photos; the StickC Plus2 uses the StickC Plus housing (same shell, no Plus2
file published); the Waveshare case is built from Waveshare's drawing around
their AMOLED module STEP; the fridge ledge and keyring cord are props.

```bash
export HACKSHOP_SCENE_CACHE=$TMPDIR/hackshop-scene-assets   # default; holds downloads + renders
python3 scripts/blender/photoreal_scenes.py fetch     # download + sha256-check assets, convert STEP (gmsh venv)
python3 scripts/blender/photoreal_scenes.py paint     # screen/paper textures (macOS fonts)
python3 scripts/blender/photoreal_scenes.py render --preview            # 800x600 @ 64 spp, all seven
python3 scripts/blender/photoreal_scenes.py render desk-buddy --preview  # one scene
python3 scripts/blender/photoreal_scenes.py render --samples 768        # finals, 1600x1200
python3 scripts/blender/photoreal_scenes.py publish   # WebP 1600x1200 + 960x720 -> site/public/scenes/
python3 scripts/blender/photoreal_scenes.py manifest  # re-resolve Poly Haven files into scene-assets.json
python3 scripts/blender/photoreal_scenes.py render body-camera body-microphone body-speaker body-robot --samples 384
python3 scripts/blender/photoreal_scenes.py publish body-camera body-microphone body-speaker body-robot  # -> site/public/body/
```

The `body-*` slugs are studio product shots for the `/body` hero (one device on a seamless sweep,
manufacturer CAD only; sources in `docs/scene-asset-credits.md`). They publish to
`site/public/body/<camera|microphone|speaker|robot>.webp` and never touch `site/public/renders/`.
The 2026-12 finals rendered on the Mac CPU (about 6-8 min each at 384 spp).

Renders land in `$HACKSHOP_SCENE_CACHE/out/<slug>/final.png`. Finals were
rendered on one RunPod RTX 4090 (OptiX): upload the scripts, `paint/` and the
converted CAD, run `bash scripts/runpod.sh remote-setup` on the pod for Blender
5.3, then `fetch` and `render --blender /opt/blender/blender` there. On macOS the
Metal GPU is not visible inside the Claude Code sandbox, so run Blender outside
it. `--save-blend` keeps the `.blend` next to the render. `HS_DEBUG=1` prints
per-part bounds; `HS_CAM=x,y,z,tx,ty,tz,lens` overrides the shot for checks.

### Library pictures

`hero-<device-id>` scenes make the pictures in `site/public/renders/<device-id>/` for the devices in
the script's `HEROES` table, among them the StickS3, CoreS3, StackChan, reTerminal E1001 and E1002,
Echo Show 5 (1st and 2nd gen) and Echo Show 8 (1st gen). Do not remake those with `legacy-batch.py` or `catalog/batch.py`.

```bash
python3 scripts/blender/hero_screens.py $PAINT      # screens and case labels, one folder per device
B="blender -b --factory-startup -P scripts/blender/photoreal_scenes.py -- --cache $HACKSHOP_SCENE_CACHE"
$B --scene hero-m5stack-sticks3 --paint $PAINT/m5stack-sticks3 --out hero.png --samples 256 --res 1600x1200
$B --scene hero-m5stack-sticks3 --paint $PAINT/m5stack-sticks3 --out frames --samples 32 --res 960x720 --frames 0:72
```

`--glb PATH` also writes the web model; that is how the CoreS3, StackChan and Echo Shows get theirs. The StickS3
and reTerminal web models come from `site/lib/models/boards/` through `render.sh --export-only`, made
smaller with `gltf-transform optimize --compress quantize --texture-compress webp --texture-size 1024
--join false --flatten false --instance false --palette false --simplify false`.

The older procedural version (site GLBs in hand-built sets) is still in
`use_case_scenes.py` for reference.

## Known gaps

- The models are procedural primitives: cylinders, rounded boxes, a tube for
  the cable. Only the desk stand is real CAD (the STL). The detail pass adds
  fillets, ports, plugs and button caps, but there are no screw holes and no
  text/logos on the case.
- In the Muse Desk Orb assembly model the AMOLED disc sits slightly in front
  of the cover glass (glass 6.86-7.58 mm, panel 7.42-7.80 mm), so the screen
  is not behind glass there; the board model layers them correctly.
- Internal parts (PCB, chips, battery, speaker) are boxes/cylinders; they only
  matter for cut-away or exploded shots, which this script does not stage yet.
