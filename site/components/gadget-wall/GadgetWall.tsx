"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type MouseEvent, type FocusEvent } from "react";
import { flushSync } from "react-dom";
import { track } from "@/lib/analytics";
import { matches, readFilters, toggle } from "@/lib/gadget-wall/filter";
import type { WallFilter, WallItem, WallLocale, WallTag } from "@/lib/gadget-wall/types";
import styles from "./GadgetWall.module.css";

const COPY = {
  en: { filters: "Filter gadgets", close: "Close", builds: (n: number, more: boolean) => `${n}${more ? " more" : ""} ${n === 1 ? "build" : "builds"} by other people`, paid: "We may earn a commission if you buy.", shown: (n: number) => `${n} gadgets shown` },
  ja: { filters: "機器を絞り込む", close: "閉じる", builds: (n: number) => `ほかの人の作例 ${n}件`, paid: "購入すると紹介料が入る場合があります。", shown: (n: number) => `${n}件を表示中` },
} as const;

const FRAMES = 12;
/** Below this width a tap opens a sheet at the bottom instead of a card on the wall. */
const SHEET_BELOW = 700;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Sheet = { cols: number; rows: number };
type Open = { item: WallItem; x: number; y: number; width: number; sheet: boolean };

/** Each tile shows its own part of one picture, a hair inside the edge so neighbours never bleed in. */
function cellStyle(item: WallItem, { cols, rows }: Sheet): CSSProperties {
  if (item.cell === null) return { backgroundImage: `url(/renders/${item.id}/poster.webp)`, backgroundSize: "cover" };
  const at = (n: number, count: number) => `${((n * 1.02 + 0.01) / (count * 1.02 - 1)) * 100}%`;
  return { backgroundPosition: `${at(item.cell % cols, cols)} ${at(Math.floor(item.cell / cols), rows)}` };
}

const Tile = memo(function Tile({ item, sheet, hidden }: { item: WallItem; sheet: Sheet; hidden: boolean }) {
  return (
    <Link href={item.href} prefetch={false} className={styles.tile} data-id={item.id} hidden={hidden} style={cellStyle(item, sheet)}>
      <span className="sr-only">{item.name}</span>
    </Link>
  );
});

export function GadgetWall({ items, filters, picture, sheet, locale }: {
  items: WallItem[];
  filters: WallFilter[];
  picture: string;
  sheet: Sheet;
  locale: WallLocale;
}) {
  const copy = COPY[locale];
  const [on, setOn] = useState<WallTag[]>([]);
  const [open, setOpen] = useState<Open | null>(null);
  const wall = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touch = useRef(false);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const count = useMemo(() => items.filter((item) => matches(item, on)).length, [items, on]);

  const close = useCallback(() => { clearTimeout(timer.current); setOpen(null); }, []);

  useEffect(() => {
    const shared = readFilters(window.location.search, filters.map((filter) => filter.key), items);
    if (shared.length) setOn(shared);
  }, [filters, items]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", close);
      clearTimeout(timer.current);
    };
  }, [close]);

  /** The tiles that stay glide to their new places; the browser does the layout. */
  function pick(tag: WallTag) {
    const node = wall.current;
    if (!node) return;
    const next = toggle(items, on, tag);
    const tiles = [...node.querySelectorAll<HTMLElement>("[data-id]")];
    const box = (tile: HTMLElement) => tile.hidden ? null : { x: tile.offsetLeft, y: tile.offsetTop, w: tile.offsetWidth };
    const before = tiles.map(box);
    clearTimeout(timer.current);
    flushSync(() => { setOpen(null); setOn(next); });
    const top = node.getBoundingClientRect().top;
    if (top < 0) node.scrollIntoView({ block: "start", behavior: "instant" });
    if (!calm()) {
      const after = tiles.map(box);
      tiles.forEach((tile, i) => {
        const to = after[i];
        if (!to || to.y > window.innerHeight * 1.5) return;
        const from = before[i];
        tile.animate(from
          ? [{ transformOrigin: "0 0", transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.w / to.w})` }, { transformOrigin: "0 0", transform: "none" }]
          : [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
      });
    }
    const url = new URL(window.location.href);
    if (next.length) url.searchParams.set("show", next.join(",")); else url.searchParams.delete("show");
    window.history.replaceState(window.history.state, "", url.pathname + url.search.replaceAll("%2C", ",") + url.hash);
    track("gadget_wall_filtered", { filter: tag, on: next.includes(tag), filters_on: next.length, locale });
  }

  function show(tile: HTMLElement) {
    const item = byId.get(tile.dataset.id ?? "");
    const node = wall.current;
    if (!item || !node) return;
    const small = node.clientWidth < SHEET_BELOW || touch.current;
    setOpen({
      item, sheet: small, x: tile.offsetLeft + tile.offsetWidth / 2, y: tile.offsetTop + tile.offsetHeight / 2,
      width: Math.max(280, Math.min(350, tile.offsetWidth * 2.1)),
    });
  }

  const tileOf = (target: EventTarget) => (target as Element).closest<HTMLElement>("[data-id]");
  function over(event: PointerEvent) {
    touch.current = event.pointerType === "touch";
    if (touch.current || (wall.current?.clientWidth ?? 0) < SHEET_BELOW) return;
    const tile = tileOf(event.target);
    clearTimeout(timer.current);
    if (!tile) return;
    const item = byId.get(tile.dataset.id ?? "");
    if (item?.spins) new Image().src = spinSrc(item);
    timer.current = setTimeout(() => show(tile), open ? 110 : 60);
  }
  function leave(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    clearTimeout(timer.current);
    if (!open?.sheet) timer.current = setTimeout(close, 140);
  }
  function click(event: MouseEvent) {
    const tile = tileOf(event.target);
    if (!tile || event.metaKey || event.ctrlKey || event.shiftKey || event.detail === 0) return;
    if (!touch.current && (wall.current?.clientWidth ?? 0) >= SHEET_BELOW) return;
    event.preventDefault();
    show(tile);
  }
  function focus(event: FocusEvent) {
    const tile = tileOf(event.target);
    if (tile?.matches(":focus-visible") && (wall.current?.clientWidth ?? 0) >= SHEET_BELOW) { touch.current = false; show(tile); }
  }

  return (
    <div className={styles.root} style={{ "--wall": `url(${picture})`, "--sheet": `${sheet.cols * 102}% ${sheet.rows * 102}%` } as CSSProperties}>
      <div className={styles.bar} role="group" aria-label={copy.filters}>
        {filters.map((filter) => {
          const active = on.includes(filter.key);
          const empty = !active && on.length > 0 && !items.some((item) => matches(item, [...on, filter.key]));
          return (
            <button key={filter.key} type="button" aria-pressed={active} className={styles.chip} data-far={empty || undefined} onClick={() => pick(filter.key)}>
              {filter.label}
            </button>
          );
        })}
      </div>
      <p className="sr-only" role="status">{on.length ? copy.shown(count) : ""}</p>
      <div ref={wall} className={styles.wall} data-size={count <= 12 ? "s" : count <= 30 ? "m" : undefined}
        onPointerOver={over} onPointerLeave={leave} onClickCapture={click} onFocus={focus}>
        {items.map((item) => <Tile key={item.id} item={item} sheet={sheet} hidden={!matches(item, on)} />)}
        {open ? <Card key={open.item.id} open={open} sheet={sheet} locale={locale} close={close} hold={() => clearTimeout(timer.current)} /> : null}
      </div>
    </div>
  );
}

const spinSrc = (item: WallItem) => `/gadgets/spin/${item.id}.webp`;

function Card({ open, sheet, locale, close, hold }: { open: Open; sheet: Sheet; locale: WallLocale; close: () => void; hold: () => void }) {
  const { item } = open;
  const copy = COPY[locale];
  const box = useRef<HTMLDivElement>(null);

  // Centred on the tile, then moved so all of it is inside the wall and the window.
  useLayoutEffect(() => {
    const node = box.current;
    const wall = node?.parentElement;
    if (!node || !wall || open.sheet) return;
    const view = wall.getBoundingClientRect();
    const height = node.offsetHeight;
    const left = Math.max(8, Math.min(wall.clientWidth - open.width - 8, open.x - open.width / 2));
    const lowest = Math.min(wall.clientHeight, window.innerHeight - view.top) - height - 8;
    const top = Math.max(8, 124 - view.top, Math.min(lowest, open.y - open.width * 0.375));
    node.style.left = `${left}px`;
    node.style.top = `${Math.min(top, Math.max(8, wall.clientHeight - height - 8))}px`;
    node.style.transformOrigin = `${open.x - left}px ${open.y - top}px`;
  }, [open]);

  // A glance on the way past isn't interest: count it after a moment.
  useEffect(() => {
    const seen = setTimeout(() => track("gadget_wall_opened", { device_id: item.id, locale }), 700);
    return () => clearTimeout(seen);
  }, [item.id, locale]);

  const more = item.links.length > 1;
  return (
    <div ref={box} className={open.sheet ? styles.sheet : styles.card} style={open.sheet ? undefined : { width: open.width }}
      role={open.sheet ? "dialog" : undefined} aria-label={open.sheet ? item.name : undefined}
      onPointerOver={(event) => { event.stopPropagation(); hold(); }}>
      <Spin item={item} sheet={sheet} />
      <div className={styles.body}>
        <div className={styles.head}>
          <Link className={styles.name} href={item.href} prefetch={false}>{item.name}</Link>
          {item.price ? <span className={styles.price}>{item.price}</span> : null}
        </div>
        {item.note ? <p className={styles.note}>{item.note}</p> : null}
        <div className={styles.links}>
          {item.links.map((link) => <Link key={link.href} href={link.href} prefetch={false}
            data-plan-preview={link.href.includes("/build/") ? "gadget_wall" : undefined}>{link.label}</Link>)}
          {item.builds ? <Link className={styles.dim} href={`${item.href}#uses`} prefetch={false}>{copy.builds(item.builds, more)}</Link> : null}
        </div>
        {[item.buy, item.alternateBuy].map(buy => buy && (
          <a key={buy.href} className={styles.buy} href={buy.href} target="_blank" rel={buy.paid ? "sponsored noopener" : "noopener nofollow"} data-shop-device={item.id} data-shop-kind="board"
            onClick={() => track("store_link_clicked", { kind: "gadget_wall", seller: buy.seller, device_id: item.id })}>
            {buy.label}
          </a>
        ))}
        {item.buy.paid ? <p className={styles.note}>{copy.paid}</p> : null}
      </div>
      {open.sheet ? (
        <button type="button" className={styles.close} aria-label={copy.close} onClick={close}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      ) : null}
    </div>
  );
}

/** Turns once when it opens, then follows the pointer. */
function Spin({ item, sheet }: { item: WallItem; sheet: Sheet }) {
  const strip = useRef<HTMLSpanElement>(null);
  const turn = useRef<{ frame: number; ready: boolean; from: { x: number; frame: number } | null; timer?: ReturnType<typeof setInterval> }>({ frame: 0, ready: false, from: null });

  const paint = useCallback((frame: number) => {
    const state = turn.current;
    if (!strip.current || !state.ready) return;
    state.frame = ((frame % FRAMES) + FRAMES) % FRAMES;
    strip.current.style.backgroundPosition = `${(state.frame / (FRAMES - 1)) * 100}% 0`;
    strip.current.style.opacity = "1";
  }, []);

  useEffect(() => {
    const state = turn.current;
    if (!item.spins) return;
    let live = true;
    const image = new Image();
    image.onload = () => {
      if (!live || !strip.current) return;
      strip.current.style.backgroundImage = `url(${image.src})`;
      state.ready = true;
      if (calm() || state.from) return;
      state.timer = setInterval(() => {
        paint(state.frame + 1);
        if (state.frame === 0) {
          clearInterval(state.timer);
          // Back at the front: the still underneath is sharper.
          if (strip.current) strip.current.style.opacity = "0";
        }
      }, 100);
    };
    image.src = spinSrc(item);
    return () => { live = false; clearInterval(state.timer); };
  }, [item, paint]);

  function follow(event: PointerEvent<HTMLElement>) {
    const state = turn.current;
    if (!state.from) { state.from = { x: event.clientX, frame: state.frame }; return; }
    const moved = event.clientX - state.from.x;
    if (Math.abs(moved) < 6) return;
    clearInterval(state.timer);
    const frame = state.from.frame + Math.round(moved / (event.currentTarget.clientWidth / 14));
    if (frame !== state.frame) paint(frame);
  }

  return (
    <Link href={item.href} prefetch={false} draggable={false} tabIndex={-1} aria-hidden="true" className={styles.picture} style={cellStyle(item, sheet)} onPointerMove={follow}>
      <span className={styles.sharp} style={{ backgroundImage: `url(/renders/${item.id}/poster.webp)` }} />
      <span ref={strip} className={styles.spin} />
    </Link>
  );
}
