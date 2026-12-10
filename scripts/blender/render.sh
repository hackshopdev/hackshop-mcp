#!/usr/bin/env bash
# One-shot product render pipeline:
#   site three.js model -> GLB (Node + GLTFExporter) -> Cycles stills/turntable (Blender) -> MP4/WebM (ffmpeg)
#
# Usage (from anywhere):
#   scripts/blender/render.sh [--model orb|board|<device-id>] [render_product.py args...]
#   scripts/blender/render.sh --export-only          # just write $OUT/glb/*.glb (+ .parts.json)
#
# Examples:
#   scripts/blender/render.sh --samples 64 --res 800x600 --frames 72 --turntable-res 480x360
#   OUT=/tmp/renders scripts/blender/render.sh --model board --no-turntable
#   scripts/blender/render.sh --cycles-device OPTIX          # NVIDIA (RunPod)
#
# Env:
#   OUT                    output root (default $TMPDIR/hackshop-blender-out)
#   BLENDER                blender binary (default: blender on PATH, then /opt/homebrew/bin/blender)
#   HACKSHOP_RENDER_DEPS   scratch dir for three/esbuild/@napi-rs/canvas (default $TMPDIR/hackshop-blender-deps)
#
# Nothing is installed into the repo: Node deps live in HACKSHOP_RENDER_DEPS.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
TMP="${TMPDIR:-/tmp}"
OUT="${OUT:-$TMP/hackshop-blender-out}"
DEPS="${HACKSHOP_RENDER_DEPS:-$TMP/hackshop-blender-deps}"
BLENDER="${BLENDER:-$(command -v blender || echo /opt/homebrew/bin/blender)}"

MODEL="orb"
EXPORT_ONLY=0
if [[ "${1:-}" == "--export-only" ]]; then
  EXPORT_ONLY=1
  shift
fi
if [[ "${1:-}" == "--model" ]]; then
  MODEL="$2"
  shift 2
fi
case "$MODEL" in
  orb) SLUG="muse-desk-orb" ;;
  board) SLUG="waveshare-esp32-s3-touch-amoled-1-75c" ;;
  *) SLUG="$MODEL" ;;  # any device id from site/lib/models/boards/index.ts
esac

mkdir -p "$DEPS" "$OUT"
# Resolve symlinks (macOS /tmp -> /private/tmp) so esbuild sees one copy of three.
DEPS="$(cd "$DEPS" && pwd -P)"
OUT="$(cd "$OUT" && pwd -P)"

THREE_VERSION="$(node -p "require('$ROOT/site/package.json').dependencies.three.replace(/^[^0-9]*/, '')")"
if [[ ! -d "$DEPS/node_modules/three" || ! -d "$DEPS/node_modules/esbuild" ]]; then
  echo "[render.sh] installing three@$THREE_VERSION, esbuild, @napi-rs/canvas into $DEPS"
  [[ -f "$DEPS/package.json" ]] || echo '{"name":"hackshop-render-deps","private":true,"type":"module"}' > "$DEPS/package.json"
  (cd "$DEPS" && npm install --no-audit --no-fund --cache "$DEPS/.npm-cache" \
    "three@$THREE_VERSION" esbuild @napi-rs/canvas)
fi

echo "[render.sh] bundling export-glb.ts"
NODE_PATH="$DEPS/node_modules" "$DEPS/node_modules/.bin/esbuild" "$ROOT/scripts/blender/export-glb.ts" \
  --bundle --platform=node --format=esm --target=node20 \
  --external:@napi-rs/canvas --outfile="$DEPS/export-glb.mjs" --log-level=warning

echo "[render.sh] exporting GLBs -> $OUT/glb"
# Every board model plus the orb assembly (~20 s); each gets a .parts.json sidecar.
HACKSHOP_ROOT="$ROOT" node "$DEPS/export-glb.mjs" --out "$OUT/glb" --model boards,orb
if [[ "$EXPORT_ONLY" == 1 ]]; then
  echo "[render.sh] --export-only: GLBs in $OUT/glb"
  exit 0
fi
[[ -f "$OUT/glb/$SLUG.glb" ]] || { echo "[render.sh] no GLB for --model $MODEL ($SLUG)" >&2; exit 2; }

echo "[render.sh] rendering $SLUG with $BLENDER"
"$BLENDER" -b --factory-startup -P "$ROOT/scripts/blender/render_product.py" -- \
  --in "$OUT/glb/$SLUG.glb" --out "$OUT/$SLUG" "$@"

echo "[render.sh] done: $OUT/$SLUG"
ls -la "$OUT/$SLUG"
