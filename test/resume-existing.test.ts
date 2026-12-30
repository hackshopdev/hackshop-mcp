import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { createProjectFromPlan } from "@/lib/projects/build";
import * as resume from "@/lib/ui/project-summary";

const plan = buildPlanForDevice("raspberry-pi-zero-2w")!;
const input = { plan, source: "start_top:muse-on-a-raspberry-pi" };
const saved = {
  ...createProjectFromPlan(input),
  checklist: { parts: true }, notes: "private notes", title: "private title",
};
const candidate = input;

describe("An explicit choice before starting a duplicate", () => {
  it("returns focus to the initiating button on either form of cancellation", () => {
    const source = readFileSync("site/components/StartBuildButton.tsx", "utf8");
    expect(source).toContain("ref={startButton}");
    expect(source).toContain("startButton.current?.focus({ preventScroll: true })");
    expect(source).toContain("onCancel={dismiss}");
    expect(source).toContain("onClick={dismiss}");
    expect(source).toMatch(/dialog\.current\?\.close\?\.\(\);\s*cancel\(\);/);
  });
  it("offers the latest matching local draft, without a private title, notes or automatic edits", () => {
    const before = JSON.stringify(saved);
    const latest = { ...saved, id: "another", updated_at: "2025-02-01T00:00:00.000Z" };
    const older = { ...saved, updated_at: "2025-01-01T00:00:00.000Z" };
    expect(resume.matchingBuild([older, latest], candidate)).toEqual({ href: "/projects/another#step-2", step: 2 });
    expect(JSON.stringify(saved)).toEqual(before);
  });

  it("distinguishes different projects, account copies, finished builds and new ideas", () => {
    for (const row of [
      { ...saved, device_ids: ["raspberry-pi-4b"] },
      { ...saved, device_ids: [] },
      { ...saved, device_ids: ["raspberry-pi-zero-2w", "raspberry-pi-4b"] },
      { ...saved, source: "another-workshop" },
      { ...saved, platform_id: "alternate" },
      { ...saved, status: "done" as const },
      { ...saved, synced: true },
      { ...saved, idea: "private idea" },
    ]) expect(resume.matchingBuild([row], candidate)).toBeNull();
    expect(resume.matchingBuild([saved], { ...candidate, idea: "new idea" })).toBeNull();
    expect(resume.matchingBuild([], candidate)).toBeNull();
  });

  it("supports top and bottom of the same guide, while keeping different guides separate", () => {
    expect(resume.matchingBuild([saved], { ...candidate, source: "start_end:muse-on-a-raspberry-pi" })?.step).toBe(2);
    expect(resume.matchingBuild([saved], { ...candidate, source: "start_end:best-muse-gadget-setups" })).toBeNull();
  });

  it("keeps a completed checklist available to record its outcome without setting it to done", () => {
    const checked = { ...saved, checklist: Object.fromEntries(plan.steps.map(step => [step.id, true])) };
    expect(resume.matchingBuild([checked], candidate)).toEqual({ href: "/projects/" + saved.id + "#build-status", step: null });
  });
});
