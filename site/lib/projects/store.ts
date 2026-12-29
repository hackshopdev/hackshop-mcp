import { syncEnabled } from "../auth-config";
import { ProjectSchema, type Project } from "./types";
import {
  getLocalProject,
  listLocalProjects,
  removeLocalProject,
  saveLocalProject,
  saveLocalProjects,
} from "./local";

export interface SaveResult {
  project: Project;
  synced: boolean;
  persisted: boolean;
  error?: string;
}

export async function listProjects(): Promise<Project[]> {
  const local = listLocalProjects();
  if (!syncEnabled) return local;

  try {
    const response = await fetch("/api/projects");
    if (!response.ok) return local;
    const data = (await response.json()) as { projects?: Project[] };
    const remote = (data.projects ?? []).map((project) => ({ ...project, synced: true }));
    return saveLocalProjects(remote);
  } catch {
    return local;
  }
}

export async function getProject(id: string): Promise<Project | null> {
  const local = getLocalProject(id);
  if (local || !syncEnabled) return local;

  try {
    const response = await fetch(`/api/projects/${encodeURIComponent(id)}`);
    if (!response.ok) return null;
    const data = (await response.json()) as { project?: Project };
    if (!data.project) return null;
    const project = { ...data.project, synced: true };
    saveLocalProject(project);
    return project;
  } catch {
    return null;
  }
}

/** The storage layer tolerates private browsing and full disks. Verify the actual saved revision. */
export function saveInBrowser(project: Project): SaveResult {
  const parsed = ProjectSchema.safeParse({ ...project, updated_at: new Date().toISOString(), synced: false });
  if (!parsed.success) return { project, synced: false, persisted: false, error: "invalid" };
  const written = saveLocalProject(parsed.data);
  const persisted = JSON.stringify(getLocalProject(project.id)) === JSON.stringify(written);
  return { project: written, synced: false, persisted };
}

// API timestamps and the order of JSON object keys can change on a round trip.
// All editable fields must still agree before a save counts as synced.
function sameEdits(a: Project, b: Project) {
  const fields = (value: Project) => JSON.stringify([
    value.id, value.title, value.idea, value.status, value.device_ids, value.platform_id,
    Object.entries(value.checklist).sort(), Object.entries(value.parts).sort(), value.notes, value.source,
  ]);
  return fields(a) === fields(b);
}

export async function saveProject(project: Project): Promise<SaveResult> {
  const local = saveInBrowser(project);
  const localProject = local.project;
  if (!syncEnabled || local.error === "invalid") return local;

  try {
    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(localProject),
    });
    if (!response.ok) return { ...local, error: "sync_failed" };
    const data = (await response.json()) as { projects?: Project[] };
    const parsed = ProjectSchema.safeParse(data.projects?.[0]);
    if (!parsed.success || !sameEdits(parsed.data, localProject)) return { ...local, error: "unconfirmed" };
    const saved = { ...parsed.data, synced: true };
    // A response for an earlier edit must not replace a newer local revision.
    const current = getLocalProject(project.id);
    if (current?.updated_at === localProject.updated_at && sameEdits(current, localProject)) saveLocalProject(saved);
    return { project: saved, synced: true, persisted: true };
  } catch {
    return { ...local, error: "sync_failed" };
  }
}

export async function removeProject(id: string): Promise<void> {
  removeLocalProject(id);
  if (!syncEnabled) return;
  try {
    await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    // Local delete already happened; the next sync can reconcile.
  }
}

export async function importLocalProjects(): Promise<{ imported: number; failed: boolean }> {
  const unsynced = listLocalProjects().filter((project) => !project.synced);
  if (!syncEnabled || unsynced.length === 0) return { imported: 0, failed: false };

  try {
    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(unsynced),
    });
    if (!response.ok) return { imported: 0, failed: true };
    const data = (await response.json()) as { projects?: Project[] };
    const imported = (data.projects ?? []).map((project) => ({ ...project, synced: true }));
    saveLocalProjects(imported);
    return { imported: imported.length, failed: false };
  } catch {
    return { imported: 0, failed: true };
  }
}
