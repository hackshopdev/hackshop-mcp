import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { platformBuildDeviceIds, buildPlanForDevice, deviceNameFor } from "@/lib/build-plan-data";
import { createIdeaProject, attachPlanToProject, savedIdeaBoard, projectMilestones } from "@/lib/projects/build";
import { SavedIdeaPlanner, pickerLabel } from "@/components/SavedIdeaPlanner";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()), useRouter: () => ({ push: vi.fn() }), usePathname: () => "/ja/projects",
}));

const original = { ...createIdeaProject({ idea: "private calendar request" }), notes: "private memo" };
const ids = [...new Set(platformBuildDeviceIds())];

describe("Matching an existing idea to a board", () => {
  it.each(["ja", "en"] as const)("presents the matcher and exact choices together in %s", locale => {
    const html = renderToStaticMarkup(createElement(SavedIdeaPlanner, {
      locale, projectId: original.id, idea: original.idea, onEdit: vi.fn(), onUseBoard: vi.fn(),
    }));
    expect(html).toContain(locale === "ja" ? "ボードを探す" : "Find boards");
    expect(html).toContain(locale === "ja" ? "この工作に使うボード" : "Board for this project");
    expect(html.match(/<textarea\b/g)).toHaveLength(1);
    expect(html.match(/<option\b/g)).toHaveLength(ids.length + 1);
    expect(html).toContain("data-private");
    expect(html).not.toMatch(/href="[^"]*(?:private|projects\/)/);
    expect(html).not.toMatch(/Save idea|アイデアを保存/);
    for (const id of ids) expect(html).toContain(`<option value="${id}"`);
  });

  it("shows distinguishing model labels first even in a narrow native select", () => {
    const labels = ids.map(id => pickerLabel(deviceNameFor(id) ?? id));
    expect(new Set(labels.map(label => label.slice(0, 14))).size).toBe(labels.length);
    for (const [id, marking] of [
      ["waveshare-esp32-s3-touch-amoled-1-75", "1.75"],
      ["waveshare-esp32-s3-touch-amoled-1-75c", "1.75C"],
      ["seeed-reterminal-e1001", "E1001"],
      ["seeed-reterminal-e1002", "E1002"],
      ["seeed-reterminal-e1003", "E1003"],
      ["m5stack-sticks3", "StickS3"],
      ["m5stack-stickc-plus2", "StickC Plus2"],
    ]) {
      expect(pickerLabel(deviceNameFor(id)!)).toMatch(new RegExp("^" + marking.replace(".", "[.]") + " · "));
    }
  });

  it.each(ids)("keeps the draft and creates only unchecked steps when adding %s", id => {
    const plan = buildPlanForDevice(id)!;
    const next = attachPlanToProject(original, plan);
    expect(next).toMatchObject({
      id: original.id, title: original.title, idea: original.idea, notes: original.notes,
      device_ids: [id], platform_id: plan.platform_id,
    });
    expect(Object.entries(next.checklist)).toEqual(plan.steps.map(step => [step.id, false]));
    expect(Object.values(next.parts).every(value => value === "need")).toBe(true);
    expect(savedIdeaBoard(original, next, plan)).toBe(id);
    expect(savedIdeaBoard(next, next, plan)).toBeNull();
    expect(savedIdeaBoard(original, { ...next, id: "another" }, plan)).toBeNull();
    expect(savedIdeaBoard(original, next, null)).toBeNull();
    expect(savedIdeaBoard(original, { ...next, device_ids: ["x"] }, plan)).toBeNull();
    expect(projectMilestones(original, next, plan.steps)).toEqual([]);
  });
});
