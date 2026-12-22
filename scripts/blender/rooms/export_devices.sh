#!/usr/bin/env bash
# Write the detailed device models that photoreal_scenes.py builds from the makers' CAD to <cache>/devices/<id>.blend,
# where room_lib.device() picks them up.   usage: export_devices.sh CACHE [PAINT_ROOT]
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"; cache="$1"; paint="${2:-$cache/paint}"
one() { # scene slug, id, folder with its screen art
  blender -b --factory-startup -P "$here/photoreal_scenes.py" -- --scene "$1" --cache "$cache" --paint "$3" --out /dev/null \
    --device "$cache/devices/$2.blend" 2>&1 | grep -E "device written|Error|error:" || echo "FAILED $2"
}
one fridge-calendar seeed-reterminal-e1001 "$cache/paint" &
one old-echo-muse-speaker amazon-echo-show-5 "$cache/paint" &
one tool-usb-driver seeed-xiao-esp32s3 "$cache/paint" &
for id in m5stack-cores3 m5stack-sticks3 seeed-sensecap-watcher seeed-respeaker-lite-xiao-esp32s3; do one "hero-$id" "$id" "$paint/$id" & done
one hero-anycubic-kobra-3-rinkhals anycubic-kobra-3 "$paint/teardowns" &
wait
