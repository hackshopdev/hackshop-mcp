import type { ProjectBuildPlan } from "../uses/build";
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
  title_ja?: string;
}

export interface ProjectSummary {
  statusLabel: string;
  done: boolean;
  stepsDone: number;
  stepsTotal: number;
  progress: number; // 0..1
  partsLine: string | null;
  nextStep: { number: number; title: string } | null;
  reviewStatus: boolean;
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
  const reviewStatus = !done && steps.length > 0 && !nextStep;
  const anchor = nextStep ? `#step-${nextStep.number}` : reviewStatus ? "#build-status" : "";
  return {
    statusLabel: projectStatusLabel(project.status),
    done,
    stepsDone,
    stepsTotal,
    progress: stepsTotal > 0 ? stepsDone / stepsTotal : 0,
    partsLine,
    nextStep,
    reviewStatus,
    continueHref: `/projects/${project.id}${anchor}`,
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

const hardwareSurfaces = new Set([
  "device_page", "build_page", "ja_build", "board_page", "board_page_ja", "model_page", "muse_table", "muse_card",
  "start_top:m5stack-stackchan-muse-body", "start_end:stackchan-muse",
]);

/** Offer only an unfinished local copy of the same project. Never infer a match
 * between different uses of the same board or surface a cached account copy. */
export function matchingBuild(
  projects: readonly Project[],
  { plan, source, idea, templateTranslation }: {
    plan: ProjectBuildPlan;
    source: string;
    idea?: string;
    templateTranslation?: string;
  },
) {
  if (!source || (idea?.length ?? 0) > 2000) return null;
  const origin = (value: string) => value === "muse_template"
    ? "template"
    : value.slice(0, 40).replace(/^start_(top|end):/, "guide:");
  const template = origin(source) === "template" && !!idea;
  // A repeat start can happen in another language or from an older draft
  // with no seeded idea. Never treat a person's own text as a default.
  const matchesIdea = (value: string) => value === (idea ?? "") ||
    (template && !!templateTranslation && value === templateTranslation) ||
    (!idea && plan.useCase?.source === source && plan.useCase.defaultGoals.includes(value));
  const project = projects
    .filter(row => !row.synced && row.status !== "done" &&
      row.device_ids.length === 1 && row.device_ids[0] === plan.device_id &&
      row.platform_id === plan.platform_id && matchesIdea(row.idea) &&
      (origin(row.source ?? "") === origin(source) ||
        // Hardware pages in either language offer the same plain plan.
        // A use case, workshop, custom idea or guide keeps its own identity.
        (!idea && !row.idea && hardwareSurfaces.has(source) && hardwareSurfaces.has(row.source ?? ""))))
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
  if (!project) return null;
  const { continueHref, nextStep } = summarizeProject(project, plan.steps);
  return { href: continueHref, step: nextStep?.number ?? null };
}

// A coarse edit age helps distinguish a newly saved draft from an older one.
// It cannot tell us whether a new visit started. Never send a project key or time.
export function buildOpenProperties(
  project: Pick<Project, "updated_at" | "synced">,
  locale: "en" | "ja",
  now = Date.now(),
) {
  const hours = (now - Date.parse(project.updated_at)) / 3_600_000;
  const edit_age_band = !Number.isFinite(hours) || hours < 0 ? "unknown"
    : hours < 0.5 ? "under_30m"
    : hours < 24 ? "30m_to_1d"
    : hours < 24 * 7 ? "1d_to_7d"
    : hours < 24 * 28 ? "7d_to_28d"
    : "28d_plus";
  return { locale, synced: project.synced, edit_age_band };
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
