import { readFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync } from "three/addons/libs/fflate.module.js";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { CalendarGuide } from "../site/components/kitchen-calendar/CalendarGuide";

vi.mock("@/components/kitchen-calendar/Media", () => ({ Film: () => null, Assembly: () => null }));

const dir = "site/public/kitchen-calendar";
const data = (file: string) => readFileSync(join(file === "Start-Here.ja.html" ? "site/scripts/kitchen-calendar" : dir, file));
const utf = (file: string) => data(file).toString("utf8");
const bundle = unzipSync(data("Kitchen-Calendar.zip"));
const item = (file: string) => Buffer.from(bundle["Kitchen Calendar/" + file]!);

describe("unpacking and using the kitchen display", () => {
  it("ships the whole client alongside the helper in each distribution", () => {
    for (const name of ["display.py", "Calendar.html", "requirements.txt", "Build-brief.md", "Build-brief.ja.md", "Start-Here.ja.html"])
      expect(item(name).equals(data(name)), name).toBe(true);
    for (const name of ["Start Here.html", "Kitchen-Calendar.blend", "Kitchen.jpg", "LICENSE", "Hackshop-device.json", "Build-brief.html"])
      expect(item(name).length).toBeGreaterThan(20);
    for (const name of ["Kitchen-foot-print-twice.stl", "Kitchen-Calendar-Plans.pdf", "Slot-test.stl"])
      expect(item("Print/" + name).equals(data(name)), name).toBe(true);
    expect(item("Start Here.html").toString()).toContain("Start-Here.ja.html");
    expect(item("Build-brief.html").toString()).toContain("Build-brief.ja.md");
    expect(Object.keys(bundle).every(p => p.startsWith("Kitchen Calendar/") && !p.includes(".."))).toBe(true);
  });

  it.each(["ja", "en"] as const)("opens a no-network %s demo and the right files", locale => {
    const ja = locale === "ja";
    const path = ja ? "sample.ja.html" : "sample.html";
    const demo = utf(path);
    expect(demo).toContain('lang="' + locale + '"');
    expect(demo).toContain("demo=true");
    expect(demo).not.toMatch(/XMLHttpRequest|fetch\(|https:\/\/calendar.google|localStorage|sessionStorage/);
    for (const id of ["move", "empty", "long"]) expect(demo).toContain('id="' + id + '"');
    const html = renderToStaticMarkup(createElement(CalendarGuide, { locale }));
    for (const tag of ["src", "href"]) expect(html).toContain(tag + '="/kitchen-calendar/' + path + '"');
    for (const name of ["display.py", "Calendar.html", "requirements.txt", "Kitchen-Calendar.zip", ja ? "Build-brief.ja.md" : "Build-brief.md"])
      expect(html).toContain('href="/kitchen-calendar/' + name + '"');
    expect(html).toContain(ja ? "依頼文をコピー" : "Copy build prompt");
    expect(html).toContain(ja ? "練習を17時に変更" : "Move practice to 5 PM");
    const mac = html.slice(html.indexOf('id="mac"'));
    expect(mac.indexOf("HTTP")).toBeGreaterThan(0);
    expect(mac.indexOf("HTTP")).toBeLessThan(mac.indexOf("python3 display.py"));
    if (ja) {
      expect(html).toContain('href="/samples/ipad-mini-4/dashboard.html?lang=ja"');
      expect(html).toContain("--lang ja");
      expect(html).toContain("Start-Here.ja.html");
      expect(html).not.toContain("Move practice to 5 PM");
    }
  });

  it("does not promise a weekly grid or omit the concept label", () => {
    const copy = readFileSync("site/lib/use-cases/guides.ts", "utf8");
    expect(copy).not.toMatch(/weekly view|sample week|見本の週/);
    expect(copy).toContain("直近3件");
    expect(copy).toContain("冷蔵庫で読めるか");
  });
});

describe("calendar demo events", () => {
  it("accepts only the sandboxed sample's known test actions", async () => {
    const { sampleAction } = await import("../site/components/kitchen-calendar/Sample");
    const frame = {} as Window;
    const event = (scenario: unknown, origin = "null", source = frame) => ({
      origin, source, data: { type: "hackshop-calendar-preview", scenario, title: "private", url: "private" },
    } as MessageEvent);
    for (const scenario of ["day","move","long","empty"]) expect(sampleAction(event(scenario), frame)).toBe(scenario);
    expect(sampleAction(event("ignored text"), frame)).toBeNull();
    expect(sampleAction(event("move", "https://example.org"), frame)).toBeNull();
    expect(sampleAction(event("move"), null)).toBeNull();
    expect(sampleAction(event("move"), {} as Window)).toBeNull();
    expect(sampleAction(event(["move"]), frame)).toBeNull();
  });
});
