import { INTAKE_STEPS, isComplete, mappedBudget, type IntakeAnswers } from "./intake";

export type PickerMatch = {
  answers: IntakeAnswers;
  device: string;
  name: string;
  estimatedUsd: number | null;
};

/** A different feature, a moved device or a higher limit always needs an
 * explicit choice. Do not remove a budget or raise it without saying so. */
export function pickerAlternatives(current: IntakeAnswers, matches: PickerMatch[]) {
  if (!isComplete(current)) return [];
  const currentLimit = mappedBudget(current);
  const options = matches.flatMap(match => {
    const changes = INTAKE_STEPS.filter(step => current[step.id] !== match.answers[step.id]);
    if (!changes.length || changes.length > 2) return [];
    const budget = mappedBudget(match.answers);
    const raised = budget !== currentLimit;
    if (raised && (budget === undefined || currentLimit === undefined || budget < currentLimit)) return [];
    const changing = (field: "interaction" | "sensing") => Number(match.answers[field] !== current[field]);
    return [{ ...match, changes, raised, budget, changingInteraction: changing("interaction"), changingSensor: changing("sensing") }];
  });
  options.sort((a, b) =>
    a.changes.length - b.changes.length ||
    a.changingInteraction - b.changingInteraction ||
    a.changingSensor - b.changingSensor ||
    (a.budget ?? 0) - (b.budget ?? 0) ||
    (a.estimatedUsd ?? Infinity) - (b.estimatedUsd ?? Infinity));
  const sameBudget = options.find(option => !option.raised);
  const next = options.find(option => option.device !== sameBudget?.device &&
    (!sameBudget || option.changes.length <= sameBudget.changes.length));
  const first = sameBudget ?? next;
  if (!first) return [];
  const other = sameBudget ? next : options.find(option => option.device !== first.device &&
    option.changes.length <= first.changes.length && first.budget !== undefined &&
    option.budget !== undefined && option.budget <= first.budget);
  return other ? [first, other] : [first];
}
