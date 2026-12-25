# Workbench flagship demos

Run the following commands from `site/` with the site dependencies installed. The renderer uses an installed Chrome channel, hardware WebGL 2, FFmpeg with libx264, and FFprobe. Set `CHROME_CHANNEL` to select a different installed channel.

```sh
node scripts/workbench/flagship/render.mjs x --preview
node scripts/workbench/flagship/render.mjs yt --preview
node scripts/workbench/flagship/render.mjs x
node scripts/workbench/flagship/render.mjs yt
```

The preview samples the middle of every shot. The two full renders write H.264 videos to `ready-to-post-mp4s/w11-demos/` beside the repository. A complete decode checks each export and produces a 16-frame contact sheet, capture settings, peak readings and a SHA-256 digest in `qa-proof/hackshop-w11/`. Review both sheets before posting.

The frame clock drives the same Bench, GLBs, screen animations and pin paths used by the site. The compositions share shot definitions but have separate cut times, camera framing, captions and ruler placement. The disclosure stays on screen throughout. The included 12-second stereo FLAC is an original Sound-generated collection of isolated switches, servo movements and mechanical clicks. The mix trims and synchronizes those recordings at 48 kHz. The render does not require network access beyond loopback.

Pass `--keep` to retain an intermediate picture track. Pass `--master` to repeat the mix and checks on a retained track after adjusting the sound edit. Font metrics and shader rasterization may vary across hosts.

## Hub images and interactive proof

`node scripts/workbench/flagship/posters.mjs` updates the five 1200 × 900 WebP images in `public/workbench/`. It uses a paused camera and 56 accumulated samples per kit.

After a production build, start the site with `npm start -- --hostname 127.0.0.1 --port 3248`. Run `npm run workbench:qa -- --flagship` in a second terminal. Use `BENCH_ORIGIN` for a different loopback port and `BENCH_PROOF` to override the destination. The browser checks both viewport sizes at 2× device scale and saves screenshots in CSS pixels. It exercises the assembly ruler, labels, selected trace, camera controls and cost calculator. The phone viewport uses touch emulation in Chromium.
