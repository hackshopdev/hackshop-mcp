import { createElement } from "../site/node_modules/react";
import { createRoot, type Root } from "../site/node_modules/react-dom/client";
import { flushSync } from "../site/node_modules/react-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import BenchViewer from "@/components/bench/BenchViewer";
import GalleryTools from "@/components/bench/GalleryTools";
import { Box3, BoxGeometry, Group, Mesh, PerspectiveCamera, type WebGLRenderer } from "three";
import { ExplodedViewer } from "@/components/exploded/ExplodedViewer";
import { BoardDrawingButton } from "@/components/exploded/BoardDrawingButton";
import { SharePublic } from "@/components/SharePublic";
import { DirectoryLanguageProvider, useDirectoryLanguage, usePublishDirectoryLanguage } from "@/components/lang/DirectoryLanguage";
import { m5StickS3 } from "@/lib/models/boards/m5stack-sticks3";
import { resolveObjectURL } from "node:buffer";

// A small event surface for the real React components and OrbitControls. No
// browser, GPU, remote assets or frame loop are needed to exercise input.
class Surface extends EventTarget {
  style = {};
  children: Surface[] = [];
  attrs: Record<string, string> = {};
  textContent = "";
  href = "";
  click() { if (this.tagName === "A") download = resolveObjectURL(this.href); }
  parentNode?: Surface;
  nodeType = 1;
  tagName: string;
  clientWidth = 320;
  clientHeight = 320;
  constructor(public nodeName: string) { super(); this.tagName = nodeName.toUpperCase(); }
  get ownerDocument() { return document; }
  getRootNode() { return document; }
  setAttribute(key: string, value: string) { this.attrs[key] = String(value); }
  removeAttribute(key: string) { delete this.attrs[key]; }
  appendChild(child: Surface) { this.children.push(child); child.parentNode = this; }
  insertBefore(child: Surface, next: Surface) { this.children.splice(this.children.indexOf(next), 0, child); child.parentNode = this; }
  removeChild(child: Surface) { this.children.splice(this.children.indexOf(child), 1); }
  remove() { this.parentNode?.removeChild(this); }
  getContext() { return null; }
  get options() { return this.children; }
  open = false;
  showModal() { this.open = true; }
  focus() {}
  close() { this.open = false; }
  closest(selector: string) { return this.tagName === selector.toUpperCase() ? this : null; }
  getBoundingClientRect() { return { width: 320, height: 320, top: 0, left: 0 }; }
  all(): Surface[] { return [this, ...this.children.flatMap(child => child.all())]; }
  testId(id: string) { return this.all().find(node => node.attrs["data-testid"] === id)!; }
  // React delegates pointer and click events to its root.
  dispatchTo(target: Surface, type: string, fields: object = {}) {
    const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), fields);
    Object.defineProperty(event, "target", { value: target });
    flushSync(() => this.dispatchEvent(event));
  }
  send(type: string, fields: object) {
    const event = Object.assign(new Event(type, { cancelable: true }), fields);
    this.dispatchEvent(event);
    return event;
  }
}

vi.mock("../site/node_modules/three/build/three.module.js", async original => ({
  ...(await original<object>()),
  WebGLRenderer: class {
    domElement = new Surface("canvas");
    constructor() { if (!webgl) throw new Error("WebGL unavailable"); }
    setPixelRatio() {}
    setSize() {}
    dispose() {}
    forceContextLoss() {}
  },
}));
vi.mock("../site/node_modules/three/examples/jsm/loaders/GLTFLoader.js", () => ({ GLTFLoader: class { load() {} } }));
vi.mock("@/lib/models/studio", () => ({
  STUDIO_PRESETS: { standard: {} },
  createStudio: () => ({ frame() {}, dispose() {} }),
}));

let root: Root;
let download: Blob | undefined;
let webgl = true;
function mount(view: ReturnType<typeof createElement>, start = "/gallery") {
  const host = new Surface("div");
  const location = new URL(start, "https://www.hackshop.dev");
  const history = {
    state: { keep: "navigation" },
    replaceState: vi.fn((state, _title, href) => { history.state = state; location.href = new URL(href,location).href; }),
    pushState: vi.fn((state, _title, href) => { history.state = state; location.href = new URL(href,location).href; }),
    back: vi.fn(),
  };
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    location, history, HTMLIFrameElement: class {}, matchMedia: () => ({ matches: true }), clearTimeout, setTimeout,
  }));
  vi.stubGlobal("Element", Surface);
  vi.stubGlobal("document", Object.assign(new EventTarget(), {
    documentElement: new Surface("html"),
    body: new Surface("body"),
    createElementNS: (_ns: string, tag: string) => new Surface(tag),
    createElement: (tag: string) => new Surface(tag),
    createTextNode: (text: string) => Object.assign(new Surface("#text"), { nodeType: 3, nodeValue: text }),
  }));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  root = createRoot(host as unknown as Element);
  flushSync(() => root.render(view));
  return host;
}
afterEach(async () => {
  root?.unmount();
  // Let the React scheduler finish the commit before removing its window.
  await new Promise(resolve => setImmediate(resolve));
  vi.unstubAllGlobals();
  download = undefined;
  webgl = true;
});

function board(withStand = false) {
  // A real board part and its optional CAD accessory, with no display texture.
  const parts = m5StickS3.parts.filter(part => part.id === "front-button" || (withStand && part.id === "printed-stand"))
    .map(part => part.stl ? { ...part, stl: "https://example.invalid/stand.stl" } : part);
  return mount(createElement(ExplodedViewer, { model: { ...m5StickS3, parts } }));
}

describe("assembled GLB download", () => {
  const stl = `solid plate
facet normal 0 0 1
outer loop
vertex 0 0 0
vertex 12 0 0
vertex 0 8 0
endloop
endfacet
endsolid plate`;

  function downloadingBoard() {
    const pending: Array<(response: Response) => void> = [];
    vi.stubGlobal("fetch", (request: Request) => {
      if (request.url !== "https://example.invalid/stand.stl") throw new Error("Unexpected asset");
      return new Promise<Response>(resolve => pending.push(resolve));
    });
    vi.stubGlobal("ProgressEvent", Event);
    // GLTFExporter uses a browser FileReader to turn its GLB blob into bytes.
    vi.stubGlobal("FileReader", class {
      result?: ArrayBuffer;
      onloadend?: () => void;
      async readAsArrayBuffer(blob: Blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
    });
    const host = board(true);
    const glb = () => host.all().find(node => node.tagName === "BUTTON" && node.textContent.includes(".glb"))!;
    async function respond(response: Response) {
      await vi.waitFor(() => expect(pending.length).toBe(1));
      await vi.waitFor(() => expect(host.all().some(node => node.textContent === "Loading 3D model")).toBe(false));
      const disabled = "disabled" in glb().attrs;
      pending.shift()!(response);
      return disabled;
    }
    return { host, glb, respond };
  }

  it("waits for the stand and exports the loaded triangles instead of the placeholder box", async () => {
    const { host, glb, respond } = downloadingBoard();
    const disabledBeforeLoad = await respond(new Response(stl));
    await vi.waitFor(() => expect("disabled" in glb().attrs).toBe(false));
    expect(disabledBeforeLoad).toBe(true);
    host.dispatchTo(glb(), "click");
    await vi.waitFor(() => expect(download?.type).toBe("model/gltf-binary"));
    const bytes = Buffer.from(await download!.arrayBuffer());
    expect(bytes.subarray(0, 4).toString()).toBe("glTF");
    const file = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    const stand = file.nodes.find((node: { name: string }) => node.name === "printed-stand");
    const position = file.meshes[stand.mesh].primitives[0].attributes.POSITION;
    expect(file.accessors[position].count).toBe(3);
  });

  it("prevents an incomplete export when CAD fails and enables it after a successful retry", async () => {
    const { host, glb, respond } = downloadingBoard();
    await respond(new Response("", { status: 503 }));
    const retry = () => host.all().find(node => node.tagName === "BUTTON" && /retry/i.test(node.textContent));
    await vi.waitFor(() => expect(retry()).toBeDefined(), { timeout: 500 });
    expect("disabled" in glb().attrs).toBe(true);
    host.dispatchTo(retry()!, "click");
    await respond(new Response(stl));
    await vi.waitFor(() => expect("disabled" in glb().attrs).toBe(false));
    expect(retry()).toBeUndefined();
  });

  it("explains a GLB preparation failure and allows another attempt", async () => {
    const { host, glb, respond } = downloadingBoard();
    await respond(new Response(stl));
    await vi.waitFor(() => expect("disabled" in glb().attrs).toBe(false));
    vi.stubGlobal("FileReader", class { constructor() { throw new Error("Reader unavailable"); } });
    host.dispatchTo(glb(), "click");
    await vi.waitFor(() => expect(host.all().some(node =>
      node.attrs.role === "status" && /glb/i.test(node.textContent))).toBe(true), { timeout: 500 });
    expect("disabled" in glb().attrs).toBe(false);
    expect(download).toBeUndefined();
  });
});

describe("drawing spacing", () => {
  it.each([
    { action: "untouched", toggles: 0, spacing: "100%" },
    { action: "explicitly collapsed", toggles: 2, spacing: "0%" },
  ])("opens a useful drawing when the model is $action", async ({ toggles, spacing }) => {
    const host = board();
    for (let i = 0; i < toggles; i++) host.dispatchTo(host.testId("explode-toggle"), "click");
    expect(host.testId("explode-toggle").attrs["aria-pressed"]).toBe("false");
    host.dispatchTo(host.testId("board-drawing-open"), "click");
    await vi.waitFor(() => expect(host.testId("board-drawing-dialog")?.open).toBe(true));
    expect(host.testId("board-drawing-spacing").attrs["aria-valuetext"]).toBe(spacing);
  });
});

describe("drawing links", () => {
  it("shows the compact copy confirmation only for a copied part and drops it on a new selection", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const path = "/models/brilliant-labs-halo#drawing=microdisplay";
    const host = mount(createElement(SharePublic, { path }));
    const button = host.all().find(el => el.tagName === "BUTTON")!;
    expect(button.attrs["data-copied"]).toBeUndefined();
    host.dispatchTo(button, "click");
    await vi.waitFor(() => expect(host.all().find(el => el.attrs.role === "status")?.textContent).toBe("Link copied"));
    const copied = new URL(writeText.mock.calls[0][0]);
    expect(copied.origin).toBe("https://www.hackshop.dev");
    expect(copied.pathname + copied.hash).toBe(path);
    expect(button.attrs["data-copied"]).toBe("true");
    flushSync(() => root.render(createElement(SharePublic, { path: "/models/brilliant-labs-halo#drawing" })));
    expect(button.attrs["data-copied"]).toBeUndefined();
  });

  it("restores the action after a copy without automatically sharing again", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const host = mount(createElement(SharePublic, {
      path: "/ja/use-cases/muse-assistant#reply-charm", label: "この作例を共有",
    }));
    const button = host.all().find(el => el.tagName === "BUTTON")!;
    const feedback = () => host.all().find(el => el.attrs.role === "status")?.textContent;
    const timers = vi.spyOn(window, "setTimeout");
    host.dispatchTo(button, "click");
    await vi.waitFor(() => expect(feedback()).toBe("リンクをコピーしました"));
    const reset = timers.mock.calls.find(([, delay]) => delay === 4000)?.[0];
    expect(typeof reset).toBe("function");
    if (typeof reset === "function") flushSync(() => reset());
    expect(feedback()).toBe("この作例を共有");
    expect(button.attrs["data-copied"]).toBeUndefined();
    expect(writeText).toHaveBeenCalledTimes(1);
    timers.mockRestore();
  });

  it("keeps directory language choices local to the public grid and only on the matching route", async () => {
    function Grid({ href }: { href: string | null }) {
      usePublishDirectoryLanguage(href);
      return null;
    }
    function Destination() {
      const ja = useDirectoryLanguage("/ja/gadgets");
      const en = useDirectoryLanguage("/gadgets");
      const unrelated = useDirectoryLanguage("/ja/gallery");
      return createElement("span", { "data-ja": ja, "data-en": en, "data-other": unrelated });
    }
    const page = (href?: string | null) => createElement(DirectoryLanguageProvider, { children: [
      createElement(Destination, { key: "header" }),
      href === undefined ? null : createElement(Grid, { href, key: "grid" }),
    ] });
    const target = "/ja/gadgets?kind=glasses&layout=list";
    const host = mount(page(target), "/gadgets?secret=never-send");
    const link = () => host.all().find(el => el.tagName === "SPAN")!.attrs;
    await vi.waitFor(() => expect(link()["data-ja"]).toBe(target));
    expect(link()["data-en"]).toBe("/gadgets");
    expect(link()["data-other"]).toBeUndefined();
    for (const href of [null, target, undefined]) {
      flushSync(() => root.render(page(href)));
      await vi.waitFor(() => expect(link()["data-ja"]).toBe(href || "/ja/gadgets"));
    }
  });

  function change(host: Surface, value: string) {
    const select = host.testId("board-drawing-part");
    Object.assign(select, { value });
    host.dispatchTo(select, "change");
  }
  async function waitForDrawing(host: Surface) {
    await vi.waitFor(() => expect(host.testId("board-drawing-dialog")?.open).toBe(true));
  }
  it.each(["", "/ja"])("keeps the browser and the highlighted part together on %s/models", async base => {
    const path = base + "/models/m5stack-sticks3?qa=1";
    const host = mount(createElement(BoardDrawingButton, { model: m5StickS3, ja: !!base }), path + "#drawing=front-button");
    await waitForDrawing(host);
    change(host, "lcd");
    expect(window.location.href).toBe("https://www.hackshop.dev" + path + "#drawing=lcd");
    expect(window.history.state).toEqual({keep:"navigation"});
    change(host, "");
    expect(window.location.hash).toBe("#drawing");
    expect(window.history.pushState).not.toHaveBeenCalled();
    const reset = host.all().find(node => node.tagName === "BUTTON" && node.textContent === (base ? "リセット" : "Reset"))!;
    host.dispatchTo(reset, "click");
    expect(window.location.hash).toBe("#drawing=front-button");
  });
  it("makes the Back button close a manually opened drawing and handles Forward", async () => {
    const host = mount(createElement(BoardDrawingButton, { model: m5StickS3, ja:false }), "/models/m5stack-sticks3");
    host.dispatchTo(host.testId("board-drawing-open"), "click");
    await waitForDrawing(host);
    expect(window.history.pushState).toHaveBeenCalledOnce();
    expect(window.location.hash).toBe("#drawing");
    change(host, "lcd");
    expect(window.history.pushState).toHaveBeenCalledOnce();
    window.location.hash = "";
    flushSync(() => window.dispatchEvent(new Event("hashchange")));
    await vi.waitFor(() => expect(host.testId("board-drawing-dialog")).toBeUndefined());
    window.location.hash = "#drawing=lcd";
    window.dispatchEvent(new Event("hashchange"));
    await waitForDrawing(host);
    expect(host.all().some(el => el.tagName === "STRONG" && el.textContent === m5StickS3.parts.find(p => p.id === "lcd")?.name)).toBe(true);
  });
  it("recognizes another valid part on the same page without keeping stale selection", async () => {
    const host = mount(createElement(BoardDrawingButton, { model: m5StickS3, ja:false }), "/models/m5stack-sticks3#drawing=front-button");
    await waitForDrawing(host);
    window.location.hash = "#drawing=lcd";
    flushSync(() => window.dispatchEvent(new Event("hashchange")));
    await vi.waitFor(() => expect(host.all().some(el => el.tagName === "STRONG" && el.textContent === m5StickS3.parts.find(p => p.id === "lcd")?.name)).toBe(true));
  });
  it.each(["/gallery#view=m5stack-sticks3", "/models/m5stack-sticks3#sources", "/studio"])(
    "leaves a host page and unrelated fragments alone at %s", async path => {
      const host = mount(createElement(BoardDrawingButton, { model: m5StickS3, ja:false }), path);
      host.dispatchTo(host.testId("board-drawing-open"), "click");
      await waitForDrawing(host);
      change(host, "lcd");
      expect(window.location.href).toBe("https://www.hackshop.dev" + path);
      expect(window.history.pushState).not.toHaveBeenCalled();
      expect(window.history.replaceState).not.toHaveBeenCalled();
    }
  );
});

describe("exploded model selection", () => {
  it("allows keyboard orbit and zoom on the focused canvas without hijacking browser zoom", () => {
    const canvas = board().testId("model-canvas");
    expect(canvas.attrs.tabindex).toBe("0");
    expect(canvas.send("keydown", { key: "ArrowRight" }).defaultPrevented).toBe(true);
    expect(canvas.send("keydown", { key: "-" }).defaultPrevented).toBe(true);
    expect(canvas.send("keydown", { key: "-", ctrlKey: true }).defaultPrevented).toBe(false);
  });
  function selectedBoard() {
    const host = board();
    const button = host.all().find(node => node.attrs["data-part-id"] === "front-button")!;
    host.dispatchTo(button, "click");
    expect(button.attrs["aria-pressed"]).toBe("true");
    const pointer = (type: string, pointerId: number, x = 5) => host.dispatchTo(host.testId("model-canvas"), type, {
      pointerType: "touch", pointerId, isPrimary: pointerId === 1, button: 0, clientX: x, clientY: 5,
    });
    return { pointer, button };
  }

  it("keeps a selection when a pinch ends with a stationary second finger", () => {
    const { pointer, button } = selectedBoard();
    pointer("pointerdown", 1, 100);
    pointer("pointerdown", 2);
    pointer("pointermove", 1, 200);
    pointer("pointerup", 2);
    pointer("pointerup", 1, 200);
    expect(button.attrs["aria-pressed"]).toBe("true");
  });

  it("ignores a cancelled gesture, then still clears the selection on a fresh tap outside the model", () => {
    const { pointer, button } = selectedBoard();
    pointer("pointerdown", 1);
    pointer("pointercancel", 1);
    pointer("pointerup", 1);
    expect(button.attrs["aria-pressed"]).toBe("true");
    pointer("pointerdown", 1);
    pointer("pointerup", 1);
    expect(button.attrs["aria-pressed"]).toBe("false");
  });

  it("does not mistake an orbit ending at its starting point for a tap", () => {
    const { pointer, button } = selectedBoard();
    pointer("pointerdown", 1);
    pointer("pointermove", 1, 70);
    pointer("pointerup", 1);
    expect(button.attrs["aria-pressed"]).toBe("true");
  });
});

describe("gallery controls", () => {
  function gallery(inGallery = true) {
    const host = mount(createElement(BenchViewer, { deviceId: "example", file: "/example.glb", label: "Example", folder: "example", gallery: inGallery }));
    return host.all().find(node => node.tagName === "CANVAS")!;
  }

  it.each([true, false])("offers the available model download without promising a video when WebGL is unavailable (ja %s)", async ja => {
    webgl = false;
    const host = mount(createElement(BenchViewer, { deviceId: "example", file: "/example.glb", label: "Example", folder: "example", gallery: true, ja }));
    const status = () => host.all().find(node => node.attrs.role === "status")?.textContent;
    await vi.waitFor(() => expect(status()).toMatch(ja ? /ダウンロード/ : /download/));
    expect(status()).not.toMatch(/動画|video/i);
  });

  it.each([true, false])("keeps vertical touch scrolling available on the model (gallery %s)", inGallery => {
    expect(gallery(inGallery).style).toMatchObject({ touchAction: "pan-y" });
  });

  it("lets ordinary scroll reach the page but lets OrbitControls consume pinch zoom", () => {
    const canvas = gallery();
    const wheel = (ctrlKey: boolean) => {
      const event = canvas.parentNode!.send("wheel", { deltaY: 40, deltaMode: 0, ctrlKey });
      if (!event.cancelBubble) canvas.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(wheel(false)).toBe(false);
    expect(wheel(true)).toBe(true);
  });

  it("leaves browser zoom and history shortcuts alone while handling unmodified model keys", () => {
    const stage = gallery().parentNode!;
    for (const fields of [{ key: "=", ctrlKey: true }, { key: "-", metaKey: true }, { key: "ArrowLeft", altKey: true }]) {
      expect(stage.send("keydown", fields).defaultPrevented).toBe(false);
    }
    expect(stage.send("keydown", { key: "+" }).defaultPrevented).toBe(true);
    expect(stage.send("keydown", { key: "ArrowUp" }).defaultPrevented).toBe(true);
  });

  it("checks the release position even if a fast drag produced no pointermove events", () => {
    const canvas = new Surface("canvas");
    const camera = new PerspectiveCamera(45, 1, .01, 50);
    camera.position.z = 5;
    camera.updateMatrixWorld();
    const first = new Mesh(new BoxGeometry(1, 1, 1));
    const second = first.clone();
    second.position.x = 1.5;
    const model = new Group().add(first, second);
    mount(createElement(GalleryTools, {
      session: {
        model, camera, bounds: new Box3().setFromObject(model),
        renderer: { domElement: canvas } as unknown as WebGLRenderer, frame() {}, preview() {},
      },
      deviceId: "example", label: "Example", ja: false, privateView: true,
    }));
    const pointer = { isPrimary: true, pointerId: 1, button: 0, clientY: 160 };
    canvas.send("pointerdown", { ...pointer, clientX: 50 });
    canvas.send("pointerup", { ...pointer, clientX: 160 });
    expect(second.visible).toBe(true);
    canvas.send("pointerdown", { ...pointer, clientX: 160 });
    canvas.send("pointerup", { ...pointer, clientX: 160 });
    expect(second.visible).toBe(false);
  });
});
