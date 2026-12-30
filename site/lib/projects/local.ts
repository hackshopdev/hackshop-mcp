import { ProjectSchema, type Project } from "./types";

const KEY = "hackshop.projects.v1";
const MAX_PROJECTS = 25;
export const PROJECTS_CHANGED_EVENT = "hackshop:projects-changed";

// The account fetch also updates this cache. Its listeners must read the
// resulting browser copy instead of starting another account fetch.
export function watchLocalProjects(onChange: (projects: Project[]) => void) {
  const refresh = () => onChange(listLocalProjects());
  const otherTab = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) refresh();
  };
  window.addEventListener(PROJECTS_CHANGED_EVENT, refresh);
  window.addEventListener("storage", otherTab);
  return () => {
    window.removeEventListener(PROJECTS_CHANGED_EVENT, refresh);
    window.removeEventListener("storage", otherTab);
  };
}

export function listLocalProjects(): Project[] {
  const storage = localStorageOrNull();
  if (!storage) return [];

  try {
    const raw = storage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .flatMap((item) => {
        const result = ProjectSchema.safeParse(item);
        return result.success ? [result.data] : [];
      })
      .sort(compareUpdatedDesc)
      .slice(0, MAX_PROJECTS);
  } catch {
    return [];
  }
}

export function getLocalProject(id: string): Project | null {
  return listLocalProjects().find((project) => project.id === id) ?? null;
}

export function saveLocalProject(project: Project): Project {
  const now = project.updated_at || new Date().toISOString();
  const next = { ...project, updated_at: now };
  const projects = [
    next,
    ...listLocalProjects().filter((candidate) => candidate.id !== project.id),
  ]
    .sort(compareUpdatedDesc)
    .slice(0, MAX_PROJECTS);
  writeProjects(projects);
  return next;
}

export function saveLocalProjects(projects: Project[]): Project[] {
  const byId = new Map<string, Project>();
  for (const project of [...listLocalProjects(), ...projects]) {
    const previous = byId.get(project.id);
    if (previous && !previous.synced && Date.parse(previous.updated_at) > Date.parse(project.updated_at)) continue;
    byId.set(project.id, project);
  }
  const next = [...byId.values()].sort(compareUpdatedDesc).slice(0, MAX_PROJECTS);
  writeProjects(next);
  return next;
}

export function removeLocalProject(id: string): void {
  writeProjects(listLocalProjects().filter((project) => project.id !== id));
}

export function clearLocalProjects(): void {
  const storage = localStorageOrNull();
  if (!storage) return;
  try {
    storage.removeItem(KEY);
  } catch {
    // Storage may be disabled.
  }
  notifyChanged();
}

function writeProjects(projects: Project[]): void {
  const storage = localStorageOrNull();
  if (!storage) return;
  try {
    const value = JSON.stringify(projects.slice(0, MAX_PROJECTS));
    if ((storage.getItem(KEY) ?? "[]") === value) return;
    storage.setItem(KEY, value);
    if (storage.getItem(KEY) !== value) return;
  } catch {
    // Do not announce a revision that was never stored.
    return;
  }
  notifyChanged();
}

function localStorageOrNull(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function notifyChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
  } catch {
    // Older browsers without Event constructor can still use storage events.
  }
}

function compareUpdatedDesc(a: Project, b: Project): number {
  return Date.parse(b.updated_at) - Date.parse(a.updated_at);
}
