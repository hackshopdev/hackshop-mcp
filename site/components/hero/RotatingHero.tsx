"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useReducer, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import styles from "./RotatingHero.module.css";

export interface RotatingHeroItem {
  slug: string;
  /** The cycling words, closing punctuation included. */
  phrase: string;
  label: string;
  device: string;
  image: { src: string; width: number; height: number };
  alt: string;
  /** "3D render", "Concept render"... always shown next to the picture. */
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
  | { type: "pointerenter"; pointerType: string }
  | { type: "pointerleave" }
  | { type: "focusin"; onToggle: boolean }
  | { type: "focusout" };

export const INITIAL_HERO_MOTION: HeroMotionState = { paused: false, hovered: false, focused: false, played: false };

export function heroMotion(state: HeroMotionState, event: HeroMotionEvent): HeroMotionState {
  switch (event.type) {
    case "toggle":
      return state.paused ? { ...state, paused: false, played: true } : { ...state, paused: true, played: false };
    case "pointerenter":
      // Touch and pen taps fire enter without a matching leave, so only a mouse pauses on hover.
      return event.pointerType === "mouse" ? { ...state, hovered: true } : state;
    case "pointerleave":
      return { ...state, hovered: false, played: false };
    case "focusin":
      // The Pause/Play button itself never pauses the animation: it would stop Play from working.
      return event.onToggle ? { ...state, focused: false } : { ...state, focused: true, played: false };
    case "focusout":
      return { ...state, focused: false, played: false };
  }
}

/**
 * The slide auto-advance moves to. It waits on the current slide until the
 * next picture has loaded, so slow connections never rotate into a blank
 * frame. The first picture is preloaded, so wrapping to it is always allowed.
 */
export function nextHeroIndex(current: number, count: number, loaded: ReadonlySet<number>): number {
  if (count < 2) return current;
  const next = (current + 1) % count;
  return next === 0 || loaded.has(next) ? next : current;
}

export function heroRunning(state: HeroMotionState, motionOk: boolean, count: number): boolean {
  return motionOk && count > 1 && !state.paused && (state.played || (!state.hovered && !state.focused));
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
  lang,
  intervalMs = 2600,
  className,
  headingLevel = "h1",
}: RotatingHeroProps) {
  const [index, setIndex] = useState(0);
  const [motionOk, setMotionOk] = useState(false);
  const [motion, dispatch] = useReducer(heroMotion, INITIAL_HERO_MOTION);
  const [armed, setArmed] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const loadedRef = useRef<Set<number>>(new Set([0]));
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const query = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const update = () => setMotionOk(!(query?.matches ?? false));
    update();
    query?.addEventListener?.("change", update);
    return () => query?.removeEventListener?.("change", update);
  }, []);

  // Mount the other pictures a moment after load so the first one gets the
  // bandwidth (and is the only one preloaded).
  useEffect(() => {
    if (!motionOk || armed) return;
    const timer = window.setTimeout(() => setArmed(true), 900);
    return () => window.clearTimeout(timer);
  }, [motionOk, armed]);

  const running = heroRunning(motion, motionOk, items.length);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setIndex((value) => nextHeroIndex(value, items.length, loadedRef.current));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [running, intervalMs, items.length]);

  const show = useCallback((next: number) => {
    setArmed(true);
    setIndex(next);
  }, []);

  const onFocus = (event: FocusEvent<HTMLElement>) => {
    dispatch({ type: "focusin", onToggle: event.target === toggleRef.current });
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!rootRef.current?.contains(event.relatedTarget as Node | null)) dispatch({ type: "focusout" });
  };

  const current = items[index] ?? items[0];
  const Heading = headingLevel;

  return (
    <section
      ref={rootRef}
      className={`${styles.hero} ${className ?? ""}`}
      lang={lang}
      data-rotating-hero
      data-index={index}
      onPointerEnter={(event: PointerEvent<HTMLElement>) => dispatch({ type: "pointerenter", pointerType: event.pointerType })}
      onPointerLeave={() => dispatch({ type: "pointerleave" })}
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

      <figure className={styles.media}>
        <div className={styles.frameWrap}>
          <Link className={styles.frame} href={current.href} aria-label={`${current.label}: ${labels.see}`} data-hero-link>
            {items.map((item, i) =>
              i === 0 || armed ? (
                <Image
                  key={item.slug}
                  src={item.image.src}
                  alt={i === index ? item.alt : ""}
                  aria-hidden={i === index ? undefined : true}
                  fill
                  sizes="(max-width: 860px) 92vw, 540px"
                  preload={i === 0}
                  loading={i === 0 ? undefined : "lazy"}
                  className={i === index ? styles.imageOn : styles.imageOff}
                  data-current={i === index ? "" : undefined}
                  onLoad={() => loadedRef.current.add(i)}
                />
              ) : null,
            )}
          </Link>
          {motionOk && items.length > 1 ? (
            <button ref={toggleRef} type="button" className={styles.toggle} onClick={() => dispatch({ type: "toggle" })} data-hero-toggle>
              {motion.paused ? labels.play : labels.pause}
            </button>
          ) : null}
        </div>
        <figcaption className={styles.caption}>
          <Link href={current.href} className={styles.captionLink} tabIndex={-1} aria-hidden="true">
            <strong>{current.label}</strong> · {current.device}
          </Link>
          <span className={styles.kind}>{current.imageKind}</span>
          {current.credit ? (
            <a className={styles.credit} href={current.credit.href} rel="license noopener" target="_blank">
              {current.credit.label}
            </a>
          ) : null}
        </figcaption>
        <ul className={styles.places} aria-label={labels.list}>
          {items.map((item, i) => (
            <li key={item.slug}>
              <Link
                href={item.href}
                className={i === index ? styles.placeOn : styles.place}
                onMouseEnter={() => show(i)}
                onFocus={() => show(i)}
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
