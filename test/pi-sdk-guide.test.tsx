import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import * as english from "../site/app/(en)/resources/[slug]/page";
import * as japanese from "../site/app/ja/resources/[slug]/page";
import { getEditorialPost } from "@/lib/editorial";
import translations from "@/lib/japanese/editorial-bodies.json";

vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

const slug = "muse-on-a-raspberry-pi";
const post = getEditorialPost(slug)!;
const params = Promise.resolve({ slug });
const plain = (html: string) => html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'").replaceAll("&amp;", "&");

describe.each(["en", "ja"] as const)("Muse Raspberry Pi guide (%s)", locale => {
  const ja = locale === "ja";
  const article = ja ? japanese : english;
  const data = ja ? translations[slug] : post;
  const setup = plain(data.bodyHtml.split('<h2 id="setup">')[1]?.split("</section>")[0] ?? "");

  it("answers which Pi to use in search and links each available build from the article", async () => {
    const metadata = await article.generateMetadata({ params });
    expect(metadata.title).toContain("Muse");
    expect(metadata.title).toContain(ja ? "ラズパイ" : "Raspberry Pi");
    expect(metadata.description).toContain("Zero W");
    expect(metadata.description).toContain("Zero 2 W");
    const html = renderToStaticMarkup(await article.default({ params }));
    for (const id of ["setup", "own-command"]) expect(html.split('id="' + id + '"')).toHaveLength(2);
    for (const id of ["4b", "5", "zero-2w"]) {
      expect(data.bodyHtml.includes('href="' + (ja ? "/ja" : "") + '/build/raspberry-pi-' + id + '"')).toBe(true);
    }
    for (const { q, a } of data.faq!) {
      expect(plain(html).includes(q), q).toBe(true);
      expect(plain(html).includes(a), q).toBe(true);
    }
  });

  it("protects a working install and warns about data loss before writing the new card", () => {
    const firstWrite = setup.indexOf("Raspberry Pi Imager");
    expect(firstWrite).toBeGreaterThan(0);
    const before = setup.slice(0, firstWrite);
    expect(before).toMatch(ja ? /そのまま|書き直す必要はありません/ : /keep (?:your|the) (?:current |existing )?OS/i);
    expect(before).toMatch(ja ? /全.*消去/ : /eras(?:e|es).*all/i);
    expect(before).toMatch(ja ? /バックアップ/ : /back up/i);
    expect(plain(data.bodyHtml)).toContain("/etc/os-release");
    expect(plain(data.bodyHtml)).toContain("Python 3.9");
    expect(plain(data.bodyHtml)).not.toMatch(/32-bit and 64-bit both work|32ビットと64ビットの両方/);
    const faq = data.faq!.find(item => item.a.includes("Zero W"))!.a;
    for (const copy of [plain(data.bodyHtml), faq]) {
      expect(copy).toContain("Zero 2 W");
      expect(copy).toMatch(ja ? /Zero W.{0,40}32ビット/ : /Zero W.{0,40}32-bit/);
    }
  });

  it("explains account scope before installation and gives a token-free first result", () => {
    const install = setup.indexOf("bash install.sh --run-as");
    expect(install).toBeGreaterThan(0);
    expect(setup.slice(0, install)).toMatch(ja ? /sudo権限のない/ : /without sudo/);
    expect(setup).toContain("less install.sh");
    expect(setup).toContain("Allow community devices");
    expect(setup).toContain("device.health");
    expect(setup).toContain("sudo musegadget doctor");
    expect(setup).not.toMatch(/--sdk-token|mgst_|musegadget info/);
    expect(plain(data.bodyHtml)).toContain("musegadget[voice]");
    expect(plain(data.bodyHtml)).toContain("PortAudio");
  });

  it("keeps the listed official sources in the visible article and removes stale price quotes", () => {
    expect(plain(data.bodyHtml)).not.toMatch(/\$\d|[0-9]+ドル/);
    for (const { url } of post.sources) {
      expect(["github.com", "gadgets.muse.ai", "www.raspberrypi.com"]).toContain(new URL(url).hostname);
      expect(data.bodyHtml.includes('href="' + url + '"'), url).toBe(true);
    }
    expect(post.sources.some(source => source.url.endsWith("/linux/install.sh"))).toBe(true);
  });
});
