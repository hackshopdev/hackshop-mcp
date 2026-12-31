"use client";

import { track } from "@/lib/analytics";
import type { BenchProject } from "@/lib/bench-projects";

/** Public briefs keep absolute URLs. A saved project downloads the local file
 * directly, even on a preview host, without leaving the checklist. */
export function SavedBenchLink({ project, index, locale, className }: {
  project: BenchProject;
  index: number;
  locale: "en" | "ja";
  className?: string;
}) {
  const link = project.steps[index]?.link;
  if (!link) return null;
  if (link.url === project.download && link.url.startsWith("/bench/")) {
    return <a className={className} href={link.url} download
      onClick={() => track("project_download_clicked", {
        project: project.key, locale, device_id: project.device, cta_surface: "project_checklist",
      })}>{link.label}{locale === "ja" ? " をダウンロード" : ""} ↓</a>;
  }
  return <a className={className} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>;
}
