import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import sitemap from "../site/app/sitemap";
import { languagePaths } from "../site/lib/japanese/paths";
import { planGadget, planGadgetInput } from "../site/lib/core/plan-gadget";
import { loadCoreContext } from "../site/lib/mcp/context";
import { USE_CASES } from "../site/lib/uses/data";
import { config, evidence, guide, price, render } from "../site/lib/sticky-calendar";
import { brief, instructions } from "../site/components/sticky-calendar/instructions";
import { StickyGuide } from "../site/components/sticky-calendar/StickyGuide";

const firmware = "firmware/sticky-calendar";
const publicFile = (href: string) => join("site/public", href);

describe("Sticky Calendar guide", () => {
  it("states the evidence word for word and never claims a physical build", () => {
    expect(evidence).toBe("compiles; parser tests pass; host render; not yet run on a physical Sticky by Hackshop");
    const entries = JSON.parse(readFileSync("build-guides.json", "utf8"));
    expect(readFileSync("site/build-guides.json", "utf8")).toBe(readFileSync("build-guides.json", "utf8"));
    const entry = entries.find((item: { id: string }) => item.id === "sticky-calendar");
    expect(entry).toMatchObject({ kind: "hackshop_guide", status: "digital_prototype", url: guide, evidence, device_ids: ["seeed-reterminal-sticky"] });
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(StickyGuide, { locale }));
      expect(html).toContain(locale === "en" ? "Not a photo of a Sticky" : "実機写真ではありません");
      if (locale === "en") expect(html).toContain("Evidence:</strong> " + evidence);
      expect(html).toContain("$49.90");
      expect(html).toContain(price.checked);
      expect(html).toContain(locale === "en" ? "Meta marks its Sticky support as experimental" : "MetaはStickyへの対応を実験段階としており");
    }
  });

  it("puts the backup first and the restore last, in both languages", () => {
    const en = instructions(false).steps.map((step) => step.id);
    expect(en[0]).toBe("backup");
    expect(en.at(-1)).toBe("restore");
    expect(instructions(true).steps.map((step) => step.id)).toEqual(en);
    for (const ja of [false, true]) {
      // The brief keeps secrets and the flash command with the human.
      expect(brief(ja)).toMatch(ja ? /チャットに貼るよう求めず/ : /Never ask me to paste them into this chat/);
      expect(brief(ja)).toMatch(ja ? /自分で実行します/ : /I will run it myself/);
    }
  });

  it("ships the host renders and the same settings template as the firmware", () => {
    for (const href of [render.href, render.error]) {
      const png = readFileSync(publicFile(href));
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(render.width);
      expect(png.readUInt32BE(20)).toBe(render.height);
    }
    const template = readFileSync(publicFile(config), "utf8");
    expect(template).toBe(readFileSync(join(firmware, "config.example.txt"), "utf8"));
    expect(template).toMatch(/ics_url = https:\/\/calendar\.example\.com\//);
  });

  it("keeps calendar addresses and Wi-Fi passwords out of the firmware source", () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (name === ".pio" || name === "build") return [];
      return statSync(path).isDirectory() ? files(path) : [path];
    });
    for (const file of files(firmware).filter((path) => /\.(cpp|h|ini|txt|ics|md|py|sh)$/.test(path))) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/calendar\.google\.com\/calendar\/ical\/[^.\s]*%40|private-[0-9a-f]{16,}/);
      for (const [, value] of text.matchAll(/^wifi_password[ \t]*=[ \t]*(.*)$/gm)) {
        expect(value, file).toMatch(/^(your|replace with) /);
      }
    }
  });

  it("is linked from the planner data, the sitemap and the fridge calendar page", () => {
    const paths = languagePaths(guide);
    expect(paths?.ja).toBe("/ja" + guide);
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://www.hackshop.dev" + guide);
    expect(urls).toContain("https://www.hackshop.dev/ja" + guide);

    const fridge = USE_CASES.find((useCase) => useCase.slug === "fridge-calendar")!;
    expect(fridge.featured).toBe("seeed-reterminal-e1001");
    expect(fridge.alternatives.map((alt) => alt.href)).toContain(guide);

    const out = planGadget(planGadgetInput.parse({ idea: "family calendar on a small e-paper screen" }), loadCoreContext());
    const listed = out.see_also.build_guides.find((item) => item.id === "sticky-calendar");
    expect(listed?.url).toBe("https://www.hackshop.dev" + guide);
    expect(listed?.note).toBe(`Digital prototype: ${evidence}.`);

    for (const file of ["llms.txt", "agents.md"]) expect(readFileSync(publicFile("/" + file), "utf8")).toContain(guide);
  });
});

describe("Japanese Sticky build", () => {
  it("delivers a Tokyo settings file with fictitious values matching the pasted commands and structured guide", () => {
    const html = renderToStaticMarkup(createElement(StickyGuide, { locale: "ja" }));
    expect(html).toContain('/sticky-calendar/config.example.ja.txt');
    expect(html).not.toContain('timezone = America/Chicago');
    const settings = readFileSync(publicFile("/sticky-calendar/config.example.ja.txt"), "utf8");
    expect(settings).toBe(readFileSync(join(firmware, "config.example.ja.txt"), "utf8"));
    for (const line of ["language = ja", "timezone = Asia/Tokyo", "clock = 24h", "title = 家族の予定"]) {
      expect(settings).toContain(line);
      expect(html.split(line).length).toBeGreaterThanOrEqual(3);
    }
    expect(settings).toMatch(/ics_url = https:\/\/calendar\.example\.com\//);
    expect(brief(true)).toContain("config.example.ja.txt");
  });

  it("uses output from both firmware demos, explains the font coverage and cautions about offline data", () => {
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(StickyGuide, { locale }));
      const path = "/sticky-calendar/host-render" + (locale === "ja" ? "-ja" : "") + ".png";
      expect(html).toContain('src="' + path + '"');
      expect(html).toContain("https://www.hackshop.dev" + path);
      expect(html).toContain("JIS X 0208");
      expect(html).not.toMatch(/ラテン文字のみ|Latin letters only|94 host checks|94項目/);
      expect(html).toMatch(locale === "ja" ? /暗号化され/ : /unencrypted/);
      expect(html).toMatch(locale === "ja" ? /再取得|再接続|再読み込み/ : /refresh|reconnect/);
      const png = readFileSync(publicFile(path));
      expect(png.readUInt32BE(16)).toBe(800);
      expect(png.readUInt32BE(20)).toBe(480);
    }
  });

  it("includes both firmware fixtures and the offline cache tests in the host runner", () => {
    const runner = readFileSync(join(firmware, "test/host/run.sh"), "utf8");
    for (const part of ["test_ics.cpp", "test_feed_cache.cpp", "tokyo.ics", "demo.ics"]) expect(runner).toContain(part);
  });
});


it("gives a copyable, secret-free starting prompt and separates verification from device writes", () => {
  for (const locale of ["ja", "en"] as const) {
    const html = renderToStaticMarkup(createElement(StickyGuide, { locale }));
    const commands = [...html.matchAll(/<pre\b[^>]*><code>([\s\S]*?)<\/code><\/pre>/g)].map(m => m[1]);
    expect(html).toContain(locale === "ja" ? "依頼文をコピー" : "Copy build prompt");
    expect(commands.some(step => step.includes("pio run") && step.includes("git clone"))).toBe(true);
    expect(commands.find(s => s.includes("git clone"))).not.toContain("-t upload");
    expect(commands.find(s => s.includes("write-flash"))).not.toContain("rsync");
    expect(html).not.toContain("--delete");
    expect(html).toContain('data-agent-danger');
    expect(html).toContain(locale === "ja" ? "/ja/displays/kitchen-calendar#sample" : "/displays/kitchen-calendar#sample");
    expect(html).toContain('href="#config"');
    expect(html).toContain("Busy");
    expect(html).toContain('href="#use"');
  }
});

it("lets narrow screens inspect the matching calendar preview at its original resolution", () => {
  for (const locale of ["en", "ja"] as const) {
    const path = "/sticky-calendar/host-render" + (locale === "ja" ? "-ja" : "") + ".png";
    const html = renderToStaticMarkup(createElement(StickyGuide, { locale }));
    expect(html).toContain('<a href="' + path + '"');
    expect(html).toContain(locale === "ja" ? "原寸で見る" : "View at full size");
    const xml = sitemap().find(row => row.url.endsWith((locale === "ja" ? "/ja" : ".dev") + guide));
    expect(xml?.images).toContain("https://www.hackshop.dev" + path);
  }
});
