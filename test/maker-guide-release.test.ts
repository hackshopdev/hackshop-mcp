import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { makerProjects, makerBrief, makerProjectPath } from "../site/lib/maker-projects";
import { loadCoreContext } from "../site/lib/mcp/context";
import { findReverseEngineeringExamples } from "../src/core/reverse-engineering-tools";
import { readCoreResource } from "../src/core/resources";

describe("published maker projects", () => {
  for (const project of makerProjects) {
    it(`serves the model, localized demos and runnable resources for ${project.deviceId}`, () => {
      const base = "site/public/renders/" + project.deviceId;
      expect(readFileSync(base + "/model.glb").subarray(0, 4).toString()).toBe("glTF");
      expect(readFileSync(base + "/hero.webp").subarray(8, 12).toString()).toBe("WEBP");
      const context = loadCoreContext();
      const matches = findReverseEngineeringExamples({ query: project.slug, limit: 3 }, context).matches;
      expect(matches.map(example => example.id)).toContain(project.slug);
      const resource = readCoreResource("hackshop://reverse-engineering/" + project.slug, context);
      expect(resource?.text).toContain(project.deviceId);
      expect(resource?.text).toContain(makerProjectPath(project, "en") + "/brief");
      expect(project.en.title).not.toBe(project.ja.title);
      for (const locale of ["en", "ja"] as const) {
        const brief = makerBrief(project, locale);
        expect(brief).toContain(project[locale].title);
        expect(brief).toContain(project[locale].steps[0].text);
        expect(brief).toContain(project.credit);
        const clip = readFileSync(base + "/demo-" + locale + ".mp4");
        expect(clip.subarray(4, 8).toString()).toBe("ftyp");
        expect(readFileSync(base + "/demo-" + locale + ".vtt", "utf8")).toMatch(/^WEBVTT/);
      }
      if (project.download) expect(readFileSync("site/public" + project.download).length).toBeGreaterThan(10);
    });
  }
});
