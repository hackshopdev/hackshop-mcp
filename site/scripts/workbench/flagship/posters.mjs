import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { site } from "../browser.mjs";
import { capture } from "./capture.mjs";

// The first two cards are cropped to 16:10 on the hub.
await capture("poster-frame.mjs", async page => {
  for (const pose of [
    ["kippo-a03", -27, 16, 1.06], ["voice-assistant", -34, 24, 1.02],
    ["co2-pod", -32, 17, 0.95], ["macro-pad", -34, 39, 0.96], ["magsafe-dock", -32, 17, 0.96],
  ]) {
    const image = await page.evaluate(args => window.poster(args), pose);
    writeFileSync(join(site, "public/workbench", pose[0], "poster.webp"), Buffer.from(image, "base64"));
    console.log(pose[0]);
  }
});
