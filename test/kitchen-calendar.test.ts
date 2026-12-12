import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "../site/app/sitemap";
import { buildProofIssues } from "../site/lib/build-proof";
import { languagePaths } from "../site/lib/japanese/paths";
import { guide, files, film, kit, pdf, proof } from "../site/lib/kitchen-calendar";
import { instructions } from "../site/components/kitchen-calendar/instructions";

const disk = (href: string) => join("site/public", href);
const text = (href: string) => readFileSync(disk(href), "utf8");

describe("Kitchen Calendar release", () => {
  it("keeps the project at digital prototype and ships actual artifacts", () => {
    expect(buildProofIssues(proof)).toEqual([]);
    expect(film.shows_real_hardware).toBe(false);
    expect(proof.finished_build_photo).toEqual({ status: "unavailable", reason: "not-built" });
    for (const href of [kit, pdf, film.href, film.poster_href, ...[
      "Kitchen-foot-print-twice.stl", "Slot-test.stl", "assembly.glb", "display.py", "requirements.txt",
      "en.vtt", "ja.vtt", "Build-brief.md", "sample.html", "share.jpg", "assembly.webp",
      "plan-1.webp", "plan-2.webp", "plan-3.webp",
    ].map(name => files + "/" + name)]) expect(statSync(disk(href)).size, href).toBeGreaterThan(0);
    for (const lang of ["en","ja"]) {
      const captions = text(files + "/" + lang + ".vtt");
      expect(captions.startsWith("WEBVTT")).toBe(true);
      expect(captions.match(/ --> /g)).toHaveLength(18);
    }
  });

  it("pairs both guide URLs with the same film and leaves private feeds out of the public demo", () => {
    const entries = sitemap();
    const paths = languagePaths(guide);
    expect(paths?.ja).toBe("/ja" + guide);
    for (const path of [guide, "/ja" + guide]) {
      const entry = entries.find(item => item.url === "https://www.hackshop.dev" + path);
      expect(entry?.videos?.[0]?.content_loc).toBe("https://www.hackshop.dev" + film.href);
      expect(entry?.alternates?.languages?.ja).toBe("https://www.hackshop.dev/ja" + guide);
    }
    const sample = text(files + "/sample.html");
    expect(sample).toContain("demo=true");
    expect(sample).not.toMatch(/XMLHttpRequest|fetch\(|https:\/\/calendar.google/);
    for (const file of ["/llms.txt", "/agents.md"]) expect(text(file)).toContain(guide);
    expect(instructions(true).steps.map(s => s.id)).toEqual(instructions(false).steps.map(s => s.id));
  });
});
