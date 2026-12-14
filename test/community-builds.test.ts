import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import { loadBuildGuides } from "../src/build-guides/load.js";
import { BuildGuideCatalog, type BuildGuideResult, type FindBuildGuidesOutput } from "../src/core/build-guides.js";
import type { PlanGadgetOutput } from "../src/core/plan-gadget.js";
import { POST } from "../site/app/mcp/route";

const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")));
const runTool = createToolRunner({ devices, platforms });
const SITE = "https://www.hackshop.dev";

async function rpc(method: string, params?: unknown) {
  const response = await POST(new Request(`${SITE}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }));
  expect(response.status).toBeLessThan(500);
  return response.json();
}

async function plan(idea: string) {
  const result = await runTool("plan_gadget", { idea });
  expect(result.isError).toBeUndefined();
  return result.out as PlanGadgetOutput;
}

async function find(query: string, limit = 10) {
  const result = await runTool("find_build_guides", { query, limit });
  expect(result.isError).toBeUndefined();
  return result.out as FindBuildGuidesOutput;
}

const ids = (matches: BuildGuideResult[]) => matches.map((match) => match.id);

describe("community-builds.json", () => {
  const raw = JSON.parse(readFileSync(join(process.cwd(), "community-builds.json"), "utf8")) as Array<Record<string, unknown>>;
  const community = loadBuildGuides().filter((entry) => entry.kind === "community_build");

  it("holds 35 third-party builds that validate, with links, licence, evidence and safety notes", () => {
    expect(BuildGuideCatalog.safeParse(raw).success).toBe(true);
    expect(community).toHaveLength(35);
    for (const entry of community) {
      if (entry.kind !== "community_build") continue;
      expect(entry.project_url, entry.id).toMatch(/^https:\/\//);
      expect(entry.license.length, entry.id).toBeGreaterThan(0);
      expect(["documented", "author_demo"], entry.id).toContain(entry.evidence);
      expect(entry.safety_notes.length, entry.id).toBeGreaterThan(0);
      expect(entry.difficulty, entry.id).toBeGreaterThanOrEqual(1);
      expect(entry.hardware?.length, entry.id).toBeGreaterThan(0);
      expect(entry.checked_at, entry.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // Keywords are lowercase and not a lone generic word.
      for (const keyword of entry.keywords) {
        expect(keyword, entry.id).toBe(keyword.toLowerCase());
        expect(["robot", "camera", "display", "screen", "smart", "home", "led", "sensor"], entry.id).not.toContain(keyword);
      }
    }
  });
});

// Each idea must list the named community build in the top 3 of plan_gadget's
// see_also.build_guides and of find_build_guides.
const PHRASINGS: Array<[string, string[]]> = [
  ["robot lawnmower for my backyard", ["openmower-robot-lawnmower"]],
  ["automatic plant watering system", ["plant133-four-pot-waterer"]],
  ["weather station on my balcony", ["bresser-weather-sensor-receiver", "sensor-community-airrohr"]],
  ["smart mirror in the bathroom", ["magicmirror-smart-mirror"]],
  ["a drone that follows me", ["betaflight-fpv-quadcopter", "esp-drone-wifi-mini-quad"]],
  ["automatic pet feeder with a camera", ["esp32-cam-pet-feeder-object-detection"]],
  ["home security camera that only records people", ["frigate-nvr-person-detection"]],
  ["LED art wall that reacts to music", ["wled-sound-reactive-led-wall"]],
  ["garage door opener I can control by voice", ["ratgdo-esphome-garage-door"]],
  ["turn my old Android phone into a robot brain", ["openbot-phone-robot"]],
  ["reuse my old Kindle as a dashboard", ["kindle-home-assistant-dashboard"]],
  ["a talking toy for my kid", ["elato-ai-talking-toy"]],
  ["wearable badge that shows my status", ["badge-magic-led-name-badge"]],
  ["芝刈りロボット", ["openmower-robot-lawnmower"]],
];

describe("matching community builds", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  it.each(PHRASINGS)("%s lists %j in the top 3 of plan_gadget and find_build_guides", async (idea, expected) => {
    const planned = ids((await plan(idea)).see_also.build_guides).slice(0, 3);
    const found = ids((await find(idea)).matches).slice(0, 3);
    expect(expected.some((id) => planned.includes(id)), `plan_gadget: ${planned.join(", ")}`).toBe(true);
    expect(expected.some((id) => found.includes(id)), `find_build_guides: ${found.join(", ")}`).toBe(true);
  });

  it("keeps the plant-caretaker guide next to plant133 for watering", async () => {
    expect(ids((await plan("automatic plant watering system")).see_also.build_guides)).toContain("plant-caretaker");
  });

  it("doesn't offer the color-tracking camera for a drone", async () => {
    const planned = ids((await plan("a drone that follows me")).see_also.build_guides);
    const found = ids((await find("a drone that follows me")).matches);
    expect(planned).not.toContain("tracking-camera");
    expect(found).not.toContain("tracking-camera");
    expect(planned[0]).toMatch(/drone|quadcopter/);
    // Without the drone, "a camera that follows me" still finds it.
    expect(ids((await plan("a camera that follows me around the room")).see_also.build_guides)[0]).toBe("tracking-camera");
  });

  it("doesn't surface drones, CNC or printers for a desk voice assistant", async () => {
    const unwanted = /drone|quadcopter|cnc|printer|voron/;
    for (const list of [
      ids((await plan("desk voice assistant under $50")).see_also.build_guides),
      ids((await find("desk voice assistant under $50")).matches),
    ]) {
      expect(list[0]).toBe("voice-assistant");
      expect(list.filter((id) => unwanted.test(id))).toEqual([]);
    }
  });

  it("returns no community builds for nonsense or a lone shared word", async () => {
    expect(ids((await plan("asdf qwerty")).see_also.build_guides)).toEqual([]);
    expect((await find("asdf qwerty")).total).toBe(0);
    expect((await find("no budget limit, the best camera body you can make")).total).toBe(0);
    expect((await find("under $25, no screen, hidden in a shelf")).total).toBe(0);
  });

  it("returns community results with the not-tested note and display fields", async () => {
    const mower = (await plan("robot lawnmower for my backyard")).see_also.build_guides[0]!;
    expect(mower).toMatchObject({
      id: "openmower-robot-lawnmower",
      kind: "community_build",
      prototype: false,
      tested_by_hackshop: false,
      status: "community_project",
      url: "https://github.com/ClemensElflein/OpenMower",
      project_url: "https://github.com/ClemensElflein/OpenMower",
      difficulty: 5,
      est_cost_usd: null,
      community: "large",
    });
    expect(mower.note).toMatch(/not built or tested by Hackshop/);
    expect(mower.cost_note).toMatch(/EUR 700/);
    expect(mower.docs_url).toMatch(/^https:\/\/openmower\.de/);
    expect(mower.hardware!.length).toBeGreaterThan(0);
    expect(mower.skills!.length).toBeGreaterThan(0);
    expect(mower.last_activity).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(mower.matched).toContain("robot lawnmower");

    const cnc = (await find("diy cnc router")).matches[0]!;
    expect(cnc).toMatchObject({ id: "mpcnc-mostly-printed-cnc", est_cost_usd: [450, 577] });
  });

  it("gives the same community results on the hosted MCP", async () => {
    for (const [idea] of PHRASINGS.slice(0, 4)) {
      const npm = await plan(idea);
      const hosted = await rpc("tools/call", { name: "plan_gadget", arguments: { idea } });
      expect(hosted.result.structuredContent.see_also.build_guides).toEqual(npm.see_also.build_guides);
      const found = await rpc("tools/call", { name: "find_build_guides", arguments: { query: idea } });
      expect(found.result.structuredContent).toEqual(await find(idea));
    }
  });
});

describe("docs", () => {
  it("state the community build count and that Hackshop hasn't tested them", () => {
    const count = JSON.parse(readFileSync(join(process.cwd(), "community-builds.json"), "utf8")).length;
    for (const file of ["README.md", "site/public/agents.md", "site/public/llms.txt"]) {
      const text = readFileSync(join(process.cwd(), file), "utf8");
      expect(text, file).toContain(`${count} community builds`);
      expect(text, file).toMatch(/not (built or )?tested by Hackshop/);
    }
  });
});
