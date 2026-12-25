import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import BoardPage from "../site/app/(en)/muse/[slug]/page";
import JapaneseBoardPage from "../site/app/ja/muse/[slug]/page";
import { DeviceFigure } from "../site/components/device-feedback/DeviceReference";
import { RotatingHero } from "../site/components/hero/RotatingHero";
import { heroCopy, heroItems } from "../site/components/hero/hero-items";
import { USE_CASES } from "../site/lib/uses/data";
import { allBoardSlugs, deviceIdForSlug } from "../site/lib/board-slugs";
import { deviceReference } from "../site/lib/device-reference";
import { galleryItems } from "../site/lib/gallery";
import { SiteFooter } from "../site/components/SiteFooter";
import { CREDITED_DEVICE_IDS } from "../site/lib/render-credits";

// The board pages render client buttons that ask for the router.
vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/",
}));

const LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";

describe("CC BY-SA credit for pictures made from Seeed models", () => {
  it("the fridge use case carries a Seeed CC BY-SA credit in both languages", () => {
    const fridge = USE_CASES.find((u) => u.slug === "fridge-calendar");
    expect(fridge?.image.credit?.href).toBe(LICENSE);
    expect(fridge?.image.credit?.text.en).toMatch(/Seeed Studio.*CC BY-SA 4\.0/);
    expect(fridge?.image.credit?.text.ja).toMatch(/Seeed Studio.*CC BY-SA 4\.0/);
  });

  it("so does the air sensor, and no other use case needs a credit", () => {
    const air = USE_CASES.find((u) => u.slug === "room-air-sensor");
    expect(air?.image.credit?.href).toBe(LICENSE);
    expect(air?.image.credit?.text.en).toMatch(/Indicator.*Seeed Studio.*CC BY-SA 4\.0/);
    expect(USE_CASES.filter((u) => u.image.credit).map((u) => u.slug).sort()).toEqual(["fridge-calendar", "room-air-sensor"]);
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

const BY = "https://creativecommons.org/licenses/by/4.0/";
/** Library pictures made from a maker's CC-licensed 3D file; sources in docs/scene-asset-credits.md. */
const CREDITED: Record<string, { href: string; text: RegExp }> = {
  "home-assistant-voice-pe": { href: BY, text: /Voice PE.*Nabu Casa \/ Home Assistant.*CC BY 4\.0/ },
  "seeed-recomputer-super-j4012": { href: LICENSE, text: /reComputer Super.*Seeed Studio.*CC BY-SA 4\.0/ },
  "seeed-respeaker-lite-xiao-esp32s3": { href: LICENSE, text: /reSpeaker Lite.*XIAO.*Seeed Studio.*CC BY-SA 4\.0/ },
  "seeed-reterminal-e1001": { href: LICENSE, text: /reTerminal.*Seeed Studio.*CC BY-SA 4\.0/ },
  "seeed-reterminal-e1002": { href: LICENSE, text: /reTerminal.*Seeed Studio.*CC BY-SA 4\.0/ },
};
const ids = Object.keys(CREDITED);

/** The text of the licence link in some markup. */
function licenceLink(html: string, href: string): string | undefined {
  return html.match(new RegExp(`<a[^>]*href="${href}"[^>]*>([^<]*)</a>`))?.[1];
}

describe("credit for library pictures made from a maker's CC-licensed file", () => {
  it.each(["en", "ja"] as const)("the %s gallery credits exactly these devices", (locale) => {
    const credited = galleryItems(locale).filter((item) => item.credit);
    expect(credited.map((item) => item.id).sort()).toEqual(ids);
    for (const item of credited) {
      expect(item.credit?.href).toBe(CREDITED[item.id].href);
      expect(item.credit?.text).toMatch(CREDITED[item.id].text);
    }
  });

  it.each(ids)("%s shows it on the device page in both languages", (id) => {
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(DeviceFigure, { reference: deviceReference(id, locale)!, locale }));
      expect(html).toContain(`/renders/${id}/`);
      expect(licenceLink(html, CREDITED[id].href)).toMatch(CREDITED[id].text);
    }
  });

  const boards = allBoardSlugs().filter((slug) => ids.includes(deviceIdForSlug(slug)!));

  it("covers every credited device that has a board page", () => {
    expect(boards.sort()).toEqual(["home-assistant-voice-pe", "reterminal-e1001", "reterminal-e1002"]);
  });

  it.each(boards)("%s shows it on the board page in both languages", async (slug) => {
    const id = deviceIdForSlug(slug)!;
    for (const Page of [BoardPage, JapaneseBoardPage]) {
      const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug }) }));
      expect(html).toContain(`/renders/${id}/hero.webp`);
      expect(licenceLink(html, CREDITED[id].href)).toMatch(CREDITED[id].text);
    }
  });

  // Listings, search, the planner and the build pages show these pictures without their own credit.
  it.each(["en", "ja"] as const)("the %s footer credits every maker and model, with the licence linked", (locale) => {
    expect([...CREDITED_DEVICE_IDS].sort()).toEqual(ids);
    const html = renderToStaticMarkup(createElement(SiteFooter, { locale }));
    const text = html.replace(/<[^>]+>/g, "");
    for (const model of ["reTerminal", "reSpeaker Lite", "XIAO", "reComputer Super", "SenseCAP Indicator"]) {
      expect(text).toMatch(new RegExp(`${model}.*Seeed Studio.*CC BY-SA 4\\.0`));
    }
    expect(text).toMatch(/Voice PE.*Nabu Casa \/ Home Assistant.*CC BY 4\.0/);
    expect(licenceLink(html, LICENSE)).toBe("CC BY-SA 4.0");
    expect(licenceLink(html, BY)).toBe("CC BY 4.0");
  });
});
