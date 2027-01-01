import { expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { generateMetadata as en } from "../site/app/(en)/models/[deviceId]/page";
import { generateMetadata as ja } from "../site/app/ja/models/[deviceId]/page";
import { ModelFallback } from "@/components/exploded/ModelFallback";
import { directoryDevice } from "@/lib/directory";
import { EXPLODED_MODELS } from "@/lib/models/boards";
import { directoryDetail } from "../src/core/directory-query";

it("shows each model's own artwork and drawing link when WebGL is unavailable", () => {
  for (const model of EXPLODED_MODELS) {
    const entry = directoryDevice(model.deviceId)!;
    const path = new URL(directoryDetail(entry).urls.image).pathname;
    const html = renderToStaticMarkup(createElement(ModelFallback, { model, ja: true }));
    expect(html, model.deviceId).toContain('src="' + path + '"');
    expect(html).not.toContain('/api/img');
    expect(html).toContain("board-drawing-open");
  }
});

it("shares the model-specific directory card with both canonical language versions", async () => {
  for (const { deviceId } of EXPLODED_MODELS) {
    if (directoryDevice(deviceId)?.support !== "reference") continue;
    const props = { params: Promise.resolve({ deviceId }) };
    for (const [locale, metadata] of [["", await en(props)], ["/ja", await ja(props)]] as const) {
      const image = "/og/directory/" + deviceId;
      expect(metadata, deviceId).toMatchObject({
        alternates: { canonical: locale + "/models/" + deviceId },
        openGraph: { images: [{ url: image, type: "image/png", width: 1200, height: 630 }] },
        twitter: { images: [{ url: image }], card: "summary_large_image" },
      });
    }
  }
});
