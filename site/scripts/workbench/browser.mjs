import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const site = fileURLToPath(new URL("../../", import.meta.url));
export const qa = resolve(site, "../../qa-proof/hackshop-workbench");
export const out = resolve(site, "../../ready-to-post-mp4s/hackshop-workbench-batch2");

export function launch() {
  return chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome", headless: true,
    args: ["--enable-gpu", "--ignore-gpu-blocklist", "--disable-background-timer-throttling",
      ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])],
  });
}

export function watch(page) {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" || (message.type() === "warning" &&
        /webgl|shader|INVALID_|context lost/i.test(message.text()))) errors.push(message.text());
  });
  return () => {
    if (errors.length) throw Error([...new Set(errors)].join("\n"));
  };
}
