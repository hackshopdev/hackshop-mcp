import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import JapaneseArticle from "../site/app/ja/reverse-engineering/[slug]/page";
import Article from "../site/app/(en)/reverse-engineering/[slug]/page";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/reverse-engineering",
  useSearchParams: () => new URLSearchParams(),
}));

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
    expect(demo).toContain(model);
    expect(demo).toContain(ja ? "スマホ" : "phone");
    expect(demo).toContain('href="' + pre + sample + '"');
    expect(demo).toContain('href="' + pre + guide + '#compare"');
    expect(demo).toContain('data-guide-action="sample"');
    expect(demo).not.toContain("/build/");
    expect((view.match(/data-try-first=/g) ?? [])).toHaveLength(1);
    expect(view.indexOf('data-try-first=')).toBeLessThan(view.indexOf("<figure"));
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
