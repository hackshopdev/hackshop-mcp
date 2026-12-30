import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { CommunityBuildEntry, communitySetupPath } from "../src/core/build-guides.js";
import type { FindBuildGuidesOutput } from "../src/core/build-guides.js";
import type { PlanGadgetOutput } from "../src/core/plan-gadget.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import { buildHref } from "../site/lib/community/builds";
import { SETUPS_JA } from "../site/lib/community/setups-ja";
import { languagePaths } from "../site/lib/japanese/paths";

const json = (file: string) => JSON.parse(readFileSync(join(process.cwd(), file), "utf8"));
const setups = CommunityBuildEntry.array().parse(json("community-builds.json")).filter((entry) => entry.setup);
const runTool = createToolRunner({ devices: loadCatalog().devices, platforms: Platforms.parse(json("platforms.json")) });
const JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/;

describe("community builds with a full setup", () => {
  it("has some, each with hardware pairs, steps and an example", () => {
    expect(setups.length).toBeGreaterThan(0);
    for (const { id, setup } of setups) {
      expect(setup!.pairings.length, id).toBeGreaterThan(1);
      expect(setup!.examples.length, id).toBeGreaterThan(0);
      expect(new Set(setup!.examples.map((example) => example.url)).size, id).toBe(setup!.examples.length);
    }
  });

  it("has Japanese text for every English line", () => {
    expect(Object.keys(SETUPS_JA).sort()).toEqual(setups.map((entry) => entry.id).sort());
    for (const { id, setup, safety_notes } of setups) {
      const ja = SETUPS_JA[id]!;
      for (const key of ["software", "pairings", "steps", "problems", "examples"] as const) {
        expect(ja[key], `${id} ${key}`).toHaveLength(setup![key].length);
      }
      expect(ja.safety_notes, id).toHaveLength(safety_notes.length);
      for (const text of Object.values(ja).flat()) expect(text, id).toMatch(JAPANESE);
    }
  });

  it("has its own page in both languages", () => {
    for (const entry of setups) {
      expect(buildHref(entry, "en")).toBe(communitySetupPath(entry.id));
      expect(languagePaths(communitySetupPath(entry.id))).toEqual({ en: `/community/builds/${entry.id}`, ja: `/ja/community/builds/${entry.id}` });
    }
  });

  it("gives agents the setup when they search, and only its link in a plan", async () => {
    const found = (await runTool("find_build_guides", { query: "xiaozhi" })).out as FindBuildGuidesOutput;
    expect(found.matches[0]!.id).toBe("xiaozhi-esp32-voice-assistant");
    expect(found.matches[0]!.setup!.steps.length).toBeGreaterThan(2);
    expect(found.matches[0]!.setup_url).toMatch(/\/community\/builds\/xiaozhi-esp32-voice-assistant$/);

    const listed = (await runTool("find_build_guides", { kind: "community_build", limit: 50 })).out as FindBuildGuidesOutput;
    expect(listed.matches.some((match) => match.setup)).toBe(false);

    const plan = (await runTool("plan_gadget", { idea: "a xiaozhi voice assistant" })).out as PlanGadgetOutput;
    expect(JSON.stringify(plan)).not.toContain('"problems"');
  });
});
