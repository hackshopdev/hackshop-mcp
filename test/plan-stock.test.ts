import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import type { DeviceEntry } from "../src/catalog/schema.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import { planGadget, planGadgetInput } from "../src/tools/plan_gadget.js";
import { withStock } from "../site/lib/ui/stock";
import { allInStock } from "./helpers/stock.js";

// The December 2026 audit: the planner led with boards nobody could buy, sent
// "offline" ideas to a cloud agent, and ignored Jetson, Hailo and Coral.

const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")));
const STICK = "m5stack-sticks3";
const LAMP = "m5stack-stickc-plus2";
const CHECKED = "2026-12-01";

/** Everything on sale except the given boards. */
function stocked(soldOut: Record<string, "out_of_stock" | "end_of_life">): DeviceEntry[] {
  return allInStock(devices).map((device) =>
    soldOut[device.id] ? { ...device, stock: { status: soldOut[device.id]!, checked: CHECKED } } : device);
}

const run = (input: unknown, catalog = devices) => planGadget(planGadgetInput.parse(input), catalog);
const ids = (out: ReturnType<typeof run>) => out.picks.map((pick) => pick.device_id);

beforeAll(() => setLoadedPlatforms(platforms));

describe("boards that can't be bought", () => {
  const idea = "pocket push-to-talk remote";

  it("leads with a board that is on sale and says which one it passed over", () => {
    expect(ids(run({ idea }, allInStock(devices)))[0]).toBe(STICK);
    const out = run({ idea }, stocked({ [STICK]: "out_of_stock" }));
    expect(ids(out)[0]).not.toBe(STICK);
    expect(out.picks[0]?.stock).toBeNull();
    expect(out.notes.join(" ")).toMatch(/StickS3 would come first, but the seller showed it out of stock on 2026-12-01/);
  });

  it("still leads with a sold-out board the human owns", () => {
    const out = run({ idea, owned_device_ids: [STICK] }, stocked({ [STICK]: "out_of_stock" }));
    expect(ids(out)[0]).toBe(STICK);
    expect(out.notes.join(" ")).not.toMatch(/would come first/);
    expect(out.warnings.join(" ")).not.toMatch(/hard to buy/);
    expect(out.next_steps[0]).toMatch(/Start a build/);
  });

  it("warns when a sold-out board is the only one that does the job", () => {
    const catalog = allInStock(devices).map((device) => ({ ...device, stock: { status: "out_of_stock" as const, checked: CHECKED } }));
    const out = run({ idea }, catalog);
    expect(ids(out)[0]).toBe(STICK);
    expect(out.picks[0]?.stock).toEqual({ status: "out_of_stock", checked: CHECKED });
    expect(out.picks[0]?.gaps).toContain(`out of stock when checked ${CHECKED}`);
    expect(out.warnings.join(" ")).toMatch(/StickS3 matches best but may be hard to buy/);
    expect(out.next_call).toBeUndefined();
    expect(out.next_steps[0]).toMatch(/stock|available/i);
    expect(out.next_steps.join(" ")).not.toMatch(/Start a build at|SDK token/);
    expect(out.agent_hints).toContain(out.next_steps[0]);
  });

  it("keeps a use case's sold-out featured board in the list, last, and says so", () => {
    const out = run({ use_case: "claude-lamp" }, stocked({ [LAMP]: "end_of_life" }));
    expect(ids(out).at(-1)).toBe(LAMP);
    expect(out.picks[0]?.stock).toBeNull();
    expect(out.agent_hints.join(" ")).toMatch(/may be hard to buy/);
  });

  it("never puts a sold-out board above one on sale that does as much, in the real catalog", () => {
    for (const each of ["desk voice assistant under $50", idea, "a keychain I can talk to Muse with", "desk robot"]) {
      const out = run({ idea: each, limit: 5 });
      const first = out.picks.findIndex((pick) => pick.stock);
      if (first === -1) continue;
      const soldOut = out.picks[first]!;
      for (const later of out.picks.slice(first + 1)) {
        if (later.stock || later.within_budget !== soldOut.within_budget) continue;
        expect(later.needs_met.length, each).toBeLessThan(soldOut.needs_met.length);
      }
    }
  });
});

describe("offline and AI accelerator ideas", () => {
  it("sends an offline voice idea to Home Assistant boards, not to Muse", () => {
    const out = run({ idea: "an offline voice assistant, no cloud" });
    const esphome = new Set(platforms.find((platform) => platform.id === "esphome-voice")!.boards.map((board) => board.device_id));
    expect(out.picks.length).toBeGreaterThan(0);
    for (const id of ids(out)) expect(esphome.has(id), id).toBe(true);
    expect(out.warnings.join(" ")).toMatch(/Home Assistant instead of Muse/);
  });

  it("marks a local LLM as outside what these boards do", () => {
    const out = run({ idea: "a desk assistant that runs a local LLM" });
    expect(out.out_of_scope).toContain("offline");
    expect(out.fit).not.toBe("all");
  });

  it("points named Jetson, Hailo and Coral boards at their own pages", () => {
    for (const [idea, id] of [
      ["object detection with a Jetson Orin Nano", /jetson/],
      ["a Hailo camera that spots birds", /hailo/],
      ["image recognition on a Coral USB accelerator", /coral/],
    ] as const) {
      const out = run({ idea });
      expect(out.fit, idea).toBe("none");
      expect(out.out_of_scope, idea).toContain("ai-accelerator");
      expect(out.see_also.devices.map((device) => device.device_id).join(" "), idea).toMatch(id);
    }
  });

  it("warns that a mains lamp needs a relay or a smart plug", () => {
    const out = run({ idea: "turn my bedroom lamp on by voice" });
    expect(out.out_of_scope).toContain("mains-switching");
    expect(out.fit).toBe("partial");
  });
});

describe("everyday device names", () => {
  const run = createToolRunner({ devices, platforms });

  it("finds the Cheap Yellow Display by its nickname", async () => {
    const result = await run("assess_hackability", { device_name: "CYD" });
    expect(result.isError).toBeUndefined();
    expect(JSON.stringify(result.out)).toMatch(/2432s028|cheap yellow/i);
  });
});

describe("the stock mark on the site", () => {
  it("follows the price in both languages, and stays away when nothing was wrong", () => {
    const stock = { status: "out_of_stock" as const, checked: CHECKED };
    expect(withStock("$21.50", stock)).toBe("$21.50 · sold out");
    expect(withStock("US$19.95", { ...stock, status: "end_of_life" }, "ja")).toBe("US$19.95 · 販売終了");
    expect(withStock("$21.50", undefined)).toBe("$21.50");
  });
});
