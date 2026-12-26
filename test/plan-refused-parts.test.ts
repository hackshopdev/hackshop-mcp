import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import type { PlanGadgetOutput } from "../src/core/plan-gadget.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import { warningSummaryJa } from "../site/lib/japanese/PlannerCopy";

const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")));
const runTool = createToolRunner({ devices, platforms });

async function plan(idea: string, use_case?: string): Promise<PlanGadgetOutput> {
  const result = await runTool("plan_gadget", { idea, ...(use_case ? { use_case } : {}) });
  expect(result.isError).toBeUndefined();
  return result.out as PlanGadgetOutput;
}

describe("plan_gadget reads refused parts as refused", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  it.each([
    "family calendar on my fridge, no microphone or camera",
    "family calendar on my fridge, no mic, no camera",
    "family calendar on my fridge without a mic or a camera",
    "family calendar on my fridge with no camera, mic or speaker",
    "family calendar on my fridge. I don't want a camera or microphone",
    "camera-free and mic-free family calendar on my fridge",
    "冷蔵庫のカレンダー、カメラもマイクもなし",
  ])("%s", async (idea) => {
    const out = await plan(idea);
    expect(out.inferred_needs).toContain("big-screen");
    expect(out.inferred_needs).not.toContain("voice");
    expect(out.inferred_needs).not.toContain("camera");
  });

  it.each([
    ["no screen and a camera", ["camera"]],
    ["a camera with no screen", ["camera"]],
    ["no camera, but I want to talk to it with a microphone", ["voice"]],
    ["desk voice assistant with a camera", ["voice", "camera"]],
  ])("%s still asks for %j", async (idea, needs) => {
    expect((await plan(idea)).inferred_needs).toEqual(expect.arrayContaining(needs));
  });

  it("leads with the fridge calendar board and says its microphone is there", async () => {
    const out = await plan("Family calendar, glanceable, no microphone or camera, battery powered, under $150", "fridge-calendar");
    expect(out.fit).toBe("all");
    expect(out.picks[0]?.device_id).toBe("seeed-reterminal-e1001");
    expect(out.warnings.join(" ")).toMatch(/E1001.*has a microphone on its board/);
    expect(out.warnings.map(warningSummaryJa).join(" ")).toMatch(/マイクが付いています/);
    expect(out.warnings.join(" ")).not.toMatch(/has a camera/);
  });

  it("stays quiet about the microphone when nobody ruled it out", async () => {
    expect((await plan("e-ink calendar on the fridge")).warnings.join(" ")).not.toMatch(/microphone/);
  });
});
