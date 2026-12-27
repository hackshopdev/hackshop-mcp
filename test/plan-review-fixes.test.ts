import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import type { FindBuildGuidesOutput } from "../src/core/build-guides.js";
import type { PlanGadgetOutput } from "../src/core/plan-gadget.js";
import { warningSummaryJa } from "../site/lib/japanese/PlannerCopy";

const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")));
const runTool = createToolRunner({ devices, platforms });

async function plan(input: string | Record<string, unknown>): Promise<PlanGadgetOutput> {
  const result = await runTool("plan_gadget", typeof input === "string" ? { idea: input } : input);
  expect(result.isError).toBeUndefined();
  return result.out as PlanGadgetOutput;
}

async function find(query: string): Promise<FindBuildGuidesOutput> {
  const result = await runTool("find_build_guides", { query });
  expect(result.isError).toBeUndefined();
  return result.out as FindBuildGuidesOutput;
}

const guideIds = (out: PlanGadgetOutput) => out.see_also.build_guides.map((guide) => guide.id);
const toolNames = (out: PlanGadgetOutput) => out.see_also.tools.map((tool) => tool.tool);

// The ideas from the independent review, plus the original 27.
const REVIEW_IDEAS = [
  "robot that climbs stairs under $80",
  "CNC router",
  "ham radio for my desk",
  "aquarium controller",
  "smart lock for my front door",
  "bird feeder camera",
  "temperature monitor for my garage workshop",
  "relay messages to my family",
  "display that shows the weather outside",
  "spare bedroom display",
  "mirror my phone screen",
  "家庭用の音声アシスタント",
  "カメラのシャッターを押すリモコン",
  "ドローンを自作したい",
  "ペットを見守るカメラ",
  "3Dプリンターを自作",
  "ロボット掃除機",
  "a gift for my old grandmother",
  "notifications from my phone on my desk",
  "show my router's status",
];
const ORIGINAL_IDEAS = [
  "desk voice assistant under $50", "pocket push-to-talk remote", "robot lawnmower for my backyard",
  "automatic plant watering system", "desktop 3D scanner", "camera rover I can drive around the house",
  "two-arm robot that folds laundry", "weather station on my balcony", "smart mirror in the bathroom",
  "a drone that follows me", "e-ink calendar on the fridge", "automatic pet feeder with a camera",
  "home security camera that only records people", "air quality monitor for the bedroom", "a talking toy for my kid",
  "wearable badge that shows my status", "LED art wall that reacts to music", "garage door opener I can control by voice",
  "turn my old Android phone into a robot brain", "reuse my old Kindle as a dashboard", "flash custom firmware on my Echo Dot",
  "Raspberry Pi robot car with obstacle avoidance", "local Home Assistant voice satellite, no cloud",
  "under $25, no screen, hidden in a shelf", "no budget limit, the best camera body you can make",
  "机の上に置ける話せるロボット", "asdf qwerty",
];

describe("plan_gadget review fixes", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  it("never says 'all' for an idea with no recognised need, even with a budget or size", async () => {
    for (const input of [
      "robot that climbs stairs under $80",
      { idea: "CNC router", budget_usd: 100 },
      "ham radio for my desk",
      { idea: "aquarium controller", size: "desk" },
      "under $25, no screen, hidden in a shelf",
    ]) {
      const out = await plan(input);
      expect(out.fit, JSON.stringify(input)).not.toBe("all");
    }
    // No recognised need and nothing out of scope: the picks are general-purpose.
    for (const input of [{ idea: "CNC router", budget_usd: 100 }, "ham radio for my desk", { idea: "aquarium controller", size: "desk" }]) {
      expect((await plan(input)).fit, JSON.stringify(input)).toBe("unknown");
    }
    // Answers alone (no idea) still plan normally.
    expect((await plan({ answers: { size: "desk", interaction: "voice", sensing: "none", budget: "under-50" } })).fit).toBe("all");
  });

  it("says 'none' when the idea is out of scope and no recognised need is met", async () => {
    for (const idea of ["robot lawnmower for my backyard", "a drone that follows me", "smart lock for my front door", "robot that climbs stairs under $80"]) {
      const out = await plan(idea);
      expect(out.fit, idea).toBe("none");
      expect(out.out_of_scope.length, idea).toBeGreaterThan(0);
      expect(out.next_steps.join(" "), idea).not.toMatch(/Start a build at/);
      expect(out.next_steps[0], idea).toMatch(/see_also/);
    }
    // A met need keeps it partial: the voice part works, the opener doesn't.
    const garage = await plan("garage door opener I can control by voice");
    expect(garage.fit).toBe("partial");
    expect(garage.next_steps[0]).toMatch(/Start a build at/);
  });

  it("says what Hackshop does have instead of 'doesn't plan' movement", async () => {
    const out = await plan("a drone that follows me");
    const text = out.warnings.join(" ");
    expect(text).not.toMatch(/doesn't plan/);
    expect(text).toMatch(/agent-gadget boards/);
    expect(text).toMatch(/build guides and community builds/);
  });

  it.each([
    ["robot that climbs stairs", "movement"],
    ["stair-climbing robot", "movement"],
    ["electric skateboard", "movement"],
    ["animatronic halloween skull", "movement"],
    ["robot vacuum that maps my flat", "movement"],
    ["ロボット掃除機", "movement"],
    ["pet camera that tosses treats", "actuation"],
  ])("%s is out of scope: %s", async (idea, scope) => {
    expect((await plan(idea)).out_of_scope).toContain(scope);
  });

  it.each([
    ["家庭用の音声アシスタント", "outdoor"],
    ["眼鏡を置く台に時計", "large-display"],
    ["カメラのシャッターを押すリモコン", "mains-switching"],
    ["temperature monitor for my garage workshop", "mains-switching"],
    ["relay messages to my family", "mains-switching"],
    ["display that shows the weather outside", "outdoor"],
    ["mirror my phone screen", "large-display"],
    ["mirror my phone screen", "device-reuse"],
    ["bird feeder camera", "actuation"],
    ["spare bedroom display", "device-reuse"],
    ["a gift for my old grandmother", "device-reuse"],
    ["notifications from my phone on my desk", "device-reuse"],
    ["show my router's status", "device-reuse"],
  ])("%s is not %s", async (idea, scope) => {
    expect((await plan(idea)).out_of_scope).not.toContain(scope);
  });

  it.each([
    ["庭で使う温度計", "outdoor"],
    ["スマートミラーを作りたい", "large-display"],
    ["ガレージのシャッターを開けたい", "mains-switching"],
    ["relay module for my desk lamp", "mains-switching"],
    ["soil sensor in the garden", "outdoor"],
    ["bathroom mirror with the weather", "large-display"],
    ["repurpose my old tablet as a wall display", "device-reuse"],
  ])("%s is still %s", async (idea, scope) => {
    expect((await plan(idea)).out_of_scope).toContain(scope);
  });

  it("doesn't send shutter or workshop ideas to relays or garage openers", async () => {
    for (const idea of ["カメラのシャッターを押すリモコン", "temperature monitor for my garage workshop"]) {
      const out = await plan(idea);
      expect(guideIds(out), idea).not.toContain("ratgdo-esphome-garage-door");
      expect(out.see_also.tools.map((tool) => tool.arguments.query), idea).not.toContain("relay");
    }
    const bird = await plan("bird feeder camera");
    expect(guideIds(bird).filter((id) => /feeder/.test(id))).toEqual([]);
    expect((await plan("mirror my phone screen")).inferred_needs).not.toContain("big-screen");
  });

  it("searches firmware with the device noun only, and never with an empty query", async () => {
    const tablet = await plan("repurpose my old tablet as a wall display");
    expect(tablet.see_also.tools.every((tool) => tool.arguments.query === "tablet")).toBe(true);
    const android = await plan("turn my old Android phone into a robot brain");
    for (const tool of android.see_also.tools.filter((pointer) => pointer.tool !== "find_build_guides")) {
      expect(tool.arguments.query).toBe("android");
    }
    for (const idea of [...REVIEW_IDEAS, ...ORIGINAL_IDEAS, "reflash my thermostat", "jailbreak it"]) {
      const out = await plan(idea);
      for (const tool of out.see_also.tools) {
        expect(String(tool.arguments.query ?? "").trim(), `${idea}: ${tool.tool}`).not.toBe("");
        // A pointer that would return nothing isn't worth making.
        expect(tool.matching_ids.length, `${idea}: ${tool.tool}`).toBeGreaterThan(0);
      }
    }
  });

  it("matches spaced Japanese keywords and points Japanese movement ideas at find_build_guides", async () => {
    const cases: Array<[string, RegExp]> = [
      ["ドローンを自作したい", /drone|quadcopter/],
      ["ペットを見守るカメラ", /pet-feeder/],
      ["3Dプリンターを自作", /voron/],
    ];
    for (const [idea, pattern] of cases) {
      expect(guideIds(await plan(idea)).some((id) => pattern.test(id)), idea).toBe(true);
      expect((await find(idea)).matches.slice(0, 3).some((match) => pattern.test(match.id)), idea).toBe(true);
    }
    const drone = await plan("ドローンを自作したい");
    expect(drone.out_of_scope).toContain("movement");
    expect(toolNames(drone)).toContain("find_build_guides");
  });

  it("keeps warnings human-readable and puts agent instructions in agent_hints", async () => {
    for (const idea of [...REVIEW_IDEAS, ...ORIGINAL_IDEAS]) {
      const out = await plan(idea);
      expect(Array.isArray(out.agent_hints), idea).toBe(true);
      for (const warning of out.warnings) {
        expect(warning, idea).not.toMatch(/see_also|find_[a-z_]+|plan_gadget|`answers`|\bcall\b/);
      }
    }
    expect((await plan("asdf qwerty")).agent_hints.join(" ")).toMatch(/plan_gadget again with `use_case` and `answers`/);
    expect((await plan("reuse my old Kindle as a dashboard")).agent_hints.join(" ")).toMatch(/find_firmware_playbooks/);
  });

  it("has a specific Japanese summary for every warning type", async () => {
    const generic = "選定条件についての注意があります。";
    for (const idea of [...REVIEW_IDEAS, ...ORIGINAL_IDEAS, "desktop 3D scanner", "LED art wall that reacts to music", "Alexa speaker for the kitchen"]) {
      for (const warning of (await plan(idea)).warnings) {
        expect(warningSummaryJa(warning), warning).not.toBe(generic);
      }
    }
  });

  it.each([
    ["habit tracking desk display", "tracking-camera"],
    ["a watch that tracks my sleep", "tracking-camera"],
    ["coffee pot timer", "plant-caretaker"],
    ["laser cat toy", "elato-ai-talking-toy"],
    ["laser cat toy", "voice-assistant"],
  ])("%s does not list %s", async (idea, id) => {
    expect(guideIds(await plan(idea))).not.toContain(id);
    expect((await find(idea)).matches.map((match) => match.id)).not.toContain(id);
  });
});

describe("docs and analytics nits", () => {
  const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

  it("describes see_also ranking as score first, Hackshop guides on ties", () => {
    const openapi = JSON.parse(read("site", "public", "openapi.json"));
    const seeAlso = JSON.stringify(openapi.components.schemas.SeeAlso);
    expect(seeAlso).not.toMatch(/Hackshop's digital prototypes first/);
    expect(seeAlso).toMatch(/ties/);
    expect(read("README.md")).not.toMatch(/Hackshop's digital prototypes first, then community builds/);
  });

  it("tracks copying the test prompt as its own event", () => {
    const source = read("site", "components", "AgentConnect.tsx");
    expect(source).toMatch(/text=\{TEST_PROMPT\}[\s\S]{0,200}track\("mcp_test_prompt_copied"/);
  });
});
