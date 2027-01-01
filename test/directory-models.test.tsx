import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import BoardPage, { generateMetadata as boardMetadata } from "../site/app/(en)/muse/[slug]/page";
import JapaneseBoardPage, { generateMetadata as boardMetadataJa } from "../site/app/ja/muse/[slug]/page";
import JapaneseWatch from "../site/app/ja/muse/stopwatch/page";
import { boardSlug } from "@/lib/board-slugs";
import { REPLIES } from "@/lib/use-cases/replies";
import { firstExampleAction } from "@/lib/ui/nav-analytics";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { directoryEntries } from "../src/core/directory.js";
import { directoryEntryMarkdown } from "../src/core/directory-markdown.js";
import { directoryDetail, directoryQuery, searchDirectory } from "../src/core/directory-query.js";
import { directoryDetail as siteDetail } from "@/lib/core/directory-query";
import { FirstCheck } from "@/components/FirstCheck";
import { directoryCards } from "@/lib/directory-cards";
import { filterDevices } from "@/lib/devices/search";
import { searchEntries } from "@/lib/search/entries";
import { prepare, search, modelGuideFor } from "@/lib/search/match";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/", useSearchParams: () => new URLSearchParams(),
}));

const plain = "waveshare-esp32-s3-touch-amoled-1-75";
const withC = plain + "c";
const s3 = "m5stack-sticks3";
const plus2 = "m5stack-stickc-plus2";
const watch = "m5stack-stopwatch";
const entries = directoryEntries();
const entry = (id: string) => entries.find(d => d.id === id)!;
const pairs = [
  { id: withC, mark: "1.75C", clue: "32 MB", alternate: plain },
  { id: plain, mark: "1.75", clue: "16 MB", alternate: withC },
  { id: s3, mark: "K150", clue: "ESP32-S3", alternate: plus2 },
  { id: plus2, mark: "K016-P2", clue: "ESP32", alternate: s3 },
];

describe("Exact hardware identity before a first check", () => {
  it.each(pairs)("keeps both language links separate for $id", ({ id, mark, clue, alternate }) => {
    const device = entry(id);
    const detail = directoryDetail(device);
    expect(siteDetail(device)).toEqual(detail);
    const check = detail.model_check!;
    expect(check.marking).toContain(mark);
    expect(check.current).toEqual({
      id, marking: check.marking, profile: device.urls.profile, profile_ja: device.urls.profileJa,
    });
    const other = entry(alternate);
    expect(check.other).toEqual({
      id: alternate, marking: directoryDetail(other).model_check!.marking,
      profile: other.urls.profile, profile_ja: other.urls.profileJa,
    });
    const md = directoryEntryMarkdown(device);
    for (const locale of ["en", "ja"] as const) {
      const url = locale === "ja" ? other.urls.profileJa : other.urls.profile;
      expect(check.note[locale]).toContain(mark);
      expect(check.note[locale]).toContain(clue);
      expect(md).toContain(check.note[locale]);
      expect(md).toContain("](" + url + ")");
      expect(md.indexOf(check.note[locale])).toBeLessThan(md.indexOf(device.firstStep[locale]));
      if (id === s3 || id === plus2) {
        const html = renderToStaticMarkup(createElement(FirstCheck, { id, locale }));
        expect(html).toContain(mark);
        expect(html).toContain('href="' + new URL(url).pathname + '"');
      }
    }
    expect(md).toContain(device.docs);
    if (id === plain || id === plus2) {
      expect(detail.first_example).toBeNull();
      expect(md).not.toMatch(/#reply-(charm|remote)/);
    }
  });

  it("routes both Waveshare labels the same way from either record", () => {
    const routes = [plain, withC].map(id => {
      const row = entry(id);
      const doc = directoryEntryMarkdown(row);
      const links = doc.split("## First check")[0].split("\n").filter(line => line.startsWith("- [Waveshare "));
      expect(links).toHaveLength(2);
      for (const [i, board] of [plain, withC].entries()) {
        const { profile, profileJa } = entry(board).urls;
        expect(links[i]).toContain("](" + profile + ")");
        expect(links[i]).toContain("](" + profileJa + ")");
        expect(links[i]).not.toContain("](" + row.urls.build + ")");
      }
      expect(links[0]).toContain("1.75 (no C)");
      expect(links[0]).toContain("1.75（Cなし）");
      expect(links[0]).not.toContain("1.75C");
      expect(links[1]).toContain("1.75C");
      expect(doc).toContain("Do not use the 1.75C profile on a 1.75.");
      expect(doc).toContain("1.75に1.75C用の設定を使わないでください");
      return links;
    });
    expect(routes[0]).toEqual(routes[1]);
    expect(directoryEntryMarkdown(entry(s3))).not.toContain("1.75C profile");
    expect(directoryEntryMarkdown(entry(watch))).not.toContain("1.75C profile");
  });

  it("separates touch from physical controls and labels the StopWatch by SKU", () => {
    const model = directoryDetail(entry(watch)).model_check!;
    expect(model.marking).toContain("C152");
    expect(model.note.en).toMatch(/C152.*touch.*button/i);
    expect(model.note.ja).toMatch(/C152.*タッチ.*ボタン/);
    expect(model.other).toBeNull();
    expect(directoryEntryMarkdown(entry(watch))).toContain(model.note.ja);
  });

  it("does not suggest an unrelated board or mislabel a supported product as a reference", () => {
    const specific = new Set([watch, ...pairs.map(p => p.id),
      "raspberry-pi-zero-2w", "raspberry-pi-4b", "raspberry-pi-5", "m5stack-stackchan", "m5stack-cardputer-adv",
    ]);
    for (const d of entries) {
      const detail = directoryDetail(d);
      if (!specific.has(d.id)) expect(detail.model_check, d.id).toBeNull();
      expect(detail.evidence_note.includes("Reference entries"), d.id).toBe(d.support === "reference");
      expect(detail.evidence_note).toContain("backup");
    }
    const response = searchDirectory(directoryQuery.parse({ id: withC }));
    expect(response.evidence_note).toBe(directoryDetail(entry(withC)).evidence_note);
    expect(directoryDetail({ ...entry(withC), support: "reference" }).model_check).toBeNull();
    const schema = JSON.parse(readFileSync("site/public/openapi.json", "utf-8")).components.schemas;
    const modelShape = schema.DirectoryDetail.allOf[1].properties.model_check;
    expect(modelShape.required).toContain("current");
    expect(modelShape.properties.current.required).toEqual(["id", "marking", "profile", "profile_ja"]);
    expect(schema.DirectoryDetail.allOf[1].properties.model_check.type).toEqual(["object", "null"]);
  });

  it.each(["en", "ja"] as const)("finds the exact item by order code in %s", locale => {
    const cards = directoryCards(locale);
    const index = prepare(searchEntries(locale));
    for (const [sku, id] of [["K150", s3], ["K016-P2", plus2], ["C152", watch], ["M5StickS3", s3], ["M5StickS3 Muse", s3], ["M5StickC Plus2", plus2]]) {
      const query = locale === "ja" ? sku.replace(/[A-Z0-9-]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0)) : sku;
      expect(filterDevices(cards, query).map(d => d.id), sku).toEqual([id]);
      expect(searchDirectory(directoryQuery.parse({ q: query })).matches.map(d => d.id), sku).toEqual([id]);
      const result = search(index, query);
      expect(result.exact, sku).toBe(true);
      expect(result.entries.some(d => d.picture === id), sku).toBe(true);
    }
  });
});

describe.each(["en", "ja"] as const)("Board landings in %s", locale => {
  const prefix = locale === "ja" ? "/ja" : "";
  async function render(id: string) {
    const slug = boardSlug(id)!;
    const Page = locale === "ja" ? JapaneseBoardPage : BoardPage;
    return renderToStaticMarkup(locale === "ja" && id === watch
      ? JapaneseWatch()
      : await Page({ params: Promise.resolve({ slug }) }));
  }

  it("points earlier StickC revisions at their own manuals without suggesting the Plus2 plan", () => {
    const cards = directoryCards(locale);
    const index = prepare(searchEntries(locale));
    for (const [term, guide] of [["K016-P", "StickC-Plus"], ["Ｋ０１６－Ｃ", "StickC"], ["M5StickC Plus", "StickC-Plus"]]) {
      expect(filterDevices(cards, term)).toHaveLength(0);
      const shown = search(index, term).entries;
      expect(shown.map(e => e.href)).toEqual(guide === "StickC-Plus" ? [prefix + "/uses/claude-lamp"] : []);
      expect(shown.some(e => e.picture === plus2)).toBe(false);
      const result = searchDirectory(directoryQuery.parse({ q: term }));
      expect(result.total).toBe(0);
      const source = "https://docs.m5stack.com/" + locale + "/core/" + guide;
      expect(result.evidence_note).toContain(source);
      expect(modelGuideFor(term, locale)?.href).toEqual(source);
    }
    expect(modelGuideFor("K016-P2", locale)).toBeNull();
    expect(modelGuideFor("M5StickC Plus2", locale)).toBeNull();
  });

  it.each([["sticks3", "K150", "M5StickS3"], ["stickc-plus2", "K016-P2", "M5StickC Plus2"]])("names the exact %s in search", async (slug, sku, name) => {
    const metadata = locale === "ja" ? boardMetadataJa : boardMetadata;
    const page = await metadata({ params: Promise.resolve({ slug }) });
    expect(page.title).toContain(name);
    expect(page.title).toContain(sku);
    expect(page.description).toContain("Muse");
  });

  it.each(REPLIES)("links to just the matching $model example", async ({ featured, id }) => {
    const html = await render(featured);
    const href = prefix + "/use-cases/muse-assistant#reply-" + id;
    expect(html.match(/data-first-example=/g)).toHaveLength(1);
    expect(html.includes('href="' + href + '"')).toBe(true);
    const attrs: Record<string, string> = { "data-first-example": id, "data-example-device": featured, href };
    const link = { getAttribute: (name: string) => attrs[name] ?? null };
    const page = prefix + "/muse/" + boardSlug(featured);
    expect(firstExampleAction(page, link)).toEqual({
      device_id: featured, cta_surface: "board_page", example: id, locale,
    });
    for (const route of ["/muse", "/muse/private", "/muse/" + boardSlug(plain), page + "/notes"]) {
      expect(firstExampleAction(route, link)).toBeNull();
    }
    attrs.href += "?idea=private";
    expect(firstExampleAction(page, link)).toBeNull();
  });

  it("never sends nearby models to a different board's demo", async () => {
    for (const id of [plain, plus2]) {
      const html = await render(id);
      expect(html.includes("data-first-example=")).toBe(false);
      expect(html.includes(prefix + (id === plain ? "/build/" + withC : "/devices/" + s3))).toBe(true);
    }
  });
});
