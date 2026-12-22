import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadBuildGuides } from "../src/build-guides/load.js";
import { loadCatalog } from "../src/catalog/load.js";
import type { FindBuildGuidesOutput } from "../src/core/build-guides.js";
import { loadPlatforms } from "../src/platforms/load.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { createToolRunner } from "../src/server.js";

const KITS = ["kippo-a03", "magsafe-dock", "macro-pad", "headphone-clamp", "acoustic-horn", "camera-arm", "cable-comb", "co2-pod"];
const BASE = "https://conjureanything.com/foundry/";
const { devices } = loadCatalog();
const platforms = loadPlatforms(devices);
const run = createToolRunner({ devices, platforms });
const kits = loadBuildGuides().filter((entry) => entry.id.startsWith("printable-"));

describe("Conjure Anything printable kits", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  it("lists all eight, credits the maker and never claims a physical build", () => {
    expect(kits.map((kit) => kit.url)).toEqual(KITS.map((slug) => BASE + slug));
    for (const kit of kits) {
      expect(kit.summary, kit.id).toMatch(/Conjure Anything/);
      expect(kit.evidence, kit.id).toMatch(/not physically built/);
      expect(kit.keywords.every((keyword) => keyword.includes(" ") || keyword === "macropad"), kit.id).toBe(true);
    }
  });

  it.each([
    ["a macro pad with four mechanical keys", "printable-macro-pad"],
    ["co2 gauge for my desk", "printable-co2-pod"],
    ["3d printed headphone holder under my desk", "printable-headphone-clamp"],
    ["pomodoro timer robot that looks at me", "printable-kippo-a03"],
    ["overhead camera arm for filming", "printable-camera-arm"],
  ])("%s finds %s", async (query, id) => {
    const out = (await run("find_build_guides", { query, limit: 3 })).out as FindBuildGuidesOutput;
    const match = out.matches.find((entry) => entry.id === id);
    expect(match, out.matches.map((entry) => entry.id).join()).toBeDefined();
    expect(match).toMatchObject({ prototype: true, tested_by_hackshop: false, status: "digital_prototype" });
    expect(match!.note).toMatch(/not physically built/);
  });

  it("documents every kit and its receipt", () => {
    const doc = readFileSync("docs/printable-kits.md", "utf8");
    for (const slug of KITS) expect(doc).toContain(`${BASE}${slug}`);
    expect(doc).toMatch(/receipt\.json/);
    expect(readFileSync("README.md", "utf8")).toContain("docs/printable-kits.md");
  });
});
