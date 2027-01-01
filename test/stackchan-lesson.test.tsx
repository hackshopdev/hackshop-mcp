import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { advance, correction, HOME, INITIAL, move, restorePractice, stackId, TARGETS } from "@/components/lessons/stack-motion";
import { articulate } from "@/components/lessons/stack-scene";
import { StackChan } from "@/components/lessons/StackChan";

vi.mock("@/components/lessons/events", () => ({ lessonEvent: vi.fn() }));

describe("StackChan K151 motion practice", () => {
  it("accepts only the requested turn, lift and return, in sequence", () => {
    expect(advance(INITIAL)).toBe(INITIAL);
    expect(correction(INITIAL)).toBe("pan");
    let pose = move(HOME, "pan", 30);
    let run = advance({ ...INITIAL, pose });
    expect(run).toEqual({ stage: 1, shown: false, pose });
    expect(correction(run)).toBe("tilt");
    expect(advance(run)).toBe(run);
    pose = move(pose, "tilt", 20);
    run = advance({ ...run, pose, shown: true });
    expect(run).toEqual({ stage: 2, shown: false, pose });
    expect(correction({ ...run, pose: HOME })).toBe("pan");
    expect(correction(run)).toBe("tilt");
    run = advance({ ...run, pose: move(pose, "tilt", 0) });
    expect(run.stage).toBe(3);
    expect(run.pose).toEqual({ pan: 30, tilt: 0 });
    expect(advance(run)).toBe(run);
    expect(correction(run)).toBeUndefined();
  });

  it("limits the virtual movement to five-degree steps", () => {
    expect(move(HOME, "pan", -47).pan).toBe(-45);
    expect(move(HOME, "pan", 46).pan).toBe(45);
    expect(move(HOME, "pan", 27).pan).toBe(25);
    expect(move(HOME, "tilt", 90).tilt).toBe(30);
    expect(move(HOME, "tilt", -5).tilt).toBe(0);
    expect(move(HOME, "tilt", NaN)).toBe(HOME);
  });

  it("keeps a single fixed pose through language changes and drops extraneous fields", () => {
    const run = { stage: 1, pose: TARGETS[1], shown: true };
    const value = { ...run, ignored: "discard", pose: { ...run.pose, ignored: 78 } };
    expect(restorePractice(JSON.stringify(value))).toEqual(run);
    for (const invalid of [null, "[]", "bad", ...[
      { stage: -1 }, { stage: 4 }, { stage: "2" }, { pose: null }, { shown: "yes" },
      { pose: { pan: "0", tilt: 0 } }, { pose: { pan: 35, tilt: -10 } }, { pose: { pan: 7, tilt: 10 } },
    ].map(p => JSON.stringify({ ...INITIAL, ...p }))]) expect(restorePractice(invalid)).toEqual(INITIAL);
  });

  it.each(["en", "ja"] as const)("renders the working diagram and both labeled controls before WebGL starts in %s", locale => {
    const html = renderToStaticMarkup(createElement(StackChan, { initialDevice: stackId, locale }));
    const root = locale === "ja" ? "/ja" : "";
    expect(html).toContain('data-stack-view="diagram"');
    expect(html).toContain('data-step="1"');
    expect(html).toContain('data-motion="pan"');
    expect(html).toContain('data-motion="tilt"');
    expect(html).toContain('type="range"');
    expect(html).toContain(locale === "ja" ? "右に30°" : "30° to the right");
    expect(html).toContain(locale === "ja" ? "実機への指令は送りません" : "No commands go to a robot");
    expect(html).toContain(root + "/models/" + stackId + "#drawing=pan-servo");
    expect(html).toContain(root + "/models/" + stackId + "#drawing=tilt-servo");
    expect(html).toContain(root + "/reverse-engineering/m5stack-stackchan-muse-body");
    expect(html).toContain("https://docs.m5stack.com/en/StackChan");
  });
});

// Exercise the actual named nodes and authored transforms without a GPU,
// binary mesh upload or image decoder in Node.
function exportedParts() {
  const raw = readFileSync("site/public/renders/m5stack-stackchan/model.glb");
  const gltf = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString("utf8"));
  const model = new THREE.Group();
  for (const n of gltf.nodes) {
    const part = new THREE.Object3D();
    part.name = n.name;
    part.position.fromArray(n.translation);
    part.quaternion.fromArray(n.rotation);
    part.scale.fromArray(n.scale);
    model.add(part);
  }
  return model;
}

describe("the K151 assembly", () => {
  it("keeps the base and USB stationary, turns the yoke and tilts the screen independently", () => {
    const model = exportedParts();
    const steer = articulate(model);
    const position = (name: string) => model.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
    const feet = position("sc-base");
    const cable = position("sc-usb");
    const footLight = position("sc-status");
    const distance = () => position("cores3-screen").distanceTo(position("sc-body"));
    const depth = distance();
    const home = position("cores3-screen");
    expect(home.x).toBeCloseTo(0, 5);
    steer(TARGETS[0]);
    const right = position("cores3-screen");
    expect(right.x).toBeGreaterThan(home.x);
    expect(right.y).toBeCloseTo(home.y, 8);
    const yoke = position("sc-status");
    expect(yoke.distanceTo(footLight)).toBeGreaterThan(.005);
    steer(TARGETS[1]);
    expect(position("cores3-screen").y).toBeGreaterThan(right.y + .009);
    expect(position("sc-status")).toEqual(yoke);
    expect(distance()).toBeCloseTo(depth, 8);
    expect(position("sc-base")).toEqual(feet);
    expect(position("sc-usb")).toEqual(cable);
    steer(TARGETS[2]);
    expect(position("cores3-screen")).toEqual(right);
    steer(HOME);
    expect(position("cores3-screen")).toEqual(home);
  });
  it("fails closed when the rig is unavailable", () => {
    expect(() => articulate(new THREE.Group())).toThrow("Missing StackChan assembly");
  });
});
