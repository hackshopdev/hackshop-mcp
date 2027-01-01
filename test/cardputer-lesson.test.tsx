import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  cardputerKeys,
  cardputerModels,
  cardputerStep,
  nextCardputerStep,
  restoreCardputerStep,
  revision,
} from "@/components/lessons/cardputer-practice";
import { Cardputer, CardputerHandoff } from "@/components/lessons/Cardputer";

vi.mock("@/components/lessons/events", () => ({ lessonEvent: vi.fn() }));
vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/lessons/cardputer",
}));

const adv = "m5stack-cardputer-adv";
const v11 = "m5stack-cardputer-v1-1";

describe("Guided Cardputer keyboard", () => {
  it("shows the M5Cardputer layout and the actual positions of the six practice keys", () => {
    expect(cardputerKeys).toHaveLength(4);
    for (const row of cardputerKeys) expect(row).toHaveLength(14);
    expect(new Set(cardputerKeys.flat()).size).toBe(56);
    expect(cardputerKeys[0][13]).toBe("Backspace");
    expect(cardputerKeys[1][3]).toBe("E");
    expect(cardputerKeys[2].slice(4, 6)).toEqual(["D", "F"]);
    expect(cardputerKeys[2][10]).toBe("L");
    expect(cardputerKeys[2][13]).toBe("Enter");
  });

  it("shows the typo, deletes the last letter, accepts D, then confirms the practice line", () => {
    let step = 0;
    const line = ["", "L", "LE", "LEF", "LE", "LED", "LED"];
    const phase = [1, 1, 1, 2, 3, 3, 3];
    for (const key of ["l", "E", "F", "Backspace", "d", "Enter"]) {
      expect(cardputerStep(step)).toMatchObject({ line: line[step], phase: phase[step] });
      step = nextCardputerStep(step, key);
    }
    expect(step).toBe(6);
    expect(cardputerStep(step)).toMatchObject({ line: "LED", phase: 3, key: null });
    expect(nextCardputerStep(step, "Backspace")).toBe(step);
  });

  it.each([0, 1, 2, 3, 4, 5])("keeps wrong and unsupported input out of the buffer at step %i", step => {
    for (const key of ["D", "F", "Backspace", "Enter", "Delete", "LEF", "か", "0", " ", "<", "Control", "L", "E"]) {
      if (key !== cardputerStep(step).key) expect(nextCardputerStep(step, key)).toBe(step);
    }
  });

  it("restores only fixed steps for this demonstration", () => {
    for (const value of [null, "-1", "07", "1.5", "95", "abc", "3\n", "LEF"]) {
      expect(restoreCardputerStep(value)).toBe(0);
    }
    for (let step = 0; step <= 6; step++) expect(restoreCardputerStep(String(step))).toBe(step);
  });

  it("matches only the two published device IDs", () => {
    expect(cardputerModels.map(m => m.id)).toEqual([adv, v11]);
    expect(revision(adv)?.sku).toBe("K132-ADV");
    expect(revision(v11)?.sku).toBe("K132-V11");
    for (const id of ["m5stack-cardputer", "K132", "v1.1", "toString", "m5stack-cardputer-adv-extra"]) {
      expect(revision(id)).toBeUndefined();
    }
  });
});

describe.each(["en", "ja"] as const)("Cardputer lesson in %s", locale => {
  const prefix = locale === "ja" ? "/ja" : "";
  const render = (initialDevice: string) => renderToStaticMarkup(createElement(Cardputer, { locale, initialDevice }));
  it("distinguishes both revisions, labels the simulation, and keeps practice private", () => {
    const html = render(adv);
    expect(html).toContain("K132-ADV");
    expect(html).toContain("K132-V11");
    expect(html).toContain(locale === "ja" ? "チャット" : "chat");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("ph-no-capture ph-mask");
    expect(html).toContain("data-private");
    expect(html).toContain("data-cardputer-keyboard");
    expect(html).not.toMatch(/<input|<textarea|<form/);
    expect(html.match(/data-cardputer-key=/g)).toHaveLength(6);
    expect(html).toContain('aria-keyshortcuts="Backspace"');
    expect(html).toContain('aria-keyshortcuts="Enter"');
    expect(html).toContain('href="' + prefix + "/gadgets#compare=" + adv + "," + v11 + '"');
  });
  it("hands off the ADV to the correct drawing and setup with a backup reminder", () => {
    const html = render(adv);
    expect(html).toContain('href="' + prefix + "/build/" + adv + '"');
    expect(html).toContain('href="' + prefix + "/models/" + adv + '#drawing=keyboard"');
    expect(html).toContain('href="' + prefix + "/models/" + adv + '#drawing=display"');
    expect(html).toContain("TCA8418");
    expect(html).toContain("#cardputer-adv-port");
    expect(html).toContain("docs.m5stack.com/" + locale + "/core/Cardputer-Adv");
    expect(html).toContain(locale === "ja" ? "バックアップ" : "Back up");
    if (locale === "ja") expect(html).toContain('href="/ja/resources/cardputer-adv-muse#backup"');
  });
  it("sends v1.1 to its own keyboard, display, reference and SDK without suggesting an ADV build", () => {
    const html = render(v11);
    expect(html).toContain('href="' + prefix + "/devices/" + v11 + '"');
    expect(html).toContain('href="' + prefix + "/models/" + v11 + '#drawing=keys"');
    expect(html).toContain('href="' + prefix + "/models/" + v11 + '#drawing=lcd"');
    expect(html).toContain("74HC138");
    expect(html).toContain("#cardputer-v11-port");
    expect(html).toContain("docs.m5stack.com/" + locale + "/core/Cardputer_v1.1");
    expect(html).not.toContain("#cardputer-adv-port");
    expect(html).not.toContain("/build/");
    expect(html).not.toContain("/resources/cardputer-adv-muse");
  });
  it("offers saving only after ADV completion while preserving the separate plan link", () => {
    const handoff = (device: string, done: boolean) =>
      renderToStaticMarkup(createElement(CardputerHandoff, { model: revision(device)!, locale, phase: 3, done }));
    expect(handoff(adv, false)).not.toContain("data-cardputer-save");
    const complete = handoff(adv, true);
    expect(complete).toContain('data-cardputer-save="' + adv + '"');
    // The shared button reports this as hardware_lesson, not a general build-page impression.
    expect(complete).not.toContain("data-checklist-offer");
    expect(complete).toContain('href="' + prefix + "/build/" + adv + '"');
    expect(complete).toContain(locale === "ja" ? "ADV の手順を保存" : "Save the ADV checklist");
    for (const state of [true, false]) {
      const ref = handoff(v11, state);
      expect(ref).not.toContain("data-cardputer-save");
      expect(ref).not.toContain("data-checklist-device");
      expect(ref).not.toContain(adv);
    }
  });
  it("offers a model check for an unknown revision", () => {
    const html = render("m5stack-cardputer");
    expect(html).not.toContain("/build/");
    expect(html).not.toContain("#cardputer-adv-port");
    expect(html).not.toContain("#cardputer-v11-port");
    expect(html).not.toContain('aria-pressed="true"');
  });
});
