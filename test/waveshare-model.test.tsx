import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { hardwareWarnings } from "@/lib/japanese/HardwareWarnings";
import { previewClick } from "@/lib/ui/nav-analytics";
import { WaveshareModelCheck, waveshareModel } from "@/components/WaveshareModelCheck";
import { generateMetadata } from "../site/app/ja/muse/[slug]/page";

const withC = "waveshare-esp32-s3-touch-amoled-1-75c";
const plain = "waveshare-esp32-s3-touch-amoled-1-75";

describe.each([
  { id: withC, suffix: "1.75C", memory: 32, target: "s3", other: plain, slug: "waveshare-amoled-1-75c" },
  { id: plain, suffix: "1.75", memory: 16, target: "s3n", other: withC, slug: "waveshare-amoled-1-75" },
])("Waveshare $suffix", ({ id, suffix, memory, target, other, slug }) => {
  it("shows a model check and public links to both exact plans, including native language links", () => {
    for (const locale of ["ja", "en"] as const) {
      const base = locale === "ja" ? "/ja" : "";
      const card = (surface: "build" | "board") => renderToStaticMarkup(createElement(WaveshareModelCheck, { deviceId: id, locale, surface }));
      const html = card("board");
      expect(html).toContain("32 MB");
      expect(html).toContain("16 MB");
      expect(html).toContain("https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md");
      expect(html).toContain('data-plan-preview="model"');
      for (const key of [id, other]) {
        const href = base + "/build/" + key;
        expect(html).toContain('href="' + href + '"');
        expect(previewClick(href, "model")).toEqual({ device_id: key, cta_surface: "model", locale });
      }
      expect(card("build")).not.toContain('href="' + base + "/build/" + id + '"');
      expect(card("build")).toContain('href="' + base + "/build/" + other + '"');
    }
  });
  it("uses the matching build target in the machine and human guidance for this model", () => {
    const plan = buildPlanForDevice(id)!;
    expect(waveshareModel(id)).toMatchObject({ suffix, memory, target });
    const warning = plan.flash!.warning!;
    expect(warning).toContain(suffix);
    expect(warning).toContain(memory + " MB");
    expect(warning).toContain("profile " + target + ".");
    expect(plan.warnings).toContain(warning);
    expect(plan.agent_brief_md).toContain(warning);
    const flashText = plan.steps.find(s => s.id === "flash")!.body_md;
    expect(flashText).toContain(warning);
    expect(flashText.indexOf(warning)).toBeLessThan(flashText.indexOf("Port:"));
    expect(hardwareWarnings[warning]).toContain(memory + " MB");
    expect(hardwareWarnings[warning]).toContain("「" + target + "」");
  });
  it("gives the Japanese board page a distinct, useful title and description", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(metadata.title).toContain("違い");
    expect(metadata.description).toContain("1.75C");
    expect(metadata.description).toContain(memory + " MB");
    expect(metadata.alternates?.canonical).toContain("/ja/muse/" + slug);
  });
});

it("never suggests a Waveshare firmware profile for another round screen", () => {
  expect(waveshareModel("m5stack-stopwatch")).toBeNull();
  expect(renderToStaticMarkup(createElement(WaveshareModelCheck, {
    deviceId: "m5stack-stopwatch", locale: "ja", surface: "board",
  }))).toBe("");
});
