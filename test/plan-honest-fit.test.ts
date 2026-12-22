import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { allInStock } from "./helpers/stock.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import type { PlanGadgetOutput } from "../src/core/plan-gadget.js";
import { planGadget as sitePlanGadget, planGadgetInput as sitePlanInput } from "../site/lib/core/plan-gadget";
import { loadCoreContext } from "../site/lib/mcp/context";

const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")));
const runTool = createToolRunner({ devices, platforms });
const runInStock = createToolRunner({ devices: allInStock(devices), platforms });

async function plan(idea: string, run = runTool): Promise<PlanGadgetOutput> {
  const result = await run("plan_gadget", { idea });
  expect(result.isError).toBeUndefined();
  return result.out as PlanGadgetOutput;
}

const guideIds = (out: PlanGadgetOutput) => out.see_also.build_guides.map((guide) => guide.id);
const toolNames = (out: PlanGadgetOutput) => out.see_also.tools.map((tool) => tool.tool);

// The ideas from the live hosted-MCP test of plan_gadget.
const IDEAS = [
  "desk voice assistant under $50",
  "pocket push-to-talk remote",
  "robot lawnmower for my backyard",
  "automatic plant watering system",
  "desktop 3D scanner",
  "camera rover I can drive around the house",
  "two-arm robot that folds laundry",
  "weather station on my balcony",
  "smart mirror in the bathroom",
  "a drone that follows me",
  "e-ink calendar on the fridge",
  "automatic pet feeder with a camera",
  "home security camera that only records people",
  "air quality monitor for the bedroom",
  "a talking toy for my kid",
  "wearable badge that shows my status",
  "LED art wall that reacts to music",
  "garage door opener I can control by voice",
  "turn my old Android phone into a robot brain",
  "reuse my old Kindle as a dashboard",
  "flash custom firmware on my Echo Dot",
  "Raspberry Pi robot car with obstacle avoidance",
  "local Home Assistant voice satellite, no cloud",
  "under $25, no screen, hidden in a shelf",
  "no budget limit, the best camera body you can make",
  "机の上に置ける話せるロボット",
  "asdf qwerty",
];

// Ideas that already worked before honest fit; their picks must not move
// (stock aside: test/plan-stock.test.ts).
const STABLE_PICKS: Record<string, string[]> = {
  "desk voice assistant under $50": ["freenove-fnk0104b", "waveshare-esp32-s3-touch-amoled-1-75", "aipi-lite"],
  "pocket push-to-talk remote": ["m5stack-sticks3", "aipi-lite", "m5stack-stopwatch"],
  "e-ink calendar on the fridge": ["seeed-reterminal-e1001", "seeed-reterminal-e1002", "seeed-reterminal-e1003"],
  "air quality monitor for the bedroom": ["seeed-sensecap-indicator", "espressif-esp32-c6-devkitc-1", "ideaspark-esp32-1-9-lcd"],
  "wearable badge that shows my status": ["m5stack-stickc-plus2", "m5stack-sticks3", "aipi-lite"],
  "Raspberry Pi robot car with obstacle avoidance": ["raspberry-pi-zero-2w", "raspberry-pi-4b", "raspberry-pi-5"],
  "local Home Assistant voice satellite, no cloud": ["espressif-esp32-s3-box-3", "home-assistant-voice-pe", "seeed-respeaker-lite-xiao-esp32s3"],
};

describe("plan_gadget honest fit", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  it.each(IDEAS)("%s: relevant picks, or an honest non-'all' fit with a warning or see_also", async (idea) => {
    const out = await plan(idea);
    expect(["all", "partial", "none", "unknown"]).toContain(out.fit);
    expect(Array.isArray(out.out_of_scope)).toBe(true);
    expect(out.see_also).toEqual({ build_guides: expect.any(Array), tools: expect.any(Array), devices: expect.any(Array) });
    const top = out.picks[0];
    // Relevant: the top pick meets a recognised need, or (no need named) fits the asked size and budget.
    const relevant = top !== undefined && (
      top.needs_met.length > 0 ||
      (out.inferred_needs.length === 0 && top.fits_size === true && top.within_budget !== false)
    );
    const honest = out.fit !== "all" && (out.warnings.length > 0 || out.see_also.build_guides.length > 0 || out.see_also.tools.length > 0);
    expect(relevant || honest, JSON.stringify({ fit: out.fit, needs: out.inferred_needs, warnings: out.warnings })).toBe(true);
    // A fit of "all" never comes with something these boards can't do.
    if (out.fit === "all") expect(out.out_of_scope).toEqual([]);
    // No pick claims a match it doesn't have.
    for (const pick of out.picks) {
      expect(pick.why).not.toMatch(/Best available/);
      if (pick.needs_met.length === 0) {
        expect(pick.why).toMatch(/isn't a matched pick|Doesn't meet the stated needs|named no screen, voice, camera or sensor need/);
      }
    }
  });

  it.each(Object.entries(STABLE_PICKS))("keeps the picks for %s", async (idea, picks) => {
    const out = await plan(idea, runInStock);
    expect(out.picks.map((pick) => pick.device_id)).toEqual(picks);
  });

  it("does not claim a fit for gibberish", async () => {
    const out = await plan("asdf qwerty");
    expect(out.fit).toBe("unknown");
    expect(out.inferred_needs).toEqual([]);
    expect(out.warnings.join(" ")).toMatch(/general-purpose boards, not a match/);
    expect(out.questions.length).toBe(4);
  });

  // "none" when the top pick meets none of the idea's needs; "partial" when it meets some.
  it.each([
    ["robot lawnmower for my backyard", "none", ["movement", "outdoor"]],
    ["a drone that follows me", "none", ["movement"]],
    ["desktop 3D scanner", "none", ["3d-scanning"]],
    ["automatic plant watering system", "none", ["actuation"]],
    ["automatic pet feeder with a camera", "partial", ["actuation"]],
    ["garage door opener I can control by voice", "partial", ["mains-switching"]],
    ["LED art wall that reacts to music", "partial", ["led-lighting"]],
    ["smart mirror in the bathroom", "partial", ["large-display"]],
    ["weather station on my balcony", "partial", ["outdoor"]],
    ["turn my old Android phone into a robot brain", "none", ["device-reuse"]],
    ["reuse my old Kindle as a dashboard", "partial", ["device-reuse"]],
    ["flash custom firmware on my Echo Dot", "none", ["device-reuse"]],
    ["Raspberry Pi robot car with obstacle avoidance", "partial", ["movement"]],
  ])("%s is %s with out_of_scope %j", async (idea, fit, scope) => {
    const out = await plan(idea);
    expect(out.fit).toBe(fit);
    expect(out.out_of_scope).toEqual(scope);
    expect(out.warnings.length).toBeGreaterThan(0);
  });

  it("lists the matching build guide as a digital prototype", async () => {
    const cases: Array<[string, string]> = [
      ["desktop 3D scanner", "3d-scanner"],
      ["camera rover I can drive around the house", "camera-rover"],
      ["automatic plant watering system", "plant-caretaker"],
      ["two-arm robot that folds laundry", "twin-arm-table"],
      ["desk voice assistant under $50", "voice-assistant"],
    ];
    for (const [idea, slug] of cases) {
      const out = await plan(idea);
      // The first Hackshop guide listed; a community build may rank above it (plant133 for watering).
      const guide = out.see_also.build_guides.find((candidate) => candidate.kind === "hackshop_guide")!;
      expect(guide?.id, idea).toBe(slug);
      expect(guide).toMatchObject({
        kind: "hackshop_guide",
        url: `https://www.hackshop.dev/guides/${slug}`,
        prototype: true,
        tested_by_hackshop: false,
        status: "digital_prototype",
      });
      expect(guide.note).toMatch(/digital prototype/i);
      expect(guide.note).toMatch(/not physically built/i);
      expect(guide.summary.length).toBeGreaterThan(20);
    }
  });

  it("points reflash and reuse ideas at the firmware and reverse-engineering tools", async () => {
    const echo = await plan("flash custom firmware on my Echo Dot");
    expect(toolNames(echo)).toEqual(["find_firmware_playbooks", "find_reverse_engineering_examples"]);
    const playbooks = echo.see_also.tools[0]!;
    expect(playbooks.arguments).toEqual({ query: "echo dot", limit: 3 });
    expect(playbooks.matching_ids[0]).toBe("techo5-echo-dot-2");
    expect(echo.see_also.tools[1]!.matching_ids).toContain("echo-dot-and-echo-2-local-assist");
    // Reflashing your own Echo isn't asking for an Alexa speaker.
    expect(echo.warnings.join(" ")).not.toMatch(/won't work as an Alexa/);

    // Nothing in the playbooks or examples covers a Kindle, so no empty pointers; the hint says so.
    const kindle = await plan("reuse my old Kindle as a dashboard");
    expect(kindle.see_also.tools).toEqual([]);
    expect(kindle.agent_hints.join(" ")).toMatch(/have nothing for this device yet/);
  });

  it("points mains switching at relay playbooks", async () => {
    const out = await plan("garage door opener I can control by voice");
    const relay = out.see_also.tools.find((tool) => tool.tool === "find_firmware_playbooks");
    expect(relay?.arguments).toMatchObject({ query: "relay" });
    expect(relay?.matching_ids).toEqual(expect.arrayContaining(["tasmota-shelly-1"]));
    expect(out.warnings.join(" ")).toMatch(/electrician/);
  });

  it("matching_ids are what the suggested call returns", async () => {
    for (const idea of IDEAS) {
      const out = await plan(idea);
      for (const pointer of out.see_also.tools) {
        const result = await runTool(pointer.tool, pointer.arguments);
        expect(result.isError, `${idea}: ${pointer.tool}`).toBeUndefined();
        const matches = (result.out as { matches: Array<{ id?: string; playbook_id?: string }> }).matches;
        expect(matches.map((match) => match.playbook_id ?? match.id), `${idea}: ${pointer.tool}`).toEqual(pointer.matching_ids);
      }
    }
  });

  it("understands common Japanese words", async () => {
    const robot = await plan("机の上に置ける話せるロボット");
    expect(robot.inferred_needs).toEqual(["voice"]);
    expect(robot.inferred_size).toBe("desk");
    expect(robot.out_of_scope).toEqual([]);
    expect(guideIds(robot)).toContain("voice-assistant");

    const camera = await plan("ポケットに入るカメラ、予算50ドル");
    expect(camera.inferred_needs).toEqual(["camera", "battery"]);
    expect(camera.inferred_size).toBe("pocket");
    expect(camera.budget_usd).toBe(50);

    expect((await plan("冷蔵庫に貼る空気の画面")).inferred_needs).toEqual(["screen", "air-sensors", "big-screen"]);
    expect((await plan("走るロボット")).out_of_scope).toEqual(["movement"]);
    expect((await plan("話すだけのロボット")).out_of_scope).toEqual([]);
    expect((await plan("ドローンで撮影")).out_of_scope).toEqual(["movement"]);
    expect((await plan("芝刈りロボット")).out_of_scope).toContain("movement");
    expect(guideIds(await plan("3Dスキャナーを作りたい"))).toEqual(["3d-scanner"]);
    const watering = await plan("観葉植物の水やり");
    expect(watering.out_of_scope).toEqual(["actuation"]);
    expect(guideIds(watering)).toEqual(["plant-caretaker", "plant133-four-pot-waterer"]);
  });

  it("reads negations instead of matching the word", async () => {
    const hidden = await plan("under $25, no screen, hidden in a shelf");
    expect(hidden.inferred_needs).not.toContain("screen");
    expect(hidden.inferred_size).toBe("hidden");
    expect(hidden.budget_usd).toBe(25);

    const unlimited = await plan("no budget limit, the best camera body you can make");
    expect(unlimited.inferred_preferences).not.toContain("cheap");
  });

  it("gives the same answer from the site core with the hosted context", async () => {
    const ctx = loadCoreContext();
    for (const idea of ["desktop 3D scanner", "flash custom firmware on my Echo Dot", "asdf qwerty"]) {
      const site = sitePlanGadget(sitePlanInput.parse({ idea }), ctx);
      const npm = await plan(idea);
      expect(site.fit).toBe(npm.fit);
      expect(site.out_of_scope).toEqual(npm.out_of_scope);
      expect(site.see_also).toEqual(npm.see_also);
    }
  });
});
