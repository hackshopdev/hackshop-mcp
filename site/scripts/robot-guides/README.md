# Robot guide production

The English and Japanese articles live in `site/lib/robot-guides`. The checklist, views, drawing references, tools and step checks come from the same records. The original two offline workshops use `export.py`. The voice assistant and camera use `lab.js`, `publish_pair.py` and the workflow below. `guide-steps.js` lists the parts, camera direction and part positions that each step shows in the four `lab.js` guides. A test checks those names against `model.bin`. Rebuild the print packages after re-exporting the offline workshops, which supply their original STLs.

## Inputs

Use a scratch directory in place of `$REF`. The manufacturer URLs and SHA-256 hashes of the uncompressed STEP files are in `scene.py` and the published `cad.json` reports. Save the Seeed file as `voice.step` and extract Waveshare's `PT v6.step` as `wave.step`. Its root is labeled PT v5. Compare the revision and the bounding box before changing any child indices. The web model omits two small driver-board faces. The buyer must check the actual kit. The articulated meshes and Blender scenes illustrate the assembly and are unsuitable as fabrication masters.

## Build

From the repository root, use Python 3.12 with build123d 0.13, Pillow, ReportLab and NumPy. Install the root and site npm dependencies. Run the following commands with the PrusaSlicer 2.9.8 executable in `$SLICER` and Blender 5.3 on PATH.

```sh
s=site/scripts/robot-guides
p=site/public/robot-guides
for project in voice-assistant tracking-camera twin-arm-table; do
  python "$s/print_parts.py" "$project" "$p/$project"
done
python "$s/slice.py" "$SLICER"
python "$s/scene.py" "$REF"
blender -b --python-exit-code 1 -P "$s/studio.py" -- "$REF"
node_modules/.bin/esbuild "$s/lab.js" --bundle --minify --legal-comments=inline --format=esm --outfile="$p/lab.js"
python "$s/publish_pair.py" "$REF"
npm test
npm --prefix site run build
```

The test slice reads one geometry-only 3MF at a time. The 3MF vertices are copied from the STL with only a build-plate translation. Check the slice reports and inspect the layers in a profile for the real printer. The scripts discard G-code. Both print packs for the original projects use their unchanged published meshes.

Record each 12-second simulation demo separately from the browser at 1920 × 1080 when the controls change. Show the digital prototype label throughout. Compare bare and wide footprints at 25 degrees or change the pan speed during a sweep. Verify every step, drawing, proof and localized link on the built website. Check the PDF ruler against 100 mm at actual size before using a printed template.

### Voice assistant geometry only

`voice-only` skips the camera meshes and also writes the case STLs in `site/public/cad/seeed-respeaker-lite-xiao-esp32s3/case`, which the voice node recipe uses. `scene-only` saves the Blender scene without rendering, so the published pictures stay as they are.

```sh
g=voice-assistant
python "$s/scene.py" "$REF" voice-only
blender -b --python-exit-code 1 -P "$s/studio.py" -- scene-only "$REF"
python "$s/publish_pair.py" "$REF" "$g"
```

### Text-only changes

The published bundle already holds what `publish_pair.py` needs from Blender, so one guide can be rebuilt after a text or drawing change. The PDF takes its pictures from the published JPEG files, which keeps the voice assistant pictures made by `scripts/blender/rooms/publish.py`.

```sh
p=site/public/robot-guides
g=voice-assistant
unzip -o "$p/$g/kit.zip" "$g.blend" -d "$REF"
cp "$p/$g/model.bin" "$REF/$g.mesh.gz"
python site/scripts/robot-guides/publish_pair.py "$REF" "$g"
```

## Mini V1 and CoreS3 guides

For the scanner and plant caretaker, keep the file names in the guide JSON, diagrams, viewer and print reports in sync. Use an empty scratch folder in `$REF`. These commands regenerate the Hackshop accessories and assembly shots. The shell geometry is illustrative. Only the named fixture solids feed the local slicer.

```sh
s=site/scripts/robot-guides
p=site/public/robot-guides
python "$s/fixtures.py" "$REF"
for ext in stl step; do
  cp "$REF/gauge.$ext" "$p/3d-scanner/"
  cp "$REF/fork.$ext" "$REF/dock.$ext" "$p/plant-caretaker/"
done
python "$s/slice.py" "$SLICER" field
python "$s/field_scene.py" "$REF"
blender -b --python-exit-code 1 -P "$s/studio.py" -- field "$REF"
for slug in 3d-scanner plant-caretaker; do
  blender -b "$REF/$slug.blend" --python-exit-code 1 -P "$s/workbench.py" -- "$slug" "$REF" 2048 36
  blender -b "$REF/$slug.blend" --python-exit-code 1 -P "$s/workbench.py" -- "$slug" "$REF" 1664 24 detail
  cp "$REF/$slug.jpg" "$p/$slug/poster.jpg"
  cp "$REF/$slug-detail.jpg" "$p/$slug/detail.jpg"
done
node_modules/.bin/esbuild "$s/lab.js" --bundle --minify --legal-comments=inline --format=esm --outfile="$p/lab.js"
python "$s/publish_pair.py" "$REF" field
```

The V1 source library lives in `3d-scanner/cad.json`. To audit it, extract the new print archive and run `python fetch_v1.py --all` inside it. Compare each file in the source orientation in PrusaSlicer 2.9.8 on a 256 mm square bed. The reports use 0.4 mm nozzle, 0.2 mm first and later layers, PLA density 1.24, 3 walls, 20% rectilinear, no skirt. Enable supports only on 01 and 07b. The ring also has a recorded comparison with supports disabled. Keep supplier files linked by immutable revision. Recheck every mass, support decision and hash when changing files. Preserve separate test slices and physical verification status.

For the caretaker, put Caretaker.ino in a Caretaker directory. Verify with `arduino-cli compile -b esp32:esp32:m5stack_cores3 Caretaker` using esp32 3.3.12, M5Unified 0.3.1 and M5GFX 0.3.1. No board is connected in this test. The on-device firmware requires confirmation before each pulse. The weekly model never controls a pump.

For the two 12-second screen recordings, compare zero and 35 degrees on the second scan pass and compare 25 and 100 mL of usable water. Keep the unbuilt status legible. Recheck localized routes, source downloads and the A4 scale after repackaging.

## Refresh both interactive editions

After exporting the original guides, or changing a template, viewer control or translated step, run `node site/scripts/robot-guides/editions.mjs` with the website dependencies installed. An optional output directory lets you inspect the resulting HTML, JSON and JavaScript before copying them to `site/public/robot-guides/`. The two original field guides retain the exact export identifiers and file aliases from their English books. Run `npm test -- test/guide-standalone.test.ts test/player-locale.test.ts test/field-lab-locale.test.ts` to check the output.

The camera rover and twin-arm table load web editions of the original offline physics experiments from `lab.bin`. The Japanese viewer includes the display copy in `*.lab-ja.json`. The adapter in `lab-text.js` updates text and accessible names when a panel is drawn. It leaves entered text, simulation code, numbers and downloads in place. The English parser still receives an English example when a preset is selected. Recheck the wording against the visible controls after replacing an experiment. The on-screen parts panels use the latest dated price from the guide. The original downloadable experiments retain their historical notes.

After running the editions script, run `npm test -- test/prototype-controls.test.ts test/guide-shopping.test.tsx test/player-locale.test.ts test/studio-field-ja.test.ts`. In both languages check a failed download and retry, the rover's 190 mm shelf example, and the table's 90 g preset. Check that the return button takes the reader back to the same assembly step. When changing a source in a parts list, verify its item ID in `site/lib/robot-guides/offers.ts` and check the destination on the seller's site.

### Japanese workshop documents

Install dependencies in `site/` and use a Chromium installation with Noto Sans CJK JP available. From the repository root, rebuild the viewer editions, then the print editions and check their contents.

```sh
node site/scripts/robot-guides/editions.mjs
CHROME_PATH=/path/to/chromium node site/scripts/robot-guides/print-ja.mjs
npm test -- test/workshop-documents.test.ts test/player-locale.test.ts test/guide-standalone.test.ts test/studio-editions.test.ts
```

The first command also writes five Japanese diagram SVGs per guide, the CSV checklists and connection tables, and the scanner tables. The second command reads those files in `site/public/robot-guides` and writes six 21-page Japanese PDFs. Give it an output directory argument to inspect the PDFs separately. Check the quoted part numbers, units and drawing labels against the source. Open each PDF and check the page breaks, Japanese text, step links and reference links.

The diagrams are illustrations. Keep the original A4 template PDF at its original scale and verify the printed 100 mm line before using it. Preserve the original CAD files, offline ZIPs and English downloads. Studio uses the Japanese files under the original archive names so existing file references continue to work.

### Adapting the two web experiments for slow displays

The web copies use the original workshop scenes and physics. After three consecutive slow frames on a compatible renderer, the moving view uses a single-sample buffer capped at 225,000 pixels and skips real-time shadows. At rest the original renderer draws the complete image again. This does not change the offline ZIPs or the film entry points.

After running `export.py`, save the reviewed, unmodified arm experiment as `$ORIGINAL_ARM` outside the output directory. Use the trusted original workshop source folders `phone-rover/` and `arm-table/` with their matching installed dependencies under `$SCRIPTS` and the corresponding HTML releases under `$EXPORTS`. Those production inputs are separate from this repository. The compiler verifies each original app against its export before rebuilding the live view.

```sh
s=site/scripts/robot-guides
p=site/public/robot-guides
node "$s/compile-experiment.mjs" "$SCRIPTS" "$EXPORTS" "$REF"
CHROME_PATH=/path/to/chromium node "$s/check-physics.mjs" "$ORIGINAL_ARM" "$REF/twin-arm-table/lab.bin"
for slug in camera-rover twin-arm-table; do
  cp "$REF/$slug/lab.bin" "$p/$slug/lab.bin"
done
npm test -- test/experiment-frames.test.ts test/field-lab-locale.test.ts test/robot-guides.test.ts
```

Run the offline comparison on trusted files only. It checks arm poses, velocities, loads, slip, placement and reset at matching simulation ticks. In both viewer languages test the rover shelf and floor-strip presets, compare travel at 4 seconds, try the controls on narrow and wide views, pause and confirm that still images regain full detail. Recheck the film export separately when its source changes.

The editions script also adds the initial poster, local PDF and reload link in both languages. On a slow connection, verify that the first visible control responds while the 3D model is still loading. Block `player.js` or `lab.js` to check the static fallback. Delay the sequence file separately, then confirm the first selection opens the drawing or parts list. Rebuild both public editions whenever either viewer changes.

### Switching views during a model download

After generating both editions, run the browser check on the same machine as the generated files.

```sh
CHROME_PATH=/path/to/chromium node site/scripts/robot-guides/check-viewer-load.mjs
```

The check serves only local assets inside an isolated browser. It holds back the model while a reader picks a drawing or still, then releases or fails the transfer. The selected view must stay visible. Returning to 3D starts a renderer at the chosen step. The Japanese phone layout and English desktop layout cover both players.
