import { describe, expect, it } from "vitest";
import { findFirmwarePlaybooks } from "../src/core/firmware-tools";
import { loadCoreContext } from "../site/lib/mcp/context";
import { firmwareTitle, firmwareDescription } from "../site/app/ja/firmware/ContentFirmware";

const ctx = loadCoreContext();
const records = ctx.firmwarePlaybooks!;

describe("Japanese model lookup and search results", () => {
  it("accepts full-width search terms without relaxing device filters", () => {
    const ascii = findFirmwarePlaybooks({ query: "SoundTouch 10" }, ctx);
    const wide = findFirmwarePlaybooks({ query: "ＳｏｕｎｄＴｏｕｃｈ　１０" }, ctx);
    expect(ascii.matches[0]?.device_id).toBe("bose-soundtouch-10-api");
    expect(wide.matches).toEqual(ascii.matches);
    expect(wide).not.toHaveProperty("browse");
    expect(findFirmwarePlaybooks({ query: "ＳｏｕｎｄＴｏｕｃｈ", device_id: "missing" }, ctx).matches).toEqual([]);
  });
  it("links an empty catalog search to both public indexes without copying input", () => {
    const out = findFirmwarePlaybooks({ query: "zzqqlocalprivate" }, ctx);
    expect(out.matches).toEqual([]);
    expect(out).toMatchObject({ browse: {
      url: "https://www.hackshop.dev/firmware",
      url_ja: "https://www.hackshop.dev/ja/firmware",
      hint: expect.stringMatching(/model/i),
    } });
    expect(JSON.stringify(out)).not.toContain("zzqqlocalprivate");
    expect(out.policy).toMatch(/Compatibility is not confirmed/);
  });
  it("keeps risk exclusions separate from a missing record", () => {
    const out = findFirmwarePlaybooks({ query: "tasmota", device_id: "shelly-1", risk_tolerance: "moderate" }, ctx);
    expect(out.matches).toEqual([]);
    expect(out.hidden_by_risk_tolerance).toBe(1);
    expect(out).not.toHaveProperty("browse");
  });
  it("distinguishes all five Echo records in Japanese titles without adding support claims", () => {
    const echo = records.filter(p => p.family === "amazon-echo");
    expect(echo).toHaveLength(5);
    expect(new Set(echo.map(firmwareTitle)).size).toBe(5);
    for (const record of echo) {
      expect(firmwareTitle(record)).toMatch(/第[12]世代/);
      expect(firmwareTitle(record)).toContain("TECHO5");
      expect(firmwareTitle(record)).not.toMatch(/Generation|対応済み/);
      expect(firmwareDescription(record)).toContain("TECHO5");
      expect(firmwareDescription(record)).not.toContain("Generation");
    }
    const show = echo.find(item => item.id === "techo5-echo-show-5-2")!;
    expect(firmwareTitle(show)).toContain("Echo Show 5（第2世代、2021年）");
    const exp = echo.find(item => item.id === "techo5-echo-show-8-1")!;
    expect(firmwareDescription(exp)).toContain("実験段階");
    const other = records.find(r => r.family === "bose-soundtouch")!;
    expect(firmwareTitle(other)).toBe(other.targets[0]!.marketing_name + " の対応条件");
  });
});
