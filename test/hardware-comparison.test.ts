import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { directoryEntries } from "../src/core/directory";
import { applyOwnership, hardwareComparison, type HardwareComparison } from "../src/core/hardware-comparison";
import { buildPlanForDevice } from "../site/lib/build-plan-data";
import { GET as prices } from "../site/app/api/directory/parts/route";
import { GET as compare } from "../site/app/api/directory/compare/route";
import { comparisonRequest, readComparison } from "@/components/directory/comparison-request";

const records = directoryEntries();
const record = (id: string) => records.find(r => r.id === id)!;
const cost = (id: string, owned: readonly string[] = []) => hardwareComparison(record(id), buildPlanForDevice(id), owned);
const watch = "m5stack-stopwatch", robot = "m5stack-stackchan";
const card = "m5stack-cardputer-adv", oldCard = "m5stack-cardputer-v1-1";
const pi4 = "raspberry-pi-4b", pi5 = "raspberry-pi-5", zero = "raspberry-pi-zero-2w";
const round = "waveshare-esp32-s3-touch-amoled-1-75";
const selected = [pi4, watch, oldCard];
const hash = "#compare=" + selected.join(",");
afterEach(() => vi.unstubAllGlobals());

describe("the same cost evidence on the site and MCP", () => {
  it.each(["", "-pricing", "-parts", "-japan"])("mirrors comparison%s", suffix => {
    const file = "/core/hardware-comparison" + suffix + ".ts";
    expect(readFileSync("src" + file, "utf8")).toEqual(readFileSync("site/lib" + file, "utf8"));
  });
  it("preserves exact seller variants, required and optional items", () => {
    const standard = cost(round), withC = cost(round + "c");
    expect(standard.estimated_total_usd).toBe(39.94);
    expect(standard.items[0]).toMatchObject({ variant: "31261", price_kind: "seller", price_usd: 29.99 });
    expect(standard.check.ja).toContain("16 MB");
    expect(withC.items[0]).toMatchObject({ variant: "33692", price_kind: "seller", price_usd: 39.99 });
    expect(withC.check.en).toContain("without a battery");
    expect(withC.estimated_total_usd).toBe(49.94);
    expect(withC.japan_estimated_total_jpy).toBeNull();
    expect(withC.items.some(item => !item.required)).toBe(true);
    expect(withC.items[0].source).toContain("?sku=33692");
    expect(cost(round + "c", [round]).estimated_total_usd).toBe(49.94);
    expect(cost(round + "c", [round + "c"]).estimated_total_usd).toBe(9.95);
  });
  it("does not count a different bundle, a missing quote, or a sold-out listing", () => {
    const data = cost(robot);
    expect(data.check.en).toContain("K151");
    expect(data.items[1].in_box?.en).toContain("A-to-C");
    expect(data.estimated_total_usd).toBe(99);
    expect(data.estimated_max_total_usd).toBe(108.95);
    expect(cost(robot, [robot]).estimated_total_usd).toBe(9.95);
    expect(cost(robot, [data.items[1].ownership_key])).toMatchObject({
      estimated_total_usd: 99, estimated_max_total_usd: null,
    });
    expect(data.items[0].japan?.product).not.toContain("K151-R");
    expect(data.japan_estimated_total_jpy).toBeNull();
    expect(data.japan_known_subtotal_jpy).toBeNull();
    expect(data.japan_estimated_max_total_jpy).toBeNull();
    // Model a restock of the exact K151. A possible replacement cable adds
    // to the upper bound only. Existing owners can still price a missing lead.
    const restock = applyOwnership({
      ...data, items: data.items.map((item, index) => index === 0 && item.japan
        ? { ...item, japan: { ...item.japan, in_stock: true } } : item),
    }, []);
    expect(restock.japan_estimated_total_jpy).toBe(data.items[0].japan?.price_jpy);
    expect(restock.japan_estimated_max_total_jpy).toBe(restock.japan_estimated_total_jpy! + 130);
    expect(applyOwnership(data, [robot])).toMatchObject({
      japan_estimated_total_jpy: 130, japan_estimated_max_total_jpy: null,
    });
    expect(cost(watch).estimated_total_usd).toBe(54.95);
    expect(cost(watch).japan_estimated_total_jpy).toBeNull();
    expect(cost(watch, [watch]).japan_estimated_total_jpy).toBe(130);
    const pi = cost(zero);
    expect(pi.items[0].japan?.product).not.toContain("2 WH");
    expect(pi.estimated_total_usd).toBeNull();
    expect(pi.known_subtotal_usd).toBe(28.7);
    expect(pi.japan_estimated_total_jpy).toBeNull();
    expect(cost(zero, [zero]).estimated_total_usd).toBe(28.7);
    expect(cost(zero, [zero]).japan_estimated_total_jpy).toBe(4916);
  });
  it("omits informational rows and honors stock independently for each market", () => {
    const stick = cost("m5stack-sticks3");
    expect(stick.items[0]).toMatchObject({ unavailable: true, unavailable_reason: "out_of_stock" });
    expect(stick.estimated_total_usd).toBeNull();
    expect(stick.japan_estimated_total_jpy).toBe(4464);
    expect(cost(stick.device_id, [stick.device_id]).estimated_total_usd).toBe(9.95);
    const older = cost("m5stack-stickc-plus2");
    expect(older.items[0].unavailable_reason).toBe("end_of_life");
    expect(older.estimated_total_usd).toBeNull();
    expect(cost("m5stack-coreink").known_subtotal_usd).toBeNull();
    expect(cost("seeed-sensecap-indicator").items.every(item => item.quantity > 0)).toBe(true);
  });
  it("uses typed ownership keys and independently calculates yen and dollar totals", () => {
    const base = cost(card);
    expect(base.estimated_total_usd).toBe(39.85);
    expect(base.japan_estimated_total_jpy).toBe(6466);
    expect(base.check.en).toContain("K132-ADV");
    expect(base.items[0].ownership_key).toBe(card);
    expect(base.items[1].ownership_key).toBe(card + "/" + base.items[1].part_id);
    const wrongKeys = ["board", base.items[1].part_id, oldCard, ...cost(watch).items.map(i => i.ownership_key)];
    expect(applyOwnership(base, wrongKeys)).toEqual(base);
    const cable = applyOwnership(base, [base.items[1].ownership_key]);
    expect(cable.estimated_total_usd).toBe(29.9);
    expect(cable.japan_estimated_total_jpy).toBe(6336);
    const ready = applyOwnership(cable, [card, base.items[1].ownership_key]);
    expect(ready.estimated_total_usd).toBe(0);
    expect(ready.japan_estimated_total_jpy).toBe(0);
    expect(ready.required_missing).toBe(0);
    expect(applyOwnership(ready, [])).toEqual(base);
    expect(base.items.every(i => !i.owned)).toBe(true);
    expect(cost(pi4)).toMatchObject({ estimated_total_usd: 148.75, japan_estimated_total_jpy: 25230 });
    expect(cost(pi5)).toMatchObject({ estimated_total_usd: 142.9, japan_estimated_total_jpy: 28060 });
  });
  it("never quotes a full build from a reference, an incomplete plan or a different model's plan", () => {
    const reference = hardwareComparison(record(oldCard), buildPlanForDevice(card));
    expect(reference.scope).toBe("reference");
    expect(reference.check.ja).toContain("K132-V11");
    expect(reference.items).toHaveLength(1);
    expect(reference.estimated_total_usd).toBeNull();
    expect(reference.japan_estimated_total_jpy).toBeNull();
    expect(reference.known_subtotal_usd).toBeNull();
    const mismatched = hardwareComparison(record(pi5), buildPlanForDevice(pi4));
    expect(mismatched.scope).toBe("device_only");
    expect(mismatched.estimated_total_usd).toBeNull();
    expect(mismatched.setup_time).toBeNull();
    const incomplete = cost(pi4);
    incomplete.items[1].price_usd = null;
    incomplete.items[2].quantity = 3;
    incomplete.items[2].price_usd = 12.34;
    expect(applyOwnership(incomplete, [])).toMatchObject({
      required_missing: 5, unpriced_missing: 1, known_subtotal_usd: 157.02, estimated_total_usd: null,
    });
  });
  it("keeps public summaries compact, localized, ordered, exact and unowned across the full catalog", async () => {
    const response = prices();
    expect(response.headers.get("Cache-Control")).toContain("public");
    const text = await response.text();
    expect(gzipSync(text).byteLength).toBeLessThan(110_000);
    const data: HardwareComparison[] = JSON.parse(text).devices;
    expect(data.map(item => item.device_id)).toEqual(records.map(item => item.id));
    for (const row of data) {
      const original = record(row.device_id);
      const plan = buildPlanForDevice(row.device_id);
      expect(row).toEqual(hardwareComparison(original, plan));
      expect(row.items[0].part_id).toBe("board");
      expect(row.check.en.length).toBeGreaterThan(10);
      expect(row.check.ja).toMatch(/[ぁ-んァ-ン一-龯]/);
      expect(row.items.every(i => !i.owned)).toBe(true);
      for (const item of row.items) {
        expect(item.quantity).toBeGreaterThan(0);
        if (item.unavailable) expect(item.stock_checked).toMatch(/^20\d\d-\d\d-\d\d$/);
        if (item.source) expect(item.source).toMatch(/^https:\/\//);
        if (item.price_usd != null) expect(item.checked).toMatch(/^20\d\d-\d\d-\d\d$/);
        if (item.part_id !== "board") expect(item.name.ja, item.name.en).toMatch(/[ぁ-んァ-ン一-龯]/);
      }
      if (row.scope !== "listed_parts") {
        expect(row.estimated_total_usd).toBeNull();
        expect(row.japan_estimated_total_jpy).toBeNull();
      }
    }
  });
});

describe("comparison request boundaries", () => {
  it("never serializes a private selection or untrusted fragment", () => {
    expect(comparisonRequest(selected, true, hash)).toBe("/api/directory/parts");
    expect(comparisonRequest(selected, false, "")).toBe("/api/directory/parts");
    expect(comparisonRequest(selected, false, hash + "?email=secret")).toBe("/api/directory/parts");
    expect(comparisonRequest(["a&b"], false, "#compare=a&b")).toBe("/api/directory/parts");
    expect(comparisonRequest(selected, false, hash)).toBe("/api/directory/compare?ids=" + selected.join(","));
  });
  it("presents the same data from a private selection and a public link without leaking ownership", async () => {
    const request = vi.fn(async (url: string) => url.includes("ids=")
      ? compare(new Request("https://www.hackshop.dev" + url)) : prices());
    vi.stubGlobal("fetch", request);
    const { signal } = new AbortController();
    const privateResult = await readComparison(selected, true, "", signal, true);
    expect(request).toHaveBeenCalledWith("/api/directory/parts", {
      signal, credentials: "omit", referrerPolicy: "no-referrer", headers: { "x-hackshop-surface": "directory-sheet", "x-hackshop-qa": "1" },
    });
    const publicResult = await readComparison(selected, false, hash, signal, false);
    expect(privateResult).toEqual(publicResult);
    expect(publicResult.map(item => item.device_id)).toEqual(selected);
  });
  it("rejects an unavailable or mismatched response instead of presenting an empty total", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ devices: [{ comparison: cost("m5stack-stackchan") }] })));
    const args = [selected, false, hash, new AbortController().signal, true] as const;
    await expect(readComparison(...args)).rejects.toThrow("Comparison unavailable");
    await expect(readComparison(...args)).rejects.toThrow("Comparison incomplete");
  });
});
