import { describe, expect, it, vi } from "vitest";
import { studioActivity } from "../site/lib/studio-activity";

describe("Workshop outcomes", () => {
  const camera = "tracking-camera";
  const rover = "camera-rover";
  const message = (action: string, guide: string, step?: unknown) => ({
    type: "studio-action", action, guide, step, project_id: "ignored", private: "ignored", extra: { text: "ignored" },
  });

  it("distinguishes self checks, guided simulations, interactive calendar changes and pack preparation", () => {
    const send = vi.fn();
    const visit = studioActivity("ja", send);
    visit(message("open", rover));
    visit(message("open", rover));
    visit(message("check", rover, 4));
    visit(message("check", rover, 4));
    visit(message("checklist", rover));
    visit(message("assembly", camera, 6));
    visit(message("pass", camera));
    visit(message("move", "kitchen-calendar"));
    visit(message("pack", camera));
    visit(message("pack_error", rover));
    expect(send.mock.calls).toEqual([
      ["studio_project_ready", { locale: "ja", guide: rover }],
      ["studio_step_checked", { locale: "ja", guide: rover, step: 4, self_reported: true }],
      ["studio_checklist_completed", { locale: "ja", guide: rover, self_reported: true }],
      ["studio_assembly_step", { locale: "ja", guide: camera, step: 6, simulation: true }],
      ["studio_tracking_passed", { locale: "ja", guide: camera, simulation: true }],
      ["studio_calendar_changed", { locale: "ja", guide: "kitchen-calendar", simulation: true }],
      ["studio_pack_prepared", { locale: "ja", guide: camera }],
      ["studio_pack_failed", { locale: "ja", guide: rover }],
    ]);
  });
  it("rejects unbounded and incompatible messages without passing through raw fields", () => {
    const send = vi.fn();
    const visit = studioActivity("en", send);
    for (const raw of [
      null, true, "studio-ready", {}, { ...message("open", rover), type: "other" },
      message("open", "/private"), message("unknown", rover), message("pass", rover),
      message("check", rover, "4"), message("check", rover, 11), message("assembly", camera, 7),
      message("assembly", rover, 1), message("move", camera), message("pack", "kitchen-calendar"),
      message("checklist", "private"), message("check", "kitchen-calendar", 1),
    ]) visit(raw);
    expect(send).not.toHaveBeenCalled();
    visit(message("check", rover, 10));
    expect(send).toHaveBeenCalledOnce();
  });
});
