import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { RotatingHero, heroMotion, heroRunning, INITIAL_HERO_MOTION, type HeroMotionState } from "../site/components/hero/RotatingHero";
import { heroCopy, heroItems, type HeroLocale } from "../site/components/hero/hero-items";

const USE_SLUGS = ["fridge-calendar", "desk-buddy", "ai-charm", "muse-stopwatch", "old-echo-muse-speaker"];

function render(locale: HeroLocale) {
  const copy = heroCopy[locale];
  return renderToStaticMarkup(
    createElement(RotatingHero, {
      items: heroItems(locale),
      lead: copy.lead,
      accessible: copy.accessible,
      labels: { pause: copy.pause, play: copy.play, list: copy.listLabel, see: copy.see },
      lang: locale,
    }),
  );
}

describe("rotating homepage hero", () => {
  it("cycles the five agreed places, each linking to its /uses page", () => {
    expect(heroItems("en").map((item) => item.href)).toEqual(USE_SLUGS.map((slug) => `/uses/${slug}`));
    expect(heroItems("ja").map((item) => item.href)).toEqual(USE_SLUGS.map((slug) => `/ja/uses/${slug}`));
    expect(heroItems("en").map((item) => item.phrase)).toEqual([
      "on your fridge.",
      "on your desk.",
      "on your keychain.",
      "in your pocket.",
      "on your old Echo.",
    ]);
    expect(heroItems("ja").map((item) => item.phrase)).toEqual(["冷蔵庫に。", "机の上に。", "キーホルダーに。", "ポケットに。", "古いEchoに。"]);
  });

  it("uses real image files and labels every picture as a concept image", () => {
    for (const locale of ["en", "ja"] as const) {
      for (const item of heroItems(locale)) {
        expect(existsSync(join("site/public", item.image.src)), item.image.src).toBe(true);
        expect(item.alt).toMatch(locale === "en" ? /^Concept image: / : /^イメージ画像：/);
        expect(item.imageKind).toBe(locale === "en" ? "Concept image" : "イメージ画像");
        // Each place shows the device in that place: an in-place scene, 4:3.
        expect(item.image.src).toBe(`/scenes/${item.slug}.webp`);
        expect(item.image.width * 3).toBe(item.image.height * 4);
      }
    }
  });

  it("server-renders a stable first state: first word, first image only, full headline for screen readers", () => {
    const html = render("en");
    expect(html).toBe(render("en")); // no time, randomness or browser checks in render
    expect(html).toContain(heroCopy.en.accessible);
    expect(html.match(/<img /g)).toHaveLength(1);
    expect(html).toContain("scenes%2Ffridge-calendar.webp");
    expect(html).not.toContain('loading="lazy"');
    expect(html.match(/data-current=""/g)).toHaveLength(2); // the first word and the first image
    expect(html).toMatch(/data-word="fridge-calendar" data-current=""/);
    // The animated words are hidden from assistive tech; the sentence above is read instead.
    expect(html).toMatch(/<span aria-hidden="true"[^>]*><span[^>]*data-text="Put your AI "/);
    // Crawlers reading the h1's text get one clean sentence, not the five phrases again.
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "";
    expect(h1.replace(/<[^>]+>/g, "")).toBe(heroCopy.en.accessible);
    // Every place is a plain link in the HTML, so no-JS and reduced-motion visitors can reach all five.
    for (const slug of USE_SLUGS) expect(html).toContain(`href="/uses/${slug}"`);
    // The pause button appears only after hydration confirms motion is allowed.
    expect(html).not.toContain("<button");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("renders the Japanese twin", () => {
    const html = render("ja");
    expect(html).toContain("AIを、冷蔵庫に、机の上に、キーホルダーに、ポケットに、古いEchoに。");
    expect(html).toContain('lang="ja"');
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "";
    expect(h1.replace(/<[^>]+>/g, "")).toBe(heroCopy.ja.accessible);
    for (const slug of USE_SLUGS) expect(html).toContain(`href="/ja/uses/${slug}"`);
  });

  it("homepages use the rotating hero with the new headline", () => {
    const en = readFileSync("site/app/(en)/page.tsx", "utf8");
    const ja = readFileSync("site/app/ja/page.tsx", "utf8");
    expect(en).toContain('heroItems("en")');
    expect(en).not.toContain("Give your AI agent a body.");
    expect(ja).toContain('heroItems("ja")');
  });

  describe("pause and play", () => {
    const run = (events: Parameters<typeof heroMotion>[1][], from: HeroMotionState = INITIAL_HERO_MOTION) =>
      events.reduce(heroMotion, from);
    const mouseOnToggle = run([
      { type: "pointerenter", pointerType: "mouse" },
      { type: "focusin", onToggle: true },
    ]);

    it("cycles by default and pauses while a mouse rests on it or a keyboard user is inside", () => {
      expect(heroRunning(INITIAL_HERO_MOTION, true, 5)).toBe(true);
      expect(heroRunning(run([{ type: "pointerenter", pointerType: "mouse" }]), true, 5)).toBe(false);
      expect(heroRunning(run([{ type: "focusin", onToggle: false }]), true, 5)).toBe(false);
      expect(heroRunning(run([{ type: "focusin", onToggle: false }, { type: "focusout" }]), true, 5)).toBe(true);
    });

    it("Play resumes even with the mouse still over the hero and focus on the button", () => {
      const paused = heroMotion(mouseOnToggle, { type: "toggle" });
      expect(paused.paused).toBe(true);
      expect(heroRunning(paused, true, 5)).toBe(false);
      const played = heroMotion(paused, { type: "toggle" });
      expect(played.paused).toBe(false);
      expect(heroRunning(played, true, 5)).toBe(true);
      // Moving off and back on restores the gentle hover pause.
      const back = run([{ type: "pointerleave" }, { type: "pointerenter", pointerType: "mouse" }], played);
      expect(heroRunning(back, true, 5)).toBe(false);
    });

    it("focusing the toggle itself does not pause the animation", () => {
      expect(heroRunning(run([{ type: "focusin", onToggle: true }]), true, 5)).toBe(true);
    });

    it("a touch tap never leaves a sticky hover pause", () => {
      const tapped = run([{ type: "pointerenter", pointerType: "touch" }]);
      expect(tapped.hovered).toBe(false);
      expect(heroRunning(tapped, true, 5)).toBe(true);
    });

    it("stays still for reduced motion or a single item", () => {
      expect(heroRunning(INITIAL_HERO_MOTION, false, 5)).toBe(false);
      expect(heroRunning(INITIAL_HERO_MOTION, true, 1)).toBe(false);
    });

    it("uses one accessible pattern: a changing label without aria-pressed", () => {
      const source = readFileSync("site/components/hero/RotatingHero.tsx", "utf8");
      expect(source).not.toContain("aria-pressed");
      expect(source).toMatch(/motion\.paused \? labels\.play : labels\.pause/);
    });
  });
});
