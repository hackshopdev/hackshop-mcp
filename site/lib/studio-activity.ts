import type { AnalyticsProperties } from "./analytics";

const projects = new Set(["camera-rover", "tracking-camera", "voice-assistant", "twin-arm-table"]);

/** Consume messages only after the caller checks the origin and frame. Keep
 * private state in the iframe, including the inventory and simulation log.
 * Each milestone counts once per guide per visit even after a retry. */
export function studioActivity(
  locale: "en" | "ja",
  send: (name: string, properties: AnalyticsProperties) => void,
) {
  const sent = new Set<string>();
  return (data: unknown) => {
    if (!data || typeof data !== "object") return;
    const { type, action, guide, step } = data as Record<string, unknown>;
    if (type !== "studio-action" || typeof guide !== "string") return;
    const calendar = guide === "kitchen-calendar";
    if (!calendar && !projects.has(guide)) return;

    function record(name: string, props: AnalyticsProperties = {}) {
      const key = [name, guide, props.step].join("/");
      if (sent.has(key)) return;
      sent.add(key);
      send(name, { locale, guide: guide as string, ...props });
    }

    if (action === "open") return record("studio_project_ready");
    if (action === "error") return record("studio_project_failed");
    if (calendar) {
      if (action === "move") record("studio_calendar_changed", { simulation: true });
      return;
    }
    if (action === "pack") return record("studio_pack_prepared");
    if (action === "pack_error") return record("studio_pack_failed");
    if (action === "checklist") return record("studio_checklist_completed", { self_reported: true });
    if (action === "pass" && guide === "tracking-camera") return record("studio_tracking_passed", { simulation: true });
    if (typeof step !== "number" || !Number.isInteger(step) || step < 1) return;
    if (action === "check" && step <= 10) record("studio_step_checked", { step, self_reported: true });
    if (action === "assembly" && guide === "tracking-camera" && step <= 6) record("studio_assembly_step", { step, simulation: true });
  };
}
