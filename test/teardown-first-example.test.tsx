import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import JapaneseArticle from "../site/app/ja/reverse-engineering/[slug]/page";
import { storyTrial, storyUpdated } from "../site/lib/use-cases/story-trials";
import { updatedIntroduction } from "../site/lib/japanese/edited-intros";
import Firmware from "../site/app/(en)/firmware/[slug]/page";
import JapaneseFirmware from "../site/app/ja/firmware/[slug]/page";
import Article from "../site/app/(en)/reverse-engineering/[slug]/page";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/reverse-engineering",
  useSearchParams: () => new URLSearchParams(),
}));

it("keeps source, evidence and edition dates distinct", () => {
  const slug = "techo5-echo-spot-1";
  expect(storyTrial(slug, "teardown")).toBeUndefined();
  expect(storyTrial("constructor", "firmware")).toBeUndefined();
  expect(storyUpdated(slug, "firmware", "2026-10-07")).toBe("2027-01-01");
  expect(storyUpdated(slug, "firmware", "2027-02-09")).toBe("2027-02-09");
  expect(storyUpdated("techo5-echo-show-8-1", "firmware", "2026-10-07")).toBe("2026-10-07");
  expect(updatedIntroduction("hue-bridge-v2-local-api", "2026-12-02")).toBe("2026-12-31");
  expect(updatedIntroduction("hue-bridge-v2-local-api", "2027-01-04")).toBe("2027-01-04");
  expect(updatedIntroduction("untranslated", "2026-12-01")).toBe("2026-12-01");
});

describe.each(["en", "ja"] as const)("A working example from a %s hardware story", locale => {
  const ja = locale === "ja";
  const pre = ja ? "/ja" : "";
  const render = async (slug: string) => renderToStaticMarkup(await (ja ? JapaneseArticle : Article)({ params: Promise.resolve({ slug }) })).split("</h1>").at(-1)!;
  it.each([
    ["skylight-calendar-15-local-dashboard", "Skylight"],
    ["lenovo-smart-clock-2-helios", "Lenovo"],
    ["aimor-pf1007l-photo-frame", "PF1007L"],
    ["echo-dot-3rd-gen-localdot-board", "Echo Dot"],
  ])("starts %s on a separate screen before any device work", async (slug, model) => {
    const view = await render(slug);
    const demo = view.split('data-try-first=')[1]?.split("</aside>")[0] ?? "";
    const audio = model === "Echo Dot";
    const guide = audio ? "/use-cases/reuse-an-echo" : "/use-cases/calendar-displays";
    const sample = audio ? guide + "#speaker-test" : "/displays/kitchen-calendar#sample";
    expect(demo).toContain("data-guide-intro");
    expect(demo).toContain(model);
    expect(demo).toContain(ja ? "スマホ" : "phone");
    expect(demo).toContain('href="' + pre + sample + '"');
    expect(demo).toContain('href="' + pre + guide + '#compare"');
    expect(demo).toContain('data-guide-action="sample"');
    expect(demo).not.toContain("/build/");
    expect((view.match(/data-try-first=/g) ?? [])).toHaveLength(1);
    expect(view.indexOf('data-try-first=')).toBeLessThan(view.indexOf("<figure"));
  });
  it("offers a separate Home Assistant test before using an Echo microphone", async () => {
    const slug = "echo-dot-and-echo-2-local-assist";
    const view = await render(slug);
    const demo = view.split('data-try-first=')[1]?.split("</aside>")[0] ?? "";
    expect(demo).toContain("data-guide-intro");
    expect(demo).toContain("Home Assistant");
    expect(demo).toContain(ja ? "スマホ" : "phone");
    expect(demo).toContain('href="' + pre + '/use-cases/reuse-an-echo#assist"');
    expect(demo).toContain('href="' + pre + '/use-cases/reuse-an-echo#compare"');
    expect(demo).toContain('data-guide-choice="' + slug + '"');
    expect(demo).not.toContain("speaker-test");
  });

  it("offers a bedside sample on a phone without changing the Echo Spot", async () => {
    const slug = "techo5-echo-spot-1";
    const page = ja ? JapaneseFirmware : Firmware;
    const view = renderToStaticMarkup(await page({ params: Promise.resolve({ slug }) }));
    const demo = view.split('data-try-first=')[1]?.split("</aside>")[0] ?? "";
    expect(demo).toContain("data-guide-intro");
    expect(demo).toContain("Echo Spot");
    expect(demo).toContain(ja ? "スマホ" : "phone");
    expect(demo).toContain('href="' + pre + '/displays/kitchen-calendar#sample"');
    expect(demo).toContain('href="' + pre + '/use-cases/calendar-displays#compare"');
    expect(demo).toContain('data-guide-choice="' + slug + '"');
    if (!ja) {
      expect(view).toContain("You run the risky steps yourself");
      expect(view.indexOf("You run the risky steps yourself")).toBeLessThan(view.indexOf("data-try-first="));
    }
  });

  it("keeps the StackChan setup and existing dashboard distinct", async () => {
    const kit = await render("m5stack-stackchan-muse-body");
    expect(kit).toContain('id="start-here-top"');
    expect(kit).not.toContain('data-try-first=');
    if (!ja) {
      expect(kit).toContain('href="#start-here-top"');
      expect(kit.indexOf('href="#start-here-top"')).toBeLessThan(kit.indexOf("<figure"));
    }
    expect(await render("ipad-mini-4-browser-dashboard")).not.toContain("data-try-first=");
  });
});
