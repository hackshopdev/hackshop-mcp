"""Encode a seamless, five-second orbit of each catalog Blender GLB.

Install Python Playwright, Chrome, ffmpeg, and the website's npm dependencies.
Run `python scripts/blender/catalog/turntables.py [device ...]` after rendering
models. Use --follow to process arriving models, and --force to re-encode.
"""
import argparse
import ast
import base64
import json
import mimetypes
import subprocess
import time
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RENDERS = ROOT / "site/public/renders"
THREE = (ROOT / "site/node_modules/three").resolve()
FLOORS = {"readers":"#899791", "boards":"#818f86", "home":"#90978c",
          "computers":"#82929c", "wearables":"#a99a88", "displays":"#929a91"}
FPS = 24
FRAMES = 5 * FPS

# Six earlier illustrations already have project GLBs. Keep their original
# source geometry and give the recordings the same public URL convention.
LEGACY = {
    "clockworkpi-picocalc": ("renders/clockworkpi-picocalc", "#929a91", (.40, -1.45, .60)),
    "seeed-reterminal-sticky": ("renders/seeed-reterminal-sticky", "#929a91", (.40, -1.45, .60)),
    "waveshare-esp32-s3-touch-lcd-4-3b": ("renders/waveshare-esp32-s3-touch-lcd-4-3b", "#82929c", (.46, -1.45, .72)),
    "apple-ipad-mini-4": ("renders/apple-ipad-mini-4", "#929a91", (.35, -.80, 1.60)),
    "m5stack-stopwatch": ("bench/counter", "#82929c", (-.19, -1, .32)),
    "geekmagic-smalltv-ultra": ("bench/signal", "#82929c", (.55, -1.4, .65)),
}


def source_models():
    result = {}
    for group, floor in FLOORS.items():
        data = json.loads((HERE / (group + ".json")).read_text())
        # These modules import bpy. Inspect literal camera overrides without Blender.
        tree = ast.parse((HERE / (group + ".py")).read_text())
        cameras = {}
        for node in tree.body:
            if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "CAMERAS" for t in node.targets):
                try:
                    cameras = ast.literal_eval(node.value)
                except (ValueError, TypeError):
                    pass
        for device in data:
            result[device] = {"floorColor":floor,"cameraVector":cameras.get(device)}
    for device, (source, floor, vector) in LEGACY.items():
        result[device] = {"floorColor": floor, "cameraVector": vector, "source": source}
    return result


def encode(browser, device, settings):
    folder = RENDERS / device
    model = ROOT / "site/public" / settings.get("source", "renders/" + device) / "model.glb"
    folder.mkdir(exist_ok=True)
    output = folder / "turntable.mp4"
    temporary = output.with_suffix(".partial.mp4")
    page = browser.new_page(viewport={"width":640,"height":480})

    def serve(route):
        path = urlparse(route.request.url).path
        if path == "/":
            resource = HERE / "turntables.html"
        elif path == "/model.glb":
            resource = model
        elif path.startswith("/three/"):
            resource = (THREE / path[len("/three/"):]).resolve()
            if not resource.is_relative_to(THREE):
                return route.abort()
        else:
            return route.abort()
        if not resource.is_file():
            return route.abort()
        route.fulfill(path=resource, content_type=mimetypes.guess_type(resource.name)[0] or "application/octet-stream")

    started = time.monotonic()
    try:
        page.route("**/*",serve)
        page.goto("http://render.localhost/")
        page.wait_for_function("window.ready === true", timeout=20000)
        page.evaluate("settings => window.loadModel(settings)",settings)
        command = ["ffmpeg","-nostdin","-loglevel","error","-y","-f","image2pipe",
                   "-framerate",str(FPS),"-vcodec","mjpeg","-i","pipe:0","-an",
                   "-c:v","libx264","-threads","2","-crf","19","-preset","fast",
                   "-pix_fmt","yuv420p","-movflags","+faststart",str(temporary)]
        with subprocess.Popen(command,stdin=subprocess.PIPE) as encoder:
            try:
                for i in range(FRAMES):
                    jpeg = page.evaluate("f => window.frame(f)", i/FRAMES)
                    encoder.stdin.write(base64.b64decode(jpeg))
            finally:
                encoder.stdin.close()
            if encoder.wait() != 0:
                raise RuntimeError("FFmpeg failed for " + device)
        temporary.replace(output)
        print(f"{device}: {output.stat().st_size:,} bytes, {time.monotonic()-started:.1f}s", flush=True)
    finally:
        temporary.unlink(missing_ok=True)
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("devices", nargs="*")
    parser.add_argument("--follow", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    models = source_models()
    ranking = json.loads((ROOT / "site/lib/gallery-popular.json").read_text())
    queue = args.devices or list(dict.fromkeys([x for x in ranking if x in models] + sorted(models)))
    unknown = set(queue) - models.keys()
    if unknown:
        parser.error("Unknown catalog models: " + ", ".join(sorted(unknown)))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
        while queue:
            completed = []
            for device in queue:
                folder = RENDERS / device
                source = ROOT / "site/public" / models[device].get("source", "renders/" + device)
                model, output = source/"model.glb", folder/"turntable.mp4"
                if model.is_file() and (source / "poster.webp").is_file():
                    if args.force or not output.is_file() or model.stat().st_mtime > output.stat().st_mtime:
                        encode(browser,device,models[device])
                    completed.append(device)
            queue = [x for x in queue if x not in completed]
            if queue and not args.follow:
                raise SystemExit("Missing completed model renders: " + ", ".join(queue))
            if queue:
                time.sleep(4)
        browser.close()


if __name__ == "__main__":
    main()
