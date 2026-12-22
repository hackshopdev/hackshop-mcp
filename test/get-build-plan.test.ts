import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { BuildPlan } from "../src/build-plan/types.js";
import { loadCatalog } from "../src/catalog/load.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";

const { devices } = loadCatalog();
const platforms = Platforms.parse(
  JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")),
);

describe("get_build_plan MCP tool", () => {
  it("returns a build plan through the server tool runner", async () => {
    const runTool = createToolRunner({ devices, platforms });

    const result = await runTool("get_build_plan", { device_id: "m5stack-sticks3" });
    const plan = result.out as BuildPlan;

    expect(plan.device_id).toBe("m5stack-sticks3");
    expect(plan.steps.map((step) => step.id)).toEqual([
      "parts",
      "token",
      "flash",
      "pair",
      "print",
      "assemble",
      "try",
    ]);
    expect(plan.shopping_list.purchase_policy).toContain("Place this order for $<total> at <seller>?");
    expect(plan.urls.build_page).toBe("https://www.hackshop.dev/build/m5stack-sticks3");
  });

  it("returns a tool error for an unknown device id", async () => {
    const runTool = createToolRunner({ devices, platforms });

    const result = await runTool("get_build_plan", { device_id: "nope" });

    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/Unknown device_id "nope"/);
    expect(result.text).toMatch(/Try one of: espressif-esp32-c5-devkitc-1/);
  });

  it("uses the round Waveshare board's recovery and pairing reset path", async () => {
    const runTool = createToolRunner({ devices, platforms });
    const result = await runTool("get_build_plan", {
      device_id: "waveshare-esp32-s3-touch-amoled-1-75c",
    });
    const plan = result.out as BuildPlan;
    const flash = plan.steps.find((step) => step.id === "flash")!;
    const pair = plan.steps.find((step) => step.id === "pair")!;

    expect(flash.body_md).toMatch(/hold BOOT.*power/i);
    expect(flash.body_md).not.toMatch(/tap RESET/i);
    expect(pair.body_md).toMatch(/Settings > MUSE > Reset pairing/i);
    expect(pair.body_md).not.toMatch(/Hold the button for 5 seconds/i);
  });

  it("resolves board slugs, case-insensitive display names, parameter aliases and close typos", async () => {
    const runTool = createToolRunner({ devices, platforms });

    const cases: Array<[Record<string, unknown>, string]> = [
      [{ device_id: "sensecap-watcher" }, "seeed-sensecap-watcher"],
      [{ device_id: "waveshare-amoled-1-75c" }, "waveshare-esp32-s3-touch-amoled-1-75c"],
      [{ device_id: "sticks3" }, "m5stack-sticks3"],
      [{ device_id: "M5Stack StickS3" }, "m5stack-sticks3"],
      [{ device_id: "SenseCAP Watcher" }, "seeed-sensecap-watcher"],
      [{ device_id: "HOME ASSISTANT VOICE PREVIEW EDITION" }, "home-assistant-voice-pe"],
      [{ device_id: "sensecap-wacher" }, "seeed-sensecap-watcher"],
      [{ device_id: "m5stack-stick3" }, "m5stack-sticks3"],
      [{ slug: "sticks3" }, "m5stack-sticks3"],
      [{ device: "waveshare-amoled-1-75c" }, "waveshare-esp32-s3-touch-amoled-1-75c"],
    ];

    for (const [args, expectedId] of cases) {
      const result = await runTool("get_build_plan", args);
      expect(result.isError, JSON.stringify(args)).toBeFalsy();
      expect((result.out as BuildPlan).device_id, JSON.stringify(args)).toBe(expectedId);
    }
  });

  it("returns structured did_you_mean candidates when device_id is ambiguous or unknown", async () => {
    const runTool = createToolRunner({ devices, platforms });

    const ambiguous = await runTool("get_build_plan", { device_id: "sensecap" });
    expect(ambiguous.isError).toBe(true);
    expect(ambiguous.text).toMatch(/Ambiguous device_id "sensecap"/);
    const ambOut = ambiguous.out as { did_you_mean?: Array<{ device_id: string }> };
    expect(ambOut.did_you_mean?.map((c) => c.device_id)).toEqual(
      expect.arrayContaining(["seeed-sensecap-indicator", "seeed-sensecap-watcher"]),
    );

    const unknown = await runTool("get_build_plan", { device_id: "nope" });
    expect(unknown.isError).toBe(true);
    const unknownOut = unknown.out as { did_you_mean?: Array<{ device_id: string }> };
    expect(unknownOut.did_you_mean?.length).toBeGreaterThan(0);
  });

  it("supports building an esphome-voice plan when platform is specified", async () => {
    const runTool = createToolRunner({ devices, platforms });

    const result = await runTool("get_build_plan", {
      device_id: "home-assistant-voice-pe",
      platform: "esphome-voice",
    });
    expect(result.isError).toBeFalsy();
    const plan = result.out as BuildPlan;
    expect(plan.device_id).toBe("home-assistant-voice-pe");
    expect(plan.platform_id).toBe("esphome-voice");
    expect(plan.steps.map((step) => step.id)).not.toContain("token");
    expect(plan.steps.find((step) => step.id === "flash")?.commands).toEqual(expect.arrayContaining([
      "git clone https://github.com/esphome/home-assistant-voice-pe",
      "esphome run home-assistant-voice.factory.yaml",
    ]));
    expect(plan.agent_brief_md).toContain("Home Assistant Voice & ESPHome");
    expect(plan.agent_brief_md).not.toContain("mgst_YOUR_TOKEN");
    expect(plan.assembly.at(-1)?.action).toBe("verify");
    expect(plan.assembly.at(-1)?.verify.length).toBeGreaterThanOrEqual(3);
  });
});
