"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

import { partProgress } from "@/lib/workbench/explode";
import { posterUrl } from "@/lib/workbench/links";
import { findPin } from "@/lib/workbench/pins";
import type { Kit } from "@/lib/workbench/types";
import type { Bench, Mode } from "./engine/bench";
import s from "./workbench.module.css";

/** Opening camera angle for each kit, in degrees. */
export const VIEWS: Record<string, { yaw: number; pitch: number; turn?: number }> = {
  "kippo-a03": { yaw: -30, pitch: 17 },
  "voice-assistant": { yaw: -34, pitch: 24 },
  "co2-pod": { yaw: -36, pitch: 18, turn: -20 },
  "macro-pad": { yaw: -34, pitch: 36 },
  "magsafe-dock": { yaw: -36, pitch: 16 },
};

export interface StageProps {
  kit: Kit;
  mode: Mode;
  colorway: string;
  /** Leads to light. */
  lit: readonly string[];
  /** Pins to name on the model, as "module.pin". */
  tags: readonly string[];
  focus: { module?: string; wire?: string } | null;
  glow: { parts?: readonly string[]; codes?: readonly string[] } | null;
  /** Set to move the scrubber from outside; a new object each time. */
  seek: { t: number } | null;
  onPinHover?: (pin: string | null) => void;
  onPinPick?: (pin: string) => void;
  wireNav?: { index: number; pick: (index: number) => void };
  onStep?: (step: number) => void;
}

const CARD = { w: 196, h: 80 };
// Keep markers off the OLED, lock screen and printed board legend.
const READABLE_FACES = new Set(["E_oled_glass", "X_phone", "board"]);

export function Stage({ kit, mode, colorway, lit, tags, focus, glow, seek, onPinHover, onPinPick, wireNav, onStep }: StageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lines = useRef<SVGSVGElement>(null);
  const cards = useRef(new Map<number, HTMLButtonElement>());
  const pinCards = useRef(new Map<string, HTMLDivElement>());
  const bench = useRef<Bench | null>(null);
  const seen = useRef(new Map<number, boolean>());
  const looked = useRef(0);
  const playing = useRef(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [t, setT] = useState(0);
  const [isPlaying, setPlaying] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const live = useRef({ mode, tags, open });
  live.current = { mode, tags, open };

  /** Moves labels and their leader lines to follow the model. Writes to the DOM directly: this runs on every frame. */
  const place = useCallback(() => {
    const b = bench.current;
    const box = frame.current;
    const svg = lines.current;
    if (!b || !box || !svg) return;
    const w = box.clientWidth;
    const h = box.clientHeight;
    const wide = w >= 720;
    const paths: string[] = [];
    const dots: string[] = [];
    const showCallouts = live.current.mode === "assembly";
    const spread = showCallouts && b.progress > 0.2;
    const label = wide ? CARD : { w: 44, h: 44 };
    const now = performance.now();
    const look = now - looked.current > 140;
    if (look) looked.current = now;
    const points = kit.callouts.flatMap((callout) => {
      const at = b.partScreen(callout.part, look && showCallouts, callout.at);
      if (!at) return [];
      if (at.visible !== null) seen.current.set(callout.n, at.visible);
      const direction = at.x < w / 2 ? -1 : 1;
      const badgeX = READABLE_FACES.has(callout.part)
        ? Math.min(w - 24, Math.max(24, at.x + direction * (wide ? 96 : 53)))
        : at.x;
      return [{ n: callout.n, x: at.x, y: at.y, badgeX }];
    });
    // Assembled, markers sit right on the model: keep the ones that would overlap an earlier one out of the way.
    const crowded = new Set<number>();
    if (!spread) points.forEach((p, i) => {
      if (points.slice(0, i).some((q) => !crowded.has(q.n) && seen.current.get(q.n) !== false && Math.abs(p.badgeX - q.badgeX) < 44 && Math.abs(p.y - q.y) < 44)) crowded.add(p.n);
    });
    const sorted = [...points].sort((p, q) => p.x - q.x);
    // An odd middle label belongs to the nearer edge, avoiding a line across the controller.
    const mid = Math.floor(sorted.length / 2);
    const half = mid + (sorted.length % 2 && sorted[mid].x < w / 2 ? 1 : 0);
    for (const [side, list] of [["left", sorted.slice(0, half)], ["right", sorted.slice(half)]] as const) {
      list.sort((p, q) => p.y - q.y);
      const top = wide ? 58 : 64;
      const bottom = h - 16;
      const gap = Math.min(label.h + 8, (bottom - top - label.h) / Math.max(1, list.length - 1));
      const ys = list.map((p) => p.y - label.h / 2);
      for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i], i ? ys[i - 1] + gap : top);
      for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i === ys.length - 1 ? bottom - label.h : ys[i + 1] - gap);
      list.forEach((p, i) => {
        const card = cards.current.get(p.n);
        if (!card) return;
        const visible = seen.current.get(p.n) !== false;
        card.dataset.form = spread ? (wide ? "card" : "rail") : "dot";
        card.dataset.side = side;
        card.dataset.behind = String(!visible);
        const inset = spread ? 5 : 22;
        const outside = p.x < inset || p.y < inset || p.x > w - inset || p.y > h - inset;
        const underTools = p.y < 78 && p.badgeX > w - 182;
        card.hidden = !showCallouts || (!spread && (outside || underTools || !visible || crowded.has(p.n))) || (spread && !wide && outside);
        if (card.hidden) return;
        if (spread) {
          const edge = wide ? 14 : 2;
          const x = side === "left" ? edge : w - label.w - edge;
          card.style.transform = `translate(${x}px, ${ys[i]}px)`;
          const from = wide ? (side === "left" ? x + label.w : x) : x + 22;
          const elbow = side === "left" ? from + 16 : from - 16;
          if (outside || (wide && !visible)) return;
          const y = ys[i] + (wide ? 17 : 22);
          paths.push(`M${from} ${y}H${elbow}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
          dots.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5"/>`);
        } else {
          if (p.x !== p.badgeX) paths.push(`M${p.x} ${p.y}H${p.badgeX}`);
          card.style.transform = `translate(${(p.badgeX - 22).toFixed(1)}px, ${(p.y - 22).toFixed(1)}px)`;
        }
      });
    }
    const named = live.current.mode === "wiring" ? live.current.tags : [];
    const at = named.map((key) => b.pinScreen(key));
    named.forEach((key, i) => {
      const card = pinCards.current.get(key);
      const p = at[i];
      if (!card || !p) return;
      const other = at[1 - i];
      const cw = card.offsetWidth;
      const ch = card.offsetHeight;
      const left = other ? p.x < other.x || (p.x === other.x && i === 0) : p.x > w / 2;
      // Opposite vertical lanes also separate stacked pads and nearly horizontal leads.
      const above = other ? p.y < other.y || (p.y === other.y && i === 0) : p.y > h / 2;
      // Give the central hardware a clear window, especially the gauge display.
      const gutter = wide ? w * 0.21 : 0;
      let x = left ? Math.min(p.x - 34, w / 2 - gutter) - cw : Math.max(p.x + 34, w / 2 + gutter);
      const middle = (h + 46) / 2;
      // On short PCB traces both pins sit near the centre. Park their cards
      // above and below the silkscreen instead of covering the printed legend.
      const span = other ? Math.abs(p.y - other.y) : h;
      const offset = wide ? Math.max(32, h * 0.27 - span) : 54;
      let y = above ? Math.min(p.y - ch - offset, middle - ch - 6) : Math.max(p.y + offset, middle + 6);
      x = Math.min(w - cw - 12, Math.max(12, x));
      y = Math.min(h - ch - 12, Math.max(62, y));
      card.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      const ex = Math.min(x + cw, Math.max(x, p.x));
      const ey = Math.min(y + ch, Math.max(y, p.y));
      const length = Math.hypot(ex - p.x, ey - p.y);
      if (length > 12) paths.push(`M${ex} ${ey}L${p.x + 11 * (ex - p.x) / length} ${p.y + 11 * (ey - p.y) / length}`);
    });
    svg.innerHTML = `<path d="${paths.join("")}"/>${dots.join("")}`;
  }, [kit]);

  useEffect(() => {
    let gone = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const box = frame.current!;
    const observers: { disconnect(): void }[] = [];
    void (async () => {
      try {
        const { Bench: Engine } = await import("./engine/bench");
        if (gone || !canvas.current) return;
        const engine = new Engine(canvas.current, { kit, reducedMotion, ...VIEWS[kit.slug], onMove: place, onSettle: () => { looked.current = 0; place(); } });
        bench.current = engine;
        const size = () => engine.resize(box.clientWidth, box.clientHeight, box.clientWidth >= 720 ? CARD.w * 0.95 : 38);
        size();
        await engine.load();
        if (gone) return;
        const resize = new ResizeObserver(size);
        resize.observe(box);
        const visible = new IntersectionObserver(([entry]) => engine.setShown(entry.isIntersecting));
        visible.observe(box);
        observers.push(resize, visible);
        setState("ready");
      } catch {
        if (!gone) setState("failed");
      }
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(playing.current);
      observers.forEach((item) => item.disconnect());
      bench.current?.dispose();
      bench.current = null;
    };
  }, [kit, place]);

  const ready = state === "ready";
  useEffect(() => {
    if (ready) bench.current?.setMode(mode);
    if (mode !== "assembly") {
      setOpen(null);
      bench.current?.highlight(null);
    }
  }, [ready, mode]);
  useEffect(() => { if (ready) bench.current?.colorway(colorway); }, [ready, colorway]);
  useEffect(() => { if (ready) bench.current?.light(lit); }, [ready, lit, mode]);
  useEffect(() => { if (ready) bench.current?.focus(focus); }, [ready, focus, mode]);
  useEffect(() => { if (ready) bench.current?.highlight(glow); }, [ready, glow]);
  useEffect(() => { if (ready) bench.current?.hover(tags.length === 1 ? tags[0] : null); }, [ready, tags]);
  useEffect(() => { place(); }, [tags, mode, open, state, place]);

  const steps = kit.steps.length;
  // The step you are looking at: the last one whose parts are mostly in place.
  let step = 0;
  for (let i = 1; i <= steps; i++) if (partProgress(t, i, steps) < 0.5) step = i;
  useEffect(() => { onStep?.(step); }, [step, onStep]);

  const move = useCallback((next: number) => {
    setT(next);
    bench.current?.explode(next);
  }, []);
  const stop = useCallback(() => { cancelAnimationFrame(playing.current); playing.current = 0; setPlaying(false); }, []);
  useEffect(() => { if (seek && ready) { stop(); move(seek.t); } }, [seek, ready, move, stop]);

  const play = () => {
    if (isPlaying) return stop();
    setPlaying(true);
    const from = t < 0.05 ? 1 : t;
    const began = performance.now();
    const settle = t < 0.05 ? 900 : 0;
    move(from);
    const tick = (now: number) => {
      const k = Math.max(0, now - began - settle) / (9000 * from);
      if (k >= 1) { move(0); stop(); return; }
      move(from * (1 - k));
      playing.current = requestAnimationFrame(tick);
    };
    playing.current = requestAnimationFrame(tick);
  };

  // Drag to turn, pinch or ctrl+wheel to zoom. A plain wheel or a vertical swipe still scrolls the page.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const travelled = useRef(0);
  const local = (event: { clientX: number; clientY: number }) => {
    const rect = canvas.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const down = (event: ReactPointerEvent) => {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    travelled.current = 0;
    canvas.current?.setPointerCapture(event.pointerId);
  };
  const drag = (event: ReactPointerEvent) => {
    const last = pointers.current.get(event.pointerId);
    if (!last) {
      if (mode === "wiring" && event.pointerType === "mouse") { const p = local(event); onPinHover?.(bench.current?.pinAt(p.x, p.y, 15) ?? null); }
      return;
    }
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId);
    if (others.length) {
      const before = Math.hypot(last.x - others[0][1].x, last.y - others[0][1].y);
      const after = Math.hypot(event.clientX - others[0][1].x, event.clientY - others[0][1].y);
      if (before > 0 && after > 0) bench.current?.zoomBy(before / after);
      travelled.current = 6;
    } else bench.current?.rotate((event.clientX - last.x) * 0.0072, (event.clientY - last.y) * 0.0058);
    travelled.current += Math.abs(event.clientX - last.x) + Math.abs(event.clientY - last.y);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  const up = (event: ReactPointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (travelled.current < 6 && event.type === "pointerup" && mode === "wiring") {
      const p = local(event);
      const pin = bench.current?.pinAt(p.x, p.y, event.pointerType === "mouse" ? 15 : 28);
      if (pin) onPinPick?.(pin);
    }
  };
  useEffect(() => {
    const node = canvas.current!;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      bench.current?.zoomBy(Math.exp(event.deltaY * 0.006));
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, []);
  const keys = (event: KeyboardEvent) => {
    const turn: Record<string, [number, number]> = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.14], ArrowDown: [0, -0.14] };
    if (turn[event.key]) bench.current?.rotate(...turn[event.key]);
    else if (event.key === "+" || event.key === "=") bench.current?.zoomBy(0.85);
    else if (event.key === "-") bench.current?.zoomBy(1.18);
    else return;
    event.preventDefault();
  };

  const card = open === null ? null : kit.callouts.find((item) => item.n === open);
  return (
    <div className={s.stageWrap}>
      <div id="bench-stage" className={s.stage} ref={frame} data-state={state}>
        <img className={s.poster} src={posterUrl(kit)} alt="" width="1200" height="900" fetchPriority="high" />
        <canvas
          ref={canvas} className={s.canvas} tabIndex={0} role="img"
          aria-label={`3D model of ${kit.name}. Drag or use the arrow keys to turn it, plus and minus to zoom.`}
          onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}
          onPointerLeave={() => onPinHover?.(null)} onKeyDown={keys}
        />
        <svg ref={lines} className={s.lines} data-mode={mode} aria-hidden="true" />
        <div className={s.labels}>
          {kit.callouts.map((item) => (
            <button
              key={item.n} type="button" hidden className={s.callout} data-open={open === item.n}
              ref={(node) => { if (node) cards.current.set(item.n, node); else cards.current.delete(item.n); }}
              onClick={() => { setOpen(open === item.n ? null : item.n); bench.current?.highlight(open === item.n ? null : { parts: [item.part] }); }}
              onPointerEnter={(event) => event.pointerType === "mouse" && bench.current?.highlight({ parts: [item.part] })}
              onPointerLeave={(event) => event.pointerType === "mouse" && open !== item.n && bench.current?.highlight(null)}
              aria-label={`${item.n}. ${item.title}. ${item.text}`}
            >
              <b>{item.n}</b>
              <span><strong>{item.title}</strong><small>{item.text}</small></span>
            </button>
          ))}
          {mode === "wiring" && tags.map((key) => {
            const { module, pin } = findPin(kit, key);
            return (
              <div key={key} className={s.pinTag} data-role={pin.role} ref={(node) => { if (node) pinCards.current.set(key, node); else pinCards.current.delete(key); }}>
                <span>{module.short}</span>
                <strong>{pin.label}{pin.gpio ? <em>{pin.gpio}</em> : null}</strong>
                <span className={s.volts}>{pin.volts}</span>
                {tags.length === 1 && pin.note ? <small>{pin.note}</small> : null}
              </div>
            );
          })}
        </div>
        {mode === "wiring" && wireNav && (
          <div className={s.traceTools} aria-label="Wire controls" role="group">
            <button type="button" disabled={wireNav.index <= 0} onClick={() => wireNav.pick(wireNav.index - 1)} aria-label="Previous connection">‹</button>
            <output aria-label="Wire number">{wireNav.index + 1}/{kit.wires.length}</output>
            <button type="button" disabled={wireNav.index >= kit.wires.length - 1} onClick={() => wireNav.pick(wireNav.index + 1)} aria-label="Next connection">›</button>
          </div>
        )}
        <div className={s.viewTools}>
          <button type="button" onClick={() => bench.current?.zoomBy(0.8)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => bench.current?.zoomBy(1.25)} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => bench.current?.resetView()} aria-label="Reset the view">⟲</button>
        </div>
        {state === "loading" ? <p className={s.status} role="status">Setting up the bench…</p> : null}
        {state === "failed" ? <p className={s.status} role="status">The 3D view couldn&apos;t start in this browser. The steps, wiring and prices still work.</p> : null}
      </div>
      {card && mode === "assembly" ? (
        <p className={s.caption} role="status"><b>{card.n}</b><span><strong>{card.title}.</strong> {card.text}</span></p>
      ) : null}
      <div className={s.scrub}>
        <button type="button" className={s.play} onClick={play} disabled={!ready} aria-label={isPlaying ? "Pause the build" : "Play the build"}>
          {isPlaying ? "❚❚" : "▶"}
        </button>
        <label className={s.ruler}>
          <span className={s.srOnly}>Take apart, percent</span>
          <input
            type="range" min="0" max="100" step="0.5" value={t * 100} disabled={!ready}
            aria-valuetext={`${Math.round(t * 100)} percent apart`}
            onChange={(event) => { stop(); move(Number(event.target.value) / 100); }}
          />
          <span className={s.ends} aria-hidden="true"><span>Assembled</span><span>Taken apart</span></span>
        </label>
        <output className={s.readout}>{Math.round(t * 100)}%</output>
      </div>
    </div>
  );
}
