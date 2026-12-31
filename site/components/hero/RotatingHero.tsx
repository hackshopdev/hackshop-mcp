"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import styles from "./RotatingHero.module.css";
import { changeSlide, observeSlide, returnSlide, startDeck, type Direction } from "./hero-playback";
export { nextHeroIndex } from "./hero-playback";

export interface RotatingHeroItem {
  slug: string;
  /** The cycling words, closing punctuation included. */
  phrase: string;
  label: string;
  device: string;
  image: { src: string; width: number; height: number };
  alt: string;
  /** "Concept image"... always shown next to the picture. */
  imageKind: string;
  credit?: { label: string; href: string };
  href: string;
}

export interface RotatingHeroProps {
  items: RotatingHeroItem[];
  /** Fixed words before the cycling phrase ("Put your AI", "AIを、"). */
  lead: string;
  /** Complete, stable headline read by screen readers instead of the animation. */
  accessible: string;
  labels: { pause: string; play: string; list: string; see: string };
  /** Anything above the headline (a "New" pill, an eyebrow). */
  before?: ReactNode;
  /** Lede, buttons and trust line under the headline. */
  children?: ReactNode;
  lang?: "en" | "ja";
  intervalMs?: number;
  className?: string;
  /** Use h1 on the homepage; pages that already have one can pass "h2". */
  headingLevel?: "h1" | "h2";
}

/**
 * Why the hero is or is not moving. `paused` is the visitor's Pause button.
 * `hovered` and `focused` are gentle pauses while a mouse rests on the hero or
 * a keyboard user is inside it. `played` records an explicit Play, which
 * overrides those gentle pauses until the pointer or focus leaves.
 */
export interface HeroMotionState {
  paused: boolean;
  hovered: boolean;
  focused: boolean;
  played: boolean;
}

export type HeroMotionEvent =
  | { type: "toggle" }
  | { type: "manual" }
  | { type: "pointerenter"; pointerType: string }
  | { type: "pointerleave" }
  | { type: "focusin"; onToggle: boolean }
  | { type: "focusout" };

export const INITIAL_HERO_MOTION: HeroMotionState = { paused: false, hovered: false, focused: false, played: false };

export function heroMotion(state: HeroMotionState, event: HeroMotionEvent): HeroMotionState {
  switch (event.type) {
    case "toggle":
      return state.paused ? { ...state, paused: false, played: true } : { ...state, paused: true, played: false };
    case "manual":
      return { ...state, paused: true, played: false };
    case "pointerenter":
      // Touch and pen taps fire enter without a matching leave, so only a mouse pauses on hover.
      return event.pointerType === "mouse" ? { ...state, hovered: true } : state;
    case "pointerleave":
      return { ...state, hovered: false, played: false };
    case "focusin":
      // A pointer landing on the Pause/Play button must not interfere with explicit Play.
      return event.onToggle ? { ...state, focused: false } : { ...state, focused: true, played: false };
    case "focusout":
      return { ...state, focused: false, played: false };
  }
}

export function HeroControls({ lang, index, count, labels, motion, motionOk, onStep, onToggle }: {
  lang: "en" | "ja";
  index: number;
  count: number;
  labels: { play: string; pause: string };
  motion: HeroMotionState;
  motionOk: boolean;
  onStep: (direction: Direction) => void;
  onToggle: () => void;
}) {
  return (
    <div className={styles.controls}>
      {motionOk && (
        <button type="button" className={styles.toggle} onClick={onToggle} data-hero-toggle>
          {motion.paused ? labels.play : labels.pause}
        </button>
      )}
      <button type="button" aria-label={lang === "ja" ? "前のスライド" : "Previous slide"} onClick={() => onStep(-1)} data-hero-prev>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M11 2 5 8l6 6" />
        </svg>
      </button>
      <span aria-hidden="true">{index + 1} / {count}</span>
      <button type="button" aria-label={lang === "ja" ? "次のスライド" : "Next slide"} onClick={() => onStep(1)} data-hero-next>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m5 2 6 6-6 6" />
        </svg>
      </button>
    </div>
  );
}

export function heroRunning(state: HeroMotionState, motionOk: boolean, count: number, visible = true): boolean {
  return visible && motionOk && count > 1 && !state.paused && (state.played || (!state.hovered && !state.focused));
}

// The heading can be above the fold while the image is below it on mobile.
// Either can drive rotation, but only the actual picture counts as a view.
function useHeroVisibility() {
  const rootRef = useRef<HTMLElement>(null);
  const [visibility, setVisibility] = useState({ visible: false, frame: false });
  useEffect(() => {
    const heading = rootRef.current?.querySelector("h1,h2");
    const frame = rootRef.current?.querySelector("[data-hero-link]");
    if (!heading || !frame) return;
    let titleInView = false;
    let frameInView = false;
    const update = () => {
      const active = document.visibilityState === "visible";
      setVisibility({ visible: active && (titleInView || frameInView), frame: active && frameInView });
    };
    document.addEventListener("visibilitychange", update);
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === heading) titleInView = entry.intersectionRatio >= 0.5;
        if (entry.target === frame) frameInView = entry.intersectionRatio >= 0.5;
      }
      update();
    }, { threshold: 0.5 });
    observer?.observe(heading);
    observer?.observe(frame);
    if (!observer) {
      titleInView = true;
      update();
    }
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return { rootRef, ...visibility };
}

/**
 * "Put your AI <place>." with the place and the picture cycling together.
 *
 * Hydration-safe: the first render (server and client) always shows item 0
 * and only item 0's image, so the markup is identical on both sides. Browser
 * checks (reduced motion, page visibility) run in effects after hydration.
 * Screen readers and crawlers get `accessible`, a complete sentence that
 * never changes and is the heading's only text: the animated words are
 * aria-hidden and drawn from data-text attributes by CSS, so the five phrases
 * are not repeated in the h1. Cycling pauses on mouse hover, on keyboard focus
 * and with the Pause button; Play always resumes it. It never starts when the
 * visitor prefers reduced motion. Only the first image is preloaded; the rest are mounted
 * lazily a moment after load.
 */
export function RotatingHero({
  items,
  lead,
  accessible,
  labels,
  before,
  children,
  lang = "en",
  intervalMs = 5000,
  className,
  headingLevel = "h1",
}: RotatingHeroProps) {
  const [deck, change] = useReducer(changeSlide, items.length, startDeck);
  const { index } = deck;
  const current = items[index] ?? items[0];
  const ready = deck.loaded.has(index);
  const [motionOk, setMotionOk] = useState<boolean | null>(null);
  const [motion, dispatch] = useReducer(heroMotion, INITIAL_HERO_MOTION);
  const [armed, setArmed] = useState(false);
  const [pressed, setPressed] = useState(false);
  const { rootRef, visible, frame } = useHeroVisibility();
  const running = heroRunning(motion, motionOk === true, items.length, visible && !pressed);
  const historyKey = `hackshop:hero:${lang}:${items[0].slug}`;
  const restored = useRef(false);
  const seen = useRef(new Set<string>());
  const surface = current.href.startsWith("#") ? "body_hero" : "home_hero";
  const Heading = headingLevel;

  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const update = () => {
      setMotionOk(!query?.matches);
      if (query?.matches) change({ type: "cancel" });
    };
    update();
    query?.addEventListener?.("change", update);
    return () => query?.removeEventListener?.("change", update);
  }, []);

  // After hydration, start one place beyond the last picture shown in this tab.
  // Keep the static first slide for reduced motion, storage restrictions and crawlers.
  useEffect(() => {
    if (restored.current || !visible || motionOk === null) return;
    restored.current = true;
    if (!running) return;
    try {
      const next = returnSlide(items, sessionStorage.getItem(historyKey));
      if (next) change({ type: "select", index: next });
    } catch { /* Storage is optional. */ }
  }, [visible, motionOk, historyKey, items, running]);

  useEffect(() => {
    if (!visible || !ready || !motionOk || deck.requested !== null) return;
    try {
      sessionStorage.setItem(historyKey, current.slug);
    } catch { /* Storage is optional. */ }
  }, [visible, ready, motionOk, deck.requested, historyKey, current.slug]);

  useEffect(() => {
    if (!frame || !ready) return;
    return observeSlide(seen.current, current.slug, () => {
      track("hero_slide_viewed", { locale: lang, cta_surface: surface, slide: current.slug });
    });
  }, [frame, ready, lang, surface, current.slug]);

  // Give the first image priority. Later pictures use low-priority requests
  // instead of relying on invisible images passing lazy-loading heuristics.
  useEffect(() => {
    if (!motionOk || !visible || armed) return;
    const timer = window.setTimeout(() => setArmed(true), 900);
    return () => window.clearTimeout(timer);
  }, [motionOk, visible, armed]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") change({ type: "tick" });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [running, intervalMs, index]);

  const clicked = (item: RotatingHeroItem, control: "image" | "caption" | "place") => {
    track("hero_slide_clicked", { locale: lang, cta_surface: surface, slide: item.slug, control });
  };
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    const pointerOnToggle = event.target.matches("[data-hero-toggle]:not(:focus-visible)");
    dispatch({ type: "focusin", onToggle: pointerOnToggle });
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!rootRef.current?.contains(event.relatedTarget as Node | null)) dispatch({ type: "focusout" });
  };
  const cancelPreview = () => change({ type: "cancel" });

  return (
    <section
      ref={rootRef}
      className={`${styles.hero} ${className ?? ""}`}
      lang={lang}
      data-rotating-hero
      data-index={index}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className={styles.copy}>
        {before}
        <Heading className={styles.title}>
          <span className={styles.srOnly}>{accessible}</span>
          {/* Drawn by CSS from data-text so the heading's text stays the one sentence above. */}
          <span aria-hidden="true" className={styles.visual}>
            <span className={styles.lead} data-text={lang === "ja" ? lead : `${lead} `} />
            <span className={styles.words}>
              {items.map((item, i) => (
                <span
                  key={item.slug}
                  className={i === index ? styles.wordOn : styles.wordOff}
                  data-word={item.slug}
                  data-current={i === index ? "" : undefined}
                  data-text={item.phrase}
                />
              ))}
            </span>
          </span>
        </Heading>
        {children}
      </div>

      <figure
        className={styles.media}
        aria-label={labels.list}
        aria-roledescription={lang === "ja" ? "カルーセル" : "carousel"}
        onPointerEnter={event => dispatch({ type: "pointerenter", pointerType: event.pointerType })}
        onPointerLeave={() => {
          dispatch({ type: "pointerleave" });
          setPressed(false);
        }}
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerCancel={() => setPressed(false)}
      >
        <div className={styles.frameWrap}>
          {motionOk !== null && items.length > 1 && (
            <HeroControls
              lang={lang}
              index={index}
              count={items.length}
              labels={labels}
              motion={motion}
              motionOk={motionOk}
              onStep={direction => {
                dispatch({ type: "manual" });
                change({ type: "step", direction });
              }}
              onToggle={() => {
                cancelPreview();
                dispatch({ type: "toggle" });
              }}
            />
          )}
          <span className={styles.srOnly} aria-live={motion.paused || motionOk === false ? "polite" : "off"} aria-atomic="true">
            {index + 1} / {items.length} · {current.label}
          </span>
          <Link
            className={styles.frame} href={current.href} aria-label={`${current.label} · ${current.device} · ${labels.see}`} data-hero-link
            onFocus={cancelPreview} onPointerEnter={cancelPreview} onClick={() => clicked(current, "image")}
          >
            {items.map((item, i) =>
              i === 0 || armed || deck.requested === i || deck.loaded.has(i) || deck.failed.has(0) ? (
                <Image
                  key={item.slug}
                  src={item.image.src}
                  alt={i === index ? item.alt : ""}
                  aria-hidden={i === index ? undefined : true}
                  fill
                  sizes="(max-width: 860px) 92vw, 540px"
                  preload={i === 0}
                  loading={i === 0 ? undefined : "eager"}
                  fetchPriority={i === 0 || i === deck.requested ? undefined : "low"}
                  className={i === index ? styles.imageOn : styles.imageOff}
                  data-current={i === index ? "" : undefined}
                  onLoad={() => change({ type: "ready", index: i })}
                  onError={() => change({ type: "error", index: i })}
                />
              ) : null,
            )}
          </Link>
        </div>
        <figcaption className={styles.caption} onPointerEnter={cancelPreview} onFocus={cancelPreview}>
          {items.map((item, i) => (
            <span key={item.slug} className={styles.captionRow} aria-hidden={i !== index} inert={i !== index}>
              <Link href={item.href} className={styles.captionLink} tabIndex={-1} aria-hidden="true" onClick={() => clicked(item, "caption")}>
                <strong>{item.label}</strong> · {item.device}
              </Link>
              <span className={styles.kind}>{item.imageKind}</span>
              {item.credit && (
                <a className={styles.credit} href={item.credit.href} rel="license noopener" target="_blank">
                  {item.credit.label}
                </a>
              )}
            </span>
          ))}
        </figcaption>
        <ul className={styles.places} aria-label={labels.list}>
          {items.map((item, i) => (
            <li key={item.slug}>
              <Link
                href={item.href}
                className={i === index ? styles.placeOn : styles.place}
                aria-current={i === index ? "true" : undefined}
                onPointerEnter={event => {
                  if (event.pointerType === "mouse") change({ type: "select", index: i });
                }}
                onFocus={() => change({ type: "select", index: i })}
                onClick={() => clicked(item, "place")}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </figure>
    </section>
  );
}
