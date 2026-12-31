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
    expect(book.sources.map(([, url]: string[]) => url)).toEqual(english.sources.map(([, url]: string[]) => url));
    for (const id of Object.keys(book.parts)) expect(book.parts[id][3]).toBe(english.parts[id][3]);
    for (const field of ["number", "slug", "model", "lab", "fitFile", "aliases", "geometry", "sheets"]) {
      expect(book[field]).toEqual(english[field]);
    }
    const runtime = embedded(en) ? "player" : "lab";
    expect(ja).toContain('src="../' + runtime + '.js"');
    expect(read("../" + runtime + ".js")).toContain(runtime === "lab" ? "sequence.ja.json" : "labNotice");
  });
});
