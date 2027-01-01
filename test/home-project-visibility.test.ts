import { afterEach, describe, expect, it, vi } from "vitest";
import { createIdeaProject } from "@/lib/projects/build";
import { observeHomeProjects } from "@/lib/projects/home-projects";
import { listLocalProjects, saveLocalProject, removeLocalProject } from "@/lib/projects/local";
import type { Project } from "@/lib/projects/types";

const a = "synthetic-account-a", b = "synthetic-account-b";
const project = (name: string, synced = false) => ({ ...createIdeaProject({idea: name}), synced });
function setup(owner: string | null, blocked = false) {
  const records = new Map<string, string>();
  const Clerk = { user: owner ? { id: owner } : null };
  const localStorage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (blocked) throw new Error("Storage unavailable");
      records.set(key, value);
    },
  };
  vi.stubGlobal("window", Object.assign(new EventTarget(), { Clerk, localStorage }));
  let resolve!: (projects: Project[]) => void;
  const pending = new Promise<Project[]>(done => { resolve = done; });
  const read = vi.fn(() => pending);
  const rows: Project[][] = [];
  const watch = () => observeHomeProjects(owner, read, projects => rows.push(projects));
  return { Clerk, read, rows, watch, reply: async (projects: Project[]) => { resolve(projects); await pending; } };
}

afterEach(() => vi.unstubAllGlobals());

describe("home project visibility", () => {
  it("keeps a browser draft available for explicit import while offering only the current account on home", async () => {
    const { rows, read, watch, reply } = setup(a);
    const anon = project("browser"), mine = project("mine"), other = project("other");
    saveLocalProject(anon, null);
    saveLocalProject(other, b);
    saveLocalProject(mine, a);
    const stop = watch();
    const all = listLocalProjects(a);
    expect(all.map(p => p.id).sort()).toEqual([anon.id,mine.id].sort());
    expect(read).toHaveBeenCalledWith(a);
    await reply(all);
    expect(rows.length).toBeGreaterThan(0);
    for (const batch of rows) expect(batch.map(p => p.id)).toEqual([mine.id]);
    stop();
  });
  it("uses the reconciled remote project if the browser cannot write it", async () => {
    const { watch, reply, rows } = setup(a, true);
    const online = project("online", true);
    const stop = watch();
    await reply([online]);
    expect(rows.at(-1)).toEqual([online]);
    expect(listLocalProjects(a)).toEqual([]);
    stop();
  });
  it("ignores a stale remote response after another tab deletes a build", async () => {
    const { watch, reply, rows } = setup(a);
    const mine = project("mine", true);
    saveLocalProject(mine,a);
    const stop = watch();
    removeLocalProject(mine.id,a);
    await reply([mine]);
    expect(rows.at(-1)).toEqual([]);
    stop();
  });
  it("ignores pending results on owner change or unsubscribe and refreshes on history restoration", async () => {
    const { watch, reply, rows, read, Clerk } = setup(a);
    const stop = watch();
    const restore = () => window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted:true }));
    restore();
    expect(read).toHaveBeenCalledTimes(2);
    Clerk.user = {id:b};
    await reply([project("remote",true)]);
    expect(rows.flat()).toEqual([]);
    restore();
    expect(rows.at(-1)).toEqual([]);
    stop();
    const before = rows.length;
    restore();
    saveLocalProject(project("other"),b);
    expect(rows).toHaveLength(before);
  });
  it("never reads a remote account when signed out", () => {
    const { watch, rows, read } = setup(null);
    const local = project("unsynced");
    saveLocalProject(project("account",true),a);
    saveLocalProject(local,null);
    const stop = watch();
    expect(rows.at(-1)?.[0].id).toBe(local.id);
    expect(read).not.toHaveBeenCalled();
    stop();
  });
});
