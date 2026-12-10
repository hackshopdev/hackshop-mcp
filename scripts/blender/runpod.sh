#!/usr/bin/env bash
# Batch-render every board model on one RunPod NVIDIA pod (OptiX), then
# publish the web outputs into site/public/renders/<device-id>/ with a
# manifest. Re-runnable; each step is idempotent.
#
# 0. Create ONE pod (RunPod console or the RunPod MCP create-pod tool):
#      GPU: 1x "NVIDIA GeForce RTX 4090", cloud SECURE (on-demand)
#      image: runpod/pytorch:1.0.2-cu1281-torch280-ubuntu2404   (any Ubuntu + CUDA image with sshd works)
#      gpu.minCudaVersion: 12.8, container disk: 40 GB, ports: ["22/tcp"]
#      env: PUBLIC_KEY=<contents of ~/.ssh/id_ed25519.pub>, NVIDIA_DRIVER_CAPABILITIES=all
#    Note the public IP and the external port mapped to 22 (get-pod: publicIp, portMappings["22"]).
#
# 1. From the repo root on your machine:
#      scripts/blender/runpod.sh all <ip> <port>             # export, upload, setup, render, fetch, publish
#    or step by step:
#      scripts/blender/runpod.sh export                      # GLBs -> $OUT/glb (local, ~20 s)
#      scripts/blender/runpod.sh upload  <ip> <port>         # scp GLBs + scripts to /workspace/job
#      scripts/blender/runpod.sh setup   <ip> <port>         # apt ffmpeg, pinned Blender, OptiX check
#      scripts/blender/runpod.sh render  <ip> <port> [ids]   # renders in a detached job; waits for it
#      scripts/blender/runpod.sh fetch   <ip> <port>         # scp results -> $OUT/pod/<id>/
#      scripts/blender/runpod.sh publish                     # -> site/public/renders/<id>/ + manifest.json
#
# 2. TERMINATE the pod (MCP delete-pod / console). Nothing is kept on it.
#
# Settings (env): HERO="--samples 256 --res 1600x1200 --dof 8"
#                 TURNTABLE="--frames 72 --turntable-res 960x720 --turntable-samples 64"
# Every board renders with --cycles-device OPTIX --require-device: a pod
# without an OptiX device fails loudly instead of falling back to the CPU.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
OUT="${OUT:-${TMPDIR:-/tmp}/hackshop-blender-out}"
REMOTE=/workspace/job
BLENDER_VERSION=5.3.0
BLENDER_URL="https://download.blender.org/release/Blender5.3/blender-${BLENDER_VERSION}-linux-x64.tar.xz"
# sha256 of blender-5.3.0-linux-x64.tar.xz, from download.blender.org/release/Blender5.3/blender-5.3.0.sha256
BLENDER_SHA256="${BLENDER_SHA256:-dacb8264197a3f7fda6001285a5a506fc97ee943881261c2c3bd63c882f22e05}"
HERO="${HERO:---samples 256 --res 1600x1200 --dof 8}"
TURNTABLE="${TURNTABLE:---frames 72 --turntable-res 960x720 --turntable-samples 64}"
SSH_OPTS=(-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o ServerAliveInterval=30)

ssh_pod() { local ip=$1 port=$2; shift 2; ssh "${SSH_OPTS[@]}" -p "$port" "root@$ip" "$@"; }

board_ids() {
  # Device ids from the board index imports (site/lib/models/boards/index.ts).
  sed -n 's/^import { \([A-Za-z0-9]*\) } from "\.\/\(.*\)";$/\2/p' "$ROOT/site/lib/models/boards/index.ts"
}

cmd_export() {
  OUT="$OUT" "$ROOT/scripts/blender/render.sh" --export-only
}

cmd_upload() {
  local ip=$1 port=$2
  ssh_pod "$ip" "$port" "mkdir -p $REMOTE/glb $REMOTE/scripts $REMOTE/out"
  scp "${SSH_OPTS[@]}" -P "$port" "$ROOT"/scripts/blender/{render_product.py,detail.py,runpod.sh} "root@$ip:$REMOTE/scripts/"
  scp "${SSH_OPTS[@]}" -P "$port" "$OUT"/glb/*.glb "$OUT"/glb/*.parts.json "root@$ip:$REMOTE/glb/"
}

cmd_setup() {
  local ip=$1 port=$2
  ssh_pod "$ip" "$port" "BLENDER_SHA256='$BLENDER_SHA256' bash $REMOTE/scripts/runpod.sh remote-setup"
}

cmd_render() {
  local ip=$1 port=$2
  shift 2
  local ids="${*:-$(board_ids | tr '\n' ' ')}"
  # Detached, so a dropped SSH session does not kill the batch.
  ssh_pod "$ip" "$port" "cd $REMOTE && HERO='$HERO' TURNTABLE='$TURNTABLE' setsid -f nohup bash scripts/runpod.sh remote-render $ids > render.log 2>&1 < /dev/null; echo started"
  until ssh_pod "$ip" "$port" "test -f $REMOTE/DONE"; do
    ssh_pod "$ip" "$port" "tail -n 1 $REMOTE/render.log" || true
    sleep 30
  done
  ssh_pod "$ip" "$port" "cat $REMOTE/DONE; cat $REMOTE/out/timings.tsv"
}

cmd_fetch() {
  local ip=$1 port=$2
  mkdir -p "$OUT/pod"
  # Web outputs + reports only (no raw frames).
  ssh_pod "$ip" "$port" "cd $REMOTE/out && tar cf - timings.tsv */hero.webp */poster.webp */turntable.mp4 */turntable.webm */render-report.json */blender.log 2>/dev/null" \
    | tar xf - -C "$OUT/pod"
  ls -la "$OUT/pod"
}

cmd_publish() {
  python3 "$ROOT/scripts/blender/publish_renders.py" --from "$OUT/pod" --glb "$OUT/glb" \
    --dest "$ROOT/site/public/renders" "$@"
}

# ---------------------------------------------------------------------------
# Remote side (runs on the pod)

remote_setup() {
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq ffmpeg xz-utils curl libxi6 libxkbcommon0 libsm6 libxrender1 libgl1 libegl1 \
    libxxf86vm1 libxfixes3 libxrandr2 >/dev/null
  if [[ ! -x /opt/blender/blender ]]; then
    cd /tmp
    curl -fsSL -o blender.tar.xz "$BLENDER_URL"
    curl -fsSL -o blender.sha256 "${BLENDER_URL%-linux-x64.tar.xz}.sha256"
    local got expected
    got=$(sha256sum blender.tar.xz | cut -d' ' -f1)
    expected=${BLENDER_SHA256:-$(grep "linux-x64.tar.xz" blender.sha256 | cut -d' ' -f1)}
    [[ "$got" == "$expected" ]] || { echo "Blender checksum mismatch: $got != $expected" >&2; exit 1; }
    echo "blender sha256 ok: $got"
    mkdir -p /opt/blender && tar -xJf blender.tar.xz -C /opt/blender --strip-components=1
    rm -f blender.tar.xz
  fi
  /opt/blender/blender --version | head -1
  nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader
  # Fail loudly if Cycles cannot see an OptiX device.
  /opt/blender/blender -b --factory-startup --python-expr '
import bpy
p = bpy.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.get_devices()
print("OPTIX devices:", [x.name for x in p.devices if x.type == "OPTIX"])
' > /tmp/optix.txt 2>&1 || true
  grep "OPTIX devices" /tmp/optix.txt
  grep -q "OPTIX devices: \['" /tmp/optix.txt \
    || { echo "NO OPTIX DEVICE (set NVIDIA_DRIVER_CAPABILITIES=all on the pod)" >&2; tail -20 /tmp/optix.txt >&2; exit 3; }
}

remote_render() {
  cd "$REMOTE"
  rm -f DONE
  printf "board\thero_s\tturntable_s\ttotal_s\tdevice\n" > out/timings.tsv
  local failed=0
  for id in "$@"; do
    local dir="out/$id"
    mkdir -p "$dir"
    echo "== $id $(date -u +%H:%M:%S)"
    # shellcheck disable=SC2086
    if /opt/blender/blender -b --factory-startup -P scripts/render_product.py -- \
        --in "glb/$id.glb" --out "$dir" --cycles-device OPTIX --require-device $HERO $TURNTABLE \
        > "$dir/blender.log" 2>&1; then
      python3 - "$dir/render-report.json" "$id" >> out/timings.tsv <<'PY'
import json, sys
r = json.load(open(sys.argv[1]))
h = r["renders"].get("hero", {}).get("seconds", "")
t = r["renders"].get("turntable", {}).get("seconds", "")
print(f"{sys.argv[2]}\t{h}\t{t}\t{r['total_seconds']}\t{r['device']}")
PY
      rm -rf "$dir/frames" "$dir/frames-flat" "$dir/hero.png"
      tail -n 1 out/timings.tsv
    else
      echo "FAILED $id (see $dir/blender.log)"; tail -n 20 "$dir/blender.log"; failed=$((failed + 1))
    fi
  done
  echo "failed=$failed $(date -u +%H:%M:%S)" > DONE
}

case "${1:-}" in
  export) cmd_export ;;
  upload) cmd_upload "$2" "$3" ;;
  setup) cmd_setup "$2" "$3" ;;
  render) shift; cmd_render "$@" ;;
  fetch) cmd_fetch "$2" "$3" ;;
  publish) shift; cmd_publish "$@" ;;
  all) cmd_export; cmd_upload "$2" "$3"; cmd_setup "$2" "$3"; cmd_render "$2" "$3"; cmd_fetch "$2" "$3"; cmd_publish ;;
  remote-setup) remote_setup ;;
  remote-render) shift; remote_render "$@" ;;
  *) sed -n '2,32p' "$0"; exit 2 ;;
esac
