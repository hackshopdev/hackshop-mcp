import { describe, expect, it } from "vitest";
import { planGadget, planGadgetInput } from "../src/core/plan-gadget";
import { planGadget as hosted } from "../site/lib/core/plan-gadget";
import { fittingBoards } from "../site/lib/tools/fitting-boards";
import { pickerAlternatives } from "../site/lib/tools/picker-alternatives";
import { loadCoreContext } from "../site/lib/mcp/context";
import { INTAKE_STEPS, planRequestFor, type IntakeAnswers } from "../site/lib/tools/intake";

const context = loadCoreContext();
const combinations = INTAKE_STEPS.reduce<IntakeAnswers[]>((rows, step) =>
  rows.flatMap(row => step.options.map(({ value }) => ({ ...row, [step.id]: value }))), [{}]);

describe("A board has to fit where it will be used", () => {
  it("does not present a desk camera as a complete match for a pocket camera", () => {
    const input = planGadgetInput.parse(planRequestFor({ size: "pocket", interaction: "voice", sensing: "camera", budget: "under-100" }));
    const result = planGadget(input, context);
    expect(result.picks[0].fits_size).toBe(false);
    expect(result.fit).toBe("partial");
    expect(result.agent_hints.join(" ")).toMatch(/placement/);
  });

  it("requires placement, budget and capabilities in the site and server for all four-question paths", () => {
    expect(combinations).toHaveLength(144);
    for (const answers of combinations) {
      const input = planGadgetInput.parse(planRequestFor(answers));
      const result = planGadget(input, context);
      const site = hosted(input, context);
      expect(site.fit).toBe(result.fit);
      expect(site.picks.map(p => p.device_id)).toEqual(result.picks.map(p => p.device_id));
      const first = result.picks[0];
      if (result.fit === "all") {
        expect(first.fits_size, JSON.stringify(answers)).toBe(true);
        expect(first.within_budget).not.toBe(false);
        expect(first.needs_met).toEqual(expect.arrayContaining(result.inferred_needs));
      }
    }
  });
});

describe("Alternatives use the current planner and only public choices", () => {
  const matches = fittingBoards();
  const routes = combinations.map(answers => ({ answers, result: planGadget(planGadgetInput.parse(planRequestFor(answers)), context) }));
  it("every displayed alternative changes at most two choices and actually works", () => {
    expect(matches.length).toBeGreaterThan(5);
    for (const { answers, result } of routes) {
      if (result.fit === "all") continue;
      const original = { ...answers };
      const options = pickerAlternatives(answers, matches);
      expect(answers).toEqual(original);
      expect(options.length, JSON.stringify(answers)).toBeGreaterThan(0);
      expect(options.length).toBeLessThanOrEqual(2);
      for (const option of options) {
        const plan = planGadget(planGadgetInput.parse(planRequestFor(option.answers)), context);
        expect(option.changes.map(step => step.id)).toEqual(INTAKE_STEPS.filter(s => answers[s.id] !== option.answers[s.id]).map(s => s.id));
        expect(option.changes.length).toBeGreaterThan(0);
        expect(option.changes.length).toBeLessThanOrEqual(2);
        expect(option.raised).toBe(option.answers.budget !== answers.budget);
        if (option.raised) expect(option.answers.budget).not.toBe("no-limit");
        expect(plan.fit).toBe("all");
        expect(plan.picks[0]).toMatchObject({ device_id: option.device, fits_size: true, name: option.name, est_total_usd: option.estimatedUsd });
      }
      expect(options[0].raised && options[1]?.raised === false).toBe(false);
    }
  });
  it("keeps a lower working cap for a second board even when the first needs a higher one", () => {
    const answers = { size: "pocket", interaction: "voice", sensing: "camera", budget: "under-25" } as const;
    const options = pickerAlternatives(answers, matches);
    expect(options.find(o => o.device === "aipi-lite")?.answers.budget).toBe("under-50");
    for (const { answers, result } of routes) {
      if (result.fit === "all" || answers.budget !== "under-25") continue;
      for (const pick of pickerAlternatives(answers, matches)) {
        if (pick.answers.budget !== "under-100") continue;
        const lower = matches.find(v => v.device === pick.device && v.answers.budget === "under-50" &&
          v.answers.size === pick.answers.size && v.answers.interaction === pick.answers.interaction &&
          v.answers.sensing === pick.answers.sensing);
        expect(lower, JSON.stringify(answers)).toBeUndefined();
      }
    }
  });
  it("never proposes throwing away a person's budget", () => {
    const answers = { size: "pocket", interaction: "voice", sensing: "none", budget: "under-25" } as const;
    expect(pickerAlternatives(answers, [{ answers: { ...answers, budget: "no-limit" }, name: "Example", device: "sample", estimatedUsd: null }])).toEqual([]);
    expect(pickerAlternatives({}, matches)).toEqual([]);
  });
  it("keeps the same budget for a camera when a desk is available", () => {
    const answers = { size: "pocket", interaction: "voice", sensing: "camera", budget: "under-100" } as const;
    const top = pickerAlternatives(answers, matches)[0];
    expect(top.answers).toEqual({ ...answers, size: "desk" });
    expect(top.raised).toBe(false);
  });
});
