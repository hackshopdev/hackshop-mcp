import { describe, expect, it } from "vitest";
import { benchProjects, planForBench } from "../site/lib/bench-projects";
import { buildPlanForProject } from "../site/lib/build-plan-data";
import { japaneseBench, japaneseBenchBrief } from "../site/lib/japanese/BenchJapanese";
import { reminderGuide } from "../site/lib/reminders/guide";

describe.each(benchProjects)("saved $key checklist", (bench) => {
  it("keeps the checklist, parts and handoff in the chosen language without changing their IDs", () => {
    const en = planForBench(bench);
    const ja = buildPlanForProject(bench.device, bench.slug, "ja")!;
    const translated = japaneseBench(bench);
    expect(ja.steps.map(s => s.id)).toEqual(en.steps.map(s => s.id));
    expect(ja.steps.map(s => s.title)).toEqual(translated.steps.map(s => s.title));
    expect(ja.steps.map(s => s.why)).toEqual(translated.steps.map(s => s.text));
    expect(ja.parts.map(p => p.id)).toEqual(en.parts.map(p => p.id));
    expect(ja.parts.map(p => p.name)).toEqual(translated.parts.map(p => p.name));
    expect(ja.parts.map(p => p.buy_url)).toEqual(en.parts.map(p => p.buy_url));
    expect(ja.agent_brief_md).toBe(japaneseBenchBrief(bench));
    expect(ja.agent_brief_md).toContain(bench.download);
    expect(reminderGuide(bench.device, bench.slug, "ja")!.href).toBe("/ja/reverse-engineering/" + bench.slug);
    expect(buildPlanForProject(bench.device, bench.slug)).toEqual(en);
  });
});
