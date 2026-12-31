import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { copyFor, guides } from "../site/lib/robot-guides";
import printing from "../site/lib/robot-guides/printing.json";
import { isJapanese, localizeLabels, tr, propName } from "../site/studio/locale.mjs";
import { japaneseEdition } from "../site/studio/guide-editions.mjs";

describe("Studio editions", () => {
  it("draws the first frame and acknowledges readiness even with suspended animation callbacks", () => {
    const source = readFileSync("site/studio/viewer.js", "utf8");
    const start = source.slice(source.indexOf("$('busy').hidden=true"), source.indexOf("\n}\nstart().catch"));
    const order: string[] = [];
    const globals = {
      $: () => ({}), location: { origin: "https://www.hackshop.dev" },
      performance: { now: () => 123 }, requestAnimationFrame: () => 1,
      animate: (now: number) => order.push("draw " + now),
      parent: { postMessage: (event: string) => order.push(event) },
    };
    runInNewContext(start, globals);
    expect(order).toEqual(["draw 123", "studio-ready"]);
    order.length = 0;
    expect(() => runInNewContext(start, { ...globals, animate() { throw Error("renderer"); } })).toThrow("renderer");
    expect(order).toEqual([]);
  });
  it("labels controls, large models and tool sizes without changing their IDs", () => {
    expect(propName("Vise", true)).toBe("万力");
    expect(propName("2.5 mm hex", true)).toBe("2.5 mm 六角レンチ");
    expect(propName("Cable 8", true)).toBe("ケーブル 8");
    expect(propName("Paperwhite", true)).toBe("Paperwhite");
    expect(propName("Tape measure", false)).toBe("Tape measure");
    const shell = readFileSync("site/studio/index.html", "utf8");
    expect(shell).toContain('data-ja="追尾"');
    expect(shell).toContain('data-aria-ja="Hackshopに戻る"');
    expect(shell).toContain('data-ja="予定表"');
    const viewer = readFileSync("site/studio/viewer.js", "utf8");
    expect(viewer).toContain("projects.ja.json");
  });
  it("selects the requested edition without taking the host URL or hash as a destination", () => {
    expect(isJapanese("?lang=ja")).toBe(true);
    for (const q of ["", "?lang=en", "?lang=JA", "?from=ja", "?lang=ja%23a", "?lang=ja&lang=en"]) {
      expect(isJapanese(q)).toBe(false);
    }
    expect(tr("Plans", "図面")).toBe("Plans");
    expect(readFileSync("site/app/(en)/studio/Studio.tsx", "utf8")).toContain("?lang=ja");
  });
  it("localizes plain labels and accessible names without discarding nested controls", () => {
    const attrs = new Map([["data-ja", "組み立て"], ["data-aria-ja", "工程"], ["data-title-ja", "説明"]]);
    const sample = { childElementCount: 0, textContent: "Build", getAttribute: (s: string) => attrs.get(s) ?? null,
      setAttribute: (key: string, value: string) => attrs.set(key, value) };
    const composite = { ...sample, childElementCount: 1 };
    const root = { querySelectorAll: () => [sample, composite] };
    localizeLabels(root, false);
    expect(sample.textContent).toBe("Build");
    localizeLabels(root, true);
    expect(sample.textContent).toBe("組み立て");
    expect(composite.textContent).toBe("Build");
    expect(attrs.get("aria-label")).toBe("工程");
    expect(attrs.get("title")).toBe("説明");
  });
  it("matches the four Japanese public guides, preserving references, views and every file", async () => {
    for (const guide of guides.filter(g => ["twin-arm-table", "camera-rover", "tracking-camera", "voice-assistant"].includes(g.slug))) {
      const source = JSON.parse(readFileSync("site/lib/robot-guides/" + guide.slug + ".json", "utf8"));
      const prints = JSON.parse(readFileSync("site/public/robot-guides/" + guide.slug + "/print.json", "utf8")).parts;
      const draft = { ...guide.en, slug: guide.slug, prints, packFiles: ["guide.pdf"], diagrams: { main: "/test" } };
      const result = await japaneseEdition(draft, source, printing);
      const expected = copyFor(guide, "ja");
      expect(result.title).toBe(expected.title);
      expect(result.steps).toEqual(expected.steps);
      expect(result.parts).toEqual(expected.parts);
      expect(result.diagrams).toBe(draft.diagrams);
      expect(result.packFiles).toBe(draft.packFiles);
      for (const part of result.prints) {
        expect(part.copy).toEqual(printing[part.id as keyof typeof printing][1]);
      }
      expect(draft.title).toBe(guide.en.title);
    }
  });
});
