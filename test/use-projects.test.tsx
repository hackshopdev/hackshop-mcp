import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { buildPlanForDevice, buildPlanForProject } from "@/lib/build-plan-data";
import { createProjectFromPlan, buildChatHandoffUrl, projectMilestones, projectMilestoneProperties } from "@/lib/projects/build";
import { buildCheckpoint, musePreflight, nextTaskPrompt } from "@/lib/projects/checkpoint";
import { matchingBuild } from "@/lib/ui/project-summary";
import { STARTABLE_USES } from "@/lib/start-here";
import { USE_CASES, useCaseFor } from "@/lib/uses/data";
import { usesCta } from "@/lib/uses/analytics";
import { UseCasePage } from "@/components/uses/UseCasePage";
import { ResumeProjectJa } from "../site/app/ja/projects/UtilitiesProjects";
import { BuildProgress } from "@/components/BuildProgress";

vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/uses",
}));

const cases = USE_CASES.filter(item => STARTABLE_USES.has(item.slug));

describe("Saving a project from a use case", () => {
  it("covers exactly the featured boards with a complete plan", () => {
    expect(cases.map(row => row.slug)).toEqual([
      "fridge-calendar", "desk-buddy", "ai-charm", "muse-stopwatch", "push-to-talk-remote",
    ]);
  });

  for (const item of cases) {
    const { slug, featured } = item;
    const source = `use_page:${slug}`;
    const board = buildPlanForDevice(featured)!;
    for (const locale of ["en", "ja"] as const) {
      const prefix = locale === "ja" ? "/ja" : "";
      const url = `https://www.hackshop.dev${prefix}/uses/${slug}`;
      const guide = slug === "fridge-calendar" ? "calendar-displays" : "muse-assistant";
      const plan = buildPlanForProject(featured, source, locale)!;

      it(`${slug} saves the goal and an unchecked final test in ${locale}`, () => {
        const project = createProjectFromPlan({ plan, source });
        expect(project.title).toBe(item.projectTitle[locale]);
        expect(project.idea).toMatch(locale === "ja" ? /[ぁ-ん]/ : /[a-z]/);
        expect(project.source).toBe(source);
        expect(plan.name).toBe(board.name);
        expect(plan.warnings).toEqual(board.warnings);
        expect(plan.flash).toEqual(board.flash);
        expect(plan.parts).toEqual(board.parts);
        expect(plan.steps.slice(0, -1).map(step => step.id)).toEqual(board.steps.map(step => step.id));
        const check = plan.steps.at(-1)!;
        expect(check.id).toBe(`use-${slug}`);
        expect(check.body_md).toMatch(locale === "ja" ? /[ぁ-ん]/ : /[a-z]/);
        expect(check.links.some(link => link.url.endsWith(`${prefix}/use-cases/${guide}`))).toBe(true);
        expect(project.checklist[check.id]).toBe(false);
        expect(project.status).toBe("draft");
        expect(matchingBuild([project], { plan, source })?.step).toBe(1);
        const translated = buildPlanForProject(featured, source, locale === "en" ? "ja" : "en")!;
        expect(matchingBuild([project], { plan: translated, source })?.step).toBe(1);
        expect(matchingBuild([{ ...project, idea: "custom" }], { plan, source })).toBeNull();
      });

      it(`${slug} preserves old progress without treating a board test as proof in ${locale}`, () => {
        const old = {
          ...createProjectFromPlan({ plan: board, source }),
          checklist: Object.fromEntries(board.steps.map(step => [step.id, true])),
        };
        expect(matchingBuild([old], { plan, source })?.step).toBe(board.steps.length + 1);
        const check = plan.steps.at(-1)!;
        if (locale === "ja") {
          const html = renderToStaticMarkup(createElement(ResumeProjectJa, { project: old }));
          expect(html).toContain(check.title);
          expect(html).toContain(`/ja/projects/${old.id}#step-${plan.steps.length}`);
        }
        const done = { ...old, checklist: { ...old.checklist, [check.id]: true } };
        expect(projectMilestones(old, done, plan.steps)).toEqual(["build_checklist_completed"]);
        expect(done.status).toBe("draft");
      });

      it(`${slug} uses an example without personal data and measures only public task metadata in ${locale}`, () => {
        const trial = plan.steps.find(step => step.id === "try")!;
        expect(trial.body_md).toContain("TEST");
        expect(plan.agent_brief_md).toContain("TEST");
        expect(plan.agent_brief_md).not.toMatch(/photo of the kids|my calendar tomorrow|add milk to the grocery/i);
        expect(buildPlanForDevice(featured)?.try_saying).toEqual(board.try_saying);
        expect(projectMilestoneProperties(plan, locale, false)).toEqual({
          locale, synced: false, cta_surface: source, use_case: slug,
        });
        const unrelated = buildPlanForProject(featured, source + "?private", locale);
        expect(projectMilestoneProperties(unrelated, locale, true)).toEqual({ locale, synced: true });
      });

      if (slug === "ai-charm" || slug === "push-to-talk-remote") {
        it(`${slug} allows a desk test without printing the optional stand in ${locale}`, () => {
          const project = createProjectFromPlan({ plan, source });
          const step = plan.steps.find(step => step.id === "print")!;
          const optional = locale === "ja" ? /スタンド.*(?:任意|選ぶ|決める)/ : /optional stand/i;
          expect(step.title).toMatch(optional);
          expect(step.links).toEqual(board.steps.find(item => item.id === "print")?.links);
          expect(plan.steps.find(item => item.id === "assemble")?.body_md).toMatch(locale === "ja" ? /机/ : /desk/);
          expect(project.checklist.print).toBe(false);
          expect(buildCheckpoint(plan, plan.steps, project, locale)).toContain(step.title);
          expect(plan.agent_brief_md).toContain(step.title);
          if (locale === "ja") {
            const checked = plan.steps.slice(0, plan.steps.indexOf(step));
            project.checklist = Object.fromEntries(checked.map(item => [item.id, true]));
            expect(renderToStaticMarkup(createElement(ResumeProjectJa, { project }))).toContain(step.title);
            const progress = renderToStaticMarkup(createElement(BuildProgress, {
              project, steps: plan.steps, locale, localizedTitles: true, onPartsReady: () => undefined,
            }));
            expect(progress).toContain(step.title);
          }
        });
      }

      it(`${slug} moves public guidance, progress and safety across devices in ${locale}`, () => {
        const project = {
          ...createProjectFromPlan({ plan, source }),
          title: "private title", notes: "private notes", idea: "private idea",
          checklist: { parts: true },
        };
        const copy = buildCheckpoint(plan, plan.steps, project, locale);
        const prompt = nextTaskPrompt(plan, plan.steps, project, locale);
        for (const text of [copy, prompt, plan.agent_brief_md]) {
          expect(text).toContain(item.projectTitle[locale]);
          expect(text).toContain(url);
          expect(text).toContain(plan.steps.at(-1)!.body_md);
          expect(text).not.toContain(project.id);
          expect(text).not.toMatch(/private (title|notes|idea)|\/projects\/|use_page:/);
        }
        expect(copy).toContain(`${prefix}/build/${featured}`);
        expect(copy).toContain("[x] 1.");
        expect(copy).toContain("TEST");
        expect(copy).toContain(`[ ] ${plan.steps.length}. ${plan.steps.at(-1)!.title}`);
        expect(prompt).toContain(board.urls.build_md);
        expect(prompt).toMatch(locale === "ja" ? /バックアップ/ : /backups/);
        expect(encodeURIComponent(prompt).length).toBeLessThan(2450);
        for (let i = 1; i <= plan.steps.length; i++) {
          const checklist = Object.fromEntries(plan.steps.slice(0, i).map(step => [step.id, true]));
          const next = nextTaskPrompt(plan, plan.steps, { ...project, checklist }, locale);
          if (plan.steps[i]?.id === "try") expect(next).toContain("TEST");
          expect(encodeURIComponent(next).length).toBeLessThan(2450);
        }
        expect(musePreflight(plan)).toContain(url);
        expect(new URL(buildChatHandoffUrl("chatgpt", plan)).searchParams.get("q")).toContain(url);
      });

      it(`${slug} links its related use-case guide in ${locale}`, () => {
        const html = renderToStaticMarkup(createElement(UseCasePage, { useCase: item, locale }));
        const related = html.split('id="related"')[1].split("</section>")[0];
        expect(related).toContain(`href="${prefix}/use-cases/${guide}"`);
        expect(related).toContain('data-uses-cta="editorial"');
        expect(usesCta("editorial")).toBe("editorial");
      });

      it(`${slug} can start directly after reading the public check in ${locale}`, () => {
        const html = renderToStaticMarkup(createElement(UseCasePage, { useCase: item, locale }));
        const label = locale === "ja" ? "この製作を始める" : "Start this build";
        const build = html.split('id="build"')[1].split("</section>")[0];
        expect(html.split("<h1>")[1].split("</section>")[0]).toContain(label);
        expect(build).toContain(plan.steps.at(-1)!.body_md);
        expect(build).toContain(locale === "ja" ? "この手順を保存する" : "Save this checklist");
      });
    }
  }

  it("requires an exact source and device pair before using a project guide", () => {
    for (const item of USE_CASES) {
      const board = buildPlanForDevice(item.featured);
      const source = `use_page:${item.slug}`;
      const unknown = [null, item.slug, "use_page:constructor", source + "?token=private", `${source}#secret`, source + "\n", "start_top:" + item.slug];
      if (!STARTABLE_USES.has(item.slug)) unknown.push(source);
      for (const value of unknown) expect(buildPlanForProject(item.featured, value)).toEqual(board);
      const another = cases.find(other => other.featured !== item.featured)!;
      expect(buildPlanForProject(another.featured, source)).toEqual(buildPlanForDevice(another.featured));
    }
  });

  it("does not start a generic plan from stale article data", () => {
    const useCase = { ...useCaseFor("fridge-calendar")!, featured: "m5stack-stopwatch" };
    const html = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale: "en" }));
    expect(html).not.toContain("Start this build");
  });

  it("lets people try a sample print without implying a working printer integration", () => {
    const useCase = useCaseFor("morning-printer")!;
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale }));
      const prefix = locale === "ja" ? "/ja" : "";
      const hero = html.split("<h1>")[1].split("</section>")[0];
      expect(hero).toContain(`href="${prefix}/use-cases/print-your-calendar#sample"`);
      expect(hero).toContain('data-uses-cta="sample"');
      expect(usesCta("sample")).toBe("sample");
      expect(hero).toMatch(locale === "ja" ? /未検証/ : /concept/i);
      expect(hero).toContain(`href="${prefix}/build/raspberry-pi-zero-2w"`);
    }
  });
});
