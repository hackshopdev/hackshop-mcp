import { optionLabels } from "../japanese/PlannerCopy";
import { cleanAnswers, INTAKE_QUESTIONS, type IntakeAnswers } from "./intake";
import type { DraftOptions } from "../projects/local";

export function draftSummary(answers: IntakeAnswers, locale: "ja" | "en") {
  const clean = cleanAnswers(answers);
  const labels = INTAKE_QUESTIONS.flatMap(question => {
    const option = question.options.find(item => item.value === clean[question.id]);
    if (!option) return [];
    if (locale === "ja") return [optionLabels[option.value] ?? option.label];
    return [option.value === "none" ? "No sensors" : option.label];
  });
  if (!labels.length) return "";
  return locale === "ja" ? `Muse ガジェット（${labels.join("、")}）` : ["Muse gadget", ...labels].join(" · ");
}

// A filter edit may update our own summary. Never replace text a person wrote.
export function isGeneratedSummary(text: string, options: DraftOptions) {
  if (!options.generated || !text.length) return false;
  const en = draftSummary(options.answers, "en");
  const ja = draftSummary(options.answers, "ja");
  // Earlier drafts use the same choice ids. Match only the exact old copy
  // and only for a generated description, leaving a person's edits alone.
  return text === en || text === ja ||
    text === en.replace("Home network", "Light and button").replace("Up to $", "Under $") ||
    text === ja.replace("自宅のネットワークにつなぐ", "ランプとボタンを使う");
}
