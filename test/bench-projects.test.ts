import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { benchProjects, planForBench, proofForBench } from "../site/lib/bench-projects";
import { buildProofIssues } from "../site/lib/build-proof";
import { createProjectFromPlan } from "../site/lib/projects/build";
import { buildPlanForProject } from "../site/lib/build-plan-data";
import examples from "../reverse-engineering-examples.json";

describe("bench project publication", () => {
  for (const project of benchProjects) {
    it(`keeps the ${project.key} guide, saved plan and proof together`, () => {
      const evidence = examples.find((example) => example.id === project.slug);
      expect(evidence?.catalog_device_ids).toContain(project.device);
      const plan = planForBench(project);
      const saved = createProjectFromPlan({ plan, source: project.slug });
      expect(buildPlanForProject(saved.device_ids[0], saved.source)?.steps).toEqual(plan.steps);
      expect(plan.urls.build_page).toContain(project.slug);
      expect(plan.agent_brief_md).toContain(project.download);
      expect(plan.shopping_list.items).toHaveLength(project.parts.length);
      expect(buildProofIssues(proofForBench(project))).toEqual([]);
      for (const filename of ["model.glb","poster.webp","demo.mp4"]) {
        expect(readFileSync(`site/public/bench/${project.key}/${filename}`).byteLength).toBeGreaterThan(512);
      }
    });
  }
  it("uses the normal device plan if the saved source names a different board", () => {
    expect(buildPlanForProject("m5stack-stopwatch", "geekmagic-ultra-desk-signal")?.platform_id).toBeTruthy();
  });
});
