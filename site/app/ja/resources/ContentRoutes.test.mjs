import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const directory = new URL("../", import.meta.url);
for (const route of ["about", "contact", "privacy", "terms", "resources", "firmware", "reverse-engineering", "resources/[slug]", "firmware/[slug]", "reverse-engineering/[slug]"]) {
  test("Japanese route " + route + " declares localized metadata", () => {
    const page = new URL(route + "/page.tsx", directory);
    assert.ok(existsSync(page), route + " is missing");
    assert.match(readFileSync(page, "utf8"), /japaneseMetadata\(/);
  });
}
