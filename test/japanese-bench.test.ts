import { describe, expect, it } from "vitest";
import { benchProjects } from "../site/lib/bench-projects";
import { japaneseBench, japaneseBenchBrief } from "../site/lib/japanese/BenchJapanese";
import { generateMetadata as japaneseMeta } from "../site/app/ja/reverse-engineering/[slug]/page";
import { generateMetadata as englishMeta } from "../site/app/(en)/reverse-engineering/[slug]/page";

describe.each(benchProjects)("Japanese bench guide for $key", project => {
  it("covers every step, supplier, and source link in Japanese", () => {
    const ja = japaneseBench(project);
    expect(ja.steps).toHaveLength(project.steps.length);
    expect(ja.parts).toHaveLength(project.parts.length);
    expect(ja.parts.map(p => p.source)).toEqual(project.parts.map(p => p.source));
    const brief = japaneseBenchBrief(project);
    for (const [i, step] of ja.steps.entries()) {
      expect(step.title).toMatch(/[ぁ-んァ-ヶ一-龯]/);
      expect(brief).toContain(step.text);
      expect(step.link?.url).toEqual(project.steps[i].link?.url);
    }
    expect(brief).toContain(ja.acceptance);
    expect(brief).toContain(ja.download);
    expect(brief).toContain("実機での製作・検証はこれから");
  });

  it("publishes a discoverable Markdown brief in both languages", async () => {
    const params = Promise.resolve({ slug: project.slug });
    for (const [prefix, fn] of [["", englishMeta], ["/ja", japaneseMeta]] as const) {
      const path = prefix + "/reverse-engineering/" + project.slug;
      const metadata = await fn({ params });
      expect(metadata.alternates).toMatchObject({ canonical: path, types: { "text/markdown": path + "/brief" } });
    }
  });
});
