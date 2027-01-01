import { beforeAll, describe, expect, it } from "vitest";
import { GET } from "@/app/api/build-steps/route";
import { nextBuild, type PublicSteps } from "@/lib/projects/next-build";
import type { Project } from "@/lib/projects/types";

const counter = "m5stack-stopwatch-bench-counter";
const watch = "m5stack-stopwatch";
const early = "2026-12-31T15:00:00Z";
const late = "2027-01-01T09:13:00Z";
let guides: PublicSteps[];

function project(guide: PublicSteps, changes: Partial<Project> = {}): Project {
  return {
    id: "16e2f604-afe1-4c07-af12-4b39800f7d62", title: "Private title", idea: "Private idea",
    notes: "Private notes", device_ids: [guide.device], platform_id: null, parts: {}, status: "building",
    checklist: Object.fromEntries(guide.steps.map((step, i) => [step.id, i === 0])),
    source: guide.source, created_at: early, updated_at: early, synced: false, ...changes,
  };
}

beforeAll(async () => { guides = await GET().json(); });

describe("the next unfinished task on home", () => {
  it("gets one static manifest of public checklist names without personal data", () => {
    expect(guides.length).toBeGreaterThan(10);
    const keys = new Set();
    for (const guide of guides) {
      expect(Object.keys(guide).sort()).toEqual(["device", "name", "source", "steps"]);
      for (const step of guide.steps) {
        expect(Object.keys(step).sort()).toEqual(["en", "id", "ja"]);
        expect(step.en.trim()).not.toBe("");
        expect(step.ja.trim()).not.toBe("");
      }
      keys.add(guide.device + "/" + guide.source);
    }
    expect(keys.size).toBe(guides.length);
  });
  it("uses BenchCounter's own checklist and continues at the localized next step", () => {
    const bench = guides.find(g => g.source === counter)!;
    const muse = guides.find(g => g.device === watch && !g.source)!;
    expect(muse.steps[1].id).not.toBe(bench.steps[1].id);
    const saved = project(bench);
    for (const locale of ["en", "ja"] as const) {
      const card = nextBuild([saved], guides, locale);
      expect(card).toEqual({
        name: bench.name[locale], task: bench.steps[1][locale], step: 2, checked: 1,
        total: bench.steps.length, href: (locale === "ja" ? "/ja" : "") + "/projects/" + saved.id + "#step-2",
      });
      expect(JSON.stringify(card)).not.toContain("Private");
    }
    expect(bench.steps[1].ja).not.toBe(bench.steps[1].en);
    expect(nextBuild([saved], [muse], "en")).toBeNull();
  });
  it("ignores completed projects, fully checked builds and obsolete or ambiguous checklists", () => {
    const bench = guides.find(g => g.source === counter)!;
    const pi = guides.find(g => g.device === "raspberry-pi-4b" && !g.source)!;
    const old = project(bench);
    const newer = project(pi, { updated_at: late, id: "5ad33bcd-ab07-4c13-9419-9868e75ed53b" });
    const saved = [old, newer];
    expect(nextBuild(saved, guides, "ja")?.name).toBe(pi.name.ja);
    expect(saved[0]).toBe(old);
    for (const skip of [
      { ...newer, status: "done" as const },
      { ...newer, checklist: Object.fromEntries(pi.steps.map(step => [step.id, true])) },
      { ...newer, checklist: { renamed: false } },
      { ...newer, device_ids: [watch, pi.device] },
      { ...newer, device_ids: [] },
    ]) {
      expect(nextBuild([skip], guides, "en")).toBeNull();
      expect(nextBuild([skip, old], guides, "en")?.name).toBe(bench.name.en);
    }
  });
});
