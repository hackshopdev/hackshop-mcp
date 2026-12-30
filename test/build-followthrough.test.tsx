import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BuildProgress } from "@/components/BuildProgress";
import { ResumeProjectJa } from "../site/app/ja/projects/UtilitiesProjects";
import { describe, expect, it, vi } from "vitest";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import { createProjectFromPlan, projectMilestones } from "@/lib/projects/build";
import * as summary from "@/lib/ui/project-summary";

const pi = buildPlanForDevice("raspberry-pi-zero-2w")!;
const draft = createProjectFromPlan({ plan: pi, idea: "private description" });

describe("From a public Japanese plan to a saved build", () => {
  it("describes every stage of every public device plan in Japanese, in the same order as the checklist", () => {
    const missing = new Set<string>();
    for (const id of allBuildDeviceIds()) {
      for (const step of buildPlanForDevice(id)!.steps) {
        if (!hardwareSteps[step.id]?.every(text => /[ぁ-んァ-ン]/.test(text))) missing.add(step.id);
      }
    }
    expect([...missing]).toEqual([]);
    expect(hardwareSteps["sd-card"][1]).toMatch(/消去/);
    expect(hardwareSteps["sd-card"][1]).toMatch(/バックアップ/);
  });

  it("counts only current steps, even for projects from an earlier version of a guide", () => {
    const older = { ...draft, checklist: { obsolete: true, parts: false } };
    const partly = { ...older, checklist: { obsolete: true, parts: true } };
    expect(projectMilestones(older, partly, pi.steps)).toEqual(["build_checklist_started"]);
    const checked = Object.fromEntries(pi.steps.map(step => [step.id, true]));
    expect(projectMilestones(partly, { ...partly, checklist: { ...checked, obsolete: false } }, pi.steps)).toEqual(["build_checklist_completed"]);
  });

  it("distinguishes a real part edit from simply saving or attaching a plan, without sending inventory", () => {
    const changed = { ...draft, parts: { ...draft.parts, board: "ordered" as const } };
    expect(projectMilestones(draft, changed)).toEqual(["build_parts_updated"]);
    expect(projectMilestones(changed, { ...changed, notes: "private notes" })).toEqual([]);
    expect(projectMilestones({ ...draft, device_ids: [], parts: {} }, draft)).toEqual([]);
    expect(projectMilestones(draft, { ...changed, id: "other" })).toEqual([]);
  });

  it("resumes at the first unfinished task with its original number", () => {
    const begun = { ...draft, checklist: { parts: true, assemble: true } };
    expect(summary.summarizeProject(begun, pi.steps)).toMatchObject({
      stepsDone: 2, stepsTotal: 7, nextStep: { number: 2 }, continueHref: `/projects/${draft.id}#step-2`
    });
  });
});

describe("The work immediately after save", () => {
  it.each(["en", "ja"] as const)("shows a manual first task with a link to the parts, in %s", locale => {
    const html = progress(locale);
    expect(html).toContain('id="step-1"');
    expect(html).toContain('href="#parts"');
    expect(html).toContain('type="checkbox"');
    expect(html).not.toContain('checked=""');
    expect(html).toContain(locale === "ja" ? "必要な部品がすべて手元にある" : "I have the required parts");
    expect(html).not.toContain("private description");
    expect(html).not.toContain(draft.id);
  });

  it("resumes with a Japanese step name and a working step number", () => {
    const html = progress("ja", { ...draft, checklist: { parts: true } });
    expect(html).toContain("完了した工程 1 / 7");
    expect(html).toContain('href="#step-2"');
    expect(html).toContain("SDカード");
    expect(html).not.toContain("Write the SD card");
    expect(html).toContain('checked=""');
    const card = renderToStaticMarkup(createElement(ResumeProjectJa, { project: { ...draft, checklist: { parts: true } } }));
    expect(card).toContain(`href="/ja/projects/${draft.id}#step-2"`);
    expect(card).toContain("microSDカードにOSを書き込む");
    expect(card).toContain("完了した工程 1 / 7");
    expect(card).not.toContain("private description");
  });

  it("does not create a parts task for an unrelated plan", () => {
    const html = progress("en", draft, [{ id: "bench-1", title: "Set up a counter" }]);
    expect(html).not.toContain('type="checkbox"');
    expect(html).toContain('href="#step-1"');
    expect(html).toContain('Set up a counter');
  });

  it("links to the status after checking everything, without declaring a working device", () => {
    const checked = { ...draft, checklist: Object.fromEntries(pi.steps.map(step => [step.id, true])) };
    expect(progress("en", checked)).toContain('href="#build-status"');
    expect(progress("en", checked)).not.toContain("Build complete");
    expect(progress("en", { ...checked, status: "done" })).not.toContain('href="#build-status"');
  });
});

function progress(locale: "en" | "ja", project = draft, steps: summary.SummaryStep[] = pi.steps) {
  return renderToStaticMarkup(createElement(BuildProgress, {
    project, steps, locale, onPartsReady: () => { throw new Error("must not auto-complete"); },
  }));
}

describe("Restoring a saved task after the project loads", () => {
  it.each([
    ["#step-2", "step-2"], ["#step-2#step-2", "step-2"], ["#step-2#step-2#step-2", "step-2"],
    ["#step-sd-card", "step-sd-card"], ["#step-bench-1", "step-bench-1"], ["#build-status", "build-status"],
    ["#parts", "parts"], ["", null], ["#step-2#step-3", null], ["#step-%%", null], ["#another-id", null],
  ])("resolves a known or repeated fragment %s without guessing unrelated anchors", (hash, id) => {
    expect(summary.buildAnchor(hash)).toBe(id);
  });
});

it("restores a task after render without depending on animation frames or rewriting a private URL", () => {
  vi.useFakeTimers();
  const scrollIntoView = vi.fn();
  const focus = vi.fn();
  const task = { focus };
  const querySelector = vi.fn().mockReturnValue(task);
  const replaceState = vi.fn();
  const location = { hash: "#step-2#step-2" };
  vi.stubGlobal("window", { location, history: { state: {}, replaceState } });
  vi.stubGlobal("document", {
    visibilityState: "hidden", body: {}, activeElement: null,
    getElementById: (id: string) => id === "step-2" ? { scrollIntoView, querySelector } : null,
  });
  try {
    const cancel = summary.restoreBuildAnchor();
    cancel();
    vi.runAllTimers();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(focus).not.toHaveBeenCalled();
    summary.restoreBuildAnchor();
    vi.runAllTimers();
    expect(replaceState).toHaveBeenCalledWith({}, "", "#step-2");
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
    expect(querySelector).toHaveBeenCalledWith("input[data-build-task]");
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    location.hash = "#step-2#unrelated";
    summary.restoreBuildAnchor();
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    location.hash = "#step-2";
    Object.assign(document, { activeElement: { tagName: "TEXTAREA" } });
    summary.restoreBuildAnchor();
    vi.runAllTimers();
    expect(focus).toHaveBeenCalledOnce();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
