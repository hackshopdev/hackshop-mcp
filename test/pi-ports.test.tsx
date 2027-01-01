import { existsSync } from "node:fs";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PiPorts } from "@/components/lessons/PiPorts";
import {
  choosePort, connectorGuide, firstStep, letters, nextPort, piBoard, piBoards, piQuestion, portAt,
  readStep, saveStep,
} from "@/components/lessons/pi-ports";
import { lessonBoards } from "@/lib/lessons/paths";
import { lessonForDevice } from "@/lib/core/hardware-lessons";
import { raspberryPiZero2w } from "@/lib/models/boards/raspberry-pi-zero-2w";
import { raspberryPi4b } from "@/lib/models/boards/raspberry-pi-4b";
import { raspberryPi5 } from "@/lib/models/boards/raspberry-pi-5";

vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));
vi.mock("@/components/lessons/events", () => ({ lessonEvent: vi.fn() }));
const models = [raspberryPiZero2w, raspberryPi4b, raspberryPi5];
const byPart = {
  "raspberry-pi-zero-2w": ["usb-power", "mini-hdmi", "usb-otg"],
  "raspberry-pi-4b": ["usb-c-power", "hdmi-0", "usb3"],
  "raspberry-pi-5": ["usb-c-power", "hdmi-0", "usb3"],
};

function storage() {
  const data = new Map<string, string>();
  vi.stubGlobal("window", { sessionStorage: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, val: string) => data.set(key, val),
  } });
  return data;
}
afterEach(() => vi.unstubAllGlobals());

describe("Pi port practice", () => {
  it("maps only supported models and never turns arbitrary strings into URLs", () => {
    expect(piBoards.map(b => b.id)).toEqual(lessonBoards["raspberry-pi"]);
    for (const value of ["", "raspberry-pi-zero-w", "../../private", "raspberry-pi-4b?token=123", "constructor"]) {
      expect(piBoard(value).id).toBe("raspberry-pi-zero-2w");
      const html = renderToStaticMarkup(createElement(PiPorts, { initialDevice: value, locale: "en" }));
      expect(html).toContain('data-pi-ports="raspberry-pi-zero-2w"');
      expect(html).not.toMatch(/private|token=123|constructor/);
    }
  });

  describe.each(piBoards)("$id", board => {
    it.each(["en", "ja"] as const)("presents all controls, sources, language-specific paths and the print key in %s", locale => {
      const prefix = locale === "ja" ? "/ja" : "";
      const lesson = lessonForDevice(board.id)!;
      const html = renderToStaticMarkup(createElement(PiPorts, { initialDevice: board.id, locale }));
      expect(lesson.sources).toEqual([board.official, connectorGuide]);
      expect(lesson.kind).toBe("simulation");
      expect(lesson.steps).toHaveLength(3);
      expect(locale === "ja" ? lesson.page_url_ja : lesson.page_url).toBe("https://www.hackshop.dev" + prefix + "/lessons/raspberry-pi?device=" + board.id);
      expect(existsSync("site/public/renders/" + board.id + "/poster.webp")).toBe(true);
      expect(html).toContain('data-pi-ports="' + board.id + '"');
      expect(html).toContain('data-pi-step="1"');
      expect(html).toContain('data-answer="start"');
      expect(html).toContain('src="/renders/' + board.id + '/poster.webp"');
      expect(html).toContain('href="' + prefix + '/gallery#view=' + board.id + '"');
      expect(html).toContain('href="' + prefix + '/resources/muse-on-a-raspberry-pi#setup"');
      expect(html).toContain('href="' + prefix + '/tools/does-my-board-run-muse"');
      expect(html).toContain('href="' + board.official + '"');
      expect(html).toContain('href="' + connectorGuide + '"');
      expect(html).toContain('aria-haspopup="dialog"');
      expect(html).toContain(locale === "ja" ? "電源専用の端子" : "Which port is for power?");
      expect(html).toContain(locale === "ja" ? "早見表を印刷" : "Print port guide");
      expect(html).not.toMatch(/<h1|data-pi-action="next"/);
      expect(html).toContain('href="' + prefix + '/build/' + board.id + '"');
      expect(html.match(/data-pi-plan=/g)).toHaveLength(1);
      for (const [i, port] of board.ports.entries()) {
        expect(html).toContain('data-pin="' + letters[i] + '"');
        expect(html).toContain('aria-label="' + letters[i] + ', ' + port.position[locale] + '"');
        expect(html).toContain(port.detail[locale]);
      }
    });

    it("uses exact part IDs from the existing interactive model", () => {
      const model = models.find(candidate => candidate.deviceId === board.id)!;
      for (const port of board.ports) {
        const part = model.parts.find(p => p.id === port.part);
        expect(part?.kind, port.part).toBe("port");
      }
    });

    it("handles wrong choices, a correct answer, reveals, review and restart independently", () => {
      let step = firstStep;
      for (let round = 0; round < 3; round++) {
        expect(piQuestion(board, step).kind).toBe("start");
        expect(nextPort(board, step)).toBe(step);
        expect(choosePort(board, step, 99)).toBe(step);
        const expected = byPart[board.id][round];
        for (const [i, port] of board.ports.entries()) {
          if (port.part === expected) continue;
          step = choosePort(board, step, i);
          expect(piQuestion(board, step)).toMatchObject({ kind: "retry", locked: false, chosen: { part: port.part } });
          expect(nextPort(board, step)).toBe(step);
        }
        const revealed = choosePort(board, step, "reveal");
        expect(piQuestion(board, revealed)).toMatchObject({ kind: "right", locked: true, chosen: { part: expected } });
        expect(revealed.revealed).toBe(true);
        step = choosePort(board, step, board.ports.findIndex(port => port.part === expected));
        expect(step).toEqual({ ...revealed, revealed: false });
        expect(choosePort(board, step, 0)).toBe(step);
        expect(choosePort(board, step, "reveal")).toBe(step);
        step = nextPort(board, step);
        expect(step).toEqual({ round: round + 1, pin: null, revealed: false });
      }
      expect(piQuestion(board, step)).toMatchObject({ kind: "complete", done: true, locked: true });
      expect(nextPort(board, step)).toBe(step);
      expect(choosePort(board, step, "reveal")).toBe(step);
      expect(piQuestion(board, firstStep).kind).toBe("start");
    });

    it.each([256, 288, 353, 632, 960])("keeps all crops and direct taps on the right port at %i px", width => {
      expect(portAt(board, width, width * .75, 0, 0)).toBe(-1);
      expect(portAt(board, 0, 0, 0, 0)).toBe(-1);
      const diameter = Math.max(45, Math.min(58, width * .055));
      for (const [i, { pin: [x, y, px, py], crop: [cx, cy, w] }] of board.ports.entries()) {
        expect(portAt(board, width, width * .75, px * width / 960, py * width / 960)).toBe(i);
        expect(Math.abs(cx - px)).toBeLessThan(w / 2);
        expect(Math.abs(cy - py)).toBeLessThan(w * .3);
        expect(Math.min(cx, 960 - cx)).toBeGreaterThanOrEqual(w / 2);
        expect(Math.min(cy, 720 - cy)).toBeGreaterThanOrEqual(w * .3);
        expect(Math.min(x, y, 960 - x, 720 - y) * width / 960).toBeGreaterThanOrEqual(diameter / 2);
        for (const other of board.ports.slice(i + 1)) {
          expect(Math.hypot(x - other.pin[0], y - other.pin[1]) * width / 960).toBeGreaterThan(diameter);
        }
      }
    });
  });

  it("stores only a bounded, per-board, language-neutral exercise state in this tab", () => {
    const items = storage();
    for (const [i, board] of piBoards.entries()) saveStep(board, choosePort(board, firstStep, i));
    expect(items.size).toBe(3);
    expect([...items.values()]).toEqual(["[0,0,false]", "[0,1,false]", "[0,2,false]"]);
    for (const [i, board] of piBoards.entries()) expect(readStep(board)).toEqual(choosePort(board, firstStep, i));
    const [first] = items.keys();
    const board = piBoards[0];
    for (const bad of ["{", "[]", "{}", "[1,-1,false]", "[0,0,true]", "[3,0,false]", "[3,null,true]", "[4,null,false]", '[1,null,"hi"]']) {
      items.set(first, bad);
      expect(readStep(board)).toEqual(firstStep);
    }
    saveStep(board, { round: 3, pin: null, revealed: false });
    expect(readStep(board).round).toBe(3);
    saveStep(board, firstStep);
    expect(readStep(board)).toEqual(firstStep);
    expect(readStep(piBoards[1]).pin).toBe(1);
  });

  it("supports browsers with storage blocked", () => {
    vi.stubGlobal("window", { get sessionStorage() { throw Error("Unavailable"); } });
    expect(readStep(piBoards[1])).toEqual(firstStep);
    expect(() => saveStep(piBoards[1], firstStep)).not.toThrow();
  });
});
