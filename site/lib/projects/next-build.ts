import type { Locale } from "../ui/nav";
import { summarizeProject } from "../ui/project-summary";
import type { Project } from "./types";

type Titles = Record<Locale, string>;
export interface PublicSteps {
  device: string;
  source: string | null;
  name: Titles;
  steps: (Titles & { id: string })[];
}

/** Home only needs a public checklist name, never a person's idea, title or notes.
 * IDs stay inside the click handler. Fall back to My builds for unknown projects.
 */
export function nextBuild(projects: readonly Project[], guides: readonly PublicSteps[], locale: Locale) {
  const newest = [...projects].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  for (const project of newest) {
    if (project.status === "done" || project.device_ids.length !== 1) continue;
    const [device] = project.device_ids;
    const guide = guides.find(g => g.device === device && g.source === project.source) ??
      guides.find(g => g.device === device && g.source === null);
    if (!guide || !guide.steps.length) continue;
    // A renamed or unsupported checklist should never route into a different plan.
    if (!guide.steps.some(step => Object.hasOwn(project.checklist, step.id))) continue;
    const steps = guide.steps.map(step => ({ id: step.id, title: step[locale] }));
    const summary = summarizeProject(project, steps);
    if (!summary.nextStep) continue;
    return {
      name: guide.name[locale], task: summary.nextStep.title, step: summary.nextStep.number,
      checked: summary.stepsDone, total: summary.stepsTotal,
      href: (locale === "ja" ? "/ja" : "") + summary.continueHref,
    };
  }
  return null;
}
