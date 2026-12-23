# Workbench Shorts

Run the commands from `site/` after `npm ci`. The renderer uses an installed Chrome channel, hardware WebGL 2, FFmpeg with libx264, and FFprobe on PATH. Set `CHROME_CHANNEL` to choose another installed Playwright channel. The default is `chrome`.

```sh
npm run workbench:shorts -- --preview
npm run workbench:shorts
npm run workbench:shorts -- 02 06
npm run workbench:shorts -- --verify
```

The first command renders six preview frames per film. The second produces the batch. The third rebuilds selected films and rechecks the other available MP4s. The last requires all ten films and refreshes the checks, sheets and manifest without encoding again. Output directories are siblings of the repository.

- `ready-to-post-mp4s/hackshop-workbench-batch2/` holds the MP4s and `schedule-manifest.json`. Day numbers are a suggested publishing order. Nothing is posted.
- `qa-proof/hackshop-workbench/` holds capture metadata, preview strips, decoded contact sheets and the browser checks.

The capture page is served on an ephemeral loopback port. It imports the same Bench class, kit data, GLBs, screen animations and cost functions as the website. The frame number controls camera interpolation, part movement, wire pulses, captions and sound. No GPU readback is needed on the live website. Font metrics and GPU rasterization can vary by host.

The final pass adds the procedural stereo mix, writes BT.709 metadata to H.264 and MP4, checks decoded true peak and integrated loudness, decodes all frames and produces a contact sheet for visual inspection. Keep the digital prototype disclosure and refresh the dated seller comparison in `stories.mjs` before reusing it in a later campaign.

## Browser proof

Run `npm run build` then `npm start -- --hostname 127.0.0.1 --port 3248`. In another terminal run `npm run workbench:qa`. Set `BENCH_ORIGIN` for a different localhost port. The script uses clean contexts, blocks external requests, checks for shader and runtime errors, and exercises the hub, exploded views, pin cards, camera controls and cost calculator at 1440 × 900 and 390 × 844.
