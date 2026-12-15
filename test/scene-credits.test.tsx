import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { RotatingHero } from "../site/components/hero/RotatingHero";
import { heroCopy, heroItems } from "../site/components/hero/hero-items";
import { USE_CASES } from "../site/lib/uses/data";

const LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";

describe("CC BY-SA credit for the Seeed reTerminal model", () => {
  it("the fridge use case carries a Seeed CC BY-SA credit in both languages", () => {
    const fridge = USE_CASES.find((u) => u.slug === "fridge-calendar");
    expect(fridge?.image.credit?.href).toBe(LICENSE);
    expect(fridge?.image.credit?.text.en).toMatch(/Seeed Studio.*CC BY-SA 4\.0/);
    expect(fridge?.image.credit?.text.ja).toMatch(/Seeed Studio.*CC BY-SA 4\.0/);
  });

  it("other use cases need no credit", () => {
    expect(USE_CASES.filter((u) => u.image.credit).map((u) => u.slug)).toEqual(["fridge-calendar"]);
  });

  it("the homepage hero shows the credit while the fridge slide is current", () => {
    const copy = heroCopy.en;
    const html = renderToStaticMarkup(
      createElement(RotatingHero, {
        items: heroItems("en"),
        lead: copy.lead,
        accessible: copy.accessible,
        labels: { pause: copy.pause, play: copy.play, list: copy.listLabel, see: copy.see },
        lang: "en",
      }),
    );
    expect(html).toContain(`href="${LICENSE}"`);
    expect(html).toMatch(/Seeed Studio/);
  });
});
