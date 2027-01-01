import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { lessonMetadata } from "@/components/lessons/LessonPage";
import { LessonShelf } from "@/components/lessons/LessonShelf";
import { DeviceDetail } from "@/components/device-feedback/DevicePages";
import { lessonBoards, lessonSlugs } from "@/lib/lessons/paths";
import { lessonPoster } from "@/lib/lessons/catalog";
import { LESSON_DEVICE_IDS, lessonPath } from "../src/core/hardware-lessons";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()), useRouter: () => ({ push: () => {} }),
  usePathname: () => "/lessons", useSearchParams: () => new URLSearchParams(),
}));

describe.each(["en", "ja"] as const)("public lesson navigation in %s", locale => {
  const root = locale === "en" ? "" : "/ja";
  it("renders an index of all five lessons and avoids self-links in the shelf", () => {
    const index = renderToStaticMarkup(createElement(LessonShelf, {locale, index:true}));
    expect(lessonSlugs).toHaveLength(5);
    for (const slug of lessonSlugs) {
      const href = 'href="' + root + '/lessons/' + slug + '"';
      expect(index).toContain(href);
      const shelf = renderToStaticMarkup(createElement(LessonShelf, {locale, except:slug}));
      expect(shelf).not.toContain(href);
      expect((shelf.match(/data-lesson-tile=/g) ?? [])).toHaveLength(4);
    }
  });
  it("links directly to the selected revision from each profile and keeps Halo reference-only", () => {
    for (const id of LESSON_DEVICE_IDS) {
      const html = renderToStaticMarkup(createElement(DeviceDetail, { id, locale }));
      expect(html).toContain('href="' + lessonPath(id, locale) + '"');
      if (id === "brilliant-labs-halo") expect(html).not.toContain("/build/" + id);
      if (id.startsWith("raspberry-pi-")) expect(html).toContain("/gadgets#compare=" + lessonBoards["raspberry-pi"].join(","));
    }
    const legacy = renderToStaticMarkup(createElement(DeviceDetail, { id: "m5stack-cardputer-v1-1", locale }));
    expect(legacy).toContain("/gadgets#compare=" + lessonBoards.cardputer.join(","));
    expect(legacy).not.toContain("/lessons/cardputer");
  });
  it("keeps one language-specific canonical and a distinct social card per exact revision", () => {
    const check = (id: string, meta: ReturnType<typeof lessonMetadata>) => {
      const picture = "/social/" + locale + "/lessons/" + id + ".jpg";
      expect(meta.openGraph?.images).toEqual([expect.objectContaining({ url:picture, width:1200, height:630 })]);
      expect(meta.twitter?.images).toEqual([expect.objectContaining({ url:picture })]);
      const bytes = readFileSync(new URL("../site/public" + picture, import.meta.url));
      expect(bytes.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    };
    check("index", lessonMetadata(locale));
    for (const slug of lessonSlugs) {
      const canonical = root + "/lessons/" + slug;
      for (const device of lessonBoards[slug]) {
        const meta = lessonMetadata(locale, slug, {device});
        expect(meta.alternates?.canonical).toBe(canonical);
        expect(meta.openGraph?.url).toBe(canonical + (lessonBoards[slug].length > 1 ? "?device=" + device : ""));
        expect(meta.robots).toBeUndefined();
        expect(readFileSync(new URL("../site/public" + lessonPoster(device), import.meta.url)).length).toBeGreaterThan(1024);
        check(device,meta);
      }
      const bad = lessonMetadata(locale, slug, { device: ["reserved_unknown_model", lessonBoards[slug][0]] });
      expect(bad.robots).toMatchObject({ index:false });
      expect(JSON.stringify(bad)).not.toContain("reserved_unknown_model");
      check("index", bad);
    }
  });
});
