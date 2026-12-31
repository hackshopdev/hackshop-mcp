import { statSync } from "node:fs";
import { Children, createElement, type ReactElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BuildOutcome } from "@/components/BuildOutcome";
import { BuildProgress } from "@/components/BuildProgress";
import { SavedBenchLink } from "@/components/bench/SavedBenchLink";
import { track } from "@/lib/analytics";
import { benchProjects } from "@/lib/bench-projects";
import { buildPlanForProject } from "@/lib/build-plan-data";
import { japaneseBench } from "@/lib/japanese/BenchJapanese";
import { createProjectFromPlan } from "@/lib/projects/build";
import type { Project } from "@/lib/projects/types";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
const pi = buildPlanForProject("raspberry-pi-zero-2w")!;
function checked(plan = pi) {
  return {
    ...createProjectFromPlan({ plan, idea: "private idea" }),
    checklist: Object.fromEntries(plan.steps.map(step => [step.id, true])),
  };
}
const project = checked();
const done: Project = { ...project, status: "done" };
function render(project: Project, plan: typeof pi | null = pi, locale: "en" | "ja" = "en") {
  const onDone = vi.fn();
  const node = BuildOutcome({ project, plan, locale, onDone });
  const html = renderToStaticMarkup(node);
  const action = node && Children.toArray(node.props.children).at(-1) as ReactElement<{ onClick: (event: unknown) => void }>;
  const focus = vi.fn();
  return { html, onDone, focus, activate: () => action!.props.onClick({ currentTarget: { parentElement: { focus } } }) };
}

describe("The last step in a saved build", () => {
  beforeEach(() => vi.clearAllMocks());
  it.each(["en", "ja"] as const)("requires a separate explicit action after all current steps in %s", locale => {
    const incomplete = { ...project, checklist: { ...project.checklist, [pi.steps[1].id]: false, retired: true } };
    expect(render(incomplete, pi, locale).html).toBe("");
    const ready = render({ ...project, checklist: { ...project.checklist, retired: false } }, pi, locale);
    expect(ready.html).toContain('type="button"');
    expect(ready.html).toContain(locale === "ja" ? "「完成」にする" : "Mark as done");
    expect(ready.html).not.toContain("#built-this");
    expect(ready.onDone).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    ready.activate();
    expect(ready.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(ready.onDone).toHaveBeenCalledOnce();
    expect(vi.mocked(track).mock.calls).toEqual([["build_next_step_clicked",
      { locale, cta_surface: "project_checklist", destination: "status" }]]);
  });
  it.each(["en", "ja"] as const)("replaces the button with one device-specific photo handoff in %s", locale => {
    const bench = benchProjects[1];
    const plan = buildPlanForProject(bench.device, bench.slug, locale)!;
    const saved = { ...checked(plan), status: "done" as const };
    const result = render(saved, plan, locale);
    expect(result.html).toContain(`href="${locale === "ja" ? "/ja" : ""}/devices/${bench.device}#built-this"`);
    expect(result.html.match(/#built-this/g)).toHaveLength(1);
    expect(result.html).not.toMatch(/<button|private idea|\/projects\//);
    expect(result.html).toContain('role="status"');
    result.activate();
    expect(result.onDone).not.toHaveBeenCalled();
    expect(vi.mocked(track).mock.calls).toEqual([["build_next_step_clicked",
      { locale, cta_surface: "project_checklist", destination: "show_build" }]]);
  });
  it("includes the saved use-case test even after all the device steps are checked", () => {
    const plan = buildPlanForProject("seeed-reterminal-e1001", "use_page:fridge-calendar")!;
    const incomplete = checked(plan);
    incomplete.checklist[plan.useCase!.step.id] = false;
    expect(render(incomplete, plan).html).toBe("");
    expect(render(checked(plan), plan).html).toContain("Mark as done");
  });
  it("does not treat model research or a recorded blocker as a working build", () => {
    const plan = buildPlanForProject("amazon-echo-dot-2nd-gen-echocli")!;
    expect(render(checked(plan), plan).html).toContain("blocked");
    expect(render(checked(plan), plan, "ja").html).toContain("未確認");
    expect(render(checked(plan), plan).html).not.toContain("#built-this");
  });
  it("does not guess which model a missing or mismatched plan is for", () => {
    expect(render(done, null).html).toBe("");
    expect(render(done, { ...pi, steps: [] }).html).toBe("");
    expect(render({ ...done, device_ids: ["other"] }).html).toBe("");
  });
  it.each([[], [pi.device_id, "other"]].map(ids => [ids] as const))("never picks an arbitrary device from %j", ids => {
    const ambiguous = { ...done, device_ids: ids };
    expect(render(ambiguous).html).toBe("");
    expect(render({ ...ambiguous, status: "building" }).html).toBe("");
    const top = renderToStaticMarkup(createElement(BuildProgress, {
      project: ambiguous, steps: pi.steps, locale: "ja", onPartsReady: vi.fn(),
    }));
    expect(top).not.toMatch(/#built-this|#build-status/);
  });
  it("keeps the top photo link for one known device", () => {
    const top = renderToStaticMarkup(createElement(BuildProgress, {
      project: done, steps: pi.steps, locale: "en", onPartsReady: vi.fn(),
    }));
    expect(top).toContain(`href="/devices/${pi.device_id}#built-this"`);
  });
});

describe.each(["ja","en"] as const)("Saved bench steps in %s", locale => {
  it.each(benchProjects)("restores the localized references and local download for $slug", project => {
    const bench = locale === "ja" ? japaneseBench(project) : project;
    const links = bench.steps.map((_, i) => renderToStaticMarkup(createElement(SavedBenchLink, { project:bench, index:i, locale })));
    for (const [i, step] of bench.steps.entries()) {
      if (!step.link) { expect(links[i]).toBe(""); continue; }
      expect(links[i]).toContain(step.link.label);
      expect(links[i]).toContain(`href="${step.link.url}"`);
      if (step.link.url.startsWith("https://")) expect(links[i]).toContain('rel="noreferrer"');
    }
    expect(links[2]).toContain(`href="${bench.download}"`);
    expect(links[2]).toContain('download=""');
    expect(links[2]).not.toContain('target="_blank"');
    expect(statSync(new URL("../site/public" + bench.download, import.meta.url)).size).toBeGreaterThan(0);
  });
});
