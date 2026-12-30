import type { BuildPlan } from "../build-plan/types";
import { hardwareSteps } from "../japanese/HardwareSteps";
import type { SummaryStep } from "../ui/project-summary";
import type { Project } from "./types";

type Locale = "en" | "ja";
type Progress = Pick<Project, "checklist" | "status">;

function taskTitle(step: SummaryStep, locale: Locale) {
  return locale === "ja" ? hardwareSteps[step.id]?.[0] ?? step.title : step.title;
}

/** Start at one unchecked task. Only catalog copy, public URLs and progress
 * belong here. A user's title, idea and notes stay out of quick chat links. */
export function nextTaskPrompt(plan: BuildPlan, steps: SummaryStep[], project: Progress, locale: Locale) {
  const next = project.status === "done" ? -1 : steps.findIndex(s => project.checklist[s.id] !== true);
  if (locale === "ja") {
    const task = next < 0 ? "実機での動作確認を手伝ってください。"
      : `次の工程 ${next + 1}「${taskTitle(steps[next], locale)}」を一緒に進めてください。`;
    return `${plan.name} の公開手順を読んでください。\n${plan.urls.build_md}\n${task} まず型番、注意事項、必要なバックアップと復旧方法を確認してください。購入手続きは行わず、データの消去や書き込みの前には必ず私の許可を得てください。`;
  }
  const task = next < 0 ? "Help me verify the result on the real device."
    : `Next step ${next + 1} · ${steps[next].title}. Walk me through that step and tell me what to check.`;
  return `Read the guide for ${plan.name}.\n${plan.urls.build_md}\n${task} Check the exact model, warnings, backups and recovery with me. Do not place orders. Ask for my approval before any erase or flash.`;
}

export function buildCheckpoint(plan: BuildPlan, steps: SummaryStep[], project: Progress, locale: Locale) {
  const ja = locale === "ja";
  const guide = new URL(plan.urls.build_page);
  if (ja) guide.pathname = "/ja" + guide.pathname;
  return [
    `# ${plan.name}`,
    guide.href,
    "",
    nextTaskPrompt(plan, steps, project, locale),
    "",
    ja ? "## 自分でチェックした工程" : "## My checklist",
    ...steps.map((step, i) =>
      `- [${project.checklist[step.id] === true ? "x" : " "}] ${i + 1}. ${taskTitle(step, locale)}`),
    "",
    ja ? "チェックは自己申告です。実機での動作は別途確認してください。"
      : "These checks are self-reported. Verify the result on the device.",
  ].join("\n");
}

export function musePreflight(plan: BuildPlan) {
  return `Read ${plan.urls.build_md} for ${plan.name}. Start with a read-only review. Confirm the exact model and revision with me, summarize the warnings, backup requirements and recovery steps, then show me the first check. Do not place orders. Wait for my explicit approval before running commands, accessing USB, erasing data or flashing firmware.`;
}
