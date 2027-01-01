import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { guides, copyFor } from "../site/lib/robot-guides";

describe("published standalone guide editions", () => {
  it.each(guides.map(guide => [guide.slug, guide] as const))("preserves the recorded hardware and ten Japanese steps for %s", (slug, guide) => {
    const path = "site/public/robot-guides/" + slug + "/";
    const read = (file: string) => readFileSync(path + file, "utf8");
    const ja = read("viewer.ja.html"), en = read("viewer.html");
    expect(ja).toContain('<html lang="ja">');
    expect(en).toContain('<html lang="en">');
    expect(ja).toMatch(/name="robots" content="noindex/);
    const embedded = (html: string) => html.match(/<script id="book" type="application\/json">(.+?)<\/script>/s)?.[1];
    const book = JSON.parse(embedded(ja) ?? read("sequence.ja.json"));
    const english = JSON.parse(embedded(en) ?? read("sequence.json"));
    const copy = copyFor(guide, "ja");
    expect(book.title).toBe(copy.title);
    expect(book.steps).toHaveLength(10);
    expect(book.steps).toEqual(copy.steps);
    const sources = english.sources.map(([, url]: string[]) =>
      url === "https://www.hackshop.dev/builds/muse-respeaker-voice-node"
        ? "https://www.hackshop.dev/ja/builds/muse-respeaker-voice-node"
        : url);
    expect(book.sources.map(([, url]: string[]) => url)).toEqual(sources);
    expect(book.sources).toEqual(copy.sources);
    for (const id of Object.keys(book.parts)) expect(book.parts[id][3]).toBe(english.parts[id][3]);
    for (const field of ["number", "slug", "model", "lab", "fitFile", "aliases", "geometry", "sheets"]) {
      expect(book[field]).toEqual(english[field]);
    }
    const runtime = embedded(en) ? "player" : "lab";
    // Until the handlers are in place, a static preview and the actual guide
    // remain available even when the viewer script cannot be downloaded.
    for (const [html, label] of [[en, "Opening the guide"], [ja, "ガイドを読み込んでいます"]]) {
      const start = html.indexOf('<section id="viewerBoot" data-boot>');
      expect(start).toBeGreaterThan(0);
      expect(start).toBeLessThan(html.indexOf("<header>"));
      const view = html.slice(start, html.indexOf("</section>", start));
      expect(view).toContain('role="status"');
      expect(view).toContain(label);
      expect(view).toContain(html === ja ? "3Dイメージ・実機未製作" : "3D concept · Not physically built");
      expect(view).toContain(html === ja ? "手順を読む" : "Read the steps");
      expect(view).toContain(`href="${html === ja ? "/ja" : ""}/guides/${slug}#assembly"`);
      expect(view).toContain(html === ja ? 'href="guide.ja.pdf" download' : 'href="guide.pdf" download');
      expect(view).toContain("data-reload");
      expect(view).toContain('src="poster.jpg"');
      expect(html).toContain("#viewerBoot ~ header");
      expect(html).toContain("#viewerBoot ~ main");
    }
    expect(read("../" + runtime + ".js")).toContain("viewerBoot");
    expect(ja).toContain('src="../' + runtime + '.js"');
    expect(read("../" + runtime + ".js")).toContain(runtime === "lab" ? "sequence.ja.json" : "labNotice");
  });
});
