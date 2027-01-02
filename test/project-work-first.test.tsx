import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { BuildProgress } from "@/components/BuildProgress";
import { BuildReminder } from "@/components/BuildReminder";
import { benchProjects, planForBench } from "@/lib/bench-projects";
import { japaneseBench } from "@/lib/japanese/BenchJapanese";
import { createProjectFromPlan, projectMilestones } from "@/lib/projects/build";

describe.each(["en", "ja"] as const)("hands-on work before email (%s)", locale => {
  for (const board of benchProjects) {
    const bench = locale === "ja" ? japaneseBench(board) : board;
    const plan = planForBench(bench);
    const project = createProjectFromPlan({ plan, source: bench.slug, idea: "private sample" });
    const steps = plan.steps;
    const first = steps[0];

    it(bench.key + " shows the real first instruction with one unchanged checkbox", () => {
      expect(first.id).toBe("bench-1");
      function progress(checked: boolean) {
        return renderToStaticMarkup(createElement(BuildProgress, {
          project: { ...project, checklist: { [first.id]: checked } },
          steps, locale, localizedTitles: true, onPartsReady: () => {},
          firstBench: { project: bench, onCheck: () => {} },
        }));
      }
      const initial = progress(false);
      expect(initial).toContain('id="step-1"');
      expect(initial).toContain('id="step-bench-1"');
      expect(initial.match(/data-build-task/g)).toHaveLength(1);
      expect(initial).not.toContain('checked=""');
      expect(initial).not.toContain('href="#step-1"');
      expect(initial).not.toContain("private sample");
      expect(initial).toContain(first.title);
      expect(initial).toContain(bench.steps[0].text.slice(0, 16));
      if (bench.steps[0].link) expect(initial).toContain('href="' + bench.steps[0].link.url + '"');
      const after = progress(true);
      expect(after).toContain('href="#step-2"');
      expect(after).toContain('checked=""');
      const checked = { ...project, checklist: { [first.id]: true } };
      expect(projectMilestones(project, checked, steps)).toEqual(["build_checklist_started"]);
      expect(projectMilestones(checked, project, steps)).toEqual([]);
    });

    it(bench.key + " keeps optional email separate from a saved plan", () => {
      const props = { project, stepIds: steps.map(step => step.id), locale };
      const html = renderToStaticMarkup(createElement(BuildReminder, props));
      expect(html).toContain("<details>");
      expect(html).not.toContain("<details open");
      expect(html.indexOf("<summary")).toBeLessThan(html.indexOf('type="email"'));
      expect(html).toContain(locale === "ja" ? "続きの手順をメールで受け取る" : "Set up email reminders");
      expect(html).toContain('href="' + (locale === "ja" ? "/ja" : "") + '/privacy"');
      expect(html).toMatch(/<form [^>]*data-private=/);
      expect(html).not.toContain(project.id);
      expect(html).not.toContain("private sample");
      expect(renderToStaticMarkup(createElement(BuildReminder, {
        ...props, project: { ...project, status: "done" },
      }))).toBe("");
      expect(renderToStaticMarkup(createElement(BuildReminder, { ...props, stepIds: [] }))).toBe("");
    });
  }
});
