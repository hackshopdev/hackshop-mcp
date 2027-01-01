import { ProjectSchema, type Project } from "./types";
import { cleanAnswers, type IntakeAnswers } from "../ui/intake";

const KEY = "hackshop.projects.v1";
export const PROJECTS_CHANGED_EVENT = "hackshop:projects-changed";

/** Capture the session at the start of an operation, before any network waits. */
export function currentProjectOwner(): string | null {
  if (typeof window === "undefined") return null;
  const clerk = (window as unknown as { Clerk?: { user?: { id?: string } | null } }).Clerk;
  return clerk?.user?.id || null;
}

// The account fetch also updates this cache. Its listeners must read the
// resulting browser copy instead of starting another account fetch.
interface LocalSelection { accountOnly?: boolean }

export function watchLocalProjects(onChange: (projects: Project[]) => void, owner = currentProjectOwner(), selection?: LocalSelection) {
  const refresh = () => onChange(listLocalProjects(owner, selection));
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

function readRows(storage: Storage): unknown[] {
  const rows: unknown = JSON.parse(storage.getItem(KEY) ?? "[]");
  if (!Array.isArray(rows)) throw new Error("Invalid project storage");
  return rows;
}

// Account IDs belong only to the browser cache. Always return the stripped
// ProjectSchema value. Old synced rows have no provable owner, so leave them
// untouched until an authenticated read supplies a fresh copy. Anonymous
// drafts stay accessible for explicit import after sign-in.
function visibleProject(row: unknown, owner: string | null, includeHidden = false): Project | null {
  const result = ProjectSchema.safeParse(row);
  if (!result.success) return null;
  const { accountId: account, missingRevision } = row as { accountId?: string; missingRevision?: string };
  if (account === undefined ? result.data.synced : !owner || account !== owner) return null;
  if (!includeHidden && result.data.synced && missingRevision === result.data.updated_at) return null;
  return result.data;
}

// Like accountId, the filters belong to the local row alone. ProjectSchema
// strips them before sync and export. No extra key outlives the project.
export type DraftOptions = { answers: IntakeAnswers; generated: boolean };

function draftOptions(row: unknown): DraftOptions {
  const raw = (row as { draftOptions?: DraftOptions })?.draftOptions;
  const answers = cleanAnswers(raw?.answers ?? {});
  return { answers, generated: !!Object.keys(answers).length && raw?.generated === true };
}

export function readDraftOptions(id: string, owner = currentProjectOwner()): DraftOptions {
  const storage = localStorageOrNull();
  if (storage) {
    try {
      for (const row of readRows(storage)) {
        const project = visibleProject(row, owner);
        if (project?.id === id && !project.device_ids.length) return draftOptions(row);
      }
    } catch { /* Leave an unreadable cache untouched. */ }
  }
  return { answers: {}, generated: false };
}

export function saveDraftOptions(id: string, next: DraftOptions, owner = currentProjectOwner()) {
  const storage = localStorageOrNull();
  if (!storage) return false;
  try {
    const rows = readRows(storage);
    const index = rows.findIndex(row => {
      const project = visibleProject(row, owner);
      return project?.id === id && !project.device_ids.length;
    });
    if (index < 0) return false;
    const row = rows[index] as Record<string, unknown>;
    const clean = draftOptions({ draftOptions: next });
    if (Object.keys(clean.answers).length) row.draftOptions = clean;
    else delete row.draftOptions;
    const value = JSON.stringify(rows);
    if (storage.getItem(KEY) !== value) storage.setItem(KEY, value);
    return storage.getItem(KEY) === value;
  } catch {
    return false;
  }
}

export function listLocalProjects(owner = currentProjectOwner(), selection?: LocalSelection): Project[] {
  const storage = localStorageOrNull();
  if (!storage) return [];
  try {
    return readRows(storage).flatMap(row => {
      // Browser drafts remain available for explicit import, but only an account's
      // own local records are eligible for automatic suggestions while signed in.
      if (selection?.accountOnly && (!owner || (row as {accountId?: string} | null)?.accountId !== owner)) return [];
      return visibleProject(row, owner) ?? [];
    }).sort(compareUpdatedDesc);
  } catch {
    return [];
  }
}

export function getLocalProject(id: string, owner = currentProjectOwner()): Project | null {
  return listLocalProjects(owner).find((project) => project.id === id) ?? null;
}

export function saveLocalProject(project: Project, owner = currentProjectOwner()): Project {
  const next = { ...project, updated_at: project.updated_at || new Date().toISOString() };
  writeProjects([next], owner);
  return next;
}

// API timestamps and the order of JSON object keys can change on a round trip.
// All editable fields must still agree before a save counts as synced.
export function sameEdits(a: Project, b: Project) {
  const fields = (value: Project) => JSON.stringify([
    value.id, value.title, value.idea, value.status, value.device_ids, value.platform_id,
    Object.entries(value.checklist).sort(), Object.entries(value.parts).sort(), value.notes, value.source,
  ]);
  return fields(a) === fields(b);
}

export function sameRevision(a: Project | null, b: Project | null): boolean {
  return a === b || Boolean(a && b && a.synced === b.synced && a.updated_at === b.updated_at && sameEdits(a, b));
}

/** Keep the original bytes available for recovery. Only an authenticated
 * absence for a still-unchanged synced copy can hide it from the editor. */
export function hideMissingProjects(missing: Project[], owner: string) {
  if (!missing.length || owner !== currentProjectOwner()) return;
  const current = new Map(listLocalProjects(owner).map(p => [p.id, p]));
  const hidden = missing
    .filter(p => p.synced && sameRevision(p, current.get(p.id) ?? null))
    .map(p => ({ ...p, missingRevision: p.updated_at }));
  if (hidden.length) writeProjects(hidden, owner);
}

/** Reconcile server reads without dropping drafts or undoing edits made during a fetch. */
export function saveLocalProjects(projects: Project[], owner = currentProjectOwner()): Project[] {
  const byId = new Map(listLocalProjects(owner).map(project => [project.id, project]));
  const updates: Project[] = [];
  for (const project of projects) {
    const previous = byId.get(project.id);
    if (previous && !previous.synced && !sameEdits(previous, project)) continue;
    if (previous?.synced && Date.parse(previous.updated_at) > Date.parse(project.updated_at)) continue;
    if (previous && JSON.stringify(previous) === JSON.stringify(project)) continue;
    byId.set(project.id, project);
    updates.push(project);
  }
  if (updates.length) writeProjects(updates, owner);
  return [...byId.values()].sort(compareUpdatedDesc);
}

export function removeLocalProject(id: string, owner = currentProjectOwner()): void {
  writeProjects([], owner, [id]);
}

export function clearLocalProjects(owner = currentProjectOwner()): void {
  writeProjects([], owner, listLocalProjects(owner).map(p => p.id));
}

// Only replace the affected records. A browser-only draft may be the sole
// copy. The API's batch size is never a reason to evict it from local storage.
function writeProjects(projects: Project[], owner: string | null, remove: string[] = []): void {
  const storage = localStorageOrNull();
  if (!storage) return;
  try {
    const changed = new Set([...remove, ...projects.map(p => p.id)]);
    const filters = new Map<string, DraftOptions>();
    const untouched = readRows(storage).filter(row => {
      const visible = visibleProject(row, owner, true);
      if (!visible || !changed.has(visible.id)) return true;
      if (!visible.device_ids.length) {
        const options = draftOptions(row);
        if (Object.keys(options.answers).length) filters.set(visible.id, options);
      }
      return false;
    });
    const rows = projects.map(project => ({
      ...project,
      ...(owner ? { accountId: owner } : {}),
      ...(!project.device_ids.length && filters.has(project.id) ? { draftOptions: filters.get(project.id) } : {}),
    }));
    const value = JSON.stringify([...untouched, ...rows]);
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
