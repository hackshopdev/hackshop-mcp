import { afterEach, describe, expect, it, vi } from "vitest";
import { createIdeaProject, projectMilestones } from "../site/lib/projects/build";
import { saveProjectFor } from "../site/lib/ui/project-sync";
import { getLocalProject } from "../site/lib/projects/local";

const draft = {
  ...createIdeaProject({ idea: "a private idea" }),
  notes: "private notes", device_ids: ["m5stack-sticks3"], checklist: { board: false, pair: false },
};

afterEach(() => vi.unstubAllGlobals());

describe("project outcomes", () => {
  it("does not count a local save when the write is denied", async () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => { throw new Error("full"); } } });
    const saved = await saveProjectFor(draft, false);
    expect(saved).toMatchObject({ synced: false, persisted: false });
    expect(getLocalProject(draft.id)).toBeNull();
  });

  it("confirms a readable local save", async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => storage.get(k), setItem: (k: string, v: string) => storage.set(k, v) } });
    const saved = await saveProjectFor(draft, false);
    expect(saved).toMatchObject({ synced: false, persisted: true });
    expect(getLocalProject(draft.id)?.idea).toBe(draft.idea);
  });

  it("does not turn an old local copy into a successful edit", async () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => JSON.stringify([draft]), setItem: () => undefined } });
    const result = await saveProjectFor({ ...draft, status: "done" }, false);
    expect(result.persisted).toBe(false);
  });

  it("separates checklist milestones from a self-reported finish without leaking content", () => {
    const begun = { ...draft, checklist: { board: true, pair: false } };
    const checked = { ...begun, checklist: { board: true, pair: true } };
    const done = { ...checked, status: "done" as const };
    expect(projectMilestones(draft, begun)).toEqual(["build_checklist_started"]);
    expect(projectMilestones(begun, checked)).toEqual(["build_checklist_completed"]);
    expect(projectMilestones(checked, done)).toEqual(["build_marked_done"]);
    expect(projectMilestones(done, { ...done, notes: "edit" })).toEqual([]);
    expect(projectMilestones(done, begun)).toEqual([]);
    expect(projectMilestones(draft, done)).toEqual(["build_checklist_started", "build_checklist_completed", "build_marked_done"]);
    expect(projectMilestones(draft, { ...draft, checklist: {} })).toEqual([]);
    expect(projectMilestones(draft, { ...done, id: "another" })).toEqual([]);
    expect(projectMilestones(draft, { ...done, device_ids: [] })).toEqual([]);
  });
});

describe("account save confirmation", () => {
  it("rejects an empty acknowledgement and accepts the matching returned project", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "test");
    const { saveProject } = await import("../site/lib/projects/store");
    vi.unstubAllEnvs();
    vi.stubGlobal("fetch", async () => Response.json({ projects: [] }));
    expect(await saveProject(draft)).toMatchObject({ synced: false, persisted: false });
    vi.stubGlobal("fetch", async () => Response.json({ projects: [draft] }));
    expect(await saveProject(draft)).toMatchObject({ synced: true, persisted: true });
  });
});

it("keeps the previous readable build when an edit is temporarily invalid", async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => storage.get(k), setItem: (k: string, v: string) => storage.set(k, v) } });
  const first = await saveProjectFor(draft, false);
  const edit = await saveProjectFor({ ...draft, title: "" }, false);
  expect(edit.persisted).toBe(false);
  expect(getLocalProject(draft.id)).toEqual(first.project);
});

describe("slower responses from the account", () => {
  const syncedStore = async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "test");
    const api = await import("../site/lib/projects/store");
    vi.unstubAllEnvs();
    const storage = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => storage.get(k), setItem: (k: string, v: string) => storage.set(k, v) } });
    return api;
  };

  it.each([[], [draft]])("does not notify the builds list repeatedly for unchanged account data (%#)", async (...items) => {
    const api = await syncedStore();
    const notify = vi.fn();
    window.dispatchEvent = notify;
    vi.stubGlobal("fetch", async () => Response.json({ projects: items }));
    await api.listProjects();
    await api.listProjects();
    await api.listProjects();
    expect(notify).toHaveBeenCalledTimes(items.length ? 1 : 0);
  });

  it("does not signal a local change when browser storage is unavailable", async () => {
    const api = await syncedStore();
    const notify = vi.fn();
    window.dispatchEvent = notify;
    window.localStorage.setItem = () => { throw new Error("full"); };
    vi.stubGlobal("fetch", async () => Response.json({ projects: [draft] }));
    expect(await api.listProjects()).toHaveLength(1);
    expect(notify).not.toHaveBeenCalled();
  });

  it("reads the changed browser copy without another account request and ignores unrelated storage events", async () => {
    const api = await syncedStore();
    const { watchLocalProjects } = await import("../site/lib/projects/local");
    const events = new EventTarget();
    vi.stubGlobal("window", Object.assign(events, { localStorage: window.localStorage }));
    const fetch = vi.fn(async () => Response.json({ projects: [draft] }));
    vi.stubGlobal("fetch", fetch);
    const update = vi.fn();
    const stop = watchLocalProjects(update);
    await api.listProjects();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith([{ ...draft, synced: true }]);
    events.dispatchEvent(Object.assign(new Event("storage"), { key: "unrelated" }));
    expect(update).toHaveBeenCalledTimes(1);
    events.dispatchEvent(Object.assign(new Event("storage"), { key: "hackshop.projects.v1" }));
    expect(update).toHaveBeenCalledTimes(2);
    stop();
    events.dispatchEvent(Object.assign(new Event("storage"), { key: null }));
    expect(update).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps a pending edit when an older copy arrives with the list", async () => {
    const api = await syncedStore();
    const latest = { ...draft, status: "done" as const };
    api.saveInBrowser(latest);
    vi.stubGlobal("fetch", async () => Response.json({ projects: [{ ...draft, updated_at: "2025-01-01T00:00:00Z" }] }));
    expect((await api.listProjects())[0]).toMatchObject({ status: "done", synced: false });
  });

  it("does not accept an earlier edit with the same ID as a successful sync", async () => {
    const api = await syncedStore();
    vi.stubGlobal("fetch", async () => Response.json({ projects: [draft] }));
    expect(await api.saveProject({ ...draft, status: "done" })).toMatchObject({ synced: false, persisted: true, error: "unconfirmed" });
    expect(getLocalProject(draft.id)?.status).toBe("done");
  });

  it("can still list cloud projects when local storage is unavailable", async () => {
    const api = await syncedStore();
    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", async () => Response.json({ projects: [draft] }));
    expect(await api.listProjects()).toEqual([{ ...draft, synced: true }]);
  });

  it("accepts the same checklist when the database returns keys in another order", async () => {
    const api = await syncedStore();
    vi.stubGlobal("fetch", async () => Response.json({ projects: [{ ...draft, checklist: { pair: false, board: false } }] }));
    expect(await api.saveProject(draft)).toMatchObject({ persisted: true, synced: true });
  });
});
