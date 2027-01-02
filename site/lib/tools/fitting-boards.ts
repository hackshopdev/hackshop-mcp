import "server-only";
import { planGadget, planGadgetInput } from "@/lib/core/plan-gadget";
import { loadCoreContext } from "@/lib/mcp/context";
import { INTAKE_STEPS, planRequestFor, type IntakeAnswers } from "./intake";
import type { PickerMatch } from "./picker-alternatives";

/** Run the same deterministic planner as /api/plan at build time. Only
 * successful public combinations reach the browser. No extra API calls. */
export function fittingBoards(): PickerMatch[] {
  const context = loadCoreContext();
  const combinations = INTAKE_STEPS.reduce<IntakeAnswers[]>((rows, step) =>
    rows.flatMap(row => step.options.map(({ value }) => ({ ...row, [step.id]: value }))), [{}]);
  return combinations.flatMap(answers => {
    const result = planGadget(planGadgetInput.parse(planRequestFor(answers)), context);
    const top = result.picks[0];
    if (result.fit !== "all" || !top || !top.fits_size || top.stock || top.within_budget === false ||
        top.support !== "official" || top.gaps.length) return [];
    return [{ answers, device: top.device_id, name: top.name, estimatedUsd: top.est_total_usd }];
  });
}
