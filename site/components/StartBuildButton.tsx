"use client";

import { usePathname, useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { useState } from "react";
import { track } from "@/lib/analytics";

export function StartBuildButton({
  deviceId,
  idea,
  projectName,
  source,
  className,
  style,
  label = "Start this build",
  accessibleLabel,
  locale = "en",
  busyLabel = "Starting…",
}: {
  deviceId: string;
  idea?: string;
  projectName?: string;
  source: string;
  className?: string;
  style?: CSSProperties;
  label?: string;
  /** Fuller name for screen readers when several short buttons sit together. */
  accessibleLabel?: string;
  locale?: "en" | "ja";
  busyLabel?: string;
}) {
  const router = useRouter();
  const onJapanesePage = /^\/ja(?:\/|$)/.test(usePathname() ?? "");
  const japanese = locale === "ja" || onJapanesePage;
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className={className}
      style={style}
      disabled={busy}
      aria-label={busy ? undefined : accessibleLabel}
      onClick={async () => {
        setBusy(true);
        try {
          // Loaded on click so pages with this button don't ship the catalog up front.
          const [{ buildPlanForProject }, { createProjectFromPlan }, { saveProjectFor, isSignedInNow }] =
            await Promise.all([
              import("@/lib/build-plan-data"),
              import("@/lib/projects/build"),
              import("@/lib/ui/project-sync"),
            ]);
          const plan = buildPlanForProject(deviceId, source);
          if (!plan) {
            setBusy(false);
            return;
          }
          track("build_started", { device_id: deviceId, cta_surface: source });
          const project = createProjectFromPlan({ plan, idea, source });
          if (japanese) project.title = `製作：${projectName ?? plan.name}`.slice(0, 120);
          const result = await saveProjectFor(project, isSignedInNow());
          track("project_saved", { synced: result.synced, device_id: deviceId, cta_surface: source });
          router.push(`${japanese ? "/ja" : ""}/projects/${result.project.id}`);
        } catch {
          setBusy(false);
          router.push(`${japanese ? "/ja" : ""}/build/${deviceId}`);
        }
      }}
    >
      {busy ? busyLabel : label}
    </button>
  );
}
