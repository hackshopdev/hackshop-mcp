import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import sitemap from "../site/app/sitemap";
import { duplicatesBuildPage } from "@/lib/devices/canonical";
import * as articlePage from "../site/app/ja/resources/[slug]/page";
import ResourcesIndex from "../site/app/ja/resources/page";
import { editorialPosts } from "@/lib/editorial";
import translatedBodies from "@/lib/japanese/editorial-bodies.json";
import { japaneseOriginalMetadata } from "@/lib/japanese/metadata";
import { JAPANESE_SETUP_GUIDES } from "@/lib/start-here";
import slugList from "@/lib/japanese/original-slugs.json";
import { getJapaneseOriginal, japaneseOriginals, originalsInCluster } from "@/lib/japanese/originals";
import { languageAlternates, languagePaths } from "@/lib/japanese/paths";

// The build button needs a mounted App Router and is covered through the browser journey.
vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

const site = "https://www.hackshop.dev";
const translatedSlugs = editorialPosts.map(post => post.slug).filter(slug => slug in translatedBodies);
const translatedExample = "muse-on-a-raspberry-pi";
const props = (slug: string) => ({ params: Promise.resolve({ slug }) });
const render = async (slug: string) => renderToStaticMarkup(await articlePage.default(props(slug)));
const unescape = (html: string) => html.replace(/&(amp|lt|gt|quot|#x27);/g, (_, entity: string) =>
  ({ amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'" })[entity]!);
const visibleText = (html: string) => unescape(html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, ""));
const jsonLd = (markup: string) => {
  const match = markup.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  return JSON.parse(match![1]) as { "@context": string; "@graph": Record<string, unknown>[] };
};
const hrefs = (html: string) => [...html.matchAll(/\bhref="([^"]*)"/g)].map(match => unescape(match[1]));
const allText = (slug: string) => {
  const article = getJapaneseOriginal(slug)!;
  return [article.title, article.summary, visibleText(article.bodyHtml), ...article.faq.flatMap(item => [item.q, item.a])].join("\n");
};

/** True when `/ja/...` maps onto a page file under site/app/ja, through static or dynamic segments. */
function hasJapaneseRoute(path: string) {
  let dirs = [resolve(process.cwd(), "site/app/ja")];
  for (const segment of path.split("/").filter(Boolean).slice(1)) {
    dirs = dirs.flatMap(dir => {
      const exact = resolve(dir, segment);
      if (existsSync(exact)) return [exact];
      return readdirSync(dir, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && /^\[[^.\]]+\]$/.test(entry.name))
        .map(entry => resolve(dir, entry.name));
    });
  }
  return dirs.some(dir => existsSync(resolve(dir, "page.tsx")));
}

describe("Japanese originals: slug collection", () => {
  it("has articles, with unique slugs that never collide with an English article", () => {
    const slugs = japaneseOriginals.map(article => article.slug);
    expect(slugs.length).toBeGreaterThan(0);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(editorialPosts.some(post => post.slug === slug), slug + " also exists in English").toBe(false);
      expect(slug in translatedBodies, slug + " also has a translated body").toBe(false);
    }
  });

  it("keeps the slug list the language switch imports in step with the articles", () => {
    expect([...slugList].sort()).toEqual(japaneseOriginals.map(article => article.slug).sort());
  });

  it("builds every translated article and every original exactly once", () => {
    const built = articlePage.generateStaticParams().map(param => param.slug);
    expect(new Set(built).size).toBe(built.length);
    expect([...built].sort()).toEqual([...translatedSlugs, ...japaneseOriginals.map(article => article.slug)].sort());
    expect(articlePage.dynamicParams).toBe(false);
  });

  it("lists each original once in its cluster, newest first", () => {
    for (const article of japaneseOriginals) {
      const listed = originalsInCluster(article.cluster);
      expect(listed.filter(other => other.slug === article.slug)).toHaveLength(1);
      expect(listed.map(other => other.publishedAt)).toEqual(listed.map(other => other.publishedAt).sort().reverse());
    }
  });
});

describe("Japanese originals: hreflang and metadata", () => {
  it("pairs a translated article with its English page and x-default", () => {
    const en = "/resources/" + translatedExample;
    expect(languagePaths("/ja" + en)).toEqual({ en, ja: "/ja" + en });
    expect(languageAlternates("/ja" + en)).toEqual({ en, ja: "/ja" + en, "x-default": en });
    expect(languageAlternates(en)).toEqual({ en, ja: "/ja" + en, "x-default": en });
  });

  it("gives an original a Japanese alternate only, from either spelling of its path", () => {
    for (const { slug } of japaneseOriginals) {
      const ja = "/ja/resources/" + slug;
      expect(languagePaths(ja), slug).toBeNull();
      expect(languagePaths("/resources/" + slug), slug).toBeNull();
      expect(languagePaths(ja + "/"), slug).toBeNull();
      expect(languageAlternates(ja), slug).toEqual({ ja });
      expect(languageAlternates("/resources/" + slug), slug).toEqual({ ja });
    }
  });

  it("writes article metadata without an English alternate, x-default or English Open Graph locale", async () => {
    for (const article of japaneseOriginals) {
      const meta = await articlePage.generateMetadata(props(article.slug));
      const path = "/ja/resources/" + article.slug;
      expect(meta.title).toBe(`${article.title} · Hackshop`);
      expect(meta.description).toBe(article.summary);
      expect(meta.alternates).toEqual({ canonical: path, languages: { ja: path } });
      expect(meta.openGraph).toMatchObject({
        locale: "ja_JP", url: path, type: "article", publishedTime: article.publishedAt, modifiedTime: article.updatedAt,
      });
      expect(meta.openGraph).not.toHaveProperty("alternateLocale");
      expect(JSON.stringify(meta)).not.toContain('"/resources/' + article.slug);
    }
  });

  it("leaves translated article metadata as it was", async () => {
    const meta = await articlePage.generateMetadata(props(translatedExample));
    const en = "/resources/" + translatedExample;
    expect(meta.alternates).toEqual({ canonical: "/ja" + en, languages: { en, ja: "/ja" + en, "x-default": en } });
    expect(meta.openGraph).toMatchObject({ locale: "ja_JP", alternateLocale: "en_US", type: "article", publishedTime: "2026-12-11" });
  });

  it("refuses Japanese-only metadata for a slug that is not an original", () => {
    expect(() => japaneseOriginalMetadata(translatedExample, "題名", "説明")).toThrow();
    expect(() => japaneseOriginalMetadata("no-such-article", "題名", "説明")).toThrow();
  });
});

describe("Japanese originals: sitemap", () => {
  const entries = sitemap();

  it("lists each original once, dated by its own update, with no language alternates", () => {
    for (const article of japaneseOriginals) {
      const url = site + "/ja/resources/" + article.slug;
      const found = entries.filter(entry => entry.url === url);
      expect(found, url).toHaveLength(1);
      expect(found[0].alternates, url).toBeUndefined();
      expect(new Date(found[0].lastModified!).toISOString().slice(0, 10)).toBe(article.updatedAt);
    }
  });

  it("never invents an English twin for an original", () => {
    for (const { slug } of japaneseOriginals) {
      expect(entries.some(entry => entry.url === site + "/resources/" + slug), slug).toBe(false);
      expect(entries.some(entry => JSON.stringify(entry.alternates ?? {}).includes("/resources/" + slug)), slug).toBe(false);
    }
  });

  it("keeps the reciprocal pair for translated articles", () => {
    const en = site + "/resources/" + translatedExample;
    const ja = site + "/ja/resources/" + translatedExample;
    const alternates = { languages: { en, ja, "x-default": en } };
    expect(entries.find(entry => entry.url === en)?.alternates).toEqual(alternates);
    expect(entries.find(entry => entry.url === ja)?.alternates).toEqual(alternates);
  });
});

describe("Japanese originals: rendered article", () => {
  it("marks up an Article and a FAQPage that match the visible page, with no translationOfWork", async () => {
    for (const article of japaneseOriginals) {
      const markup = await render(article.slug);
      const { "@context": context, "@graph": graph } = jsonLd(markup);
      expect(context).toBe("https://schema.org");
      expect(graph.map(node => node["@type"])).toEqual(["Article", "FAQPage"]);
      const [entry, faq] = graph;
      expect(entry).toEqual({
        "@type": "Article", headline: article.title, description: article.summary, inLanguage: "ja",
        mainEntityOfPage: site + "/ja/resources/" + article.slug,
        datePublished: article.publishedAt, dateModified: article.updatedAt,
        image: site + "/social/ja/resources.jpg",
        author: { "@type": "Organization", name: "Hackshop" },
        publisher: { "@type": "Organization", name: "Hackshop", url: site },
      });
      const meta = await articlePage.generateMetadata(props(article.slug));
      expect(JSON.stringify(meta.openGraph), "JSON-LD image is the page's social card").toContain('"/social/ja/resources.jpg"');
      expect(existsSync(resolve(process.cwd(), "site/public/social/ja/resources.jpg"))).toBe(true);
      expect(JSON.stringify(graph)).not.toContain("translationOfWork");
      expect(faq.inLanguage).toBe("ja");
      expect(faq.mainEntity).toEqual(article.faq.map(item => ({
        "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a },
      })));
      const text = visibleText(markup);
      for (const item of article.faq) {
        expect(text, article.slug + ": FAQ question is not visible").toContain(item.q);
        expect(text, article.slug + ": FAQ answer is not visible").toContain(item.a);
      }
    }
  });

  it("shows the title, its own dates, sources and build guides, and no link to an English edition", async () => {
    for (const article of japaneseOriginals) {
      const markup = await render(article.slug);
      expect(markup).toContain("<h1>" + article.title + "</h1>");
      expect(markup).toContain('<time dateTime="' + article.publishedAt + '">');
      expect(markup).toContain("記事が参照する資料");
      for (const source of article.sources) expect(unescape(markup), article.slug).toContain('href="' + source.url + '"');
      expect(markup, article.slug + ": build guide block").toContain('id="related-build-guides"');
      expect(markup).not.toContain("原文更新");
      expect(markup).not.toMatch(/hrefLang="en"/i);
      expect(markup).not.toContain('href="/resources/');
      expect(markup).not.toMatch(/<main\b/);
    }
  });

  it("still renders a translated article with its English source link and translationOfWork", async () => {
    const markup = await render(translatedExample);
    expect(markup).toContain("原文更新");
    expect(markup).toContain('href="/resources/' + translatedExample + '"');
    expect(markup).toContain('id="related-build-guides"');
    const article = jsonLd(markup)["@graph"][0];
    expect(article.translationOfWork).toMatchObject({ url: site + "/resources/" + translatedExample, inLanguage: "en" });
    expect(article.datePublished).toBe("2026-12-11");
  });

  it("appears in the Japanese resources index beside the translated articles", () => {
    const markup = renderToStaticMarkup(ResourcesIndex());
    for (const article of japaneseOriginals) {
      expect(markup.split('href="/ja/resources/' + article.slug + '"')).toHaveLength(2);
      expect(markup).toContain(article.title);
    }
    for (const slug of translatedSlugs) expect(markup, slug).toContain('href="/ja/resources/' + slug + '"');
  });
});

describe("Japanese originals: content rules", () => {
  const allowedTags = new Set(["p", "h2", "h3", "ul", "ol", "li", "a", "code", "pre", "strong", "aside", "section", "div", "table", "thead", "tbody", "tr", "th", "td", "br"]);

  it("is written in Japanese, with unique titles and summaries, a FAQ and https sources", () => {
    const translatedTitles = new Set(japaneseOriginals.map(article => article.title));
    expect(translatedTitles.size).toBe(japaneseOriginals.length);
    expect(new Set(japaneseOriginals.map(article => article.summary)).size).toBe(japaneseOriginals.length);
    for (const article of japaneseOriginals) {
      for (const text of [article.title, article.summary, article.bodyHtml]) expect(text, article.slug).toMatch(/[ぁ-ん]/);
      expect(article.faq.length, article.slug).toBeGreaterThanOrEqual(3);
      for (const item of article.faq) {
        expect(item.q, article.slug).toMatch(/[ぁ-ん]/);
        expect(item.a, article.slug).toMatch(/[ぁ-ん]/);
        expect(item.q + item.a, article.slug + ": FAQ answers are plain text").not.toMatch(/[<>]/);
      }
      expect(article.sources.length, article.slug).toBeGreaterThan(0);
      for (const source of article.sources) expect(source.url, article.slug).toMatch(/^https:\/\/[a-z0-9.-]+\//);
      expect(new Set(article.sources.map(source => source.url)).size, article.slug).toBe(article.sources.length);
      for (const date of [article.publishedAt, article.updatedAt]) expect(date, article.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(article.updatedAt >= article.publishedAt, article.slug).toBe(true);
      expect(article.tags.length, article.slug).toBeGreaterThan(0);
    }
  });

  it("keeps each mobile label tied to the matching column in wide comparisons", () => {
    let checked = 0;
    for (const article of japaneseOriginals) {
      for (const [, table] of article.bodyHtml.matchAll(/<table class="guide-rows" role="table">([\s\S]*?)<\/table>/g)) {
        const headings = Array.from(table.matchAll(/<th scope="col" role="columnheader">([^<]+)<\/th>/g), m => m[1]);
        expect(headings.length, article.slug).toBeGreaterThan(2);
        const rows = table.split('<tbody role="rowgroup">')[1].match(/<tr role="row">.*?<\/tr>/gs) ?? [];
        expect(rows.length, article.slug).toBeGreaterThan(0);
        for (const row of rows) {
          expect(row).toContain('<th scope="row" role="rowheader">');
          const labels = Array.from(row.matchAll(/<td role="cell" data-label="([^"]+)">/g), m => m[1]);
          expect(labels, article.slug).toEqual(headings.slice(1));
          expect(row.match(/<td\b/g)).toHaveLength(labels.length);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(6);
  });

  it("contains only well-formed editorial markup", () => {
    for (const article of japaneseOriginals) {
      const open: string[] = [];
      for (const [, closing, name] of article.bodyHtml.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g)) {
        expect(allowedTags.has(name), article.slug + ": <" + name + ">").toBe(true);
        if (name === "br") continue;
        if (closing) expect(open.pop(), article.slug + ": </" + name + ">").toBe(name);
        else open.push(name);
      }
      expect(open, article.slug).toEqual([]);
      expect(article.bodyHtml, article.slug).not.toMatch(/\son[a-z]+\s*=|\sstyle\s*=|(?:javascript|data|vbscript):|<h1\b/i);
      // Links go to a Japanese Hackshop page or an https page, never to another scheme.
      for (const href of hrefs(article.bodyHtml)) expect(href.trim(), article.slug).toMatch(/^(?:https:\/\/|\/ja(?:[/?#]|$))/);
      for (const [tag] of article.bodyHtml.matchAll(/<[a-zA-Z][^>]*>/g)) {
        if (/^<h2 id="(?:settings|pairing|charm|diy|phone|support|backup|restore|flash|japanese|port|buttons|model)">$/.test(tag)) continue;
        if (/^<(?:table class="guide-rows" role="table"|t(?:head|body) role="rowgroup"|tr role="row"|th scope="col" role="columnheader"|th scope="row" role="rowheader"|td role="cell" data-label="[^"<>]+")>$/.test(tag)) continue;
        expect(tag, article.slug + ": only approved headings, links, classes and table attributes").toMatch(/^<[a-zA-Z0-9]+(?:\s+(?:href|class)="[^"<>]*")*\s*>$/);
      }
      expect(article.bodyHtml.replace(/<[^>]+>/g, ""), article.slug + ": stray angle bracket").not.toMatch(/[<>]/);
    }
  });

  it("links only to Japanese pages that exist", () => {
    const published = new Set(sitemap().map(entry => entry.url));
    for (const article of japaneseOriginals) {
      const internal = hrefs(article.bodyHtml).filter(href => !/^https:\/\//.test(href));
      expect(internal.length, article.slug + ": links to Hackshop pages").toBeGreaterThanOrEqual(3);
      for (const href of internal) {
        const path = href.split(/[?#]/)[0];
        expect(path, article.slug).toMatch(/^\/ja(?:\/[a-z0-9-]+)*$/);
        // A Muse board's device page is canonical to its build page, which is the published URL.
        const device = path.match(/^\/ja\/devices\/([a-z0-9-]+)$/);
        const canonical = device && duplicatesBuildPage(device[1]) ? "/ja/build/" + device[1] : path;
        expect(published.has(site + canonical), article.slug + ": " + href + " is not a published URL").toBe(true);
        expect(hasJapaneseRoute(path), article.slug + ": " + href + " has no page").toBe(true);
      }
      expect(hrefs(article.bodyHtml).some(href => /hackshop\.dev/.test(href)), article.slug).toBe(false);
      for (const slug of article.relatedSlugs) {
        expect(slug, article.slug).not.toBe(article.slug);
        expect(published.has(site + "/ja/resources/" + slug), article.slug + ": related " + slug).toBe(true);
      }
    }
  });

  it("resolves the route check itself against known pages", () => {
    expect(hasJapaneseRoute("/ja/muse/stopwatch")).toBe(true);
    expect(hasJapaneseRoute("/ja/tools/esp32-port-finder")).toBe(true);
    expect(hasJapaneseRoute("/ja/tools/no-such-tool")).toBe(false);
    expect(hasJapaneseRoute("/ja/no-such-section")).toBe(false);
  });

  it("cites every outside page it links to in the article's source list", () => {
    for (const article of japaneseOriginals) {
      const sources = new Set(article.sources.map(source => source.url));
      for (const href of hrefs(article.bodyHtml).filter(link => /^https:\/\//.test(link))) {
        expect(sources.has(href), article.slug + ": " + href + " is not in sources").toBe(true);
      }
    }
  });

  it("keeps the site's token safety wording wherever SDK tokens appear", () => {
    for (const { slug } of japaneseOriginals) {
      const text = allText(slug);
      if (!/トークン|mgst_/.test(text)) continue;
      expect(text, slug).toMatch(/トークンは自分のパソコンで設定し、チャットに貼り付けないでください/);
      expect(text, slug + ": a real-looking token value").not.toMatch(/mgst_[A-Za-z0-9]{8,}/);
    }
  });

  it("states no yen prices, ratings or first-hand testing", () => {
    for (const { slug } of japaneseOriginals) {
      const text = allText(slug);
      expect(text, slug).not.toMatch(/[¥￥]|[0-9０-９][0-9０-９,，]*\s*円/);
      expect(text, slug).not.toMatch(/試してみました|試したところ|検証しました|使ってみた|私たちの経験|実機で確認しました|レビュー評価|星[0-9０-９]/);
    }
  });

  it("does not claim Muse Gadgets are officially supported for Japanese accounts", () => {
    for (const { slug } of japaneseOriginals) {
      expect(allText(slug), slug).not.toMatch(/日本(?:の|国内の)?アカウント(?:で|でも)(?:公式に|正式に)(?:対応|サポート)(?:して|されて)います/);
    }
  });
});

describe("Search journeys in the Japanese edition", () => {
  it("answers the community-device question before pairing and sends people to a board or project", async () => {
    const intro = (await render("muse-gadgets-hajimekata")).split('<aside class="editorial-answer">')[0];
    expect(visibleText(intro).split("コミュニティデバイスとは")).toHaveLength(2);
    expect(visibleText(intro)).toContain("最初の一台");
    expect(hrefs(intro)).toEqual(expect.arrayContaining([
      "/ja/tools/does-my-board-run-muse", "/ja/uses/ai-charm", "/ja/resources/muse-on-a-raspberry-pi",
    ]));
  });

  it("separates the battery answer and the DIY 1.75C guide", async () => {
    const battery = await render("muse-battery-shouhi");
    const cut = battery.match(/<nav [^>]*data-guide-nav="battery".*?<\/nav>/s)?.[0] ?? "";
    expect(cut).toMatch(/href="\/ja\/resources\/muse-charm-jisaku"[^>]*>[^<]*自作[^<]*1\.75C/);
    expect(hrefs(cut).slice(0, 3)).toEqual(["#phone", "#charm", "#diy"]);
    const guide = await articlePage.generateMetadata(props("muse-charm-jisaku"));
    expect(guide.description).toMatch(/1\.75C/);
    expect(guide.description).toContain("32 MB");
  });

  it("lets readers with either round device check the label before an install", async () => {
    const html = await render("muse-charm-jisaku");
    const nav = html.match(/<nav [^>]*data-guide-nav="charm".*?<\/nav>/s)?.[0] ?? "";
    expect(hrefs(nav)[0]).toBe("#model");
    expect(html.match(/<h2 id="model">/g)).toHaveLength(1);
    const table = html.split('<h2 id="model">')[1].split("</section>")[0];
    expect(table).toContain("1.75C");
    expect(table).toContain("32 MB");
    expect(table).toContain("16 MB");
    expect(table).toMatch(/<td>33691<br> 33692<\/td>\s*<td>31261<br> 31262<br> 31264<\/td>/);
    expect(hrefs(table)).toContain("https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.75");
    expect(hrefs(table)).toEqual(expect.arrayContaining([
      "/ja/muse/waveshare-amoled-1-75c", "/ja/devices/waveshare-esp32-s3-touch-amoled-1-75",
    ]));
    expect(table).not.toMatch(/tools\/muse|flash_backup|write-flash/);
  });

  it.each(["flash", "japanese", "restore"])("shows the board check at the direct #%s entry", (id) => {
    const body = getJapaneseOriginal("muse-charm-jisaku")!.bodyHtml;
    const start = body.split('<h2 id="' + id + '">')[1].split("</h2>")[1].trim();
    const notice = start.split("</p>")[0];
    expect(notice).toMatch(/^<p/);
    expect(notice).toContain("1.75C");
    expect(notice).toContain("32 MB");
    expect(notice.replaceAll("1.75C", "")).toContain("1.75");
    expect(hrefs(notice)).toEqual(["/ja/resources/muse-charm-jisaku#model"]);
    expect(notice).not.toMatch(/Web Flasher|<code>|https:/);
  });

  it("sends DIY searches directly from the battery answer to the build", async () => {
    const intro = (await render("muse-battery-shouhi")).split('<aside class="editorial-answer">')[0];
    expect(hrefs(intro)).toContain("/ja/uses/ai-charm");
  });

  it("helps Pi owners choose the Linux SDK or a display project with the vocabulary they use", async () => {
    const meta = await articlePage.generateMetadata(props(translatedExample));
    expect(meta.title).toMatch(/ラズパイ/);
    const markup = await render(translatedExample);
    expect(hrefs(markup)).toContain("/ja/tools/does-my-board-run-muse");
    expect(hrefs(markup)).toContain("/ja/uses/ai-charm");
    expect(jsonLd(markup)["@graph"][0].dateModified).toBe(meta.openGraph.modifiedTime);
  });
});

it("allows a Pi reader to preview the public bill of materials or share without saving first", async () => {
  const piPage = await render(translatedExample);
  expect(hrefs(piPage)).toContain("/ja/build/raspberry-pi-4b");
  expect(visibleText(piPage)).toContain("ガイドを共有");
});

it("uses the same private installer prompt in the Japanese getting-started and Pi guides", () => {
  const guide = getJapaneseOriginal("muse-gadgets-hajimekata")!;
  expect(guide.bodyHtml).not.toContain("--sdk-token");
  expect(guide.bodyHtml).toContain("非表示");
  expect(guide.bodyHtml).toContain("Zero W");
  expect(guide.bodyHtml).toContain("/ja/resources/muse-on-a-raspberry-pi#setup");
  expect(guide.sources.some(src => src.url.endsWith("/linux/install.sh"))).toBe(true);
});

it("reflects the current optional live calling mode in both the guide and FAQ", () => {
  const guide = getJapaneseOriginal("muse-gadgets-hajimekata")!;
  expect(guide.bodyHtml.includes("MUSE_CALLS=1")).toBe(true);
  expect(guide.faq.find(entry => entry.q.includes("声で聞け"))?.a).toMatch(/ライブ音声/);
});

describe("Japanese guide shortcuts", () => {
  it("leads with two tasks and keeps the starter's three board plans optional", async () => {
    const html = await render("muse-gadgets-hajimekata");
    const beforeArticle = html.split('<aside class="editorial-answer">')[0];
    const start = beforeArticle.match(/<nav [^>]*data-guide-nav="starter"[^>]*>.*?<\/nav>/s)?.[0] ?? "";
    expect(visibleText(beforeArticle.split(start)[0])).toContain("コミュニティデバイスとは");
    expect(hrefs(start).slice(0, 2)).toEqual([
      "/ja/tools/does-my-board-run-muse", "/ja/use-cases/muse-assistant#compare",
    ]);
    expect(visibleText(start)).toContain("手持ちのボード");
    expect(visibleText(start)).toContain("これから選ぶ");
    const picker = beforeArticle.match(/<details[^>]*>.*?<\/details>/s)?.[0] ?? "";
    expect(picker).toMatch(/^<details(?![^>]*\bopen\b)[^>]*><summary>[^<]*製作プラン/);
    expect(beforeArticle.indexOf(start)).toBeLessThan(beforeArticle.indexOf(picker));
    expect(beforeArticle.replace(picker, "")).not.toContain('data-start-here="top"');
    expect(picker).toContain('data-start-here="top"');
    const devices = ["waveshare-esp32-s3-touch-amoled-1-75c", "m5stack-sticks3", "raspberry-pi-zero-2w"];
    for (const device of devices) {
      expect(hrefs(picker)).toContain("/ja/build/" + device);
      expect(hrefs(html.split('data-start-here="end"')[1] ?? "")).toContain("/ja/build/" + device);
    }
    expect(html.indexOf('id="pairing"')).toBeLessThan(html.indexOf('data-start-here="end"'));
    const pi = await render(translatedExample);
    expect(pi.replace(/<details[^>]*>.*?<\/details>/gs, "")).toContain('data-start-here="top"');
  });

  it.each([
    ["muse-battery-shouhi", ["#charm", "#diy", "#phone", "#start-here-end", "/ja/uses/ai-charm"]],
    ["muse-gadgets-hajimekata", ["#settings", "#pairing", "/ja/tools/does-my-board-run-muse", "/ja/uses/ai-charm"]],
    ["cardputer-adv-muse", ["#support", "#backup", "#restore", "/ja/build/m5stack-cardputer-adv"]],
    ["sticks3-muse", ["#port", "#backup", "#japanese", "#restore", "/ja/build/m5stack-sticks3"]],
    ["stackchan-muse", ["#backup", "#japanese", "#support", "#restore", "/ja/build/m5stack-stackchan"]],
    ["muse-charm-jisaku", ["#flash", "#japanese", "#pairing", "/ja/build/waveshare-esp32-s3-touch-amoled-1-75c"]],
    ["stopwatch-muse", ["#buttons", "#backup", "#japanese", "#restore", "/ja/build/m5stack-stopwatch"]],
  ] as const)("gives %s a short, usable route before the long article", async (slug, targets) => {
    const html = await render(slug);
    const links = html.split('<aside class="editorial-answer">')[0].match(/<nav [^>]*data-guide-nav[^>]*>.*?<\/nav>/s)?.[0] ?? "";
    expect(hrefs(links)).toEqual(expect.arrayContaining([...targets]));
    for (const target of targets) {
      if (target.startsWith("#")) expect(html.split('id="' + target.slice(1) + '"'), target).toHaveLength(2);
    }
    if (slug === "muse-battery-shouhi") expect(html).not.toContain('data-start-here="top"');
    if (slug === "cardputer-adv-muse") {
      expect(html.indexOf('id="backup"')).toBeLessThan(html.indexOf('data-start-here="end"'));
      expect(visibleText(html)).toContain("復旧");
    }
  });
});

describe("Japanese device guides", () => {
  const guides = [
    ["m5stack-sticks3", "sticks3-muse", "sticks3", "0x800000"],
    ["m5stack-stackchan", "stackchan-muse", "stackchan", "0x1000000"],
    ["waveshare-esp32-s3-touch-amoled-1-75c", "muse-charm-jisaku", "s3", "0x2000000"],
    ["m5stack-stopwatch", "stopwatch-muse", "stopwatch", "0x1000000"],
  ] as const;

  it.each(guides)("backs up all of the %s before writing its own firmware, and says how to go back", (_device, slug, board, size) => {
    const body = unescape(getJapaneseOriginal(slug)!.bodyHtml);
    const backup = body.indexOf("tools/flash_backup.py");
    const flash = body.indexOf(`tools/muse/board.sh flash ${board} PORT`);
    expect(backup).toBeGreaterThan(0);
    expect(body.slice(backup, backup + 140)).toContain(` 0 ${size}`);
    expect(flash).toBeGreaterThan(backup);
    expect(body.indexOf("write-flash 0")).toBeGreaterThan(flash);
    // Captions need the font in both commands: a plain flash writes the build without it.
    expect(body).toContain(`MUSE_CJK=1 tools/muse/board.sh build ${board}`);
    expect(body).toContain(`MUSE_CJK=1 tools/muse/board.sh flash ${board} PORT`);
    for (const [, name] of body.matchAll(/board\.sh (?:build|flash) ([a-z0-9-]+)/g)) expect(name, slug).toBe(board);
  });

  it.each(guides)("opens the %s guide from a saved Japanese build, at a heading that exists", (device, slug) => {
    const [path, id] = JAPANESE_SETUP_GUIDES[device].split("#");
    expect(path).toBe("/ja/resources/" + slug);
    expect(getJapaneseOriginal(slug)!.bodyHtml).toContain(`<h2 id="${id}">`);
  });

  it("never tells people to keep the SDK token in a build directory", () => {
    for (const { slug, bodyHtml } of japaneseOriginals) {
      expect(bodyHtml, slug).not.toMatch(/<code>build-[^<]*sdkconfig<\/code>に/);
      if (/board\.sh build/.test(bodyHtml)) expect(bodyHtml, slug).toContain("~/.config/muse-gadgets/sdkconfig.sdk_token");
    }
  });
});
