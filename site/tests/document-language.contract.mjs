import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const build = resolve(process.argv[2] ?? ".next", "server/app");
for (const [path, locale] of [
  ["index", "en"], ["ja", "ja"],
  ["devices/m5stack-stopwatch", "en"], ["ja/devices/m5stack-stopwatch", "ja"],
  ["muse/stopwatch", "en"], ["ja/muse/stopwatch", "ja"],
]) {
  const document = readFileSync(resolve(build, path + ".html"), "utf8");
  assert.equal(document.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1], locale, path);
}
