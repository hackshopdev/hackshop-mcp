import type { BuildPlan } from "../build-plan/types";
import { sellerCapacity, sellerSelection } from "../build-plan/buy-links";
import type { ProjectBuildPlan } from "../uses/build";
import type { Project } from "./types";

export function createProjectFromPlan(input: {
  plan: ProjectBuildPlan;
  idea?: string;
  source?: string | null;
}): Project {
  const now = new Date().toISOString();
  const task = input.plan.useCase;
  return {
    id: newProjectId(),
    title: (task?.title ?? `Build: ${input.plan.name}`).slice(0, 120),
    idea: (input.idea ?? task?.goal ?? "").slice(0, 2000),
    device_ids: [input.plan.device_id],
    platform_id: input.plan.platform_id,
    status: "draft",
    checklist: Object.fromEntries(input.plan.steps.map((step) => [step.id, false])),
    parts: Object.fromEntries(input.plan.parts.map((part) => [part.id, "need"])),
    notes: "",
    source: task?.source ?? (input.source ? input.source.slice(0, 40) : null),
    created_at: now,
    updated_at: now,
    synced: false,
  };
}

export function shoppingListText(plan: BuildPlan, partFilter?: Set<string>): string {
  return plan.parts
    .filter((part) => !partFilter || partFilter.has(part.id))
    .map((part) => {
      const url = part.buy_url ?? part.search_url ?? plan.urls.build_page;
      const line = `- ${part.qty} × ${part.name}${part.required ? "" : " (optional)"} — `;
      if (part.kind !== "board") return line + url;
      const capacity = sellerCapacity(plan.device_id);
      if (capacity) return line + capacity.primary + " " + url + "\n  " + capacity.alternate + " " + capacity.url;
      const hint = sellerSelection(plan.device_id, "en");
      return line + url + (hint ? "\n  " + hint : "");
    })
    .join("\n");
}

export function buildChatHandoffUrl(target: "claude" | "chatgpt", plan: ProjectBuildPlan): string {
  const prompt =
    (plan.useCase ? plan.useCase.brief + "\n" : "") +
    "Help me build this hardware project. Follow this build brief step by step " +
    `and ask me before any purchase or flash: ${plan.urls.build_md}`;
  const base = target === "claude" ? "https://claude.ai/new?q=" : "https://chatgpt.com/?q=";
  return `${base}${encodeURIComponent(prompt)}`;
}

export function appendProjectNotesToBrief(
  plan: BuildPlan,
  input: { idea?: string; notes?: string },
): string {
  const idea = input.idea?.trim();
  const notes = input.notes?.trim();
  if (!idea && !notes) return plan.agent_brief_md;

  const lines = [plan.agent_brief_md, "", "## Project notes"];
  if (idea) lines.push("", "### Idea", idea);
  if (notes) lines.push("", "### Notes", notes);
  return lines.join("\n");
}

export function stillNeededPartIds(project: Project): Set<string> {
  return new Set(
    Object.entries(project.parts)
      .filter(([, status]) => status === "need")
      .map(([partId]) => partId),
  );
}

function newProjectId(): string {
  if (globalThis.crypto && "randomUUID" in globalThis.crypto) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    const nibble = char === "x" ? value : (value & 0x3) | 0x8;
    return nibble.toString(16);
  });
}

// An idea saved before a board is chosen. The project page lets the person
// pick a board later ("Use this board"), which seeds parts and checklist.
export function createIdeaProject(input: { idea: string; source?: string | null }): Project {
  const now = new Date().toISOString();
  const idea = input.idea.trim().slice(0, 2000);
  const title = idea.length > 60 ? `${idea.slice(0, 57).trimEnd()}…` : idea || "New idea";
  return {
    id: newProjectId(),
    title: title.slice(0, 120),
    idea,
    device_ids: [],
    platform_id: null,
    status: "draft",
    checklist: {},
    parts: {},
    notes: "",
    source: (input.source ?? "idea").slice(0, 40),
    created_at: now,
    updated_at: now,
    synced: false,
  };
}

// Attach a board to an idea-only project, keeping the idea, notes and title
// the person already wrote.
export function attachPlanToProject(project: Project, plan: BuildPlan): Project {
  return {
    ...project,
    title: project.title || `Build: ${plan.name}`.slice(0, 120),
    device_ids: [plan.device_id],
    platform_id: plan.platform_id,
    checklist: Object.fromEntries(plan.steps.map((step) => [step.id, false])),
    parts: Object.fromEntries(plan.parts.map((part) => [part.id, "need"])),
    updated_at: new Date().toISOString(),
  };
}

/** Count the transition only after a saved revision has the chosen plan.
 * Never include a project identifier or draft in the returned value. */
export function savedIdeaBoard(previous: Project, saved: Project, plan: BuildPlan | null) {
  if (!plan || previous.id !== saved.id || previous.device_ids.length || saved.device_ids.length !== 1) return null;
  return saved.device_ids[0] === plan.device_id ? plan.device_id : null;
}

/** Only the public, board-matched task can provide attribution. The saved
 * project itself may contain a private source, title, idea or notes. */
export function projectMilestoneProperties(plan: ProjectBuildPlan | null, locale: "en" | "ja", synced: boolean) {
  return plan?.useCase
    ? { locale, synced, cta_surface: plan.useCase.source, use_case: plan.useCase.slug }
    : { locale, synced };
}

/** Compare confirmed revisions. Completing the checklist and declaring success are distinct. */
export function projectMilestones(previous: Project, next: Project, steps?: ReadonlyArray<{ id: string }>) {
  if (previous.id !== next.id || !next.device_ids.length) return [];
  // A guide can gain or retire steps after someone saves a copy.
  const ids = steps?.map(step => step.id) ?? Object.keys(next.checklist);
  const before = ids.map(id => previous.checklist[id] === true);
  const after = ids.map(id => next.checklist[id] === true);
  const milestones: Array<"build_parts_updated" | "build_checklist_started" | "build_checklist_advanced" | "build_checklist_completed" | "build_marked_done"> = [];
  if (previous.device_ids[0] === next.device_ids[0] &&
      Object.entries(next.parts).some(([id, status]) => (previous.parts[id] ?? "need") !== status)) {
    milestones.push("build_parts_updated");
  }
  if (after.some(Boolean) && !before.some(Boolean)) milestones.push("build_checklist_started");
  if (previous.device_ids[0] === next.device_ids[0] && before.some(Boolean) &&
      !after.every(Boolean) && after.filter(Boolean).length > before.filter(Boolean).length) {
    milestones.push("build_checklist_advanced");
  }
  if (after.length && after.every(Boolean) && (!before.length || !before.every(Boolean))) milestones.push("build_checklist_completed");
  if (next.status === "done" && previous.status !== "done") milestones.push("build_marked_done");
  return milestones;
}

export type StartBuildFailure = "missing_plan" | "storage_unavailable" | "load_error";

export function startBuildRecovery(reason: StartBuildFailure, deviceId: string, ja: boolean) {
  if (reason === "missing_plan") {
    return {
      message: ja ? "このボードの手順が見つかりません。" : "This board’s build plan is unavailable. ",
      href: ja ? "/ja/muse" : "/muse#compare",
      label: ja ? "ボードを比較する" : "Compare other boards",
    };
  }
  return {
    message: reason === "load_error"
      ? ja ? "手順を読み込めませんでした。" : "Couldn’t load this build. "
      : ja ? "保存できませんでした。" : "Couldn’t save this build. ",
    href: (ja ? "/ja" : "") + "/build/" + deviceId,
    label: ja ? "保存せずに手順を見る" : "View the steps without saving",
  };
}
