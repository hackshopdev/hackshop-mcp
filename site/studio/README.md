# Hackshop Studio

The /studio and /ja/studio pages host the English and Japanese editions of the Three.js workshop in a same-origin frame so the camera controls, canvas and physics loop are isolated from the rest of the site. Start in the tracker, use #assemble for its guided rehearsal, #build for Kitchen Calendar, or #camera-rover/3 for the third step of a guide. Both editions share the same part IDs and local progress. Some drawings and original files are in English. Physical validation is pending.

## Build

From the site directory run npm ci and npm run dev or npm run build. Both scripts run node studio/build.mjs first. When changing the standalone viewer during development, rerun that command and refresh the browser. The generated public/studio-assets/runtime directory is disposable. Keep the GLB, renders, tour and license notices in public/studio-assets.

The builder checks the four project records and compiles one ZIP per project. Models, downloads and print assets load from the existing public files as needed. The personal checklist and test log are combined with a pack in the browser. No server receives the user's checklist or simulation data.

To regenerate room.glb, run node studio/optimize-room.mjs with the full-resolution Room.glb path as its argument. The script optimizes textures in the exported Blender scene and retains the mesh data and prop metadata.

## Verification

Run node studio/eyes-check.mjs for detector, servo and adaptive rendering checks. Run node studio/motion-check.mjs to verify the reduced triangle counts and unmodified target against the original CAD data. On slow renderers the guide trims the workshop and loads a smaller triangle index for movement. Inspection at rest and the download use the full mesh. The lens always measures a 320 × 180 image.

With a local production server and Playwright Core plus Chrome available, set ORIGIN to the server origin and run node studio/browser-check.cjs. STUDIO_QA sets the output directory. The test opens an isolated browser, exercises the camera, validates ZIP downloads and checks a mobile viewport.

The original build data came from b7ec7a7 and the poster refresh from b967c75. See public/studio-assets/licenses for notices. Room surfaces use CC0 Poly Haven dark wood, brick wall 001, concrete floor 02 and blue plaster weathered. The procedural rig is a simulation. It cannot operate a real device.
