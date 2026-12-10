import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import * as simulationUi from "../site/lib/simulation-ui.js";

type Plan = Parameters<typeof simulationUi.simulationPlanFor>[0];

const orb = {
  ref: "orb",
  device_id: "waveshare-esp32-s3-touch-amoled-1-75c",
  name: "Waveshare AMOLED 1.75 (round)",
  role: "display",
} as const;

function plan(kind: Plan["goal"]["kind"], components: Plan["components"]): Plan {
  return {
    goal: { kind, spec: "spec", success_metric: "metric" },
    components,
  } as Plan;
}

describe("simulation plan for desk gadgets vs robots", () => {
  it("never offers a fallback robot base for a desk display gadget", () => {
    expect(simulationUi.simulationPlanFor(plan("display-loop", [orb]))).toEqual({
      mode: "desk-device",
      standDeviceIds: [orb.device_id],
    });
  });

  it("treats a stand device as a desk gadget even if the goal is mislabelled navigate", () => {
    expect(simulationUi.simulationPlanFor(plan("navigate", [orb])).mode).toBe(
      "desk-device",
    );
  });

  it("treats display/sense goals without a base as desk devices with no stand link", () => {
    const voice = {
      ref: "voice",
      device_id: "seeed-respeaker-lite-xiao-esp32s3",
      name: "reSpeaker Lite",
      role: "sensor",
    } as Plan["components"][number];
    expect(simulationUi.simulationPlanFor(plan("sense-act", [voice]))).toEqual({
      mode: "desk-device",
      standDeviceIds: [],
    });
  });

  it("keeps real robot builds unchanged", () => {
    const base = {
      ref: "base",
      device_id: "irobot-create-3",
      name: "iRobot Create 3",
      role: "chassis",
    } as Plan["components"][number];
    const pi = {
      ref: "pi",
      device_id: "raspberry-pi-5",
      name: "Raspberry Pi 5",
      role: "compute",
    } as Plan["components"][number];
    expect(simulationUi.simulationPlanFor(plan("navigate", [base, pi])).mode).toBe(
      "navigate",
    );
    // A robot build that carries a desk display on a real base still navigates.
    expect(
      simulationUi.simulationPlanFor(plan("navigate", [base, pi, orb])).mode,
    ).toBe("navigate");
    // Mobile goal with electronics only still gets the labelled generic base.
    expect(simulationUi.simulationPlanFor(plan("navigate", [pi])).mode).toBe(
      "navigate-preview",
    );
  });

  it("links desk devices to their stand fab.json", () => {
    expect(simulationUi.standCheckUrl(orb.device_id)).toBe(
      `/cad/${orb.device_id}/desk-stand.fab.json`,
    );
  });

  it("lists exactly the devices that have a generated desk stand", () => {
    const manifest = JSON.parse(
      readFileSync(
        fileURLToPath(new URL("../site/public/cad/manifest.json", import.meta.url)),
        "utf8",
      ),
    ) as { parts: { device_id: string; part: string }[] };
    const standIds = manifest.parts
      .filter((p) => p.part === "desk-stand")
      .map((p) => p.device_id)
      .sort();
    expect([...simulationUi.DESK_STAND_DEVICE_IDS].sort()).toEqual(standIds);
  });
});
