import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PlanExplanation } from "../site/components/GadgetPlanner";
import { StartHere } from "../site/components/StartHere";
import { previewClick } from "../site/lib/ui/nav-analytics";
import { startBuildRecovery } from "../site/lib/projects/build";

vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

describe("View before saving", () => {
  it("keeps route context for public board previews only", () => {
    expect(previewClick("/ja/build/raspberry-pi-4b", "top")).toEqual({ device_id: "raspberry-pi-4b", cta_surface: "top", locale: "ja" });
    expect(previewClick("/build/m5stack-sticks3", "planner")).toMatchObject({ locale: "en", cta_surface: "planner" });
    for (const href of ["/projects/private", "/build/sku?idea=private", "//bad.test/build/sku", "/build/sku#state"]) {
      expect(previewClick(href, "end")).toBeNull();
    }
    expect(previewClick("/build/abc", "custom")).toBeNull();
  });

  it("marks a visible public preview separately from saving the same choice", () => {
    const page = renderToStaticMarkup(createElement(StartHere, { path: "/resources/muse-on-a-raspberry-pi", placement: "top", locale: "ja" }));
    expect(page).toContain('data-plan-preview="top"');
    expect(page).toContain('href="/ja/build/raspberry-pi-4b"');
  });

  it("never sends a visitor back to a missing build", () => {
    expect(startBuildRecovery("missing_plan", "discontinued", true)).toMatchObject({ href: "/ja/muse", label: "ボードを比較する" });
    expect(startBuildRecovery("missing_plan", "discontinued", false).href).toBe("/muse#compare");
    expect(startBuildRecovery("storage_unavailable", "raspberry-pi-4b", true).href).toBe("/ja/build/raspberry-pi-4b");
    expect(startBuildRecovery("load_error", "raspberry-pi-4b", false).href).toBe("/build/raspberry-pi-4b");
  });
});

describe("Planner reasoning", () => {
  it.each([true, false])("shows coverage and explains trade-offs in the selected locale (%s)", ja => {
    const html = renderToStaticMarkup(createElement(PlanExplanation, { ja, result: {
      fit: "partial", inferred_needs: ["voice", "screen"], picks: [{
        name: "Sample", platform_id: "muse-esp32", device_id: "abc", why: "", gaps: ["voice"], price_label: null, build_page_url: "/build/abc", needs_met: ["screen"],
      }],
    } }));
    expect(html).toContain("<summary>");
    expect(html).toContain(ja ? "2つの条件のうち1つ" : "1 of 2");
    expect(html).toContain(ja ? "予算" : "budget");
    expect(html).toContain(ja ? "在庫" : "stock");
  });
  it("does not label an unknown request as a match", () => {
    const html = renderToStaticMarkup(createElement(PlanExplanation, { ja: false, result: { fit: "unknown", inferred_needs: [], picks: [] } }));
    expect(html).toBe("");
  });
});
