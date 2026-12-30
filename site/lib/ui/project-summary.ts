import type { BuildPlan } from "../build-plan/types";
import type { Project } from "../projects/types";
import { projectStatusLabel } from "./labels";

// What a My builds card shows for one saved build: status in plain words,
// step progress, parts in hand and where to pick up.

export interface SummaryProject {
  id: string;
  status: string;
  checklist: Record<string, boolean>;
  parts: Record<string, string>;
  updated_at: string;
  device_ids: string[];
}

export interface SummaryStep {
  id: string;
  title: string;
}

export interface ProjectSummary {
  statusLabel: string;
  done: boolean;
  stepsDone: number;
  stepsTotal: number;
  progress: number; // 0..1
  partsLine: string | null;
  nextStep: { number: number; title: string } | null;
  continueHref: string;
  finishedLabel: string | null;
}

export function summarizeProject(
  project: SummaryProject,
  steps: SummaryStep[],
  formatDate: (iso: string) => string = shortDate,
): ProjectSummary {
  const stepIds = steps.length > 0 ? steps.map((step) => step.id) : Object.keys(project.checklist);
  const stepsTotal = stepIds.length;
  const stepsDone = stepIds.filter((id) => project.checklist[id] === true).length;
  const partStates = Object.values(project.parts);
  const inHand = partStates.filter((state) => state === "have").length;
  const partsLine =
    partStates.length > 0 ? `${inHand} of ${partStates.length} part${partStates.length === 1 ? "" : "s"} in hand` : null;
  const nextIndex = steps.findIndex((step) => project.checklist[step.id] !== true);
  const done = project.status === "done";
  const nextStep = !done && nextIndex >= 0
    ? { number: nextIndex + 1, title: steps[nextIndex]?.title ?? "" }
    : null;
  return {
    statusLabel: projectStatusLabel(project.status),
    done,
    stepsDone,
    stepsTotal,
    progress: stepsTotal > 0 ? stepsDone / stepsTotal : 0,
    partsLine,
    nextStep,
    continueHref: nextStep ? `/projects/${project.id}#step-${nextStep.number}` : `/projects/${project.id}`,
    finishedLabel: done ? `Finished ${formatDate(project.updated_at)}` : null,
  };
}

function shortDate(iso: string): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(time),
  );
}

/** A client navigation can repeat the same fragment after revisiting a project.
 * Only collapse identical, supported anchors. Leave other links alone. */
export function buildAnchor(hash: string): string | null {
  if (!hash.startsWith("#")) return null;
  const [id, ...rest] = hash.slice(1).split("#");
  return /^(?:step-[a-z0-9-]+|parts|build-status)$/.test(id) && rest.every(value => value === id) ? id : null;
}

/** Offer only an unfinished local copy of the same project. Never infer a match
 * between different uses of the same board or surface a cached account copy. */
export function matchingBuild(
  projects: readonly Project[],
  { plan, source, idea }: { plan: BuildPlan; source: string; idea?: string },
) {
  if (!source || (idea?.length ?? 0) > 2000) return null;
  const origin = (value: string) => value.slice(0, 40).replace(/^start_(top|end):/, "guide:");
  const project = projects
    .filter(row => !row.synced && row.status !== "done" &&
      row.device_ids.length === 1 && row.device_ids[0] === plan.device_id &&
      row.platform_id === plan.platform_id && row.idea === (idea ?? "") &&
      origin(row.source ?? "") === origin(source))
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
  if (!project) return null;
  const { continueHref, nextStep } = summarizeProject(project, plan.steps);
  return { href: nextStep ? continueHref : continueHref + "#build-status", step: nextStep?.number ?? null };
}

/** Let the router commit the URL and replace the short loading view first.
 * A background WebKit document can suspend animation frames indefinitely. */
export function restoreBuildAnchor() {
  const task = setTimeout(() => {
    const id = buildAnchor(window.location.hash);
    const target = id && document.getElementById(id);
    if (!target) return;
    if (window.location.hash !== "#" + id) {
      try {
        window.history.replaceState(window.history.state, "", "#" + id);
      } catch {
        // History can be restricted in embedded browsers. Still show the task.
      }
    }
    // Respect anyone who already started editing while the plan loaded.
    if (document.activeElement && document.activeElement !== document.body) return;
    target.scrollIntoView({ block: "start", behavior: "instant" });
    const control = id === "build-status" ? target : target.querySelector<HTMLInputElement>("input[data-build-task]");
    control?.focus({ preventScroll: true });
  }, 0);
  return () => clearTimeout(task);
}
