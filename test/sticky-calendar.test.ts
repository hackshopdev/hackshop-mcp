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
