import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BodyPage, bodyHeroItems } from "../site/app/(en)/body/BodyPage";
import { bodyMetadata } from "../site/app/(en)/body/metadata";
import { CORE_S3_CAMERA, REACHY_MINI, SENSES, USE_NAMES, boardsForSense } from "../site/lib/body/senses";
import { getMusePageData } from "../site/lib/muse-page";
import { guides } from "../site/lib/robot-guides";

const rows = getMusePageData().esp32.boards;
const ids = (sense: Parameters<typeof boardsForSense>[0]) => boardsForSense(sense, rows).map((b) => b.id);
const FIXED_USES = ["fridge-calendar", "desk-buddy", "ai-charm", "muse-stopwatch", "claude-lamp", "push-to-talk-remote", "old-echo-muse-speaker"];

describe("/body senses data", () => {
  it("derives camera boards from platform features, with the CoreS3 marked not-yet-used", () => {
    const eyes = boardsForSense("eyes", rows);
    expect(eyes.find((b) => b.id === "seeed-sensecap-watcher")).toMatchObject({ museUses: true });
    expect(eyes.find((b) => b.id === CORE_S3_CAMERA)).toMatchObject({ museUses: false });
    expect(eyes.every((b) => b.id === CORE_S3_CAMERA || rows.find((r) => r.device.id === b.id)?.board.features.camera === true)).toBe(true);
    // The exception is only honest while the catalog still says so.
    const cores3 = rows.find((r) => r.device.id === CORE_S3_CAMERA);
    expect(cores3?.device.notes).toMatch(/camera[^.]*aren't used yet/i);
  });

  it("derives microphones and speakers from the audio feature", () => {
    expect(ids("ears")).toEqual(expect.arrayContaining(["m5stack-sticks3", "m5stack-stopwatch", "m5stack-stickc-plus2"]));
    expect(ids("ears")).not.toContain("seeed-reterminal-e1001");
    expect(ids("ears")).not.toContain("guition-jc3248w535"); // speaker only, no mic
    expect(ids("voice")).toEqual(expect.arrayContaining(["guition-jc3248w535", "m5stack-cores3"]));
    expect(ids("voice")).not.toContain("m5stack-stickc-plus2"); // buzzer, not a speaker
    expect(ids("body")).toEqual([]);
  });

  it("links only to fixed /uses slugs, real guides, real images and credited https sources", () => {
    const guideSlugs = new Set(guides.map((g) => g.slug));
    for (const sense of SENSES) {
      for (const slug of sense.uses) {
        expect(FIXED_USES).toContain(slug);
        expect(USE_NAMES[slug]).toBeDefined();
      }
      for (const slug of sense.guides) expect(guideSlugs.has(slug), slug).toBe(true);
      expect(existsSync(join("site/public", sense.image.src)), sense.image.src).toBe(true);
      for (const link of sense.community) {
        expect(link.url).toMatch(/^https:\/\//);
        expect(link.by.length).toBeGreaterThan(0);
      }
    }
    expect(SENSES.map((s) => s.id)).toEqual(["eyes", "ears", "voice", "body"]);
  });

  it("cites Reachy Mini prices to the official page with a check date", () => {
    expect(REACHY_MINI.url).toBe("https://pollen-robotics.com/reachy-mini/");
    expect(REACHY_MINI.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(REACHY_MINI.models.map((m) => [m.name, m.priceUsd])).toEqual([
      ["Reachy Mini", 499],
      ["Reachy Mini Lite", 399],
    ]);
  });
});

describe("/body and /ja/body pages", () => {
  it("render one h1, the stable headline, board links and the Reachy Mini source", () => {
    const html = renderToStaticMarkup(createElement(BodyPage, { locale: "en", rows }));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Give your AI eyes, ears, a voice and a body.");
    expect(html).toContain('href="/muse/');
    // Every board stays on the page; long lists fold after the first six.
    for (const sense of SENSES) for (const board of boardsForSense(sense.id, rows)) expect(html).toContain(`>${board.name.replace(/"/g, "&quot;")}</a>`);
    expect(html).toMatch(/<summary>Show \d+ more boards<\/summary>/);
    expect(html).toContain('href="/uses/desk-buddy"');
    expect(html).toContain('href="https://pollen-robotics.com/reachy-mini/"');
    expect(html).toContain(REACHY_MINI.checked);
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).not.toMatch(/<img[^>]+(pollen|huggingface)/); // no copied images
    expect(html.match(/<img /g)).toHaveLength(1); // only the first hero picture before hydration

    const ja = renderToStaticMarkup(createElement(BodyPage, { locale: "ja", rows }));
    expect(ja.match(/<h1/g)).toHaveLength(1);
    expect(ja).toContain("AIに目と耳と声と体を。");
    expect(ja).toContain('href="/ja/muse/');
    expect(ja).toContain('href="/ja/uses/desk-buddy"');
    expect(bodyHeroItems("ja").map((i) => i.phrase)).toEqual(["目を。", "耳を。", "声を。", "体を。"]);
    expect(bodyHeroItems("en").map((i) => i.phrase)).toEqual(["eyes.", "ears.", "a voice.", "a body."]);
  });

  it("pictures the StackChan it names: no Reachy Mini button in the hero, a StackChan card in the robot section", () => {
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(BodyPage, { locale, rows }));
      const prefix = locale === "ja" ? "/ja" : "";
      const robotTab = bodyHeroItems(locale).at(-1)!;
      expect(robotTab.image.src).toBe("/body/robot.webp");
      expect(html).not.toContain('href="#reachy-mini"');
      expect(html).not.toMatch(/About Reachy Mini|Reachy Mini について/);
      const stackchan = html.indexOf('id="stackchan"');
      expect(stackchan, locale).toBeGreaterThan(-1);
      expect(html).toContain(`href="${prefix}/reverse-engineering/m5stack-stackchan-muse-body"`);
      expect(stackchan).toBeLessThan(html.indexOf('id="reachy-mini"'));
    }
  });

  it("have short titles, descriptions, canonicals and an hreflang pair", () => {
    for (const locale of ["en", "ja"] as const) {
      const meta = bodyMetadata(locale);
      expect(String(meta.title).length).toBeLessThan(70);
      expect(String(meta.description).length).toBeGreaterThan(50);
      expect(meta.alternates?.canonical).toBe(locale === "ja" ? "/ja/body" : "/body");
      expect(meta.alternates?.languages).toMatchObject({ en: "/body", ja: "/ja/body", "x-default": "/body" });
      expect(meta.openGraph?.images).toBeDefined();
    }
    expect(readFileSync("site/app/ja/body/page.tsx", "utf8")).toContain('bodyMetadata("ja")');
  });
});
