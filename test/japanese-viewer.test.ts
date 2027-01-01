import { createElement, type ReactElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { PathnameContext } from "../site/node_modules/next/dist/shared/lib/hooks-client-context.shared-runtime";
import { expect, it } from "vitest";
import { AssemblyExperience } from "../site/components/exploded/AssemblyExperience";
import { ExplodedViewer } from "../site/components/exploded/ExplodedViewer";
import { ModelFallback } from "../site/components/exploded/ModelFallback";
import { getBoardModel } from "../site/lib/models/boards";
import { OrbFilm } from "../site/components/exploded/OrbFilm";
import { MUSE_DESK_ORB_PACKAGE as pkg } from "../site/lib/models/assemblies/muse-desk-orb";

function render(element: ReactElement, value = "/ja/builds/muse-desk-orb") {
  return renderToStaticMarkup(createElement(PathnameContext.Provider, { value }, element));
}

it("localizes the assembly controls and evidence on Japanese paths", () => {
  const html = render(createElement(AssemblyExperience, { pkg }));
  expect(html).toContain('aria-label="拡大"');
  expect(html).toContain("実機未製作");
});

it("localizes the parts panel and its categories", () => {
  const html = render(createElement(ExplodedViewer, { model: pkg.model }));
  expect(html).toContain("分解表示");
  expect(html).toContain("ボタン");
});

it("identifies the film as a concept and links back to the Japanese build", () => {
  const html = render(createElement(OrbFilm, { model: pkg.model, assembly: pkg }));
  expect(html).toContain("実機未製作");
  expect(html).toContain('href="/ja/builds/muse-desk-orb"');
});

it("links the Orb assembly to its published board model", () => {
  const html = render(createElement(AssemblyExperience, { pkg, initial: { modeId: "build", stepIndex: 1 } }));
  expect(html).toContain('href="/ja/models/waveshare-esp32-s3-touch-amoled-1-75c"');
  expect(html).toContain("Orb 本体を載せる");
  expect(html).toContain("PWR と BOOT ボタンがスタンドに干渉しない");
});

it("keeps English paths and similar prefixes in English", () => {
  for (const path of ["/builds/muse-desk-orb", "/japan"]) {
    expect(render(createElement(AssemblyExperience, { pkg }), path)).toContain('aria-label="Zoom in"');
  }
});

it("links the board model back to the Japanese assembly guide", () => {
  const model = getBoardModel("waveshare-esp32-s3-touch-amoled-1-75c")!;
  const html = render(createElement(ExplodedViewer, { model }), `/ja/models/${model.deviceId}`);
  expect(html).toContain('href="/ja/builds/muse-desk-orb#interactive-build"');
});

it("shows part categories and dimensions without WebGL", () => {
  const model = getBoardModel("waveshare-esp32-s3-touch-amoled-1-75c")!;
  const html = render(createElement(ModelFallback, { model, ja: true }));
  expect(html).toContain("直径 55 mm");
  expect(html).toContain("回路基板");
  expect(html).not.toContain('lang="en"');
  for (const part of model.parts) {
    expect(part.lessonJa).toMatch(/[ぁ-んァ-ヶ一-龯]/u);
    expect(html).toContain(part.lessonJa!);
  }
  // An untranslated third-party model should still signal the language change.
  const fallback = { ...model, parts: [{ ...model.parts[0], lessonJa: undefined }] };
  const mixed = render(createElement(ModelFallback, { model: fallback, ja: true }));
  expect(mixed).toContain('lang="en"');
});
