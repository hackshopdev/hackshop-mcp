import { track } from "@/lib/analytics";
import type { LessonSlug } from "@/lib/core/hardware-lessons";
import { boardForLesson, isLesson } from "@/lib/lessons/paths";

export const lessonActions = [
  "open", "attempt", "retry", "reveal", "correct", "finish", "restart", "zoom", "plan", "inspect", "switch",
] as const;
export type LessonAction = typeof lessonActions[number];
type Language = "en" | "ja";

/** This surface never sends a key, simulation value, project, sensor reading or URL. */
export function lessonEvent(slug: LessonSlug, id: string, locale: Language, action: LessonAction, step?: number) {
  if (!isLesson(slug) || boardForLesson(slug, id) !== id || !lessonActions.includes(action)
    || (locale !== "en" && locale !== "ja")) return;
  track("hardware_lesson_" + action, {
    lesson: slug, device_id: id, locale, mode: "simulation",
    ...(step != null && Number.isInteger(step) && step >= 0 && step <= 12 ? { step } : {}),
  });
}
