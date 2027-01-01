import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copyFor, guides } from "../site/lib/robot-guides";

const { parse } = createRequire(import.meta.url)("../site/node_modules/next/dist/compiled/node-html-parser");
const template = readFileSync("site/scripts/robot-guides/viewer.html", "utf8");
const projects = ["camera-rover", "twin-arm-table"];

// Drive the real standalone viewer with the published book in the no-WebGL
// fallback. All assets stay local and the simulation fixture is inert HTML.
async function viewer(slug: string, ja = true, hash = "", store = new Map<string, string>(), title?: string) {
  vi.resetModules();
  const dir = "site/public/robot-guides/" + slug + "/";
  const book = JSON.parse(parse(readFileSync(dir + "viewer.html", "utf8")).getElementById("book").textContent);
  if (ja) Object.assign(book, copyFor(guides.find(g => g.slug === slug)!, "ja"));
  if (title) book.steps[0].title = title;
  const root = parse(template.replace('lang="en"', ja ? 'lang="ja"' : 'lang="en"')
    .replace("__BOOK__", () => JSON.stringify(book).replaceAll("<", "\\u003c")));
  root.documentElement = root.querySelector("html");
  root.documentElement.lang = root.documentElement.getAttribute("lang");
  const get = (id: string) => root.getElementById(id);
  const click = (id: string) => get(id).onclick();
  for (const el of root.querySelectorAll("*")) {
    const attr = el.getAttribute.bind(el);
    el.getAttribute = (key: string) => key.endsWith("-ja") ? attr(key) ?? null : attr(key);
  }
  get("modal").showModal = () => { get("modal").open = true; };
  get("modal").close = () => { get("modal").open = false; };
  get("paper").scrollTo = () => {};
  get("lab").style = {};
  const page = { scrollTo() {}, parent: {} };
  vi.stubGlobal("window", page);
  vi.stubGlobal("location", { hash, search: ja ? "?lang=en" : "?lang=ja" });
  vi.stubGlobal("document", root);
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key), setItem: (key: string, v: string) => store.set(key, v) });
  vi.stubGlobal("fetch", async (url: string) => url === "lab.bin"
    ? new Response(gzipSync("<p>Simulation</p>")) : new Response(null, { status: 503 }));
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  await import("../site/scripts/robot-guides/player.js");
  if (hash === "#simulate") {
    await vi.waitFor(() => expect(get("lab").src).toMatch(/^blob:/));
    URL.revokeObjectURL(get("lab").src.split("#")[0]);
  } else {
    await new Promise(resolve => setImmediate(resolve));
  }
  return { get, click, root, book, dir };
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("standalone guide viewer", () => {
  it.each(projects)("localizes the %s cover, controls and fallback without changing the technical slug", async slug => {
    const { get, click, root, book } = await viewer(slug);
    expect(get("page").textContent).toContain(book.description);
    expect(get("page").textContent).not.toContain(book.intro);
    expect(get("cover").getAttribute("aria-label")).toMatch(/ガイド/);
    expect(get("tag").textContent).toContain("静止画");
    expect(get("pdf").download).toBe(book.slug + ".ja.pdf");
    expect(get("start").textContent).toContain("組み立て");
    click("start");
    expect(get("stitle").textContent).toBe(book.steps[0].title);
    expect(get("next").textContent).toMatch(/次/);
    expect(root.querySelector('[aria-current="true"]').getAttribute("title")).toBe(book.steps[0].title);
    expect(get("photo").hidden).toBe(false);
  });

  it.each(projects)("keeps every %s step link and drawing available with technical dimensions intact", async slug => {
    const { get, click, root, book, dir } = await viewer(slug, true, "#step-1");
    for (const [index, step] of book.steps.entries()) {
      expect(get("stitle").textContent).toBe(step.title);
      for (const file of root.querySelectorAll("a[download]")) {
        expect(existsSync(dir + (file.getAttribute("href") ?? file.href)), file.toString()).toBe(true);
      }
      click("drawing");
      const drawing = get("paper");
      expect(drawing.textContent).toContain("単位");
      const numbers = (value: string) => value.match(/\d+(?:\.\d+)?/g);
      const labels = (el: any) => el.querySelectorAll("text").map((t: any) => numbers(t.textContent));
      expect(labels(drawing), step.plate).toEqual(labels(parse(book.sheets[step.plate])));
      if (index < 9) click("next");
    }
    expect(get("next").textContent).toContain("実験へ");
    expect(get("next").textContent).not.toContain("英語");
  });

  it.each(projects)("keeps %s engineering legends readable without requiring English", async slug => {
    const { book } = await viewer(slug);
    const { translateDrawing } = await import("../site/scripts/robot-guides/player-locale.js");
    const names = ["LeRobot", "Python SDK", "Bluetooth LE", "Create 3", "Pixel 3a"];
    for (const [plate, svg] of Object.entries(book.sheets)) {
      const sheet = parse(svg);
      translateDrawing(sheet);
      for (const label of sheet.querySelectorAll("text")) {
        const text = label.textContent.trim();
        if (!/[a-zA-Z]{2}/.test(text) || names.includes(text)) continue;
        expect(text, plate).toMatch(/[ぁ-んァ-ン一-龠]/);
      }
    }
  });

  it("shares the saved checklist between English and Japanese and resolves both aliased files", async () => {
    const store = new Map<string, string>();
    const en = await viewer("camera-rover", false, "#checklist", store);
    expect(en.get("pdf").href).toBe("guide.pdf");
    expect(en.get("parts").textContent).toBe("Checklist");
    expect(en.get("start").textContent).toContain("Start assembly");
    en.get("list").onchange({ target: { value: "R1", checked: true } });
    const { get } = await viewer("camera-rover", true, "#checklist", store);
    expect(get("pdf").href).toBe("guide.ja.pdf");
    expect(get("modal").open).toBe(true);
    expect(get("list").querySelector('input[value="R1"]').hasAttribute("checked")).toBe(true);
    expect(get("count").textContent).toContain("確認");
    expect(get("list").querySelectorAll("a[download]").map((a: any) => a.getAttribute("href"))).toEqual(["checklist.ja.csv", "template.pdf"]);
  });

  it("renders translated labels as text and ignores old or unrelated checklist keys", async () => {
    const store = new Map([["hackshop-guide-01-Camera-rover", JSON.stringify(["R1", "unknown"])]]);
    const { get } = await viewer("camera-rover", true, "#step-1", store, '<b>部品</b> "確認"');
    expect(get("stitle").querySelectorAll("b").length).toBe(0);
    expect(get("steps").querySelector("button").getAttribute("title")).toBe('<b>部品</b> "確認"');
    get("parts").onclick();
    expect(get("count").textContent).toMatch(/^1 \/ /);
  });

  it("keeps physical limitations and the English input requirement on direct embedded visits", async () => {
    const { get } = await viewer("camera-rover", true, "#simulate");
    expect(get("lab").hidden).toBe(false);
    expect(get("labNotice").textContent).toContain("英語入力");
    expect(get("lab").getAttribute("title")).toBe("物理シミュレーション");
    expect((get("labNotice")?.textContent ?? "")).toContain("実機");
    expect(get("labNotice").hidden).toBe(false);
  });

  it("allows an in-place retry if the lab download fails", async () => {
    const { get, click } = await viewer("camera-rover");
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    await click("sim");
    expect(get("wait").textContent).toContain("読み込めませんでした");
    expect(get("lab").hidden).toBe(true);
    expect(get("retryLab").hidden).toBe(false);
    vi.stubGlobal("fetch", async () => new Response(gzipSync("<p>Ready</p>")));
    await click("retryLab");
    expect(get("lab").src).toMatch(/^blob:/);
    expect(get("retryLab").hidden).toBe(true);
    URL.revokeObjectURL(get("lab").src.split("#")[0]);
  });

  it("ignores a late download failure after the reader returned to the guide", async () => {
    const { get, click } = await viewer("twin-arm-table");
    let fail: (error: Error) => void = () => {};
    vi.stubGlobal("fetch", () => new Promise((_, reject) => { fail = reject; }));
    const pending = click("sim");
    expect(get("wait").hidden).toBe(false);
    click("back");
    fail(new Error("offline"));
    await pending;
    for (const id of ["wait", "retryLab", "labNotice", "lab"]) {
      expect(get(id).hidden, id).toBe(true);
    }
  });
});
