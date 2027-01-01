"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { currentProjectOwner } from "../projects/local";
import type { Project } from "../projects/types";
import { saveProjectFor, useSyncAuth } from "./project-sync";

/** Keep the click, any browser-only resume offer and the save in one session.
 * The Clerk client can change before React sees it. The mounted scope also
 * catches signing out and back in to the same account during an import. */
export function useProjectSave<T>() {
  const { ready, signedIn, owner } = useSyncAuth();
  const scope = useMemo(() => ({ ready, signedIn, owner }), [ready, signedIn, owner]);
  const mounted = useRef<typeof scope | null>(null);
  useLayoutEffect(() => {
    mounted.current = scope;
    return () => { mounted.current = null; };
  }, [scope]);

  type Status = "idle" | "saving" | T;
  const [state, setState] = useState<{ scope: typeof scope; status: Status } | null>(null);
  const status = state?.scope === scope ? state.status : "idle";
  function setStatus(status: Status) {
    if (mounted.current === scope) setState({ scope, status });
  }
  function current() {
    if (!ready || mounted.current !== scope) return false;
    if (currentProjectOwner() === owner) return true;
    // A transient session change might never reach the React provider.
    // Cancel the old dialog or spinner even if no rerender follows.
    setStatus("idle");
    return false;
  }
  async function save(project: Project) {
    if (!current()) return null;
    const result = await saveProjectFor(project, signedIn, owner);
    if (!current()) return null;
    if (result.error === "superseded") {
      setStatus("idle");
      return null;
    }
    return result;
  }
  return { ready, signedIn, status, setStatus, current, save };
}
