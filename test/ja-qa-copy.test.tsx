import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { SEED_IDEAS, japaneseIdeaText } from "../site/lib/ideas/seed";

// QA: /ja/ideas showed the 12 hackshop starter ideas (site copy, posted as
// "hackshop") in English. Ideas people post stay in their own words.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/ja/ideas" }));

const JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/;

describe("/ja/ideas starter ideas", () => {
  it("has a Japanese title and body for every starter idea", () => {
    for (const idea of SEED_IDEAS) {
      const ja = japaneseIdeaText(idea);
      expect(ja.title, idea.id).toMatch(JAPANESE);
      expect(ja.body ?? "", idea.id).toMatch(JAPANESE);
      expect(ja.translated, idea.id).toBe(true);
    }
  });

  it("leaves ideas people post, and starter ideas edited since, as written", () => {
    const seed = SEED_IDEAS[0]!;
    const posted = { ...seed, id: "00000000-0000-4000-8000-000000000000", title: "My own idea", body: "In my words." };
    expect(japaneseIdeaText(posted)).toEqual({ title: "My own idea", body: "In my words.", translated: false });
    const edited = { ...seed, body: "Changed later." };
    expect(japaneseIdeaText(edited).translated).toBe(false);
    expect(japaneseIdeaText(edited).body).toBe("Changed later.");
  });

  it("renders the Japanese text on the card", async () => {
    const { UtilitiesIdeaCard } = await import("../site/app/ja/ideas/UtilitiesIdeaCard");
    const seed = SEED_IDEAS.find((idea) => idea.title === "Busy light by your door")!;
    const html = renderToStaticMarkup(createElement(UtilitiesIdeaCard, { idea: seed }));
    expect(html).not.toContain("Busy light by your door");
    expect(html).not.toContain("turns red when you");
    expect(html).toContain(japaneseIdeaText(seed).title);
  });
});

describe("/ja/build parts lists", async () => {
  const { HardwareParts } = await import("../site/components/japanese/HardwareUI");
  const { allBuildDeviceIds, buildPlanForDevice } = await import("../site/lib/build-plan-data");
  const { partNameJa } = await import("../site/app/(en)/tools/_components/UtilitiesParts");

  it("shows the Japanese name for parts on the thin-client and mini-PC pages", () => {
    for (const id of ["dell-wyse-5070", "hp-t620-plus", "intel-nuc", "lenovo-thinkcentre-tiny"]) {
      const plan = buildPlanForDevice(id)!;
      const html = renderToStaticMarkup(createElement(HardwareParts, { plan }));
      expect(html, id).not.toContain("USB stick for the Debian");
      expect(html, id).not.toContain("only if yours has none");
      expect(html, id).not.toContain(">USB Bluetooth LE adapter<");
      expect(html, id).toContain("USB Bluetooth LE アダプター");
    }
  });

  it("has Japanese for every accessory part on any build page (the board itself keeps its product name)", () => {
    const missing = new Set<string>();
    for (const id of allBuildDeviceIds()) {
      const plan = buildPlanForDevice(id);
      if (!plan) continue;
      for (const item of plan.shopping_list.items) {
        if (item.name === plan.name) continue;
        if (!JAPANESE.test(partNameJa(item.name))) missing.add(item.name);
      }
    }
    expect([...missing]).toEqual([]);
  });
});

describe("/ja/models part names", async () => {
  const { MODEL_DEVICE_IDS, getBoardModel } = await import("../site/lib/models/boards");
  const { modelPartName } = await import("../site/components/exploded/part-names");
  // Chip and module part numbers read the same in Japanese.
  const IDENTIFIERS = new Set(["ESP32 (2 MB PSRAM)", "ESP32-C6", "ESP32-S3", "ESP32-S3-PICO-1-N8R8", "ESP32-S3R8", "Himax WiseEye2 HX6538"]);

  it("names every part of every 3D model in Japanese (part numbers stay as they are)", () => {
    const missing = new Set<string>();
    for (const id of MODEL_DEVICE_IDS) {
      for (const part of getBoardModel(id)!.parts) {
        if (IDENTIFIERS.has(part.name)) continue;
        if (!JAPANESE.test(modelPartName(part.name, true))) missing.add(part.name);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("keeps the English names on English pages", () => {
    expect(modelPartName("Cover glass and touch layer", false)).toBe("Cover glass and touch layer");
    expect(modelPartName("Cover glass and touch layer", true)).toMatch(JAPANESE);
  });

  it("the viewer shows part names through the translation", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("site/components/exploded/ExplodedViewer.tsx", "utf8");
    expect(source).not.toMatch(/\{(?:part|selected|hoverPart)\.name\}/);
    for (const variable of ["part", "selected", "hoverPart"]) {
      expect(source).toContain(`modelPartName(${variable}, ja)`);
    }
    expect(modelPartName({name: "Specific part", nameJa: "機種固有の部品"}, true)).toBe("機種固有の部品");
  });
});

describe("/ja/displays model lines", () => {
  it("describes each display's exact models in Japanese, keeping part numbers", async () => {
    const { default: Page } = await import("../site/app/ja/displays/page");
    const html = renderToStaticMarkup(createElement(Page));
    for (const english of ["resistive touch", "grayscale e-paper", "soldered", "touch variants", "Original touch SKU", "32GB model", "monochrome", "Wi-Fi + Cellular", "basic /"]) {
      expect(html, english).not.toContain(english);
    }
    expect(html).toContain("ESP32-2432S028R");
    expect(html).toContain("抵抗膜式タッチ");
  });
});
