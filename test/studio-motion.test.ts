import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("Studio adaptive rendering against the published camera guide", () => {
  it.each([
    ["eyes-check.mjs", "restored workshop layers"],
    ["motion-check.mjs", "motion triangles"],
  ])("runs %s with the website's own Three.js modules", (file, receipt) => {
    const result = execFileSync(process.execPath, [join("site", "studio", file)], { encoding: "utf8" });
    expect(result).toContain(receipt);
  }, 30000);
});
