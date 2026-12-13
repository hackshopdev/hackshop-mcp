# Robot guide production

The English and Japanese articles live in `site/lib/robot-guides`. The checklist, views, drawing references, tools and step checks come from the same records. The original two offline workshops use `export.py`. The voice assistant and camera use `lab.js`, `publish_pair.py` and the workflow below. Rebuild the print packages after re-exporting the offline workshops, which supply their original STLs.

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
