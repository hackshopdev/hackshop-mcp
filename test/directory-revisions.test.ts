import { describe, expect, it } from "vitest";
import { readCoreResource } from "../src/core/resources.js";
import { executeCoreTool } from "../src/core/tools.js";
import { executeCoreTool as executeSiteTool } from "../site/lib/core/tools";
import { loadCoreContext } from "../site/lib/mcp/context";
import { GET as search } from "../site/app/api/directory/route";

const ctx = loadCoreContext();

describe("revision-aware directory handoffs", () => {
  it.each([
    ["M5Stack Core2 v1.1", "m5stack-core2-v1-1"],
    ["M5Stack Core2 (v1.1)", "m5stack-core2-v1-1"],
    ["Core2-v1-1", "m5stack-core2-v1-1"],
    ["Core2 1.1", "m5stack-core2-v1-1"],
    ["M5Stack Cardputer v1.1", "m5stack-cardputer-v1-1"],
  ])("routes %s to its own reference instead of another board's setup", (name, id) => {
    for (const tool of [executeCoreTool, executeSiteTool]) {
      const build = tool("get_build_plan", { device_id: name }, ctx);
      expect(build.isError).toBe(true);
      expect(build).toMatchObject({ error_kind: "unknown_device", try_instead: expect.stringContaining(id) });
      const assessment = tool("assess_hackability", { device_name: name }, ctx);
      expect(assessment).toMatchObject({ output: { found: false, message: expect.stringContaining(id) } });
    }
    expect(readCoreResource("hackshop://build/" + encodeURIComponent(name), ctx)).toBeNull();
  });

  it.each(["Use my Core2 v1.1 for a voice assistant", "M5Stack Core2（ｖ１．１）で音声操作したい"])(
    "leaves alternatives unselected for %s", idea => {
      const result = executeCoreTool("plan_gadget", { idea }, ctx);
      if (result.isError) throw new Error(result.text);
      expect(result.output).toMatchObject({ fit: "none", warnings: expect.arrayContaining([expect.stringContaining("m5stack-core2-v1-1")]) });
      expect(result.output).not.toHaveProperty("requested_board");
      expect(result.output).not.toHaveProperty("next_call");
    },
  );

  it.each(["Anbernic RG35XX Plus", "RG35XX+", "RG35XX H", "RG35XX 2024", "RG35XX SP"])(
    "does not turn a seller exclusion for %s into a positive firmware match", device_id => {
      expect(executeCoreTool("get_build_plan", { device_id }, ctx).isError).toBe(true);
    },
  );

  it("keeps the supported originals and a genuine spelling correction available", () => {
    for (const [name, id] of [
      ["M5Stack Core2 v1.0", "m5stack-core2-v1-0"],
      ["RG35XX", "anbernic-rg35xx"],
      ["Anbernic RG35XX original", "anbernic-rg35xx"],
      ["sensecap-wacher", "seeed-sensecap-watcher"],
    ]) {
      const result = executeCoreTool("get_build_plan", { device_id: name }, ctx);
      expect(result).toMatchObject({ output: { device_id: id } });
    }
  });
});

describe("decimal hardware identifiers in HTTP and MCP search", () => {
  it.each([
    ["Waveshare 1.75", ["waveshare-esp32-s3-touch-amoled-1-75"]],
    ["Waveshare ESP32-S3-Touch-AMOLED-1.75", ["waveshare-esp32-s3-touch-amoled-1-75"]],
    ["Waveshare １．７５ Ｃ", ["waveshare-esp32-s3-touch-amoled-1-75c"]],
    ["Waveshare 4.3", ["waveshare-esp32-p4-wifi6-touch-lcd-4-3"]],
    ["Waveshare 17.5C", []],
    ["Waveshare 1.8", ["waveshare-esp32-c6-touch-amoled-1-8", "waveshare-esp32-s3-touch-amoled-1-8"]],
  ] as const)("keeps %s distinct from the near-match revision", async (q, ids) => {
    const response = search(new Request("https://www.hackshop.dev/api/directory?" + new URLSearchParams({ q })));
    const body = await response.json();
    expect(body.matches.map((match: { id: string }) => match.id)).toEqual(ids);
    expect(executeCoreTool("search_hardware", { query: q }, ctx)).toMatchObject({
      output: { total: ids.length, matches: ids.map(id => ({ id })) },
    });
  });

  it.each([
    "Waveshare 17.5C", "Waveshare 1.75B", "Waveshare ESP32-S3-Touch-LCD-4.3", "Core2 v1.2",
  ])("never offers another revision's setup for %s", device_id => {
    expect(executeCoreTool("get_build_plan", { device_id }, ctx).isError).toBe(true);
  });

  it("asks which controller is on a Waveshare 1.8 before choosing a plan", () => {
    const result = executeCoreTool("get_build_plan", { device_id: "Waveshare 1.8" }, ctx);
    expect(result.isError).toBe(true);
    expect(result).toMatchObject({ error_kind: "ambiguous_device", did_you_mean: expect.arrayContaining([
      expect.objectContaining({ device_id: "waveshare-esp32-s3-touch-amoled-1-8" }),
      expect.objectContaining({ device_id: "waveshare-esp32-c6-touch-amoled-1-8" }),
    ]) });
    expect(executeCoreTool("get_build_plan", { device_id: "ESP32-S3-Touch-AMOLED-1.8" }, ctx))
      .toMatchObject({ error_kind: "unknown_device", try_instead: expect.stringContaining("waveshare-esp32-s3-touch-amoled-1-8") });
    expect(executeCoreTool("get_build_plan", { device_id: "Waveshare ESP32-C6-Touch-AMOLED-1.8" }, ctx))
      .toMatchObject({ output: { device_id: "waveshare-esp32-c6-touch-amoled-1-8" } });
  });

  it("returns the bare and cased 1.75 plans only for their corresponding labels", () => {
    for (const [name, id] of [
      ["Waveshare 1.75", "waveshare-esp32-s3-touch-amoled-1-75"],
      ["Waveshare 1.75C", "waveshare-esp32-s3-touch-amoled-1-75c"],
      ["waveshare-amoled-1-75c", "waveshare-esp32-s3-touch-amoled-1-75c"],
    ]) {
      expect(executeCoreTool("get_build_plan", { device_id: name }, ctx)).toMatchObject({ output: { device_id: id } });
    }
  });
});

describe("directory model names in English and Japanese", () => {
  it.each([
    ["Pi 5", "raspberry-pi-5"],
    ["RPi 4B", "raspberry-pi-4b"],
    ["ラズパイ５ GPIO", "raspberry-pi-5"],
    ["ラズベリーパイ４モデルＢ", "raspberry-pi-4b"],
    ["ラズパイゼロ２Ｗ", "raspberry-pi-zero-2w"],
    ["Pi Zero 2 W", "raspberry-pi-zero-2w"],
    ["Raspberry Pi AI HAT+ 2", "raspberry-pi-ai-hat-plus-2"],
    ["スタックチャン", "m5stack-stackchan"],
    ["ストップウォッチ C152", "m5stack-stopwatch"],
    ["K151", "m5stack-stackchan"],
    ["CYD", "sunton-esp32-2432s028r"],
    ["HA Voice PE", "home-assistant-voice-pe"],
    ["Muse orb", "waveshare-esp32-s3-touch-amoled-1-75c"],
  ])("finds just the requested model for %s", (q, id) => {
    for (const tool of [executeCoreTool, executeSiteTool]) {
      expect(tool("search_hardware", { q }, ctx)).toMatchObject({
        output: { total: 1, matches: [{ id }] },
      });
    }
  });

  it.each(["Raspberry Pi 2", "Raspberry Pi Zero W", "Pi Zero", "Pi Zero 2", "Zero W"])(
    "skips unrelated boards for the unsupported or incomplete %s", q => {
      expect(executeCoreTool("search_hardware", { q }, ctx)).toMatchObject({ output: { total: 0 } });
    },
  );

  it("keeps broad family searches and additional filters working", () => {
    const family = executeCoreTool("search_hardware", { q: "Raspberry Pi", limit: 100 }, ctx);
    if (family.isError) throw new Error(family.text);
    expect(family.output).toMatchObject({ matches: expect.arrayContaining([
      expect.objectContaining({ id: "raspberry-pi-5" }),
      expect.objectContaining({ id: "raspberry-pi-4b" }),
      expect.objectContaining({ id: "raspberry-pi-ai-camera" }),
    ]) });
    for (const args of [{ q: "Pi 5 impossible-keyword" }, { q: "ラズパイ５", has_build: false }, { q: "CYD", brand: "M5Stack" }]) {
      expect(executeCoreTool("search_hardware", args, ctx)).toMatchObject({ output: { total: 0 } });
    }
  });
});

describe("short and full product names", () => {
  it("does not mistake the year of a robot for a Raspberry Pi model", () => {
    expect(executeCoreTool("search_hardware", { q: "myCobot 280 Pi 2023" }, ctx)).toMatchObject({
      output: { matches: [{ id: "elephant-mycobot-280-pi", has_build: false }] },
    });
  });

  it("finds the same reference with a parenthesized revision", () => {
    expect(executeCoreTool("search_hardware", { q: "Core2 (v1.1)" }, ctx)).toMatchObject({
      output: { matches: [{ id: "m5stack-core2-v1-1", has_build: false }] },
    });
  });

  it.each(["RG35XX H", "RG35XX SP"])("excludes the original from the %s shortlist", q => {
    expect(executeCoreTool("search_hardware", { q }, ctx)).toMatchObject({ output: { total: 0 } });
  });
});
