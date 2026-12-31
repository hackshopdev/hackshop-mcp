/** A frame and its destination move together, only once the image is ready. */
export type Direction = -1 | 1;

export function nextHeroIndex(
  current: number, count: number, loaded: ReadonlySet<number>,
  failed: ReadonlySet<number> = new Set(), skipPending = false,
): number {
  for (let offset = 1; offset < count; offset++) {
    const next = (current + offset) % count;
    if (failed.has(next)) continue;
    // The first image is preloaded. After a stall require a confirmed load even for it.
    if (loaded.has(next) || (next === 0 && !skipPending)) return next;
    if (!skipPending) break;
  }
  return current;
}

export function returnSlide(items: readonly { slug: string }[], last: string | null) {
  if (!last || !items.length) return 0;
  return (items.findIndex(item => item.slug === last) + 1) % items.length;
}

export function startDeck(count: number) {
  return { count, index: 0, requested: null as number | null, loaded: new Set<number>(), failed: new Set<number>(), waited: false };
}

type Deck = ReturnType<typeof startDeck>;
type SlideAction =
  | { type: "error" | "ready" | "select"; index: number }
  | { type: "step"; direction: Direction }
  | { type: "cancel" | "tick" };

export function changeSlide(deck: Deck, action: SlideAction): Deck {
  const { count, index, loaded, failed, requested } = deck;
  switch (action.type) {
    case "ready": {
      const show = requested === action.index || failed.has(index);
      const unavailable = new Set(failed);
      unavailable.delete(action.index);
      return {
        ...deck,
        failed: unavailable,
        loaded: new Set(loaded).add(action.index),
        index: show ? action.index : index,
        requested: requested === action.index ? null : requested,
      };
    }
    case "error": {
      const remaining = new Set(loaded);
      remaining.delete(action.index);
      return {
        ...deck,
        failed: new Set(failed).add(action.index),
        loaded: remaining,
        requested: requested === action.index ? null : requested,
        index: index === action.index ? remaining.values().next().value ?? index : index,
      };
    }
    case "cancel":
      return requested === null ? deck : { ...deck, requested: null };
    case "select":
      if (failed.has(action.index) || action.index === index) return { ...deck, requested: null };
      return loaded.has(action.index)
        ? { ...deck, index: action.index, requested: null, waited: false }
        : { ...deck, requested: action.index, waited: false };
    case "step": {
      // Repeated taps should advance from the last request, even on a slow connection.
      let next = requested ?? index;
      for (let i = 0; i < count; i++) {
        next = (next + action.direction + count) % count;
        if (!failed.has(next)) return changeSlide(deck, { type: "select", index: next });
      }
      return deck;
    }
    case "tick": {
      // Allow one extra interval for a slow picture, then skip over it.
      const next = nextHeroIndex(index, count, loaded, failed, deck.waited);
      if (next === index || !loaded.has(next)) return { ...deck, waited: true };
      return changeSlide(deck, { type: "select", index: next });
    }
  }
}

export function observeSlide(seen: Set<string>, slug: string, report: () => void): (() => void) | undefined {
  if (seen.has(slug)) return;
  const timer = setTimeout(() => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    if (seen.has(slug)) return;
    seen.add(slug);
    report();
  }, 750);
  return () => clearTimeout(timer);
}
