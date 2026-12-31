import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as carousel from "../site/components/hero/hero-playback";
import { heroCopy, heroItems } from "../site/components/hero/hero-items";
import { HeroControls, heroMotion, heroRunning, INITIAL_HERO_MOTION, nextHeroIndex } from "../site/components/hero/RotatingHero";

describe("visible project rotation", () => {
  it("skips a broken next image while waiting for a slow one on the first tick", () => {
    const loaded = new Set([0, 2, 3]);
    expect(nextHeroIndex(0, 4, loaded)).toBe(0);
    expect(nextHeroIndex(0, 4, loaded, new Set([1]))).toBe(2);
    expect(nextHeroIndex(3, 4, loaded, new Set([0, 1]))).toBe(2);
    expect(nextHeroIndex(0, 4, loaded, new Set([1, 2, 3]))).toBe(0);
  });

  it("continues with available pictures if one never finishes loading", () => {
    expect(nextHeroIndex(0, 4, new Set([0, 2, 3]), new Set(), true)).toBe(2);
    expect(nextHeroIndex(0, 4, new Set([0]), new Set(), true)).toBe(0);
  });

  it("will not switch slides in a hidden tab or outside the viewport, even after Play", () => {
    const paused = heroMotion(INITIAL_HERO_MOTION, { type: "toggle" });
    const playing = heroMotion(paused, { type: "toggle" });
    expect(heroRunning(playing, true, 5, false)).toBe(false);
    expect(heroRunning(playing, true, 5, true)).toBe(true);
  });

  it("keeps a manual selection on screen until Play, including after focus leaves", () => {
    const selected = heroMotion(INITIAL_HERO_MOTION, { type: "manual" });
    const after = heroMotion(selected, { type: "focusout" });
    expect(heroRunning(after, true, 5)).toBe(false);
    expect(heroRunning(heroMotion(after, { type: "toggle" }), true, 5)).toBe(true);
  });
});

describe("returning to the landing page", () => {
  it("keeps a predictable first visit and varies later visits by the last slide actually shown", () => {
    const items = heroItems("ja");
    expect(carousel.returnSlide(items, null)).toBe(0);
    expect(carousel.returnSlide(items, "fridge-calendar")).toBe(1);
    expect(carousel.returnSlide(items, "ai-charm")).toBe(3);
    expect(carousel.returnSlide(items, "old-echo-muse-speaker")).toBe(0);
    expect(carousel.returnSlide(items, "unknown")).toBe(0);
  });
});

describe("choosing a slide", () => {
  it("waits for the requested image, ignoring stale loads from an earlier request", () => {
    let deck = carousel.startDeck(5);
    deck = carousel.changeSlide(deck, { type: "ready", index: 0 });
    deck = carousel.changeSlide(deck, { type: "step", direction: 1 });
    deck = carousel.changeSlide(deck, { type: "step", direction: 1 });
    deck = carousel.changeSlide(deck, { type: "ready", index: 1 });
    expect(deck.index).toBe(0);
    deck = carousel.changeSlide(deck, { type: "ready", index: 2 });
    expect(deck.index).toBe(2);
    expect(carousel.changeSlide(deck, { type: "step", direction: -1 }).index).toBe(1);
  });

  it("wraps both ways and skips an unavailable picture", () => {
    let deck = carousel.startDeck(4);
    for (const index of [0, 1, 2]) deck = carousel.changeSlide(deck, { type: "ready", index });
    deck = carousel.changeSlide(deck, { type: "error", index: 3 });
    deck = carousel.changeSlide(deck, { type: "step", direction: -1 });
    expect(deck.index).toBe(2);
    expect(carousel.changeSlide(deck, { type: "step", direction: 1 }).index).toBe(0);
  });

  it("recovers from a failed first picture and never returns to the broken picture", () => {
    let deck = carousel.startDeck(3);
    deck = carousel.changeSlide(deck, { type: "error", index: 0 });
    deck = carousel.changeSlide(deck, { type: "ready", index: 1 });
    expect(deck.index).toBe(1);
    deck = carousel.changeSlide(deck, { type: "ready", index: 2 });
    expect(carousel.changeSlide(deck, { type: "step", direction: -1 }).index).toBe(2);
  });

  it("allows the next slide time to load but recovers on the next tick", () => {
    let deck = carousel.startDeck(3);
    deck = carousel.changeSlide(deck, { type: "ready", index: 0 });
    deck = carousel.changeSlide(deck, { type: "ready", index: 2 });
    deck = carousel.changeSlide(deck, { type: "tick" });
    expect(deck.index).toBe(0);
    deck = carousel.changeSlide(deck, { type: "tick" });
    expect(deck.index).toBe(2);
    expect(carousel.changeSlide(deck, { type: "tick" }).index).toBe(0);
  });

  it("does not stall at the end when a preloaded first picture never arrives", () => {
    let deck = carousel.startDeck(3);
    for (const index of [1, 2]) deck = carousel.changeSlide(deck, { type: "ready", index });
    deck = carousel.changeSlide(deck, { type: "select", index: 2 });
    deck = carousel.changeSlide(deck, { type: "tick" });
    deck = carousel.changeSlide(deck, { type: "tick" });
    expect(deck.index).toBe(1);
  });

  it("recovers from a temporary image failure when a successful load follows", () => {
    let deck = carousel.startDeck(3);
    deck = carousel.changeSlide(deck, { type: "ready", index: 0 });
    deck = carousel.changeSlide(deck, { type: "error", index: 1 });
    deck = carousel.changeSlide(deck, { type: "ready", index: 1 });
    expect(carousel.changeSlide(deck, { type: "step", direction: 1 }).index).toBe(1);
  });

  it("cancels an incoming preview when the visitor moves to an actionable link", () => {
    let deck = carousel.startDeck(3);
    deck = carousel.changeSlide(deck, { type: "select", index: 2 });
    deck = carousel.changeSlide(deck, { type: "cancel" });
    deck = carousel.changeSlide(deck, { type: "ready", index: 2 });
    expect(deck.index).toBe(0);
  });
});

describe("carousel controls", () => {
  it.each(["en", "ja"] as const)("keeps both directions available when reduced motion hides autoplay controls (%s)", lang => {
    const html = renderToStaticMarkup(createElement(HeroControls, {
      lang, index: 1, count: 5, motion: INITIAL_HERO_MOTION, motionOk: false, labels: heroCopy[lang],
      onStep: () => {}, onToggle: () => {},
    }));
    expect(html.match(/<button /g)).toHaveLength(2);
    expect(html).toContain(lang === "ja" ? "前のスライド" : "Previous slide");
    expect(html).toContain(lang === "ja" ? "次のスライド" : "Next slide");
    expect(html).not.toContain(heroCopy[lang].play);
  });

  it("makes the action clear when a manual selection stops auto-rotation", () => {
    const html = renderToStaticMarkup(createElement(HeroControls, {
      lang: "ja", index: 3, count: 5, motion: heroMotion(INITIAL_HERO_MOTION, { type: "manual" }),
      motionOk: true, labels: heroCopy.ja, onStep: () => {}, onToggle: () => {},
    }));
    expect(html).toContain("再生");
    expect(html).not.toContain("一時停止");
  });
});

describe("slide impressions", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("checks the tab again at the moment a view would be counted", () => {
    vi.useFakeTimers();
    const tab = { visibilityState: "visible" };
    vi.stubGlobal("document", tab);
    const seen = new Set<string>();
    const report = vi.fn();
    carousel.observeSlide(seen, "fridge-calendar", report);
    tab.visibilityState = "hidden";
    vi.advanceTimersByTime(1000);
    expect(report).not.toHaveBeenCalled();
    expect(seen.size).toBe(0);
  });

  it("ignores a hidden or quickly skipped frame and counts a full view once per visit", () => {
    vi.useFakeTimers();
    const seen = new Set<string>();
    const views: string[] = [];
    const start = (slug: string) => carousel.observeSlide(seen, slug, () => views.push(slug));
    const leave = start("desk-buddy");
    vi.advanceTimersByTime(100);
    leave?.();
    vi.advanceTimersByTime(1000);
    expect(views).toEqual([]);
    start("ai-charm");
    vi.advanceTimersByTime(1000);
    start("desk-buddy");
    vi.advanceTimersByTime(1000);
    start("ai-charm");
    vi.advanceTimersByTime(1000);
    expect(views).toEqual(["ai-charm", "desk-buddy"]);
  });
});
