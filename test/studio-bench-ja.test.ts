import { afterEach, describe, expect, it, vi } from "vitest";
import * as T from "three";

function selectLanguage(ja: boolean) {
  vi.resetModules();
  vi.stubGlobal("location", { search: ja ? "?lang=ja" : "" });
}

// Exercise the real controls and Three.js transforms without a browser, renderer,
// network, cross-origin frame or any physical devices. Record canvas text only.
const quiet = () => {};
function context(words: string[]) {
  return new Proxy({
    fillText(text: string) { words.push(text); },
    measureText: (text: string) => ({ width: text.length * 40 }),
    createRadialGradient: () => ({ addColorStop: quiet }),
  }, { get: (target, key) => Reflect.get(target, key) ?? quiet });
}

class Control {
  value = "";
  hidden = false;
  disabled = false;
  private content = "";
  contentChanges = 0;
  scrollTop = 0;
  get textContent() { return this.content; }
  set textContent(value: string) { this.content = value; this.contentChanges++; }
  src = "";
  alt = "";
  dataset: Record<string, string> = {};
  children: Control[] = [];
  attributes: Record<string, string> = {};
  classList = { toggle: quiet, add: quiet, remove: quiet };
  oninput = quiet;
  onclick = quiet;
  append(...children: Control[]) { this.children.push(...children); }
  setAttribute(name: string, value: string) { this.attributes[name] = String(value); }
  getBoundingClientRect() { return { height: 290 }; }
  addEventListener = quiet;
  scrollTo = quiet;
  showModal = quiet;
  close = quiet;
}

async function bench(ja: boolean) {
  selectLanguage(ja);
  const { makeBench } = await import("../site/studio/workbench.js");
  const controls: Record<string, Control> = {};
  const words: string[] = [];
  const get = (id: string) => controls[id] ??= new Control();
  const sheets = ["1", "2", "3"].map(sheet => Object.assign(new Control(), { dataset: { sheet } }));
  vi.stubGlobal("window", { addEventListener: quiet });
  vi.stubGlobal("innerWidth", 390);
  vi.stubGlobal("innerHeight", 844);
  vi.stubGlobal("Path2D", class {});
  vi.stubGlobal("document", {
    body: new Control(), getElementById: get,
    querySelectorAll: (selector: string) => selector === "[data-sheet]" ? sheets : [],
    createElement: (name: string) => name === "canvas" ? { getContext: () => context(words) } : new Control(),
    createTextNode: (textContent: string) => ({ textContent }),
  });
  const scene = new T.Scene();
  const kit = new T.Group();
  for (const name of ["Extruder", "PrintGantry"]) scene.add(Object.assign(new T.Group(), { name }));
  for (const name of ["Foot L", "Foot R", "Aluminium", "Sample", "Lightning"]) {
    kit.add(Object.assign(new T.Mesh(new T.BoxGeometry(.02, .02, .02), new T.MeshStandardMaterial()), { name }));
  }
  const api = await makeBench({
    T, scene, cam: new T.PerspectiveCamera(), gl: { domElement: new Control() },
    controls: { enabled: true, target: new T.Vector3(), update: quiet },
    loader: { loadAsync: async () => ({ scene: kit }) },
    refresh: quiet, restore: quiet, end: quiet, focus: quiet,
  });
  const slide = (id: string, value: number) => {
    get(id).value = String(value);
    get(id).oninput();
  };
  return { api, scene, words, get, sheets, slide, click: (id: string) => get(id).onclick() };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("Studio kitchen calendar and tool bench", () => {
  it.each([false, true])("draws the original day with localized labels, changing only practice (ja=%s)", async ja => {
    selectLanguage(ja);
    const { calendarDay, drawCalendar } = await import("../site/studio/calendar.js");
    vi.stubGlobal("Path2D", class {});
    const labels = (moved: boolean) => {
      const words: string[] = [];
      drawCalendar({ width: 2048, height: 1536, getContext: () => context(words) }, moved);
      return words;
    };
    const first = labels(false);
    expect(first).toEqual(expect.arrayContaining(ja
      ? ["5月14日（水）", "15:42", "次の予定", "16:30", "サッカーの練習", "18:15", "ピアノのレッスン", "19:30", "家族で夕食"]
      : ["Wednesday, May 14", "3:42 PM", "UP NEXT", "4:30", "PM", "Soccer practice", "6:15 PM", "Piano lesson", "7:30 PM", "Family dinner"]));
    expect(labels(true)).toEqual(first.map(text => text === (ja ? "16:30" : "4:30") ? (ja ? "17:00" : "5:00") : text));
    expect(first.every(text => typeof text === "string")).toBe(true);
    if (ja) expect(first.join(" ")).not.toMatch(/[A-Za-z]/);
    expect(calendarDay(true).events[0].time).toBe("5:00 PM");
  });

  it.each([true, false])("keeps the assembly gates, offline evidence and release replay usable (ja=%s)", async ja => {
    const { api, get, sheets, slide, click } = await bench(ja);
    click("build");
    expect(get("chapter").textContent).toBe(ja ? "キッチンカレンダー" : "Kitchen Calendar");
    expect(get("match").dataset.device).toBe("apple-ipad-mini-4");
    expect(get("check").textContent).toContain("A1538");
    click("auto");
    const playing = get("auto").textContent;
    click("auto");
    expect(playing).toContain(ja ? "停止" : "Stop");
    expect(get("auto").textContent).toContain(ja ? "自動" : "Auto");
    const rows = get("samples").children.map(row => row.children.map(c => c.textContent).join(" "));
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain(ja ? "16:30" : "4:30 PM");
    expect(rows[1]).toContain(ja ? "17:00" : "5:00 PM");
    expect(rows[2]).toContain(ja ? "オフライン" : "Offline");
    expect(rows[2]).toContain(ja ? "15:47" : "3:47 PM");
    if (ja) expect(rows.join(" ")).not.toMatch(/Soccer|Family|Offline| PM| min/);
    for (const [step, target] of [["measure", 6.1], ["fit", 6.1], ["print", 100], ["space", 112], ["seat", 16], ["connect", 100]] as const) {
      get("buildPanel").scrollTop = 98; // Mobile users can be at the bottom of the previous instruction.
      click("nextStep");
      expect(get("buildPanel").dataset.step).toBe(step);
      expect(get("buildPanel").scrollTop).toBe(0);
      expect(get("nextStep").disabled).toBe(true);
      if (ja) {
        for (const id of ["task", "guide", "operation", "check", "nextStep", "stamp"]) expect(get(id).textContent, id).toMatch(/[ぁ-んァ-ン一-龯]/);
        expect(get("adjust").attributes["aria-labelledby"]).toBe("operation");
      }
      if (step === "fit") {
        slide("adjust", 7.4);
        expect(get("nextStep").disabled).toBe(true);
        if (ja) expect(get("check").textContent).toContain("隙間がありません");
        slide("adjust", 7);
        expect(get("nextStep").disabled).toBe(true);
        expect(get("check").textContent).toContain("6.10 mm");
      }
      slide("adjust", target);
      expect(get("adjust").attributes["aria-valuetext"]).toBe(get("reading").textContent);
      expect(get("nextStep").disabled).toBe(false);
      if (ja) expect(get("check").textContent).toMatch(/[ぁ-んァ-ン一-龯]/);
      if (step === "seat") {
        click("offCenter");
        expect(get("offCenter").attributes["aria-pressed"]).toBe("true");
        expect(get("check").textContent).toContain(ja ? "右に 100 mm" : "100 mm to the right");
        const updates = get("check").contentChanges;
        api.tick(performance.now() + 600);
        api.tick(performance.now() + 900);
        expect(get("check").contentChanges).toBe(updates); // Keep the live status quiet between changes.
        api.tick(performance.now() + 3000);
        expect(get("nextStep").disabled).toBe(true);
        expect(get("check").textContent).toContain(ja ? "中央" : "Centered");
        click("centered");
        expect(get("centered").attributes["aria-pressed"]).toBe("true");
        expect(get("offCenter").attributes["aria-pressed"]).toBe("false");
        api.tick(performance.now() + 3000);
        expect(get("nextStep").disabled).toBe(false);
        expect(get("check").textContent).toContain(ja ? "2 秒" : "2 s");
      }
    }
    click("nextStep");
    expect(get("buildPanel").dataset.step).toBe("calendar");
    expect(get("check").textContent).toContain(ja ? "16:30" : "4:30 PM");
    click("moveEvent");
    expect(get("check").textContent).toContain(ja ? "17:00" : "5 PM");
    expect(get("moveEvent").textContent).toContain(ja ? "戻す" : "Undo");
    expect(api.modelBounds().time).toBe("5:00 PM");
    click("moveEvent");
    expect(api.modelBounds().time).toBe("4:30 PM");
    click("sheets");
    expect(get("sheet").src).toBe("/kitchen-calendar/plan-3.webp");
    expect(sheets.map(button => button.attributes["aria-pressed"])).toEqual(["false", "false", "true"]);
    if (ja) expect(get("sheet").alt).toContain("英語");
    click("closePlan");
    click("nextStep");
    expect(get("buildPanel").dataset.step).toBe("identify");
    api.close();
  });

  it.each([true, false])("preserves instrument faces, readouts and dimensions (ja=%s)", async ja => {
    const { api, scene, get, words, slide, click } = await bench(ja);
    click("lab");
    expect(get("task").textContent).toContain(ja ? "ノギス" : "Digital caliper");
    expect(words).toEqual(expect.arrayContaining(ja
      ? ["隙間あり", "隙間なし", "厚すぎ", "ラチェット", "M8", "× 1.25"]
      : ["CLEARANCE", "AT LIMIT", "TOO WIDE", "RATCHET", "M8", "× 1.25"]));
    expect(get("motion").attributes["aria-labelledby"]).toBe("operation");
    expect(get("caliper").attributes["aria-pressed"]).toBe("true");
    const initial = get("check").contentChanges;
    slide("motion", 12);
    slide("motion", 7.5);
    expect(get("check").contentChanges).toBe(initial);
    slide("motion", 6.1);
    expect(scene.getObjectByName("Digital caliper")!.userData.clearanceMm).toBe(1.3);
    expect(get("check").textContent).toContain("1.30 mm");
    click("driver");
    expect(get("driver").attributes["aria-pressed"]).toBe("true");
    expect(get("caliper").attributes["aria-pressed"]).toBe("false");
    expect(get("task").textContent).toContain(ja ? "ラチェット" : "Ratcheting driver");
    expect(get("guide").textContent).toContain("1.25 mm");
    slide("motion", 100);
    expect(get("reading").textContent).toBe("7.50 mm");
    expect(get("motion").attributes["aria-valuetext"]).toBe("7.50 mm");
    expect(scene.getObjectByName("Ratcheting driver")!.userData.seated).toBe(true);
    expect(get("check").textContent).toContain(ja ? "ねじ" : "Screw seated");
    click("caliper");
    expect(get("motion").attributes["aria-valuetext"]).toBe("19.00 mm");
    api.close();
  });
});
