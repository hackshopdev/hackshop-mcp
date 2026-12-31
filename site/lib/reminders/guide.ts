import { benchProjects } from "../bench-projects";
import { buildPlanForProject } from "../build-plan-data";
import { japaneseBench } from "../japanese/BenchJapanese";
import type { Project } from "../projects/types";
import { guideSource } from "./request";

/** Resolve only catalog-backed tasks. Never use a project's raw source as a URL. */
export function reminderGuide(deviceId: string, source: string | null, locale: "en" | "ja") {
  const approved = guideSource(deviceId, source);
  const plan = buildPlanForProject(deviceId, approved, locale);
  if (!plan) return null;
  const bench = benchProjects.find(item => item.slug === approved && item.device === deviceId);
  const jaBench = locale === "ja" && bench ? japaneseBench(bench) : null;
  const path = new URL(plan.urls.build_page).pathname;
  return {
    plan,
    source: approved,
    name: plan.useCase?.title ?? jaBench?.title ?? plan.name,
    jaBench,
    href: plan.useCase?.path ?? (locale === "ja" ? "/ja" : "") + path,
  };
}

/** Old emails only named a board. An explicit but invalid task must never
 * silently turn into different firmware instructions for that board. */
export function reminderFromSearch(search: string, locale: "en" | "ja") {
  const params = new URLSearchParams(search);
  const id = params.get("board");
  if (!id || params.getAll("board").length !== 1 || params.getAll("guide").length > 1) return null;
  const source = params.get("guide");
  const guide = reminderGuide(id, source, locale);
  if (!guide || (source !== null && !guide.source)) return null;
  return { id, name: guide.name, href: guide.href, source: guide.source ?? "reminder_email" };
}

/** Only attribute a return to a valid link for the saved build. Older links
 * carry a board alone, so they cannot be checked against the task. */
export function openedFromReminder(
  project: Pick<Project, "device_ids" | "source">,
  locale: "en" | "ja",
  search = window.location.search,
): boolean {
  if (!search) return false;
  const guide = reminderFromSearch(search, locale);
  return !!guide && guide.id === project.device_ids[0]
    && (guide.source === "reminder_email" || guide.source === project.source);
}
