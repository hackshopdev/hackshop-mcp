import type { Assembly, AssemblyComponent, WorldSpec } from "./assembly";

export const SIMULATION_FALLBACK_COMPONENTS: ReadonlyArray<AssemblyComponent> = [
  {
    ref: "sim-base",
    device_id: "generic-diff-drive",
    name: "Generic mobile base (simulation preview)",
    role: "chassis",
  },
  {
    ref: "sim-lidar",
    device_id: "rplidar-a1m8",
    name: "RPLIDAR A1M8 (simulation preview)",
    role: "sensor",
  },
];

// Devices with a generated printable desk stand (site/public/cad/<id>/desk-stand.*).
// Kept in sync with site/public/cad/manifest.json by a test.
export const DESK_STAND_DEVICE_IDS: ReadonlyArray<string> = [
  "m5stack-stickc-plus2",
  "m5stack-sticks3",
  "waveshare-esp32-c6-touch-amoled-1-8",
  "waveshare-esp32-s3-touch-amoled-1-75c",
];

const DESK_GOAL_KINDS: ReadonlySet<string> = new Set(["display-loop", "sense-act"]);

export type SimulationPlan =
  /** A real drivable base and a mobile goal: run the navigation sim as-is. */
  | { mode: "navigate" }
  /** Mobile goal but no base: offer a clearly labelled generic base + lidar. */
  | { mode: "navigate-preview" }
  /**
   * A desk gadget (no drivable base). There is nothing to drive, so we never
   * dress it up as a robot; point at the stand stability check instead.
   */
  | { mode: "desk-device"; standDeviceIds: string[] }
  /** Anything else runs as submitted; the worker answers honestly. */
  | { mode: "other" };

export function simulationPlanFor(
  assembly: Pick<Assembly, "goal" | "components">,
): SimulationPlan {
  const goalKind = assembly.goal.kind;
  const isMobileGoal = goalKind === "navigate" || goalKind === "locomote";
  const hasMobileBase = assembly.components.some(
    (c) => c.role === "chassis" || c.role === "actuator",
  );
  if (hasMobileBase) return { mode: isMobileGoal ? "navigate" : "other" };

  const standDeviceIds = [
    ...new Set(
      assembly.components
        .map((c) => c.device_id)
        .filter((id) => DESK_STAND_DEVICE_IDS.includes(id)),
    ),
  ];
  // A desk display/voice gadget never gets a fallback robot base, even if the
  // goal was (mis)labelled as mobile: the result would be a fake robot drive.
  if (standDeviceIds.length > 0 || DESK_GOAL_KINDS.has(goalKind)) {
    return { mode: "desk-device", standDeviceIds };
  }
  return { mode: isMobileGoal ? "navigate-preview" : "other" };
}

/** fab.json carrying the stand's fit + stability checks for a device. */
export function standCheckUrl(deviceId: string): string {
  return `/cad/${encodeURIComponent(deviceId)}/desk-stand.fab.json`;
}

export const SIMULATION_WORLD_OPTIONS: ReadonlyArray<{
  value: WorldSpec["template"];
  label: string;
}> = [
  { value: "obstacle-course", label: "Obstacle course (default)" },
  { value: "empty-room", label: "Empty room" },
  { value: "ramp", label: "Ramp" },
  { value: "tabletop", label: "Tabletop" },
];

export function simulationWorldFor(
  requested: WorldSpec["template"],
): WorldSpec["template"] {
  return requested === "stairs" || requested === "outdoor-flat"
    ? "obstacle-course"
    : requested;
}

export function acceptanceStatusLabel(success: boolean): string {
  return success
    ? "Passed acceptance criteria"
    : "Failed acceptance criteria";
}
