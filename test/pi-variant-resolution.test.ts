import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { PlanExplanation } from "../site/components/GadgetPlanner";
import { resolveDevice } from "../src/core/assess";
import { raspberryPiModel } from "../src/core/device-names";
import { planGadget, planGadgetInput } from "../src/core/plan-gadget";
import { executeCoreTool } from "../src/core/tools";
import { loadCoreContext } from "../site/lib/mcp/context";

vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

const ctx = loadCoreContext();
const plan = (idea: string) => planGadget(planGadgetInput.parse({ idea }), ctx);
const build = (device_id: string) => executeCoreTool("get_build_plan", { device_id }, ctx);
const assess = (device_name: string) => executeCoreTool("assess_hackability", { device_name }, ctx);
const reference = "/resources/muse-on-a-raspberry-pi#setup";

describe("Raspberry Pi model identity across discovery and setup", () => {
  it.each([
    ["Pi 4B", "raspberry-pi-4b"],
    ["ラズパイ４Ｂ", "raspberry-pi-4b"],
    ["ラズベリーパイ 4 Model B", "raspberry-pi-4b"],
    ["Ｒａｓｐｂｅｒｒｙ　Ｐｉ　５", "raspberry-pi-5"],
    ["ラズパイ５", "raspberry-pi-5"],
    ["RPI5", "raspberry-pi-5"],
    ["Pi Zero 2 W", "raspberry-pi-zero-2w"],
    ["ラズパイ ゼロ２Ｗ", "raspberry-pi-zero-2w"],
    ["ラズパイＺｅｒｏ２Ｗ", "raspberry-pi-zero-2w"],
    ["raspberry-pi-zero-2w", "raspberry-pi-zero-2w"],
  ])("carries %s through each read-only handoff", (name, id) => {
    expect(assess(name)).toMatchObject({ output: { found: true, device: { id } } });
    expect(build(name)).toMatchObject({ output: { device_id: id } });
    const result = plan(name + "でMuseを使いたい");
    expect(result.requested_board?.device_id).toBe(id);
    expect(result.next_call?.arguments.device_id).toBe(id);
    expect(result.picks[0]?.device_id).toBe(id);
  });

  it.each([
    "Raspberry Pi Zero W", "ラズパイ Zero W", "ラズパイゼロＷ", "Pi Zero", "ラズパイ Zero",
    "Pi Zero v1.3", "Raspberry Pi Zero WH", "Raspberry Pi 3B+", "ラズパイ３Ｂ＋",
    "Raspberry Pi 3 Model B+", "Pi 3B", "Raspberry Pi 3B", "ラズパイ ３Ｂ",
    "Raspberry Pi 2 Model B", "Pi 2", "ラズパイ2", "Raspberry Pi 400", "Raspberry Pi 500", "Raspberry Pi Pico",
  ])("never substitutes a different model for %s", name => {
    expect(resolveDevice(name, ctx.catalog).status).not.toBe("matched");
    expect(build(name)).toMatchObject({ isError: true });
    expect(assess(name)).toMatchObject({ output: { found: false } });
    const result = plan(name + " with Muse");
    expect(result.fit).not.toBe("all");
    expect(result.next_call).toBeUndefined();
    expect(result.requested_board).toBeUndefined();
    expect(result.warnings.join(" ")).toMatch(/Raspberry Pi/);
    expect(result.picks).toEqual([]);
    expect(result.next_steps.join(" ")).not.toMatch(/Start a build|install\.sh/);
  });

  it("distinguishes standalone Zero variants and mixed comparisons from exact models", () => {
    for (const query of ["Zero W", "ゼロＷ", "Zero WH", "Zero W with Muse", "ゼロＷでMuse", "original Pi Zero", "初代ラズパイZero"]) {
      expect(raspberryPiModel(query)?.status, query).toBe("unlisted");
      expect(build(query)).toMatchObject({ isError: true });
    }
    expect(raspberryPiModel("Zero 2 W")).toMatchObject({ deviceId: "raspberry-pi-zero-2w" });
    expect(raspberryPiModel("ゼロ")?.status).toBe("ambiguous");
    for (const query of ["Zero", "ラズパイゼロ", "Pi Zero 2", "Raspberry Pi Zero 2", "ラズパイゼロ２", "Pi Zero W 2", "Pi Zero 2 W vs Zero W", "Pi Zero 2W or ZeroW", "Pi 5 vs 4", "ラズパイ４Ｂと５", "Pi Zero W vs Pi Zero 2 W"]) {
      expect(raspberryPiModel(query)?.status, query).toBe("ambiguous");
      expect(build(query)).toMatchObject({ isError: true });
      expect(plan(query).next_call).toBeUndefined();
    }
  });

  it("does not mistake a display measurement, wireless frequency or add-on for a Pi model", () => {
    for (const query of ["Raspberry Pi 7 inch touchscreen", "Pi 2.4GHz", "ラズパイ ７インチ タッチパネル", "Raspberry Pi 5-inch display"]) {
      expect(raspberryPiModel(query), query).toBeUndefined();
      expect(plan(query).requested_board).toBeUndefined();
    }
    expect(build("Raspberry Pi 5 AI HAT+ 2")).toMatchObject({ isError: true });
    expect(plan("Pi 4B vs CoreS3").requested_board).toBeUndefined();
    expect(plan("Pi 4B or M5Stack CoreS3").requested_board).toBeUndefined();
  });

  it.each(["Raspberry Pi 3B+", "ラズパイ Zero W"])("points %s to the Linux guide without a board plan", name => {
    const result = plan(name);
    expect(result.raspberry_pi).toMatchObject({
      status: "unlisted", page_url: ctx.siteUrl + reference, page_url_ja: ctx.siteUrl + "/ja" + reference,
    });
    for (const response of [result.next_steps, build(name), assess(name)]) {
      expect(JSON.stringify(response)).toContain(ctx.siteUrl + reference);
      expect(JSON.stringify(response)).toContain(ctx.siteUrl + "/ja" + reference);
    }
    for (const ja of [true, false]) {
      const html = renderToStaticMarkup(createElement(PlanExplanation, { result, ja }));
      expect(html).toContain('href="' + (ja ? "/ja" : "") + reference + '"');
      expect(html).toContain(ja ? "Linux版" : "Linux setup");
      expect(html).not.toContain("/build/");
    }
  });

  it("avoids SDK claims for the original Zero, 3B and mixed models", () => {
    for (const name of ["Pi Zero", "Pi 3B", "Raspberry Pi 2", "Pi Zero W vs Pi Zero 2 W", "ラズパイ3B＋とラズパイ4B"]) {
      const result = plan(name);
      expect(result.next_call).toBeUndefined();
      expect(result.requested_board).toBeUndefined();
      expect(JSON.stringify(result)).not.toContain(reference);
    }
  });

  it("preserves generic Linux suggestions and exact accessory identities", () => {
    expect(plan("ラズパイでMuseを動かしたい").picks.length).toBeGreaterThan(0);
    expect(plan("Raspberry Pi camera").raspberry_pi).toBeUndefined();
    for (const { id } of ctx.catalog) {
      expect(resolveDevice(id, ctx.catalog)).toMatchObject({ status: "matched", device: { id } });
    }
    expect(plan("Raspberry Pi 5 + camera").requested_board?.device_id).toBe("raspberry-pi-5");
    expect(plan("Pi 4B + a display").requested_board?.device_id).toBe("raspberry-pi-4b");
    expect(plan("Pi 5 plus a screen").requested_board?.device_id).toBe("raspberry-pi-5");
    expect(plan("Pi 5 with a camera").raspberry_pi).toBeUndefined();
    expect(assess("Raspberry Pi AI HAT+ 2")).toMatchObject({ output: { device: { id: "raspberry-pi-ai-hat-plus-2" } } });
    expect(plan("M5Stack CoreS3 for a Raspberry Pi Zero W").requested_board?.device_id).toBe("m5stack-cores3");
  });

  it("keeps the token out of Linux command lines", () => {
    const steps = plan("Raspberry Pi 5").next_steps.join(" ");
    expect(steps).toContain("bash install.sh --run-as USER");
    expect(steps).toMatch(/existing dedicated unprivileged account/);
    expect(steps).toMatch(/masked .*prompt/);
    expect(steps).not.toMatch(/--sdk-token|mgst_|--yes|--no-pair/);
  });
});
