import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import sitemap from "../site/app/sitemap";
import { buildProofIssues } from "../site/lib/build-proof";
import { guides, guidePath, copyFor, guideSchema } from "../site/lib/robot-guides";

const origin = "https://www.hackshop.dev";
describe("robot build guide publishing", () => {
  it("publishes each language and both projects exactly once", () => {
    expect(guides.map((g) => g.slug).sort()).toEqual(["camera-rover", "twin-arm-table"]);
    const list = sitemap();
    for (const prefix of ["", "/ja"]) {
      for (const suffix of ["", ...guides.map((g) => "/" + g.slug)]) {
        const entries = list.filter((e) => e.url === origin + prefix + "/guides" + suffix);
        expect(entries).toHaveLength(1);
        expect(entries[0].alternates?.languages?.ja).toBe(origin + "/ja/guides" + suffix);
        if (suffix) {
          expect(entries[0].images).toHaveLength(1);
          expect(entries[0].videos).toHaveLength(1);
        }
      }
    }
  });
  for (const g of guides)
    it(g.slug + " has real resources, localized instructions and digital proof", () => {
      expect(buildProofIssues(g.proof)).toEqual([]);
      expect(g.proof.finished_build_photo).toEqual({ status: "unavailable", reason: "not-built" });
      for (const path of [
        g.proof.interactive_3d.source_href,
        g.proof.demo_video.href,
        g.proof.demo_video.poster_href,
        g.root + "/viewer.html",
        g.root + "/guide.pdf",
        g.root + "/checklist.csv",
        g.root + "/template.pdf",
      ]) {
        expect(existsSync("site/public" + path), path).toBe(true);
      }
      for (const locale of ["ja", "en"] as const) {
        const copy = copyFor(g, locale);
        expect(copy.steps).toHaveLength(10);
        expect(guideSchema(g, locale)["@graph"]).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ "@type": "HowTo", url: origin + guidePath(g, locale) }),
            expect.objectContaining({ "@type": "VideoObject", contentUrl: origin + g.proof.demo_video.href }),
          ]),
        );
        for (const step of copy.steps) {
          expect(step.actions.length).toBeGreaterThan(0);
          expect(step.check).toBeTruthy();
          if (locale === "ja") expect(step.title).toMatch(/[ぁ-龠]/);
          for (const tool of step.tools) expect(copy.tools[tool]).toBeDefined();
          for (const part of step.parts) expect(copy.parts[part]).toBeDefined();
          for (const file of [step.view + ".jpg", step.plate + ".svg", ...step.files])
            expect(existsSync("site/public" + g.root + "/" + file), file).toBe(true);
        }
      }
      const base = "site/public" + g.root + "/";
      expect(readFileSync(base + "viewer.html", "utf8")).toContain('content="noindex');
      expect(
        gunzipSync(readFileSync(base + "model.bin"))
          .subarray(0, 4)
          .toString(),
      ).toBe("glTF");
      expect(
        gunzipSync(readFileSync(base + "lab.bin"))
          .toString()
          .includes('id="' + (g.slug === "camera-rover" ? "panel" : "demo") + '"'),
      ).toBe(true);
    });
});
