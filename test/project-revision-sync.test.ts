import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createIdeaProject } from "../site/lib/projects/build";
import { getLocalProject, listLocalProjects, removeLocalProject, saveLocalProject } from "../site/lib/projects/local";
import { beginProjectSave, getProject, listProjects, removeProject, saveInBrowser } from "../site/lib/projects/store";

vi.mock("../site/lib/auth-config", () => ({ syncEnabled: true }));

const owner = "synthetic-a";
const project = { ...createIdeaProject({ idea: "a test build" }), synced: true };
const missing = () => Response.json({ error: "project_not_found" }, { status: 404 });
const requests = vi.fn<typeof fetch>();

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal("window", { Clerk: { user: { id: owner } }, localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  } });
  requests.mockReset();
  vi.stubGlobal("fetch", requests);
  saveLocalProject(project);
});

afterEach(() => vi.unstubAllGlobals());

describe("a delayed account write uses the original browser revision", () => {
  it.each(["components/ProjectDetailClient.tsx", "app/ja/projects/UtilitiesProjects.tsx"])(
    "uses one captured revision on timeout and on leave in %s", path => {
      const editor = readFileSync("site/" + path, "utf8");
      expect(editor).toContain("beginProjectSave(project, auth.owner)");
      expect(editor).toContain("await pending.sync()");
      expect(editor).toContain("current?.sync()");
      expect(editor).not.toContain("saveProjectFor(");
    },
  );

  it("cannot roll back a later edit or recreate a deleted project before the timeout", async () => {
    const older = beginProjectSave({ ...project, notes: "tab A" }, owner);
    const latest = beginProjectSave({ ...project, notes: "tab B" }, owner);
    expect(await older.sync()).toMatchObject({ error: "superseded" });
    expect(getLocalProject(project.id)).toEqual(latest.local.project);
    removeLocalProject(project.id);
    expect(await latest.sync()).toMatchObject({ error: "superseded" });
    expect(getLocalProject(project.id)).toBeNull();
    expect(requests).not.toHaveBeenCalled();
  });

  it("does not rewrite storage or send an old user's snapshot when the account changes", async () => {
    const pending = beginProjectSave(project, owner);
    const before = window.localStorage.getItem("hackshop.projects.v1");
    vi.stubGlobal("window", { Clerk: { user: { id: "synthetic-b" } }, localStorage: window.localStorage });
    await pending.sync();
    await beginProjectSave({ ...project, notes: "stale editor" }, owner).sync();
    expect(window.localStorage.getItem("hackshop.projects.v1")).toBe(before);
    expect(listLocalProjects()).toEqual([]);
    expect(requests).not.toHaveBeenCalled();
  });

  it("serializes an in-flight save with the next one without accepting the older response", async () => {
    const first = beginProjectSave({ ...project, notes: "first" }, owner);
    let finish!: (response: Response) => void;
    requests.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    const oldResponse = first.sync();
    await Promise.resolve();
    const last = beginProjectSave({ ...project, notes: "last" }, owner);
    requests.mockResolvedValueOnce(Response.json({ project: last.local.project }));
    const lastResponse = last.sync();
    expect(requests).toHaveBeenCalledTimes(1);
    finish(Response.json({ project: first.local.project }));
    expect(await oldResponse).toMatchObject({ error: "superseded" });
    expect(await lastResponse).toMatchObject({ synced: true });
    expect(requests.mock.calls.map(([, options]) => options?.method)).toEqual(["PATCH", "PATCH"]);
    expect(getLocalProject(project.id)).toMatchObject({ notes: "last", synced: true });
  });

  it("keeps a deletion last even if the initial create request was in flight", async () => {
    const draft = createIdeaProject({ idea: "temporary draft" });
    const pending = beginProjectSave(draft, owner);
    let finish!: (response: Response) => void;
    requests.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    const first = pending.sync();
    await Promise.resolve();
    requests.mockResolvedValueOnce(Response.json({ ok: true }));
    const deletion = removeProject(draft.id, owner);
    expect(requests).toHaveBeenCalledTimes(1);
    finish(Response.json({ projects: [draft] }));
    await Promise.all([first, deletion]);
    expect(requests.mock.calls.map(([, options]) => options?.method)).toEqual(["POST", "DELETE"]);
    expect(getLocalProject(draft.id)).toBeNull();
  });

  it("does not put a deleted row back when a list requested during DELETE arrives late", async () => {
    let finishDelete!: (response: Response) => void;
    let finishList!: (response: Response) => void;
    requests.mockImplementationOnce(() => new Promise<Response>(resolve => { finishDelete = resolve; }));
    requests.mockImplementationOnce(() => new Promise<Response>(resolve => { finishList = resolve; }));
    const deletion = removeProject(project.id, owner);
    const listing = listProjects(owner);
    finishDelete(Response.json({ ok: true }));
    await deletion;
    finishList(Response.json({ projects: [project], complete: true }));
    expect(await listing).toEqual([]);
    expect(getLocalProject(project.id)).toBeNull();
  });

  it("still allows a server-only save with full local storage", async () => {
    window.localStorage.setItem = () => { throw new Error("full"); };
    const pending = beginProjectSave({ ...project, notes: "account only" }, owner);
    expect(pending.local.persisted).toBe(false);
    requests.mockResolvedValueOnce(Response.json({ project: pending.local.project }));
    expect(await pending.sync()).toMatchObject({ persisted: true, synced: true });
  });
});

describe("confirmed missing builds", () => {
  it("hides only a confirmed unchanged copy, retains it on disk and allows later authenticated recovery", async () => {
    requests.mockResolvedValueOnce(missing());
    expect(await getProject(project.id)).toBeNull();
    expect(getLocalProject(project.id)).toBeNull();
    expect(window.localStorage.getItem("hackshop.projects.v1")).toContain(project.id);
    requests.mockResolvedValueOnce(Response.json({ project }));
    expect(await getProject(project.id)).toEqual(project);
    expect(listLocalProjects()).toEqual([project]);
  });

  it("preserves the cache on an ambiguous 404, provider failure or partial listing", async () => {
    requests.mockResolvedValueOnce(new Response(null, { status: 404 }));
    requests.mockResolvedValueOnce(new Response(null, { status: 503 }));
    requests.mockResolvedValueOnce(Response.json({ projects: [], complete: false }));
    expect(await getProject(project.id)).toEqual(project);
    expect(await getProject(project.id)).toEqual(project);
    expect(await listProjects()).toEqual([project]);
  });

  it("hides absent synced records from a complete list and preserves signed-out and pending work", async () => {
    const guest = createIdeaProject({ idea: "guest" });
    saveLocalProject(guest, null);
    const pending = saveInBrowser(createIdeaProject({ idea: "still editing" }), owner);
    requests.mockResolvedValueOnce(Response.json({ projects: [], complete: true }));
    expect((await listProjects()).map(p => p.id).sort()).toEqual([guest.id, pending.project.id].sort());
    expect(listLocalProjects(null)).toEqual([guest]);
    expect(listLocalProjects()).toHaveLength(2);
  });

  it("will not hide a newer revision or reinsert a deletion made during a read", async () => {
    requests.mockImplementationOnce(async () => {
      saveInBrowser({ ...project, notes: "edited while reading" });
      return missing();
    });
    expect(await getProject(project.id)).toMatchObject({ notes: "edited while reading", synced: false });
    saveLocalProject(project);
    requests.mockImplementationOnce(async () => {
      removeLocalProject(project.id);
      return Response.json({ projects: [project], complete: true });
    });
    expect(await listProjects()).toEqual([]);
    expect(getLocalProject(project.id)).toBeNull();
  });
});
