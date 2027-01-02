import { track } from "../analytics";
import { canMeasure } from "../analytics-context";
import type { DirectoryCard } from "../directory-ui";

type Locale = "en" | "ja";

// A directory is much taller than a viewport. Require a positive intersection
// rather than a percentage of the entire list, and never count a background tab.
export function onceVisible(element: HTMLElement, threshold: number, seen: () => void) {
  let stopped = false;
  let visible = false;
  if (typeof IntersectionObserver === "undefined") return () => {};
  const commit = () => {
    if (stopped || !visible || document.visibilityState !== "visible" || !element.isConnected ||
        element.closest("[data-private], [hidden], [inert]")) return;
    stop();
    seen();
  };
  const observer = new IntersectionObserver(entries => {
    const latest = entries.at(-1);
    visible = !!latest?.isIntersecting && latest.intersectionRatio >= threshold;
    commit();
  }, { threshold });
  function stop() {
    stopped = true;
    observer.disconnect();
    document.removeEventListener("visibilitychange", commit);
  }
  observer.observe(element);
  document.addEventListener("visibilitychange", commit);
  return stop;
}

export function observeDirectoryGrid(
  grid: HTMLUListElement, count: number, locale: Locale, reported: { current: boolean },
) {
  if (reported.current || !count) return;
  return onceVisible(grid, 0.0001, () => {
    if (reported.current || !/^\/(?:ja\/)?gadgets\/?$/.test(window.location.pathname)) return;
    reported.current = true;
    track("directory_grid_viewed", { locale, count });
  });
}

// One shared observer per public result set. Count an item once per directory
// visit after half its link has been visible for one continuous foreground second.
// Resolve every field from catalog data. A DOM attribute is never an event value.
export function observeDirectoryCards(
  grid: HTMLUListElement, cards: readonly Pick<DirectoryCard, "id" | "form" | "hasModel" | "build">[],
  locale: Locale, reported: Set<string>,
) {
  if (!canMeasure() || typeof IntersectionObserver === "undefined" || !cards.length) return;
  const byId = new Map(cards.map((card, i) => [card.id, { card, position: i + 1 }]));
  const visible = new Set<Element>();
  const pending = new Map<Element, ReturnType<typeof setTimeout>>();
  let stopped = false;
  function eligible(target: Element) {
    return !stopped && document.visibilityState === "visible" && publicSurface() === "directory"
      && grid.isConnected && grid.contains(target) && !target.closest("[data-private], [hidden], [inert]")
      && !document.querySelector("dialog[open]");
  }
  function cancel(target: Element) {
    clearTimeout(pending.get(target));
    pending.delete(target);
  }
  function schedule(target: Element) {
    if (pending.has(target) || !eligible(target)) return;
    const item = byId.get(target.getAttribute("data-directory-open") || "");
    if (!item || reported.has(item.card.id)) return;
    const { card, position } = item;
    pending.set(target, setTimeout(() => {
      pending.delete(target);
      if (!visible.has(target) || !eligible(target) || reported.has(card.id)
          || target.getAttribute("data-directory-open") !== card.id || !canMeasure()) return;
      reported.add(card.id);
      visible.delete(target);
      observer.unobserve(target);
      track("directory_card_viewed", {
        locale, device_id: card.id, device_form: card.form, card_position: position,
        has_model: card.hasModel, has_build: card.build,
      });
    }, 1000));
  }
  const observer = new IntersectionObserver(entries => {
    if (stopped) return;
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (isIntersecting && intersectionRatio >= 0.5) {
        visible.add(target);
        schedule(target);
      } else {
        visible.delete(target);
        cancel(target);
      }
    }
  }, { threshold: 0.5 });
  function visibilityChanged() {
    for (const target of visible) {
      cancel(target);
      if (document.visibilityState === "visible") schedule(target);
    }
  }
  for (const target of grid.querySelectorAll("a[data-directory-open]")) {
    const id = target.getAttribute("data-directory-open");
    if (id && byId.has(id) && !reported.has(id)) observer.observe(target);
  }
  document.addEventListener("visibilitychange", visibilityChanged);
  return () => {
    stopped = true;
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibilityChanged);
    for (const target of pending.keys()) cancel(target);
    visible.clear();
  };
}

// Only static catalog and guide pages host public model viewers. Never derive
// device IDs from a URL, file name, search term or someone's saved project.
function publicSurface() {
  const path = window.location.pathname.replace(/^\/ja\//, "/");
  if (path === "/gadgets") return "directory";
  if (path === "/gallery") return "gallery";
  if (path === "/displays/kitchen-calendar" || /^\/reverse-engineering\/[a-z0-9-]+$/.test(path)) return "inline";
  if (path === "/models" || /^\/(models|builds?|muse)\/[a-z0-9-]+$/.test(path)) return "exploded";
  return null;
}

/** One visible, drawn model and at most one intentional interaction per mount. */
export function publicModelMetrics(canvas: HTMLCanvasElement, deviceId: string, locale: Locale, privateView = false) {
  const surface = publicSurface();
  if (privateView || !surface || !/^[a-z0-9][a-z0-9-]{0,84}$/.test(deviceId)) return;
  const fields = { locale, device_id: deviceId, cta_surface: surface };
  let rendered = false;
  let engaged = false;
  let stop: (() => void) | undefined;
  let start: { id: number; x: number; y: number } | undefined;
  function interact(event: Event) {
    if (!rendered || engaged || !event.isTrusted || document.visibilityState !== "visible" ||
        !canvas.isConnected || canvas.closest("[data-private]") || surface !== publicSurface()) return;
    dispose();
    track("model_interacted", fields);
  }
  function down(e: PointerEvent) {
    if (e.isTrusted) start = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function move(e: PointerEvent) {
    if (!start || !e.buttons || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    // Both model viewers reserve vertical touch movement for page scrolling.
    if (e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) return;
    if (Math.hypot(dx, dy) > 6) interact(e);
  }
  function end() { start = undefined; }
  function wheel(e: WheelEvent) {
    // OrbitControls cancels scrolling only on wheel gestures it actually uses.
    if (e.defaultPrevented && e.deltaY) interact(e);
  }
  function dispose() {
    engaged = true;
    end();
    stop?.();
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", end);
    canvas.removeEventListener("pointercancel", end);
    canvas.removeEventListener("wheel", wheel);
  }
  return {
    interact, dispose,
    drawn() {
      if (stop || engaged) return;
      stop = onceVisible(canvas, 0.1, () => {
        if (surface !== publicSurface()) return;
        rendered = true;
        track("model_rendered", fields);
        canvas.addEventListener("pointerdown", down);
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerup", end);
        canvas.addEventListener("pointercancel", end);
        canvas.addEventListener("wheel", wheel, { passive: true });
      });
    },
  };
}
