import { stepName } from "../site/components/BuildProgress";
import { hardwareSteps } from "../site/lib/japanese/HardwareSteps";
import { describe, expect, it } from "vitest";
import { buildPlanForDevice } from "../site/lib/build-plan-data";
import { editorialPosts } from "../site/lib/editorial";
import bodies from "../site/lib/japanese/editorial-bodies.json";
import { japaneseOriginals } from "../site/lib/japanese/originals";
import { allReverseEngineeringSlugs } from "../site/lib/reverse-engineering-pages";
import { START_HERE, STARTABLE_USES } from "../site/lib/start-here";
import { USE_CASES, USE_SLUGS } from "../site/lib/uses";

const pages = new Set([
  ...editorialPosts.map((post) => `/resources/${post.slug}`),
  ...japaneseOriginals.map((post) => `/resources/${post.slug}`),
  ...USE_SLUGS.map((slug) => `/uses/${slug}`),
  ...allReverseEngineeringSlugs().map((slug) => `/reverse-engineering/${slug}`),
]);

describe("start here", () => {
  it("sits on real pages and offers boards with a full Muse build plan", () => {
    for (const [path, copy] of Object.entries(START_HERE)) {
      expect(pages.has(path), path).toBe(true);
      for (const { deviceId, note } of copy.options) {
        // A platform plan has the install and pairing steps; a catalog-only plan is just "research it".
        expect(buildPlanForDevice(deviceId)?.platform_id, `${path} ${deviceId}`).toBeTruthy();
        expect(note.ja, deviceId).toMatch(/[ぁ-んァ-ン]/);
      }
    }
  });

  it("names every step of an offered build in Japanese", () => {
    for (const { deviceId } of Object.values(START_HERE).flatMap((copy) => copy.options)) {
      for (const step of buildPlanForDevice(deviceId)!.steps) {
        const name = stepName(step, "ja");
        expect(name, `${deviceId} ${step.id}`).toMatch(/[ぁ-んァ-ン一-龯]/);
        expect(name).toBe(step.title_ja ?? hardwareSteps[step.id]?.[0]);
        expect(hardwareSteps[step.id]?.[1]).toMatch(/[ぁ-んァ-ン一-龯]/);
      }
    }
  });

  it("only starts a project page's build when the plan covers it", () => {
    for (const slug of STARTABLE_USES) {
      const useCase = USE_CASES.find((item) => item.slug === slug);
      expect(useCase, slug).toBeTruthy();
      expect(useCase!.difficulty.level, slug).not.toBe("black");
      expect(buildPlanForDevice(useCase!.featured)?.platform_id, slug).toBeTruthy();
    }
  });

  it("keeps the setup anchor in both languages of the Raspberry Pi guide", () => {
    const en = editorialPosts.find((post) => post.slug === "muse-on-a-raspberry-pi")!;
    expect(en.bodyHtml).toContain('<h2 id="setup">');
    expect(bodies["muse-on-a-raspberry-pi"].bodyHtml).toContain('<h2 id="setup">');
  });
});
