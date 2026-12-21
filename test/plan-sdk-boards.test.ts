import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import type { PlanGadgetOutput } from "../src/core/plan-gadget.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";

const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")));
const runTool = createToolRunner({ devices, platforms });
const HIDDEN = [
  "sunton-esp32-2432s028r",
  "seeed-reterminal-sticky",
  "waveshare-esp32-p4-wifi6-touch-lcd-4-3",
  "beken-bk7258-ai-toy-dev-board",
  "seeed-xiao-nrf54l15-sense",
];

async function plan(input: Record<string, unknown>): Promise<PlanGadgetOutput> {
  const result = await runTool("plan_gadget", input);
  expect(result.isError).toBeUndefined();
  return result.out as PlanGadgetOutput;
}

describe("plan_gadget and the boards added from the SDK at dfff3ea", () => {
  it("offers the new official boards", async () => {
    const ids = new Set<string>();
    for (const idea of ["a 10 inch e-paper dashboard", "a desk robot buddy with a face and a camera", "a 7 inch touch screen kiosk on the wall"]) {
      for (const pick of (await plan({ idea, limit: 5 })).picks) ids.add(pick.device_id);
    }
    expect([...ids]).toEqual(expect.arrayContaining(["seeed-reterminal-e1003", "waveshare-esp32-s3-touch-lcd-7", "waveshare-esp32-p4-wifi6-touch-lcd-3-5"]));
  });

  it("never offers the untested experimental boards on platform any", async () => {
    for (const idea of ["air quality monitor for the bedroom", "pocket muse phone", "cheap screen on my desk", "bluetooth push-to-talk toy", "e-paper sticky note"]) {
      const out = await plan({ idea, limit: 5 });
      for (const pick of out.picks) expect(HIDDEN, `${idea}: ${pick.device_id}`).not.toContain(pick.device_id);
    }
  });

  it("offers them when the human owns one or picks their platform", async () => {
    const owned = await plan({ idea: "a status screen", owned_device_ids: ["sunton-esp32-2432s028r"], limit: 5 });
    expect(owned.picks.map((pick) => pick.device_id)).toContain("sunton-esp32-2432s028r");
    for (const [platform, id] of [["muse-beken", "beken-bk7258-ai-toy-dev-board"], ["muse-zephyr", "seeed-xiao-nrf54l15-sense"]] as const) {
      const out = await plan({ idea: "push-to-talk gadget", platform });
      expect(out.picks.map((pick) => pick.device_id), platform).toEqual([id]);
    }
  });
});
