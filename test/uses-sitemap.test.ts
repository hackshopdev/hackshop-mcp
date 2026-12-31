import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sitemap from "../site/app/sitemap";
import { NAV_GROUPS, navHref } from "../site/lib/ui/nav";
import { USE_CASES, useCaseMetadata, usesIndexMetadata, usesIndexNowUrls, usePath } from "../site/lib/uses";
// @ts-expect-error plain ESM script without types
import { indexNowKey, indexNowPayload, indexNowUrls } from "../scripts/indexnow.mjs";

const site = "https://www.hackshop.dev";
const pairs = [
  ["/uses", "/ja/uses"],
  ...USE_CASES.map((u) => [usePath(u.slug, "en"), usePath(u.slug, "ja")]),
  ["/body", "/ja/body"],
];

describe("/uses indexing", () => {
  it("lists /uses, every use page and /body in the sitemap with reciprocal alternates", () => {
    const entries = sitemap();
    expect(pairs).toHaveLength(15);
    for (const [en, ja] of pairs) {
      const english = entries.filter((e) => e.url === site + en);
      const japanese = entries.filter((e) => e.url === site + ja);
      expect(english, en).toHaveLength(1);
      expect(japanese, ja).toHaveLength(1);
      const expected = { languages: { en: site + en, ja: site + ja, "x-default": site + en } };
      expect(english[0].alternates, en).toEqual(expected);
      expect(japanese[0].alternates, ja).toEqual(expected);
    }
  });

  it("gives every page its own canonical URL, hreflang pair, title under 70 characters and a share image", () => {
    const all = [
      [usesIndexMetadata("en"), "/uses", "/uses"],
      [usesIndexMetadata("ja"), "/ja/uses", "/uses"],
      ...USE_CASES.flatMap((u) => [
        [useCaseMetadata(u, "en"), usePath(u.slug, "en"), usePath(u.slug, "en")],
        [useCaseMetadata(u, "ja"), usePath(u.slug, "ja"), usePath(u.slug, "en")],
      ]),
    ] as const;
    for (const [meta, canonical, en] of all) {
      expect(meta.alternates).toEqual({ canonical, languages: { en, ja: en === "/uses" ? "/ja/uses" : "/ja" + en, "x-default": en } });
      expect(String(meta.title).length, String(meta.title)).toBeLessThan(70);
      expect(meta.description).toBeTruthy();
      const images = (meta.openGraph as { images: { url: string }[] }).images;
      expect(readFileSync("site/public" + images[0].url).length, images[0].url).toBeGreaterThan(1000);
    }
  });

  it("names the new pages in llms.txt and agents.md", () => {
    const llms = readFileSync("site/public/llms.txt", "utf8");
    for (const u of USE_CASES) expect(llms).toContain(site + usePath(u.slug, "en"));
    expect(llms).toContain(site + "/ja/uses");
    expect(llms).toContain(site + "/body");
    const agents = readFileSync("site/public/agents.md", "utf8");
    expect(agents).toContain("## Use cases");
    for (const u of USE_CASES) expect(agents).toContain("`" + u.slug + "`");
  });

  it("publishes an IndexNow key and sends the same URLs as the sitemap (dry run by default)", () => {
    const key = indexNowKey();
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(readFileSync(`site/public/${key}.txt`, "utf8")).toBe(key);
    expect(indexNowUrls()).toEqual(usesIndexNowUrls());
    const payload = indexNowPayload();
    expect(payload).toMatchObject({ host: "www.hackshop.dev", key, keyLocation: `${site}/${key}.txt` });
    expect(payload.urlList).toHaveLength(30);
    expect(() => indexNowPayload(["https://example.com/x"])).toThrow();
    const script = readFileSync("scripts/indexnow.mjs", "utf8");
    expect(script).toMatch(/const send = argv\.includes\("--send"\)/);
  });

  it("opens Projects with use cases and all projects in both headers, then Hardware", () => {
    const [projects, hardware] = NAV_GROUPS;
    const first = [...projects.links.slice(0, 2), hardware.links[0]];
    expect(first.map(l => navHref(l, "en"))).toEqual(["/use-cases", "/uses", "/muse"]);
    expect(first.map(l => navHref(l, "ja"))).toEqual(["/ja/use-cases", "/ja/uses", "/ja/muse"]);
    expect(projects.label.ja).toBe("プロジェクト");
  });
});
