import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { BuildProgress } from "@/components/BuildProgress";
import { GetPartsPanel } from "@/components/GetPartsPanel";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { createProjectFromPlan, projectMilestones, shoppingListText } from "@/lib/projects/build";
import { japaneseListText } from "@/lib/japanese/shopping-list";
import { reviewParts } from "@/lib/projects/parts-review";
import type { Project } from "@/lib/projects/types";

const pi = buildPlanForDevice("raspberry-pi-zero-2w")!;
const draft = createProjectFromPlan({ plan: pi, idea: "private description" });
const sample = [
  { id: "board", name: "Model X", qty: 1, kind: "board", required: true },
  { id: "cables", name: "Data cables", qty: 2, kind: "part", required: true },
  { id: "case", name: "Case", qty: 1, kind: "printed", required: false },
] as const;
const fail = () => { throw new Error("no automatic state changes"); };

describe("One first action after a save", () => {
  it.each(["ja", "en"] as const)("checks the exact Waveshare suffix on the first saved task without changing parts in %s", locale => {
    const family = "waveshare-esp32-s3-touch-amoled-1-75";
    for (const cased of [true, false]) {
      const device = family + (cased ? "c" : "");
      const other = family + (cased ? "" : "c");
      const plan = buildPlanForDevice(device)!;
      const project = createProjectFromPlan({ plan, idea: "private description" });
      const render = (row: Project) => renderToStaticMarkup(createElement(BuildProgress, {
        project: row, steps: plan.steps, locale, onPartsReady: fail, parts: plan.parts, onPartStatus: fail,
      }));
      const plain = render(project);
      const alternate = (locale === "ja" ? "/ja" : "") + "/build/" + other;
      const own = cased ? "1.75C" : "1.75";
      expect(plain).toContain(`data-model-preflight="${own}"`);
      expect(plain).toContain(cased ? "32 MB" : "16 MB");
      expect(plain).toContain(locale === "ja" ? "型番の末尾" : "model suffix");
      expect(plain).toContain('href="' + alternate + '"');
      expect(plain).toContain('data-plan-preview="model"');
      expect(plain).not.toContain('href="' + (locale === "ja" ? "/ja" : "") + "/build/" + device + '"');
      expect(plain.indexOf("data-model-preflight")).toBeLessThan(plain.indexOf('<button type="button"'));
      expect(plain).not.toContain("private description");
      expect(plain).not.toContain('checked=""');
      expect(plain).not.toContain("board.sh");
      expect(render({ ...project, parts: { board: "ordered" } })).toContain(`data-model-preflight="${own}"`);
      expect(render({ ...project, checklist: { ...project.checklist, parts: true } })).not.toContain("data-model-preflight");
    }
  });

  it("counts the quantities in the current plan, excluding retired and optional items and keeping orders distinct", () => {
    const r = reviewParts(sample, { board: "ordered", retired: "have", case: "have" });
    expect(r).toMatchObject({ required: 3, have: 0, ordered: 1, board: sample[0] });
    expect([...r.missing]).toEqual(["cables"]);
    const almost = reviewParts(sample, { cables: "have", board: "need" });
    expect(almost.have).toBe(2);
    expect([...almost.missing]).toEqual(["board"]);
    expect(reviewParts(sample, { board: "have", cables: "have" }).missing.size).toBe(0);
    expect(reviewParts([sample[2]], {}).board).toBeUndefined();
  });

  it.each(["ja", "en"] as const)("lets a builder mark only the actual board in %s", locale => {
    const render = (project: Project) => renderToStaticMarkup(createElement(BuildProgress, {
      project, steps: pi.steps, locale, onPartsReady: fail, parts: sample, onPartStatus: fail,
    }));
    const open = render(draft);
    expect(open).toContain("Model X");
    expect(open).not.toContain("data-model-preflight");
    expect(open).toContain('data-board-status="need"');
    expect(open).toContain('href="#parts"');
    expect(open).not.toContain("private description");
    const ordered = render({ ...draft, parts: { board: "ordered" } });
    expect(ordered).toContain('data-board-status="ordered"');
    expect(ordered).toContain(locale === "ja" ? "注文済み" : "ordered");
    const hasBoard = { ...draft, parts: { board: "have" as const } };
    const owned = render(hasBoard);
    expect(owned).toContain('data-board-status="have"');
    expect(owned).toContain(locale === "ja" ? "1 / 3" : "1 of 3");
    expect(owned).not.toContain('checked=""');
    expect(projectMilestones(draft, hasBoard, pi.steps)).toEqual(["build_parts_updated"]);
    expect(render({ ...draft, checklist: { parts: true } })).not.toContain("data-board-status");
  });

  it("filters optional and owned items from the remaining shopping lists in both languages", () => {
    const missing = reviewParts(pi.parts, { board: "have" }).missing;
    expect(missing.size).toBeGreaterThan(0);
    expect(shoppingListText(pi, missing)).not.toContain(pi.parts[0].name);
    expect(japaneseListText(pi, missing)).not.toContain(pi.parts[0].name);
    expect(japaneseListText(pi, missing)).not.toContain("必須部品の合計");
    expect(japaneseListText(pi, missing)).toContain("未入手の必須部品");
    expect(japaneseListText(pi, new Set())).toBe("");
  });

  it("does not offer another order when everything required is ordered, and never treats an order as in hand", () => {
    const allOrdered = Object.fromEntries(pi.parts.filter(p => p.required).map(part => [part.id, "ordered" as const]));
    const html = renderToStaticMarkup(createElement(GetPartsPanel, {
      plan: pi, projectId: draft.id, projectTitle: draft.title, parts: allOrdered, onPartStatus: fail,
    }));
    expect(html).toContain("0 of ");
    expect(html).toContain("ordered");
    expect(html).toContain("Copy full parts list");
    expect(html).not.toContain("Copy missing");
    expect(html).not.toContain("Email me");
    expect(html).not.toContain("Ask my agent");
  });
});

describe("A saved fit check for an existing device", () => {
  it.each(["ja","en"] as const)("leads to model references in %s without requiring ownership or a purchase", locale => {
    const plan = buildPlanForDevice("apple-ipad-mini-4")!;
    const project = createProjectFromPlan({ plan });
    const render = (p: Project) => renderToStaticMarkup(createElement(BuildProgress, {
      project: p, steps: plan.steps, locale, onPartsReady: fail, parts: plan.parts, onPartStatus: fail,
    }));
    const initial = render(project);
    expect(initial).toContain('href="#step-2"');
    expect(initial).toContain(locale === "ja" ? "型番と手元にあるものを確認した" : "I checked the model and what I have");
    expect(initial).not.toMatch(/this board|I have the required parts|ボード|すべて手元にある/);
    expect(initial).not.toContain('checked=""');
    expect(render({ ...project, parts: { board: "have" } })).not.toContain('checked=""');
    const step3 = render({ ...project, checklist: { parts: true, research: true } });
    expect(step3).toContain('href="#step-3"');
    expect(step3).toContain(locale === "ja" ? "元に戻せるテストを準備する" : "Prepare one reversible check");
  });
});
