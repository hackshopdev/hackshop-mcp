import { syncEnabled } from "../auth-config";
import { ProjectSchema, type Project } from "./types";
import {
  currentProjectOwner,
  getLocalProject,
  hideMissingProjects,
  listLocalProjects,
  removeLocalProject,
  sameEdits,
  sameRevision,
  saveLocalProject,
  saveLocalProjects,
} from "./local";

export interface SaveResult {
  project: Project;
  synced: boolean;
  persisted: boolean;
  error?: string;
}

const writes = new Map<string, Promise<SaveResult>>();
const deleting = new Set<string>();

export async function listProjects(owner = currentProjectOwner()): Promise<Project[]> {
  const local = () => owner && owner !== currentProjectOwner() ? [] : listLocalProjects(owner);
  if (!syncEnabled || !owner || owner !== currentProjectOwner()) return local();
  const before = local();
  const pendingDeletes = new Set(deleting);

  try {
    const response = await fetch("/api/projects", { cache: "no-store" });
    if (!response.ok) return local();
    const data = (await response.json()) as { projects?: Project[]; complete?: boolean };
    if (!Array.isArray(data.projects) || owner !== currentProjectOwner()) return local();
    const remote = data.projects.map(project => ProjectSchema.parse({ ...project, synced: true }));
    // A partial list does not prove a deletion. Likewise a late response
    // must not bring back something removed while this request was running.
    const currentIds = new Set(local().map(p => p.id));
    const beforeIds = new Set(before.map(p => p.id));
    if (data.complete === true) {
      const remoteIds = new Set(remote.map(p => p.id));
      hideMissingProjects(before.filter(p => !remoteIds.has(p.id)), owner);
    }
    return saveLocalProjects(remote.filter(p => {
      const key = owner + ":" + p.id;
      return !pendingDeletes.has(key) && !deleting.has(key) && (!beforeIds.has(p.id) || currentIds.has(p.id));
    }), owner);
  } catch {
    return local();
  }
}

export async function getProject(id: string, owner = currentProjectOwner()): Promise<Project | null> {
  const local = () => owner && owner !== currentProjectOwner() ? null : getLocalProject(id, owner);
  const cached = local();
  if (!syncEnabled || !owner || owner !== currentProjectOwner() || (cached && !cached.synced)) return cached;
  if (deleting.has(owner + ":" + id)) return null;

  try {
    // A reminder may open a previously synced project after another device
    // changed it. Reconcile before showing the editor and measuring the open.
    const response = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
      cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404 && cached) {
      const body = await response.json();
      if (body?.error === "project_not_found" && sameRevision(cached, local())) {
        hideMissingProjects([cached], owner);
        return null;
      }
    }
    if (!response.ok) return local();
    const data = (await response.json()) as { project?: Project };
    if (data.project?.id !== id || owner !== currentProjectOwner() || deleting.has(owner + ":" + id) || (cached && !local())) return local();
    const project = ProjectSchema.parse({ ...data.project, synced: true });
    return saveLocalProjects([project], owner).find(p => p.id === id) ?? null;
  } catch {
    return local();
  }
}

/** The storage layer tolerates private browsing and full disks. Verify the actual saved revision. */
export function saveInBrowser(project: Project, owner = currentProjectOwner()): SaveResult {
  if (owner && owner !== currentProjectOwner()) return superseded(project);
  const parsed = ProjectSchema.safeParse({ ...project, updated_at: new Date().toISOString(), synced: false });
  if (!parsed.success) return { project, synced: false, persisted: false, error: "invalid" };
  const written = saveLocalProject(parsed.data, owner);
  const persisted = JSON.stringify(getLocalProject(project.id, owner)) === JSON.stringify(written);
  return { project: written, synced: false, persisted };
}

function superseded(project: Project): SaveResult {
  return { project, synced: false, persisted: false, error: "superseded" };
}

/** Persist once per edit. Both debounce and unmount use the same captured
 * revision. If storage is full, the unchanged pre-write cache is our guard. */
export function beginProjectSave(project: Project, owner: string | null) {
  const previous = getLocalProject(project.id, owner);
  const local = saveInBrowser(project, owner);
  const expected = local.persisted ? local.project : previous;
  let started: Promise<SaveResult> | undefined;
  function sync() {
    if (started) return started;
    if (!syncEnabled || !owner || local.error) return Promise.resolve(local);
    const key = owner + ":" + project.id;
    const send = () => uploadRevision(local, owner, expected, project.synced || previous?.synced === true);
    const prior = writes.get(key);
    const request = prior ? prior.then(send) : send();
    started = request;
    writes.set(key, request);
    void request.finally(() => {
      if (writes.get(key) === request) writes.delete(key);
    });
    return request;
  }
  return { local, sync };
}

export function saveProject(project: Project, owner = currentProjectOwner()): Promise<SaveResult> {
  return beginProjectSave(project, owner).sync();
}

async function uploadRevision(local: SaveResult, owner: string, expected: Project | null, existing: boolean): Promise<SaveResult> {
  const localProject = local.project;
  const current = () => owner === currentProjectOwner() && sameRevision(expected, getLocalProject(localProject.id, owner));
  if (!current()) return superseded(localProject);

  try {
    // Updates must never upsert a previously synced row deleted on another device.
    const url = existing ? `/api/projects/${encodeURIComponent(localProject.id)}` : "/api/projects";
    const response = await fetch(url, {
      method: existing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(localProject),
    });
    if (!response.ok) return { ...local, error: "sync_failed" };
    const data = (await response.json()) as { project?: Project; projects?: Project[] };
    if (!current()) return superseded(localProject);
    const parsed = ProjectSchema.safeParse(existing ? data.project : data.projects?.[0]);
    if (!parsed.success || !sameEdits(parsed.data, localProject)) return { ...local, error: "unconfirmed" };
    const saved = { ...parsed.data, synced: true };
    saveLocalProject(saved, owner);
    return { project: saved, synced: true, persisted: true };
  } catch {
    return { ...local, error: "sync_failed" };
  }
}

export async function removeProject(id: string, owner = currentProjectOwner()): Promise<void> {
  if (owner && owner !== currentProjectOwner()) return;
  removeLocalProject(id, owner);
  if (!syncEnabled || !owner || owner !== currentProjectOwner()) return;
  const key = owner + ":" + id;
  if (deleting.has(key)) return;
  deleting.add(key);
  try {
    const pending = writes.get(key);
    if (pending) await pending;
    if (owner !== currentProjectOwner() || getLocalProject(id, owner)) return;
    await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    // Local delete already happened; the next sync can reconcile.
  } finally {
    deleting.delete(key);
  }
}

export async function importLocalProjects(owner = currentProjectOwner()): Promise<{ imported: number; failed: boolean }> {
  const unsynced = listLocalProjects(owner).filter((project) => !project.synced);
  if (!syncEnabled || !owner || unsynced.length === 0) return { imported: 0, failed: false };
  let imported = 0;
  const batchSize = 25; // /api/projects caps each POST, not a person's collection.
  // Don't send a stale snapshot or bring back a deleted draft if another tab
  // changes a build while this session is waiting on an earlier batch.
  const pending = (projects: Project[]) => {
    const current = new Map(listLocalProjects(owner).map(p => [p.id, p]));
    return projects.filter(project => {
      const row = current.get(project.id);
      return row && !row.synced && sameEdits(project, row);
    });
  };
  try {
    for (let start = 0; start < unsynced.length; start += batchSize) {
      if (owner !== currentProjectOwner()) break;
      const batch = pending(unsynced.slice(start, start + batchSize));
      if (!batch.length) continue;
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(batch),
      });
      if (!response.ok) break;
      const data = (await response.json()) as { projects?: Project[] };
      const received = (data.projects ?? []).map(candidate => ProjectSchema.parse({ ...candidate, synced: true }));
      const confirmed = pending(batch).flatMap(sent => received.find(row => sameEdits(row, sent)) ?? []);
      saveLocalProjects(confirmed, owner);
      imported += confirmed.length;
    }
    return { imported, failed: imported !== unsynced.length };
  } catch {
    return { imported, failed: true };
  }
}
