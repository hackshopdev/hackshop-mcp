import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import JaKits, { metadata as jaIndexMeta } from "../site/app/ja/kits/page";
import JaDetail, { generateMetadata as jaDetailMeta } from "../site/app/ja/kits/[slug]/page";
import { metadata as enIndexMeta } from "../site/app/(en)/kits/page";
import { generateMetadata as enDetailMeta } from "../site/app/(en)/kits/[slug]/page";
import JaNew from "../site/app/ja/kits/new/page";
import { getKit, listKits } from "../site/lib/kits/store";
import { seedKitBySlug } from "../site/lib/kits/seeds";
import { kitsSitemapXml } from "../site/lib/kits/sitemap";
import { partsTotal } from "../site/lib/kits/parse";
import { KitDetail } from "../site/components/kits/KitDetail";

vi.mock("@/lib/kits/store", () => ({ listKits: vi.fn(), getKit: vi.fn() }));
vi.mock("../site/node_modules/next/navigation", () => ({
  redirect: (href: string) => { throw new Error("redirect " + href); },
  permanentRedirect: (href: string) => { throw new Error("redirect " + href); },
  notFound: () => { throw new Error("not found"); },
}));

const seed = seedKitBySlug("plant-thirst-light")!;
const other = { ...seed, source: "community" as const, slug: "makers-lamp",
  kit: { ...seed.kit, header: { ...seed.kit.header, title: "Maker lamp" } } };
const params = (slug = seed.slug) => ({ params: Promise.resolve({ slug }) });
const detail = async () => renderToStaticMarkup(await JaDetail(params()));
const title = "水やりのタイミングを知らせるライト";

describe("Japanese starter kit reading", () => {
  it("sets reciprocal EN and JA alternates for the published pair only", async () => {
    vi.mocked(getKit).mockResolvedValueOnce(seed).mockResolvedValueOnce(other);
    const target = (path: string) => ({ en: path, ja: "/ja" + path, "x-default": path });
    expect(enIndexMeta.alternates).toEqual({ canonical: "/kits", languages: target("/kits") });
    expect(jaIndexMeta.alternates).toEqual({ canonical: "/ja/kits", languages: target("/kits") });
    const path = "/kits/plant-thirst-light";
    expect(await enDetailMeta(params())).toMatchObject({ alternates: { canonical: path, languages: target(path) } });
    expect(await jaDetailMeta(params())).toMatchObject({ alternates: { canonical: "/ja" + path, languages: target(path) } });
    expect(await enDetailMeta(params(other.slug))).toMatchObject({ alternates: { canonical: "/kits/makers-lamp", languages: undefined } });
  });

  it("makes the starter YAML easy to copy and explicitly identifies local Wi-Fi placeholders", async () => {
    const ja = await detail();
    const en = renderToStaticMarkup(createElement(KitDetail, { entry: seed }));
    const community = renderToStaticMarkup(createElement(KitDetail, { entry: other, locale: "ja" }));
    expect(ja).toContain("ESPHome の設定をコピー");
    expect(en).toContain("Copy ESPHome YAML");
    expect(ja).toContain("接続情報を手元で設定");
    expect(community).not.toContain("Copy ESPHome YAML");
    expect(community).not.toContain(title);
    expect(community).toContain("Maker lamp");
    const yaml = (html: string) => html.match(/<code class="language-yaml">([\s\S]*?)<\/code>/)?.[1];
    expect(yaml(ja)).toBeTruthy();
    expect(yaml(ja)).toEqual(yaml(en));
    expect(ja).toContain("Place this order for $&lt;total&gt; at &lt;seller&gt;?");
  });

  it("starts with the Japanese project and distinguishes English contributions", async () => {
    vi.mocked(listKits).mockResolvedValueOnce({ kits: [other, seed], source: "live" });
    const html = renderToStaticMarkup(await JaKits());
    expect(html).toContain(">入門キット</h1>");
    expect(html).toContain(title);
    expect(html).toContain('href="/ja/kits/plant-thirst-light#kit-steps"');
    expect(html).toContain('href="/ja/templates"');
    expect(html).toContain('href="/kits/new"');
    expect(html).toContain("投稿する（英語）");
    expect(html).toContain('href="/kits/makers-lamp"');
    expect(html).not.toContain('href="/ja/kits/makers-lamp"');
    expect(html).toContain("Maker lamp");
    expect(html).toContain("英語");
    expect(html.indexOf(title)).toBeLessThan(html.indexOf("Maker lamp"));
    expect(html).not.toContain("<main");
  });

  it("keeps the translated kit accessible if the community list fails", async () => {
    vi.mocked(listKits).mockResolvedValueOnce({ kits: [seed], source: "seed" });
    const html = renderToStaticMarkup(await JaKits());
    expect(html).toContain('href="/ja/kits/plant-thirst-light"');
    expect(html).toContain("読み込めません");
    expect(html).toContain("実機未確認");
    expect(html).toContain("$12–25");
  });

  it("uses the committed parts, prices, seller, ESPHome settings and connections without mutating the original", async () => {
    const original = JSON.stringify(seed);
    const html = await detail();
    expect(html).toContain(`<h1>${title}</h1>`);
    expect(html).toContain("実機未確認");
    expect(html).toContain('href="/ja/kits"');
    expect(html).toContain("必須部品");
    expect(html).toContain("任意");
    const total = partsTotal(seed.kit);
    expect(html).toContain(`data-kit-total="">$${total.required}</`);
    expect(html).toContain(`$${total.optional}`);
    for (const part of seed.kit.header.parts) {
      expect(html).toContain(`data-kit-part="${part.id}"`);
      if (part.url) expect(html).toContain(`href="${part.url}"`);
    }
    for (const { from, to } of seed.kit.header.connections) {
      expect(html).toContain(`data-kit-edge="${from}-&gt;${to}"`);
    }
    expect(html).toContain("土壌水分センサー");
    expect(html).toContain("接続図");
    expect(html).toContain("ジャンパー線 3 本");
    expect(html).toContain("信号 D6");
    expect(html).toContain("Wi-Fi（任意）");
    expect(html).toContain("ボード D1");
    expect(html).toContain("ボード D6");
    expect(html).toContain("GPIO21");
    expect(html).toContain("GPIO3");
    expect(html).toContain("!secret wifi_ssid");
    expect(html).toContain("!secret wifi_password");
    expect(JSON.stringify(seed)).toEqual(original);
    const structured = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    expect(structured).toMatchObject({ name: title, url: "https://www.hackshop.dev/ja/kits/plant-thirst-light", inLanguage: "ja" });
    expect(structured.datePublished).toBeUndefined();
  });

  it("offers translated checks, exact file handoff and a Japanese agent brief", async () => {
    const html = await detail();
    const en = renderToStaticMarkup(createElement(KitDetail, { entry: seed }));
    for (const id of ["kit-parts", "kit-safety", "kit-wiring", "kit-diagram", "kit-steps", "kit-agent"]) {
      expect(html.split(`id="${id}"`)).toHaveLength(2);
      expect(html).toContain(`href="#${id}"`);
    }
    expect(html.match(/type="checkbox"/g)).toHaveLength(en.match(/type="checkbox"/g)!.length);
    expect(html).toContain('aria-label="手順 4 を確認済みにする"');
    expect(html).toContain("4 ステップ中 0");
    expect(html).toContain("このブラウザー");
    expect(html).toContain('href="#kit-tips">設定例</a>');
    expect(html).toContain('href="#kit-wiring">配線表</a>');
    expect(html).toContain('href="/kits/plant-thirst-light/kit.md"');
    expect(html).not.toContain('href="/ja/kits/plant-thirst-light/kit.md"');
    expect(html).toContain("kit.md（英語）");
    expect(html).toContain("https://www.hackshop.dev/kits/plant-thirst-light/kit.md");
    expect(html).toContain("日本語で");
    expect(html).not.toContain("Mark checked");
    expect(html).not.toContain("How the parts of");
  });

  it("keeps English-only submissions and untranslated projects at their canonical routes", async () => {
    expect(() => JaNew()).toThrow("redirect /kits/new");
    await expect(JaDetail(params("makers-lamp"))).rejects.toThrow("redirect /kits/makers-lamp");
    await expect(JaDetail(params("../bad"))).rejects.toThrow("not found");
  });

  it("lists only translated starter detail URLs alongside their originals and never fabricates a date", () => {
    const xml = kitsSitemapXml([seed], [seed, other]);
    expect(xml.match(/<loc>[^<]+<\/loc>/g)).toHaveLength(3);
    expect(xml).toContain("<loc>https://www.hackshop.dev/ja/kits/plant-thirst-light</loc>");
    expect(xml).not.toContain("/ja/kits/makers-lamp");
    expect(xml).not.toContain("<lastmod>");
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const pages = xml.split("<url>").slice(1);
    for (const page of pages) {
      if (page.includes("makers-lamp")) {
        expect(page).not.toContain("xhtml:link");
        continue;
      }
      for (const lang of ["en", "ja", "x-default"]) {
        const url = "https://www.hackshop.dev" + (lang === "ja" ? "/ja" : "") + "/kits/plant-thirst-light";
        expect(page).toContain(`<xhtml:link rel="alternate" hreflang="${lang}" href="${url}"/>`);
      }
    }
  });
});
