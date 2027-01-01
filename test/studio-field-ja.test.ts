import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as T from "three";
import { zipSync, unzipSync, strFromU8 } from "../site/node_modules/three/examples/jsm/libs/fflate.module.js";
import { copyFor, guides } from "../site/lib/robot-guides";
import printing from "../site/lib/robot-guides/printing.json";

function project(slug: string, ja: boolean) {
  const copy = copyFor(guides.find(g => g.slug === slug)!, ja ? "ja" : "en");
  const image = "/robot-guides/" + slug + "/poster.jpg";
  const prints = JSON.parse(readFileSync("site/public/robot-guides/" + slug + "/print.json", "utf8")).parts
    .map((part: { id: keyof typeof printing }) => ({ ...part, copy: printing[part.id][ja ? 1 : 0] }));
  return { ...copy, slug, image, prints, diagrams: {}, notices: "Original license",
    packFiles: ["guide.pdf", "checklist.csv", "connections.csv", "plinth.3mf"] };
}

// Exercise the actual project controller with a tiny CAD fixture, no GPU or network.
async function bench(ja: boolean, storage = new Map<string, string>()) {
  vi.resetModules();
  vi.stubGlobal("location", { search: ja ? "?lang=ja" : "" });
  const { makeField } = await import("../site/studio/field.js");
  const doc = project("voice-assistant", ja);
  const elements: Record<string, any> = {};
  const el = (id: string) => elements[id] ??= { classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, setAttribute() {} };
  const downloads: { name: string; href: string }[] = [];
  const blobs: Blob[] = [];
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => { blobs.push(blob as Blob); return "blob:local"; });
  vi.stubGlobal("document", { body: el("body"), querySelectorAll: () => [], getElementById: el,
    createElement: () => ({ href: "", download: "", click() { downloads.push({ name: this.download, href: this.href }); } }) });
  vi.stubGlobal("localStorage", { getItem: (k: string) => storage.get(k), setItem: (k: string, v: string) => storage.set(k, v) });
  vi.stubGlobal("innerHeight", 600);
  vi.stubGlobal("innerWidth", 320);
  const cad = [["test", "board", "board", 1, "part", [[0,0,0],[0,1,0],[0,0,1]], [[0,1,2]]]];
  vi.stubGlobal("fetch", async (url: string) => new Response(url.endsWith(".zip")
    ? zipSync({ "guide.pdf": new Uint8Array(url.endsWith(".ja.zip") ? [1, 2] : [3, 4]) }) : JSON.stringify(cad)));
  const field = makeField({ docs: [doc], T, zipSync, unzipSync, scene: new T.Scene(), cam: new T.PerspectiveCamera(),
    controls: { target: new T.Vector3(), update() {} }, props: [], start() {}, finish() {}, dirty() {} });
  function panel(pane: string) {
    el("sections").onclick({ target: { dataset: { pane } } });
    return el("scrollGuide").innerHTML as string;
  }
  return { field, el, doc, panel, downloads, blobs };
}

describe("Studio guide localization", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("uses Japanese actions with the same part keys, progress, and binary asset URLs as English", async () => {
    const store = new Map<string,string>();
    const en = await bench(false, store);
    await en.field.launch();
    expect(en.panel("step")).toContain("CHECK BEFORE MOVING ON");
    expect(en.panel("step")).toContain("/voice-assistant/viewer.html#step-1");
    expect(en.panel("test")).toContain("/voice-assistant/viewer.html#simulate");
    en.panel("step");
    en.el("done").onclick();
    en.el("scrollGuide").onchange({ target: { dataset: { item: "part/kit" } } });
    const { field, el, panel, doc } = await bench(true, store);
    await field.launch();
    expect(el("sourceGuide").href).toBe("https://www.hackshop.dev/ja/guides/voice-assistant");
    expect(el("fullKit").href).toBe("https://www.hackshop.dev/robot-guides/voice-assistant/kit.zip");
    expect(el("done").textContent).toContain("確認済");
    expect(el("choices").innerHTML).not.toContain("STEPS");
    expect(panel("step")).toContain(doc.steps[0].check);
    expect(panel("step")).toContain("次に進む前に");
    expect(panel("step")).toContain("/voice-assistant/viewer.ja.html#step-1");
    expect(panel("test")).toContain("/voice-assistant/viewer.ja.html#simulate");
    expect(panel("test")).not.toContain("（英語）");
    expect(panel("kit")).toContain('data-item="part/kit" checked');
    expect(panel("kit")).toContain("部品");
    expect(panel("print")).toContain("積層");
    expect(panel("test")).toContain("実機");
    el("gNext").onclick();
    expect(el("scrollGuide").innerHTML).toContain("plinth.3mf");
  });

  it("keeps project IDs, source drawings and machine fields intact in the Japanese workshop ZIP", async () => {
    const { field, blobs, downloads } = await bench(true);
    const doc = project("tracking-camera", true);
    await field.pack(doc, { passed: true });
    expect(downloads[0].name).toBe("tracking-camera-workshop.zip");
    const files = unzipSync(new Uint8Array(await blobs[0].arrayBuffer()));
    const how = strFromU8(files["START-HERE.md"]);
    expect(how).toContain("実機");
    expect(how).toContain("## 部品");
    expect(how.match(/^### [0-9]+\. /gm)).toHaveLength(10);
    expect(how).toContain("("+doc.steps[0].plate+".svg)");
    expect(Array.from(files["guide.pdf"])).toEqual([1,2]);
    expect(JSON.parse(strFromU8(files["plan.json"]))).toMatchObject({
      project: "tracking-camera", physicalTest: false, guide: "https://www.hackshop.dev/ja/guides/tracking-camera",
    });
    expect(JSON.parse(strFromU8(files["simulation.json"]))).toEqual({ passed: true });
  });

  it("exports a Japanese bench list and plan without contaminating the original download allowlist", async () => {
    const { field, el, doc, blobs, downloads } = await bench(true);
    await field.launch(["voice-assistant", 2]);
    el("scrollGuide").onclick({ target: { id: "makeList", dataset: {}, hasAttribute: () => false } });
    expect(await blobs[0].text()).toContain("/ja/guides/voice-assistant#step-2");
    expect(await blobs[0].text()).toContain("造形");
    expect(await blobs[0].text()).toContain("/guide.ja.pdf");
    expect(await blobs[0].text()).toContain("/checklist.ja.csv");
    expect(await blobs[0].text()).toContain("/connections.ja.csv");
    expect(await blobs[0].text()).toContain(".ja.svg");
    el("handoff").onclick();
    expect(JSON.parse(await blobs[1].text())).toMatchObject({ slug: "voice-assistant", resumeStep: 2, physicallyVerified: false });
    const handoff = JSON.parse(await blobs[1].text());
    expect(handoff.steps.every((step: { drawing: string }) => step.drawing.endsWith(".ja.svg"))).toBe(true);
    expect(handoff.downloads).toContain("https://www.hackshop.dev/robot-guides/voice-assistant/guide.ja.pdf");
    field.oneFile(doc, "../other.pdf");
    field.oneFile(doc, "plinth.3mf");
    field.oneFile(doc, "checklist.csv");
    expect(downloads.slice(2)).toEqual([
      { name: "voice-assistant-plinth.3mf", href: "/robot-guides/voice-assistant/plinth.3mf" },
      { name: "voice-assistant-checklist.ja.csv", href: "/robot-guides/voice-assistant/checklist.ja.csv" },
    ]);
  });

  it("uses the same supply and step choices as the written guide, keeping unrelated guides", async () => {
    const key = "hackshop-workshop-projects-1";
    const saved = new Map([
      [key, JSON.stringify({ "3d-scanner": { last: 2, checkedSteps: [1] } })],
      ["hackshop-guide-01-Voice-assistant", JSON.stringify(["kit"])],
    ]);
    const { field, el, panel } = await bench(true, saved);
    await field.launch(["voice-assistant", "2"]);
    expect(panel("kit")).toContain('data-item="part/kit" checked');
    el("scrollGuide").onchange({ target: { dataset: { item: "part/usb" } } });
    panel("step");
    el("done").onclick();
    expect(JSON.parse(saved.get(key)!)).toMatchObject({
      "3d-scanner": { last: 2, checkedSteps: [1] },
      "voice-assistant": { last: 1, checkedSteps: [2], packed: ["part/kit", "part/usb"] },
    });
  });

  it("cannot turn a saved checklist into a claim of physical validation or overwrite a guide link", async () => {
    const store = new Map([["hackshop-workshop-projects-1", JSON.stringify({
      "voice-assistant": { last: 1, packed: ["part/kit"], checkedSteps: [1], physicalTest: true,
        guide: "https://example.org", project: "bad", slug: "bad" },
    })]]);
    const { field, doc, el, blobs } = await bench(true, store);
    await field.launch();
    await field.pack(doc);
    const files = unzipSync(new Uint8Array(await blobs[0].arrayBuffer()));
    expect(JSON.parse(strFromU8(files["plan.json"]))).toMatchObject({
      physicalTest: false, project: doc.slug, checkedSteps: [1], packed: ["part/kit"],
      guide: "https://www.hackshop.dev/ja/guides/voice-assistant",
    });
    el("handoff").onclick();
    expect(JSON.parse(await blobs[1].text())).toMatchObject({
      physicallyVerified: false, slug: doc.slug, project: doc.title, resumeStep: 2,
    });
  });

  it("renders labels and print fields as text even with markup in project data", async () => {
    const { field, doc, panel } = await bench(true);
    doc.steps[0].title = '<em>見出し</em>';
    doc.prints[0].quantity = '<em>数量</em>';
    doc.prints[0].layer = '<em>高さ</em>';
    await field.launch();
    expect(panel("step")).toContain("&lt;em&gt;見出し");
    expect(panel("print").includes("<em>")).toBe(false);
  });
});
