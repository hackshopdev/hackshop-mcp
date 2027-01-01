import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { guideSteps } from "../site/scripts/robot-guides/guide-steps.js";

const { parse } = createRequire(import.meta.url)("../site/node_modules/next/dist/compiled/node-html-parser");
const template = readFileSync("site/scripts/robot-guides/lab.html", "utf8");
const turns = vi.hoisted(() => vi.fn());
const render = vi.hoisted(() => vi.fn());

// Exercise the viewer and real simulation calculations without a GPU or network.
vi.mock("../site/node_modules/three/build/three.module.js", async (original) => ({
  ...await original<typeof import("three")>(),
  WebGLRenderer: class {
    shadowMap = {};
    info = { render: { triangles: 6 } };
    setPixelRatio() {}
    setSize() {}
    render = render;
  },
  PMREMGenerator: class {
    fromScene() { return {}; }
    dispose() {}
  },
}));
vi.mock("../site/node_modules/three/examples/jsm/controls/OrbitControls.js", async () => {
  const { Vector3 } = await import("../site/node_modules/three/build/three.module.js");
  return { OrbitControls: class {
    target = new Vector3();
    addEventListener() {}
    update() {}
    rotateLeft = turns;
    rotateUp = turns;
  } };
});

const mesh = (name: string, group: string) => [name, "orange", group, "", "", [[0,0,0],[0,1,0],[0,0,1]], [[0,1,2]]];
const model = gzipSync(JSON.stringify([
  mesh("print-gauge", "gauge"), mesh("Supply", "reservoir"), mesh("Soil", "pot"),
  mesh("print-plinth", "plinth"), mesh("print-tower", "tower"), mesh("print-target", "target"),
]));

async function viewer(project: string, lang = "ja", hash = "", error = "") {
  vi.resetModules();
  const root = parse(template);
  const doc = {
    documentElement: { lang }, body: root.querySelector("body"), activeElement: null,
    getElementById: (id: string) => adapt(root.getElementById(id)),
    createElement: (tag: string) => adapt(parse("<" + tag + "></" + tag + ">").firstChild),
    querySelectorAll: (selector: string) => root.querySelectorAll(selector).map(adapt),
  };
  // Give the HTML parser just the DOM methods used by the viewer.
  function adapt(el: any) {
    if (!el || el.dataset) return el;
    el.dataset = {};
    el.parentElement = el.parentNode;
    el.value = el.getAttribute("value") ?? "";
    el.append = (node: any) => { el.appendChild(node); node.parentElement = el; };
    el.replaceChildren = () => { el.innerHTML = ""; };
    el.focus = () => { doc.activeElement = el; };
    el.click = () => { if (!el.disabled) { el.focus(); el.onclick(); } };
    return el;
  }
  adapt(doc.body);
  const get = doc.getElementById;
  const data = JSON.parse(readFileSync("site/lib/robot-guides/" + project + ".json", "utf8"));
  const fetch = vi.fn(async (url: string) => {
    if (url === error) return new Response("", { status: 404 });
    if (url === "model.bin") return new Response(model);
    if (url === "sequence.json" || url === "sequence.ja.json") return Response.json(data[url === "sequence.json" ? "en" : "ja"]);
    throw Error("Unexpected request " + url);
  });
  const frame = vi.fn();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("location", { hash, pathname: "/robot-guides/" + project + "/viewer.html" });
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("ResizeObserver", class { observe() {} });
  vi.stubGlobal("requestAnimationFrame", frame);
  await import("../site/scripts/robot-guides/lab.js");
  await vi.waitFor(() => expect(doc.body.dataset.ready === "yes" || get("simulate").disabled).toBe(true), { interval: 5, timeout: 500 });
  const input = (id: string, value: number) => { get(id).value = String(value); get(id).oninput(); };
  return { get, doc, fetch, data, input, frame };
}

afterEach(() => { render.mockClear(); turns.mockClear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("standalone guide labs", () => {
  it("retains the English template and original spoken and written controls", async () => {
    expect(template).toContain('<html lang="en">');
    expect(template).toContain('src="../lab.js"');
    const { get, fetch, data } = await viewer("voice-assistant", "en", "#step-5");
    expect(fetch).toHaveBeenCalledWith("sequence.json");
    expect(get("title").textContent).toBe(data.en.steps[4].title);
    expect(get("label").textContent).toContain("BOOT is orange here");
    get("simulate").click();
    expect(get("title").textContent).toBe("Will it tip?");
    expect(get("output").textContent).toContain("Stable");
  });

  it.each(Object.keys(guideSteps))("loads all Japanese steps and view annotations for %s", async project => {
    const { get, fetch, doc, data } = await viewer(project);
    expect(fetch).toHaveBeenCalledWith("sequence.ja.json");
    expect(get("build").textContent).toBe("組み立て");
    expect(get("title").textContent).toBe(data.ja.title);
    expect(get("minus").getAttribute("aria-label")).toContain("縮小");
    expect(get("detail").textContent).toContain("造形データ");
    get("separate").click();
    expect(get("separate").textContent).toContain("組み戻す");
    for (const [i, step] of data.ja.steps.entries()) {
      get("steps").querySelectorAll("button")[i].click();
      expect(get("title").textContent).toBe(step.title);
      expect(get("output").textContent).toBe(step.check);
      expect(get("summary").textContent).toContain(step.actions[0]);
      const note = guideSteps[project].steps[i + 1]?.note;
      if (note) {
        expect(get("label").textContent).not.toContain(note);
        expect(get("label").textContent).toMatch(/ · [^·]*[ぁ-龯]/);
      }
      const active = get("steps").querySelector('[aria-pressed="true"]');
      expect(active.getAttribute("aria-label")).toContain(step.title);
      expect(doc.activeElement).toBe(active);
    }
    get("draw").click();
    expect(get("paper").src).toBe(data.ja.steps[9].plate + ".ja.svg");
    expect(get("paper").alt).toContain("図面");
    get("simulate").click();
    expect(get("label").textContent).toContain("実機未接続");
    expect(get("detail").textContent).toContain(data.ja.limits);
    expect(get("settings").textContent).toMatch(/[ぁ-龯]/);
    for (const slider of get("settings").querySelectorAll("input")) {
      expect(get("settings").querySelector('label[for="' + slider.id + '"]').textContent).toMatch(/[ぁ-龯]/);
      expect(slider.getAttribute("aria-valuetext")).toBeTruthy();
    }
    expect(get("output").textContent).toMatch(/[ぁ-龯]/);
  });

  it("distinguishes liquid shortfall from overflow in the seven-day model", async () => {
    const { get, input } = await viewer("plant-caretaker", "ja", "#simulate");
    input("dose", 80); input("threshold", 95); input("supply", 200);
    expect(get("output").textContent).toContain("あふれ");
    expect(get("output").textContent).toContain("給水見送り");
    expect(get("output").dataset.warn).toBe("yes");
    expect(get("progressVal").textContent).toContain("7日");
    get("play").click();
    expect(get("play").textContent).toBe("一時停止");
    expect(get("output").getAttribute("aria-live")).toBe("off");
    get("play").click();
    expect(get("output").getAttribute("aria-live")).toBe("polite");
  });

  it("updates both scanner passes and returns from the experiment to assembly", async () => {
    const { get, input } = await viewer("3d-scanner", "ja", "#simulate");
    const scene = render.mock.lastCall![0];
    expect(scene.getObjectByProperty("type", "Line").visible).toBe(true);
    input("views", 4);
    expect(get("progress").max).toBe(8);
    expect(get("progressVal").textContent).toContain("8枚");
    expect(get("progress").getAttribute("aria-valuetext")).toContain("8枚");
    expect(get("output").textContent).toContain("仰角 35°");
    get("build").click();
    expect(get("title").textContent).toContain("スキャナー");
  });

  it("labels tip and slide thresholds and allows keyboard camera movement", async () => {
    const { get, input } = await viewer("voice-assistant", "ja", "#simulate");
    input("angle", 45);
    expect(get("output").textContent).toContain("先に滑る");
    get("bare").click();
    expect(get("output").textContent).toContain("先に転倒");
    const preventDefault = vi.fn();
    get("view").onkeydown({ key: "ArrowLeft", preventDefault });
    expect(preventDefault).toHaveBeenCalled();
    expect(turns).toHaveBeenCalled();
  });

  it("shows a camera target outside the field, then starts and stops a sweep", async () => {
    const { get, input } = await viewer("tracking-camera", "ja", "#simulate");
    input("fov", 30); input("offset", 300);
    expect(get("output").textContent).toContain("画角外");
    get("play").click();
    expect(get("play").textContent).toContain("一時停止");
    expect(get("output").getAttribute("aria-live")).toBe("off");
    input("offset", 0);
    expect(get("play").textContent).toContain("開始");
    expect(get("output").getAttribute("aria-live")).toBe("polite");
    expect(get("offset").getAttribute("aria-valuetext")).toBe("0 mm");
  });

  it("returns to the overview from drawing one without showing an unnumbered plate", async () => {
    const { get } = await viewer("tracking-camera");
    get("draw").click();
    get("actions").querySelector("button").click();
    expect(get("build").getAttribute("aria-pressed")).toBe("true");
    expect(get("paper").hidden).toBe(true);
  });

  it.each([
    ["3d-scanner", "Run scan", "of area seen twice"],
    ["plant-caretaker", "Run week", "mL left"],
    ["tracking-camera", "Start sweep", "Centered"],
  ])("keeps the English controls and readouts for %s", async (project, play, output) => {
    const { get } = await viewer(project, "en", "#simulate");
    expect(get("play").textContent).toBe(play);
    expect(get("output").textContent).toContain(output);
  });

  it("keeps drawings and the PDF accessible after a model failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { get } = await viewer("tracking-camera", "ja", "#simulate", "model.bin");
    expect(get("simulate").disabled).toBe(true);
    expect(get("actions").querySelector("#play")).toBeNull();
    expect(get("detail").innerHTML).toContain("guide.ja.pdf");
    get("draw").click();
    expect(get("paper").hidden).toBe(false);
    get("build").click();
    expect(get("bar").hidden).toBe(true);
    expect(get("label").textContent).toContain("3D");
  });

  it("retains downloadable instructions when the Japanese sequence cannot load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { get } = await viewer("tracking-camera", "ja", "", "sequence.ja.json");
    expect(get("output").textContent).toContain("読み込めません");
    expect(get("detail").innerHTML).toContain("guide.ja.pdf");
    expect(get("bar").hidden).toBe(true);
    expect(get("simulate").disabled).toBe(true);
  });
});
