import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as T from "three";
import camera from "../site/lib/robot-guides/tracking-camera.json";

const { parse } = createRequire(import.meta.url)("../site/node_modules/next/dist/compiled/node-html-parser");
const markup = readFileSync("site/studio/tracker.html", "utf8");
const panels = () => parse('<body><button id="tracker"></button>' + markup + '</body>');

afterEach(() => {
  vi.unstubAllGlobals();
});

// Run the real assembly gates, vision detector and camera controls in Node.
// Supply the camera pixels directly, without a browser, network or GPU.
async function setup(ja: boolean) {
  vi.resetModules();
  vi.stubGlobal("location", { search: ja ? "?lang=ja" : "" });
  const { makeTracker } = await import("../site/studio/tracker.js");
  const { localizeLabels } = await import("../site/studio/locale.mjs");
  const root = panels();
  // This parser returns undefined for missing attributes. Browsers return null.
  for (const el of root.querySelectorAll("*")) {
    const attr = el.getAttribute.bind(el);
    el.getAttribute = (name: string) => attr(name) ?? null;
  }
  localizeLabels(root);
  const get = (id: string) => root.getElementById(id);
  const click = (id: string) => get(id).onclick();
  get("drawingPT").showModal = vi.fn();
  get("drawingPT").close = vi.fn();
  get("ptAction").replaceChildren = () => { get("ptAction").innerHTML = ""; };
  get("ptFeed").getContext = () => ({
    createImageData: () => ({ data: new Uint8Array(320 * 180 * 4) }),
    putImageData() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, strokeRect() {}, arc() {}, fill() {},
  });
  for (const id of ["ptSpeed", "ptFov"]) get(id).value = get(id).getAttribute("value");
  vi.stubGlobal("document", { body: root.querySelector("body"), getElementById: get });
  vi.stubGlobal("innerWidth", 320);
  vi.stubGlobal("innerHeight", 640);
  let blue = true;
  const diagrams = Object.fromEntries(camera.en.steps.map(step => [step.plate, step.plate + ".svg"]));
  const doc = { ...camera.en, diagrams };
  const field = { tracking: async () => ({ doc, object: new T.Group() }), launch: vi.fn(), pack: vi.fn(), oneFile: vi.fn() };
  const gl = {
    domElement: { addEventListener() {} }, getRenderTarget() {}, setRenderTarget() {}, render() {},
    readRenderTargetPixels(_rt: unknown, _x: number, _y: number, w: number, _h: number, data: Uint8Array) {
      data.fill(0);
      if (blue) for (let i = 0; i < 100; i++) data[((90 + (i / 10 | 0)) * w + 240 + i % 10) * 4 + 2] = 255;
    },
  };
  const tracker = makeTracker({
    T, scene: new T.Scene(), cam: new T.PerspectiveCamera(), gl,
    controls: { target: new T.Vector3(), update() {} }, props: [], field, dirty() {}, mark() {}, enter() {}, leave() {},
  });
  let now = performance.now() + 1000;
  const tick = (visible = true) => { blue = visible; tracker.tick(now += 500, false); };
  await tracker.open(true);
  return { get, click, tick, field, doc };
}

describe("camera workshop in Japanese", () => {
  it("supplies Japanese for static controls, drawings, accessible names and the simulation limits", () => {
    const root = parse(markup);
    for (const leaf of root.querySelectorAll("button, label span, summary, h1, #ptTuning p, a, #ptBadge, .ptRead small")) {
      const label = leaf.getAttribute("data-ja") || leaf.getAttribute("data-aria-ja");
      expect(label, leaf.toString()).toMatch(/[ぁ-んァ-ン一-龯]/);
    }
    for (const el of root.querySelectorAll("[aria-label]")) expect(el.getAttribute("data-aria-ja")).toBeTruthy();
    for (const el of root.querySelectorAll("[data-ja]")) expect(el.querySelectorAll("*")).toHaveLength(0);
    expect(root.getElementById("ptDiagram").getAttribute("data-alt-ja")).toContain("組立図");
    expect(root.getElementById("ptPack").getAttribute("data-title-ja")).toContain("テスト");
    expect(root.querySelector("#ptTuning p").getAttribute("data-ja")).toContain("実機");
  });

  it.each([true, false])("keeps gates and the English report format intact (ja=%s)", async ja => {
    const { get, click, tick, field, doc } = await setup(ja);
    const guide = (step: number, drawing?: string) => {
      click("ptGuide");
      expect(field.launch).toHaveBeenLastCalledWith(["tracking-camera", step]);
      if (drawing) {
        click("planPT");
        expect(get("ptDiagram").src).toBe(drawing + ".svg");
        if (ja) expect(get("ptDiagram").alt).toContain("組立図");
        click("closePT");
      }
    };
    expect(get("ptGuide").textContent).toBe(ja ? "ガイド" : "Guide");
    expect(get("ptPanel").getAttribute("aria-label")).toBe(ja ? "追尾カメラ" : "Tracking camera");
    expect(get("closePT").getAttribute("aria-label")).toBe(ja ? "図面を閉じる" : "Close drawing");
    for (const i of [1, 2, 3]) {
      expect(get("ptChapter").textContent).toContain(ja ? "手順" : "STEP");
      expect(get("ptCopy").textContent).toMatch(ja ? /[ぁ-ん]/ : /[a-z]/);
      expect(get("nextPT").disabled).toBe(true);
      click("seatPT"); tick();
      expect(get("nextPT").disabled).toBe(false);
      expect(get("seatPT").textContent).toContain("✓");
      guide(i + 2, i === 1 ? "host" : "axes");
      click("nextPT");
    }
    guide(6, "host");
    expect(get("ptCopy").textContent).toContain(ja ? "電源" : "power off");
    expect(get("tiltOne").getAttribute("aria-label")).toContain(ja ? "チルト" : "TILT");
    expect(get("panTwo").getAttribute("aria-label")).toContain(ja ? "パン" : "PAN");
    expect(get("ptNote").textContent).toContain(ja ? "パン" : "pan ID 2");
    click("ribbonPT"); click("panOne"); click("tiltTwo");
    expect(get("nextPT").disabled).toBe(true);
    expect(get("ptNote").textContent).toMatch(ja ? /パン.*2.*チルト.*1/ : /Check the IDs/);
    click("panTwo"); click("tiltOne");
    expect(get("nextPT").disabled).toBe(false);
    expect(get("ptNote").textContent).toContain(ja ? "中立" : "midpoint");
    click("ribbonPT");
    expect(get("nextPT").disabled).toBe(true);
    click("ribbonPT"); click("nextPT");
    guide(2, "marker");
    click("partsPT");
    expect(field.oneFile).toHaveBeenCalledWith(doc, "print.zip");
    expect(get("ptCopy").textContent).toContain("40 mm");
    click("seatPT"); tick(); click("nextPT");
    guide(8, "detect");
    expect(get("ptNote").textContent).toContain(ja ? "カメラ" : "webcam");
    expect(get("nextPT").disabled).toBe(true);
    click("loadPT");
    expect(get("ptNote").textContent).toContain("320 × 180");
    click("nextPT"); tick();
    guide(9);
    expect(get("ptBadge").textContent).toBe(ja ? "固定中" : "LOCKED");
    click("followPT"); tick(false);
    expect(get("ptSignal").textContent).toContain(ja ? "中央" : "Recenter");
    click("dock"); tick();
    expect(get("ptBadge").textContent).toBe(ja ? "追尾中" : "TRACKING");
    click("sweepPT"); tick(); tick();
    expect(get("ptTip").textContent).toContain(ja ? "追尾成功" : "PASS");
    if (ja) expect(get("ptSignal").textContent).toContain("追尾成功");
    click("sweepPT");
    expect(get("sweepPT").textContent).toContain(ja ? "再開" : "Resume");
    click("ptPack");
    const log = field.pack.mock.calls[0][1];
    expect(log).toMatchObject({ project: "tracking-camera", physicalTest: false, passed: true, dimensions: [320, 180] });
    expect(log.steps).toEqual(["Seat the Pi stack", "Fit the pan assembly", "Mount the camera", "Route the ribbon", "Prepare the target", "Start the tracker", "Tracked a lateral pass"]);
    expect(log.events.map((event: { action: string }) => event.action)).toEqual(expect.arrayContaining(["ID map checked", "detector loaded", "lost", "tracked pass"]));
  });
});
