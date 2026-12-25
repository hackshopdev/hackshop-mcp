import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { allInStock } from "./helpers/stock.js";
import { DeviceEntry } from "../src/catalog/schema.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import { loadBuildGuides } from "../src/build-guides/load.js";
import type { BuildGuideResult, FindBuildGuidesOutput } from "../src/core/build-guides.js";
import type { PlanGadgetOutput } from "../src/core/plan-gadget.js";
import { USE_CASES } from "../site/lib/uses/data";

// Library additions from the owner's 2026-12-15 review file. Boards that the
// Muse planner doesn't support stay out of catalog.json/platforms.json, so the
// planner can never pick them; robots, tools and software are community builds
// (not tested by Hackshop); LocalDot is a reverse-engineering example.

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), "utf8");
const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(read("platforms.json")));
const runTool = createToolRunner({ devices, platforms });
const runInStock = createToolRunner({ devices: allInStock(devices), platforms });
const ids = (matches: BuildGuideResult[]) => matches.map((match) => match.id);

async function plan(idea: string, run = runTool) {
  const result = await run("plan_gadget", { idea });
  expect(result.isError).toBeUndefined();
  return result.out as PlanGadgetOutput;
}

async function find(query: string, limit = 10) {
  const result = await runTool("find_build_guides", { query, limit });
  expect(result.isError).toBeUndefined();
  return result.out as FindBuildGuidesOutput;
}

const NEW_BUILDS = [
  "reachy-mini-desktop-robot",
  "rebot-arm-t701-bimanual",
  "pal9000-phone-desktop-robot",
  "xlerobot-household-robot",
  "oomwoo-robot-vacuum",
  "manina-esp32-iphone-agent",
  "velxio-browser-simulator",
  "autonomous-lamp-desk-robot",
];
const ROBOTS = [
  "reachy-mini-desktop-robot",
  "rebot-arm-t701-bimanual",
  "pal9000-phone-desktop-robot",
  "xlerobot-household-robot",
  "oomwoo-robot-vacuum",
  "autonomous-lamp-desk-robot",
];
const NEW_BOARD_CANDIDATES = [
  "espressif-esp-mosaico",
  "m5stack-corep4x",
  "waveshare-esp32-p4-knob-touch-amoled-1-75",
  "sparkfun-iot-redboard-esp32-p4",
  "waveshare-esp32-s3-epaper-1-69",
  "lilygo-t-deck-plus",
  "radxa-cm-a7",
  "luckfox-lume",
  "seeed-regoggles",
];

describe("2026-12 community builds", () => {
  const community = loadBuildGuides().filter((entry) => entry.kind === "community_build");
  const byId = new Map(community.map((entry) => [entry.id, entry]));

  it("adds the robots, the iPhone agent, Velxio and Autonomous Lamp, checked on or after 2026-12-15", () => {
    for (const id of NEW_BUILDS) {
      const entry = byId.get(id);
      expect(entry, id).toBeDefined();
      if (entry?.kind !== "community_build") continue;
      expect(entry.checked_at >= "2026-12-15", id).toBe(true);
      expect(entry.project_url, id).toMatch(/^https:\/\//);
    }
  });

  it("gives every moving robot a moving-parts safety note", () => {
    for (const id of ROBOTS) {
      const entry = byId.get(id);
      if (entry?.kind !== "community_build") throw new Error(id);
      expect(entry.tags, id).toContain("movement");
      expect(entry.safety_notes.join(" "), id).toMatch(/motor|servo|moving|pinch|brush/i);
    }
  });

  it("labels software with a software tag and keeps prices sourced", () => {
    for (const id of ["manina-esp32-iphone-agent", "velxio-browser-simulator"]) {
      expect(byId.get(id)?.tags, id).toContain("software");
    }
    for (const id of NEW_BUILDS) {
      const entry = byId.get(id);
      if (entry?.kind !== "community_build") continue;
      // A price range needs a dated note saying where it came from.
      if (entry.est_cost_usd) expect(entry.cost_note ?? "", id).toMatch(/2026-12-15/);
    }
    const reachy = byId.get("reachy-mini-desktop-robot");
    expect(reachy?.kind === "community_build" && reachy.est_cost_usd).toEqual([399, 499]);
    const oomwoo = byId.get("oomwoo-robot-vacuum");
    expect(oomwoo?.kind === "community_build" && oomwoo.evidence).toBe("author_demo");
    expect(oomwoo?.summary).toMatch(/not buildable yet/i);
  });

  it("records the Stack-chan kit and its Muse SDK support on the existing entry", () => {
    const stack = byId.get("stack-chan-desk-companion");
    if (stack?.kind !== "community_build") throw new Error("stack-chan-desk-companion");
    expect(stack.hardware?.map((part) => part.name).join(" ")).toMatch(/K151/);
    expect(stack.summary).toMatch(/Muse/);
    expect(stack.safety_notes.join(" ")).toMatch(/5.85/);
  });
});

describe("finding the 2026-12 additions", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  it.each([
    ["desk robot", ["stack-chan-desk-companion", "reachy-mini-desktop-robot"]],
    ["スタックチャン", ["stack-chan-desk-companion"]],
    ["reachy mini", ["reachy-mini-desktop-robot"]],
    ["bimanual robot arm for robot learning", ["rebot-arm-t701-bimanual"]],
    ["use an old android phone as a desk robot brain", ["pal9000-phone-desktop-robot", "openbot-phone-robot"]],
    ["open source household robot with two arms", ["xlerobot-household-robot"]],
    ["build my own open source robot vacuum", ["oomwoo-robot-vacuum"]],
    ["let an ai agent control my iphone", ["manina-esp32-iphone-agent"]],
    ["simulate an esp32 in the browser", ["velxio-browser-simulator"]],
    ["a desk lamp robot", ["autonomous-lamp-desk-robot"]],
  ])("%s lists %j in the top 3 of find_build_guides and plan_gadget", async (query, expected) => {
    const found = ids((await find(query)).matches).slice(0, 3);
    const planned = ids((await plan(query)).see_also.build_guides).slice(0, 3);
    for (const id of expected) {
      expect(found, `find_build_guides: ${found.join(", ")}`).toContain(id);
      expect(planned, `plan_gadget: ${planned.join(", ")}`).toContain(id);
    }
  });

  it("puts Stack-chan first for its Japanese name", async () => {
    expect(ids((await find("スタックチャン")).matches)[0]).toBe("stack-chan-desk-companion");
  });

  it("finds LocalDot for the Echo Dot 3rd gen, labelled as an author demo that isn't shipping", async () => {
    const result = await runTool("find_reverse_engineering_examples", { query: "echo dot 3rd gen home assistant" });
    const out = result.out as { matches: Array<{ id: string; evidence: string; reproducibility: string; warnings: string[] }> };
    const localDot = out.matches.find((match) => match.id === "echo-dot-3rd-gen-localdot-board");
    expect(localDot).toBeDefined();
    expect(localDot?.evidence).toBe("author_demo");
    expect(localDot?.reproducibility).toBe("demo_only");
    expect(localDot?.warnings.join(" ")).toMatch(/crowdfunding/i);
    expect(localDot?.warnings.join(" ")).toMatch(/not shipping/i);

    const planned = await plan("reuse my old echo dot 3rd gen with home assistant");
    const pointer = planned.see_also.tools.find((tool) => tool.tool === "find_reverse_engineering_examples");
    expect(pointer?.matching_ids).toContain("echo-dot-3rd-gen-localdot-board");
  });
});

describe("planner picks stay on Muse-supported boards", () => {
  beforeAll(() => setLoadedPlatforms(platforms));

  // Recorded before the additions; new robots and boards must not change them. A seller price change can.
  const BASELINE: Array<[string, string[]]> = [
    ["desk robot", ["ideaspark-esp32-1-9-lcd", "waveshare-esp32-c6-lcd-1-47", "freenove-fnk0104b"]],
    ["a desk robot that talks", ["freenove-fnk0104b", "waveshare-esp32-s3-touch-amoled-1-75", "aipi-lite"]],
    ["desk buddy that shows my calendar", ["seeed-reterminal-e1001", "seeed-sensecap-indicator", "seeed-reterminal-e1002"]],
    ["desk voice assistant under $50", ["freenove-fnk0104b", "waveshare-esp32-s3-touch-amoled-1-75", "aipi-lite"]],
    ["e-paper calendar on my fridge", ["seeed-reterminal-e1001", "seeed-reterminal-e1002", "seeed-reterminal-e1003"]],
    ["round screen keychain that talks", ["m5stack-stopwatch", "waveshare-esp32-s3-touch-amoled-1-75", "waveshare-esp32-s3-touch-amoled-1-75c"]],
    ["pocket push-to-talk remote", ["m5stack-sticks3", "aipi-lite", "m5stack-stopwatch"]],
    ["voice assistant for home assistant", ["raspberry-pi-4b", "raspberry-pi-5", "m5stack-sticks3"]],
    ["esp32-p4 knob display", ["ideaspark-esp32-1-9-lcd", "waveshare-esp32-c6-lcd-1-47", "m5stack-stickc-plus2"]],
  ];

  it.each(BASELINE)("keeps the picks for %s", async (idea, expected) => {
    expect((await plan(idea, runInStock)).picks.map((pick) => pick.device_id)).toEqual(expected);
  });

  it("never picks a staged board", async () => {
    for (const idea of ["esp32-p4 touch screen", "t-deck keyboard handheld", "round e-paper badge", "compute module with npu"]) {
      const picks = (await plan(idea)).picks.map((pick) => pick.device_id);
      for (const id of NEW_BOARD_CANDIDATES) expect(picks, idea).not.toContain(id);
    }
  });
});

describe("staged board candidates", () => {
  const candidates = (JSON.parse(read("catalog-candidates.json")) as { candidates: Array<{ id: string; idea_fit_tags: string[]; notes: string }> }).candidates;
  const tags = new Set([...read("tags.md").matchAll(/^- `([^`]+)`/gm)].map((match) => match[1]));
  const boardIds = new Set(platforms.flatMap((platform) => platform.boards.map((board) => board.device_id)));
  const catalogIds = new Set(devices.map((device) => device.id));

  it("stages the new boards as valid, dated drafts outside the live catalog and platforms", () => {
    for (const id of NEW_BOARD_CANDIDATES) {
      const entry = candidates.find((candidate) => candidate.id === id);
      expect(entry, id).toBeDefined();
      expect(DeviceEntry.safeParse(entry).success, id).toBe(true);
      expect(DeviceEntry.parse(entry).last_verified, id).toBe("2026-12-15");
      for (const tag of entry!.idea_fit_tags) expect(tags.has(tag), `${id}: ${tag}`).toBe(true);
      // agent-gadget means "officially supported as an agent body"; none of these are in Hackshop's planner.
      expect(entry!.idea_fit_tags, id).not.toContain("agent-gadget");
      expect(catalogIds.has(id), id).toBe(false);
      expect(boardIds.has(id), id).toBe(false);
      expect(entry!.notes, id).toMatch(/Muse|planner|Linux SDK/);
    }
  });

  it("says what the Muse SDK supports for the two boards it lists", () => {
    const mosaico = candidates.find((candidate) => candidate.id === "espressif-esp-mosaico");
    expect(mosaico?.notes).toMatch(/experimental/);
  });
});

describe("/uses/claude-lamp", () => {
  it("links Autonomous Lamp as a ready-made alternative, labelled not tested by Hackshop, in both languages", () => {
    const lamp = USE_CASES.find((useCase) => useCase.slug === "claude-lamp")!;
    const link = lamp.build.find((item) => item.href === "https://www.autonomous.ai/lamp");
    expect(link).toBeDefined();
    expect(lamp.build[0]?.href).toBe("https://github.com/anthropics/claude-desktop-buddy");
    expect(link?.label.en).toMatch(/not tested by Hackshop/);
    expect(link?.label.ja).toMatch(/Hackshop/);
    expect(link?.label.ja).toMatch(/[ぁ-んァ-ン]/);
  });
});
