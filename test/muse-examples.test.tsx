import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { UseCaseArticle } from "@/components/use-cases/UseCases";
import { UseCasePage } from "@/components/uses/UseCasePage";
import { guideMarkdown } from "@/lib/use-cases/guides";
import { REPLIES, replyFor, replyAt } from "@/lib/use-cases/replies";
import { STARTABLE_USES } from "@/lib/uses/build";
import { useCaseFor } from "@/lib/uses/data";
import { buildPlanForProject } from "@/lib/build-plan-data";
import { sharedFragment } from "@/lib/lang/shared-fragment";
import { guideChoice } from "@/lib/ui/nav-analytics";
import { checkExample, examples } from "@/lib/ui/first-examples";
import { guideShortcuts } from "@/lib/japanese/guide-shortcuts";
import sitemap from "../site/app/sitemap";

vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/use-cases/muse-assistant",
}));

describe("Scripted Muse examples", () => {
  it.each(REPLIES)("connects only the exact $model to its sample on device, plan and directory pages", ({ id, featured }) => {
    const key = checkExample(featured);
    expect(key).toBeDefined();
    expect(key && examples[key].href).toBe("/use-cases/muse-assistant#reply-" + id);
  });
  it("does not direct similar devices to a different setup", () => {
    for (const id of ["waveshare-esp32-s3-touch-amoled-1-75", "m5stack-stickc-plus2", "m5stack-core2-v1-0", "seeed-reterminal-e1002"]) {
      const key = checkExample(id);
      if (key) expect(examples[key].href).not.toContain("#reply-");
    }
  });
  it("only recognizes the five published projects, with exact fragments", () => {
    expect(new Set(REPLIES.map(r => r.slug))).toEqual(STARTABLE_USES);
    expect(new Set(REPLIES.map(r => r.id)).size).toBe(5);
    for (const unknown of ["", "#reply", "#reply-charm?name=x", "toString", "#reply-%64esk", "#reply-desk/1"]) {
      expect(replyAt(unknown)).toBeUndefined();
      expect(replyFor(unknown)).toBeUndefined();
    }
    for (const slug of ["morning-printer", "old-echo-muse-speaker"]) expect(replyFor(slug)).toBeUndefined();
  });
  it.each([["sticks3-muse", "remote"], ["stopwatch-muse", "pocket"], ["muse-charm-jisaku", "charm"]])(
    "sends %s readers to the matching screen without measuring a supplied URL", (slug, sample) => {
      const guide = "/ja/resources/" + slug;
      const target = "/ja/use-cases/muse-assistant#reply-" + sample;
      expect(guideShortcuts.get(guide)?.links.find(l => l.choice === "reply")?.href).toBe(target);
      expect(guideChoice(guide, target)?.choice).toBe("reply");
      expect(guideChoice(guide, target + "?extra")).toBeNull();
    },
  );
  for (const locale of ["en", "ja"] as const) {
    const ja = locale === "ja";
    const pre = ja ? "/ja" : "";
    const path = pre + "/use-cases/muse-assistant";
    it("explains the local example and offers actual setup separately in " + locale, () => {
      const html = renderToStaticMarkup(createElement(UseCaseArticle, { slug: "muse-assistant", locale }));
      const md = guideMarkdown("muse-assistant", locale);
      expect(html).toContain('href="#reply-desk"');
      expect(html).toContain('href="' + pre + '/tools/does-my-board-run-muse"');
      expect(html).toContain(ja ? "実寸" : "scale");
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain('dateModified":"2027-01-01"');
      expect(md).toContain(ja ? "実機" : "real device");
      for (const text of [html, md]) {
        expect(text).toContain(ja ? "Museへの接続やプロジェクトの保存" : "doesn’t connect to Muse or save a project");
      }
      expect(md).toContain(ja ? "日本語のリンク" : "English links");
      const page = sitemap().find(r => r.url === "https://www.hackshop.dev" + path);
      expect(page?.lastModified).toEqual(new Date("2027-01-01"));
      for (const item of REPLIES) {
        const id = "reply-" + item.id;
        expect(html.split('id="' + id + '"')).toHaveLength(2);
        expect(md).toContain("https://www.hackshop.dev" + path + "#" + id);
        expect(sharedFragment(path, "#" + id, key => html.includes('id="' + key + '"'))).toBe("#" + id);
      }
    });
    it.each(REPLIES)("opens the right example and checklist for $slug in " + locale, item => {
      const { slug, id, featured, pair } = item;
      const hash = "#reply-" + id;
      expect(replyAt(hash)).toBe(replyFor(slug));
      const useCase = useCaseFor(slug)!;
      expect(useCase.featured).toBe(featured);
      const page = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale }));
      const intro = page.split("</section>")[0];
      expect(intro).toContain('href="' + path + hash + '"');
      expect(intro).toContain('data-uses-cta="sample"');
      expect(page).toContain('data-uses-cta="editorial"');
      const plan = buildPlanForProject(featured, "use_page:" + slug, locale)!;
      expect(plan.useCase?.slug).toBe(slug);
      expect(plan.steps.at(-1)?.id).toBe("use-" + slug);
      const [first, next] = pair[locale];
      expect(first[0]).not.toEqual(next[0]);
      expect(first[1]).not.toEqual(next[1]);
      expect(first[1].length).toBeLessThan(16);
      expect(next[1].length).toBeLessThan(16);
    });
  }
});
