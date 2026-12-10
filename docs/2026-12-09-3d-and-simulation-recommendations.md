# 3D, rendering, and simulation: assessment and what shipped locally

Status: implemented locally on 2026-12-09, not committed or deployed. Six assessment agents reviewed the viewer, the simulation engine, codebase health, the live Muse pages, and a Blender + RunPod pipeline design. Then seven implementation agents worked on separate sets of files.

## What changed

| Area | Change | Evidence |
|---|---|---|
| Offline renders | New Blender pipeline in `scripts/blender/`. It exports the site's own procedural models to GLB with three's GLTFExporter, adds detail in `detail.py` (filleted rims, USB-C receptacles, button caps, cable boots), then renders with Cycles. Output is a hero, a poster and a turntable. | All 15 boards with models rendered on one RunPod RTX 4090, about 45 s per board, about $0.44 total, pod terminated. Outputs are in `site/public/renders/` (12 MB) with `manifest.json`. |
| Muse pages | The studio render is now the board hero, the vendor photo is kept as a thumbnail and in JSON-LD, each board has its own OG card at `/og/muse/<slug>`, and "See inside" shows a poster first. On touch devices, three.js waits for a tap before loading. | `site/lib/renders.ts`, `site/components/renders/*`, `site/app/og/muse/[slug]/route.tsx`; 12 tests |
| Realtime viewer | Shared `createStudio()` with a procedural softbox environment and Neutral tone mapping. Adds a blurred contact shadow, physical glass, brushed and anodized metal, lazy outlines, recovery from WebGL context loss, and pixel ratio 1.5 on touch devices. The page no longer gets stuck scrolling: a plain wheel scrolls the page and ⌘/Ctrl+wheel zooms. | `site/lib/models/studio.ts`, `build.ts`, `ExplodedViewer.tsx`; 13 tests |
| Model data | Fixed an alpha bug in the screen texture, added black bezels (1.75C, C6, Indicator), native display resolutions, and port openings placed on the right face. | board files, `build.ts` |
| Page weight | `/api/img` resizes to WebP at fixed widths. ProductTile gets a srcset. three.js is removed from the homepage bundle by loading SimViewer through `next/dynamic`. | /muse images 3.5 MB → 679 KB; C5 LCP image 2.83 MB → 66 KB; board page JS 566 → 406 KB gz |
| Cost holes | `/api/diagram` (paid gpt-image-2 calls) is limited to 10/h per IP and 200/h globally. `/api/howto` is limited to 30/h per IP. Upstream errors are no longer leaked to the client. | `test/paid-route-limits.test.ts` |
| Drift | One safety rule (the `vendor-docs` label had drifted between copies), a telemetry tool list derived from the tool registry (it covered 3 of 12 tools), and dead `get_build_plan.ts` removed. | 9 tests |
| Simulation | Desk gadgets no longer get a fake robot base. New MuJoCo **stand stability** sim (`cad/stability.py`, `POST /cad/verify-stability`) with press, cable-tug and tilt tests. The 2D tip estimate now accounts for COM height and agrees with MuJoCo to within 1°. The retired agent model is replaced with `claude-sonnet-5-5`, configurable through `HACKSHOP_SIM_AGENT_MODEL`. | sim-worker 113 tests (87 before) |

Verification: root vitest has 584 passing and 1 failing. The failure is `qa3-docs` flagging a `/Users/` path in the untracked `docs/2026-09-06-robot-workflow-proposal.md`; it is unrelated to this work. Root and site `tsc` are clean, `next build` passes, and sim-worker pytest has 113 passing.

## Key finding: the printed stands are too light

| Device | Tips/slides at a top-edge press | Cable tug | Desk tilt |
|---|---|---|---|
| 1.75C orb | 0.135 N tip | 0.19 N slide | 19.5° |
| StickC Plus2 | 0.085 N tip | 0.10 N slide | 19.5° |
| StickS3 | 0.097 N tip | 0.12 N slide | 19.5° |
| C6 AMOLED 1.8 | 0.137 N slide | 0.04 N spin (forward/back pull), 0.14 N sideways | 19.5° |

A light touchscreen tap is about 0.3–1 N, so these stands will skate or tip when someone uses them. The slide forces match friction × weight (0.35 × ~0.5 N). Hand-calculated tip forces match MuJoCo to within about 5%. Masses for the orb and the C6 are estimates.

Fix: add a ballast pocket (coins or M8 washers) and silicone-foot recesses to `stand.py`, then gate fab.json on `verify-stability`. Reaching about 1 N needs roughly 75–130 g of ballast with silicone feet; this is a hand estimate and has not been simulated.

## Recommended next steps (ranked)

1. **Weighted stand v2.** Add a ballast pocket and feet recesses in `stand.py`, regenerate STEP/STL, and publish stability verdicts in fab.json and on the board page.
2. **Deploy.** Deploy the sim-worker (new route and model ID) and the site. sharp ships as Next's optional dependency; list it in `site/package.json` explicitly.
3. **Shared rate limiting.** The current limits live in each instance's memory. Move them to Upstash or Vercel KV so they hold across Vercel instances.
4. **Defer Clerk.** It loads about 740 KB decoded on logged-out pages. Mount `ClerkProvider` only when there is a session cookie or the user clicks sign-in. This touches ProjectNav, GetPartsPanel, ideas/* and project-sync.
5. **GLBs in the realtime viewer.** Generalize `part.stl` into `mesh: {url, node, matrix}` so Blender-baked meshopt/KTX2 GLBs (with baked AO) can replace procedural parts while explode, labels and picking keep working.
6. **Model coverage.** 10 of 22 Muse boards have no 3D model (BOX-3, CoreS3 and Core2 matter most). The C5 DevKitC, AIPI Lite and reTerminal models are still plain shapes. Use vendor STEP files where the license allows; the pipeline renders anything that has a model.
7. **Simulation next.** Make client trajectory replay the default and offer mp4 on request, which removes the 55 s OSMesa render from the critical path. Then add a MuJoCo-WASM "poke the orb" toy built on the stability scene. Then an articulated manipulate slice using `cad/mjcf.py`.
8. **One core package.** Replace the `src/core` → `site/lib/core` copy (sync by hand with a one-way test) with an npm workspace package.

## Blender's role

Blender is the **look** layer: materials, detail, Cycles stills, turntables, and later baked AO and compressed GLBs. It is not the physics source. build123d stays the parametric source of truth for printed parts and inertia (MuJoCo agrees with OpenCascade to under 0.002%). Render locally on an M-series Mac for look development, about 5× slower than a 4090. Use one RunPod 4090 for batch runs: the whole catalog renders in about 15 minutes for under $1 (`scripts/blender/runpod.sh`). Google Colab isn't needed.
