import { useUser } from "@/components/auth/ClientAuth";
import { clerkEnabled } from "../auth-config";
import {
  currentProjectOwner,
  getLocalProject,
  listLocalProjects,
  removeLocalProject,
} from "../projects/local";
import * as remote from "../projects/store";
import type { Project } from "../projects/types";
import { stopReminderFor } from "../reminders/client";

// Saved builds sync to /api/projects only for signed-in people. Signed out
// (or before Clerk has loaded) everything stays in this browser, so the page
// never fires a request that can only come back 401.

export interface SyncAuth {
  /** Auth state is known (always true when sign-in is off). */
  ready: boolean;
  signedIn: boolean;
  owner: string | null;
}

function useClerkSyncAuth(): SyncAuth {
  const { isLoaded, userId } = useUser();
  return { ready: isLoaded, signedIn: Boolean(userId), owner: userId };
}

function useLocalOnlyAuth(): SyncAuth {
  return { ready: true, signedIn: false, owner: null };
}

// clerkEnabled is fixed at build time, so the hook order never changes.
export const useSyncAuth: () => SyncAuth = clerkEnabled ? useClerkSyncAuth : useLocalOnlyAuth;

export async function listProjectsFor(signedIn: boolean, owner = currentProjectOwner()): Promise<Project[]> {
  return signedIn ? remote.listProjects(owner) : listLocalProjects(null);
}

export async function getProjectFor(id: string, signedIn: boolean, owner = currentProjectOwner()): Promise<Project | null> {
  return signedIn ? remote.getProject(id, owner) : getLocalProject(id, null);
}

export async function saveProjectFor(project: Project, signedIn: boolean, owner = currentProjectOwner()): Promise<remote.SaveResult> {
  if (signedIn) return remote.saveProject(project, owner);
  return remote.saveInBrowser(project, null);
}

export async function removeProjectFor(id: string, signedIn: boolean, owner = currentProjectOwner()): Promise<void> {
  if (signedIn && (!owner || owner !== currentProjectOwner())) return;
  stopReminderFor(id);
  if (signedIn) return remote.removeProject(id, owner);
  removeLocalProject(id, null);
}

/**
 * For one-off saves outside React (Start this build, Save idea): asks the
 * loaded Clerk client whether someone is signed in.
 */
export function isSignedInNow(): boolean {
  return clerkEnabled && Boolean(currentProjectOwner());
}
