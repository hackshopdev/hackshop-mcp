import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createIdeaProject, attachPlanToProject } from "@/lib/projects/build";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { getLocalProject, saveLocalProject, removeLocalProject, saveLocalProjects, readDraftOptions, saveDraftOptions } from "@/lib/projects/local";
import { draftSummary, isGeneratedSummary } from "@/lib/ui/draft-summary";

const options = { size: "desk", interaction: "voice", sensing: "none", budget: "under-50" };
const key = "hackshop.projects.v1";

describe("Saving a plan from selected requirements", () => {
  let json = "[]";
  beforeEach(() => {
    json = "[]";
    vi.stubGlobal("window", { localStorage: {
      getItem(k: string) { return k === key ? json : null; },
      setItem(k: string, data: string) { if (k === key) json = data; },
    }, dispatchEvent: vi.fn() });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("gives every nonempty set of choices a readable idea in either language", () => {
    expect(draftSummary(options, "en")).toContain("Talk to it");
    expect(draftSummary(options, "ja")).toContain("話しかける");
    expect(draftSummary(options, "en")).toContain("Up to $50");
    expect(draftSummary(options, "ja")).toContain("50ドルまで");
    for (const lang of ["en", "ja"] as const) {
      expect(draftSummary({}, lang)).toBe("");
      expect(draftSummary({ size: "unknown" }, lang)).toBe("");
      expect(draftSummary({ sensing: "none" }, lang).length).toBeGreaterThan(2);
      const text = draftSummary(options, lang);
      expect(isGeneratedSummary(text, { answers: options, generated: true })).toBe(true);
      expect(isGeneratedSummary(text, { answers: options, generated: false })).toBe(false);
      expect(isGeneratedSummary(text + "!", { answers: options, generated: true })).toBe(false);
      expect(isGeneratedSummary("My text", { answers: options, generated: true })).toBe(false);
    }
  });

  it("keeps edited text untouched when an older draft uses the previous labels", () => {
    const old = { answers: { interaction: "light-button", budget: "under-25" }, generated: true };
    for (const text of ["Muse gadget · Light and button · Under $25", "Muse ガジェット（ランプとボタンを使う、25ドルまで）"]) {
      expect(isGeneratedSummary(text, old)).toBe(true);
      expect(isGeneratedSummary(text + "!", old)).toBe(false);
      expect(isGeneratedSummary(text, { ...old, generated: false })).toBe(false);
    }
  });

  it("keeps only known options with this browser's idea and never counts them as progress", () => {
    const p = createIdeaProject({ idea: "My idea" });
    saveLocalProject(p, null);
    expect(saveDraftOptions(p.id, { answers: { ...options, sensing: "unrecognized input" }, generated: false }, null)).toBe(true);
    expect(json).not.toContain("unrecognized input");
    expect(readDraftOptions(p.id, null).answers).toEqual({ size: "desk", interaction: "voice", budget: "under-50" });
    expect(getLocalProject(p.id, null)).toEqual(p);
    saveLocalProject({ ...p, notes: "notes" }, null);
    expect(readDraftOptions(p.id, null).answers.interaction).toBe("voice");
    expect(getLocalProject(p.id, null)?.checklist).toEqual({});
    expect(saveDraftOptions(p.id, { answers: {}, generated: false }, null)).toBe(true);
    expect(json).not.toContain("draftOptions");
    saveDraftOptions(p.id, { answers: options, generated: true }, null);
    saveLocalProject(attachPlanToProject(p, buildPlanForDevice("m5stack-sticks3")!), null);
    expect(readDraftOptions(p.id, null).answers).toEqual({});
    expect(json).not.toContain("draftOptions");
    expect(saveDraftOptions(p.id, { answers: options, generated: true }, null)).toBe(false);
  });

  it("keeps settings local to the matching account and removes them with its draft", () => {
    const p = { ...createIdeaProject({ idea: "Private" }), synced: true };
    saveLocalProject(p, "owner-one");
    expect(saveDraftOptions(p.id, { answers: options, generated: false }, "owner-one")).toBe(true);
    expect(readDraftOptions(p.id, "owner-two").answers).toEqual({});
    expect(readDraftOptions(p.id, null).answers).toEqual({});
    expect(saveDraftOptions(p.id, { answers: {}, generated: false }, "owner-two")).toBe(false);
    const later = { ...p, title: "Remote edit", updated_at: "2035-02-14T03:15:00.000Z" };
    saveLocalProjects([later], "owner-one");
    expect(readDraftOptions(p.id, "owner-one").answers).toEqual(options);
    expect(getLocalProject(p.id, "owner-one")).toEqual(later);
    removeLocalProject(p.id, "owner-one");
    expect(json).toBe("[]");
  });

  it("handles browser storage that refuses writes or contains damaged data", () => {
    const p = createIdeaProject({ idea: "Untouched" });
    saveLocalProject(p, null);
    window.localStorage.setItem = () => { throw new Error("full"); };
    expect(saveDraftOptions(p.id, { answers: options, generated: true }, null)).toBe(false);
    expect(readDraftOptions(p.id, null).answers).toEqual({});
    expect(getLocalProject(p.id, null)).toEqual(p);
    json = "invalid";
    expect(readDraftOptions(p.id, null).answers).toEqual({});
    expect(saveDraftOptions(p.id, { answers: options, generated: true }, null)).toBe(false);
    expect(json).toBe("invalid");
  });
});
