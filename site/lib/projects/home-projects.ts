import { currentProjectOwner, listLocalProjects, watchLocalProjects } from "./local";
import type { Project } from "./types";

/** Only signed-in reads may supply a project missing from browser storage.
 * Reading the list reconciles the cache before returning. A storage event
 * during that read takes precedence, including a deletion from another tab. */
export function observeHomeProjects(
  owner: string | null,
  load: (userId: string) => Promise<Project[]>,
  publish: (projects: Project[]) => void,
) {
  const selection = { accountOnly: !!owner };
  const local = () => listLocalProjects(owner, selection);
  let generation = 0;
  const notify = (projects: Project[]) => {
    ++generation;
    publish(currentProjectOwner() === owner ? projects : []);
  };
  const refresh = () => {
    notify(local());
    if (!owner || owner !== currentProjectOwner()) return;
    const request = generation;
    void load(owner).then(projects => {
      if (request !== generation || owner !== currentProjectOwner()) return;
      // A remote save can succeed while localStorage is unavailable. Synced
      // rows are authenticated. Unsent changes must belong to this account.
      const owned = new Set(local().map(p => p.id));
      notify(projects.filter(p => p.synced || owned.has(p.id)));
    }).catch(() => { /* A failed account read leaves the eligible local rows visible. */ });
  };
  const onShow = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
  const unwatch = watchLocalProjects(notify, owner, selection);
  window.addEventListener("pageshow", onShow);
  refresh();
  return () => {
    ++generation;
    window.removeEventListener("pageshow", onShow);
    unwatch();
  };
}
