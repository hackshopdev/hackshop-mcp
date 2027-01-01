import { track } from "../analytics";

type Locale = "en" | "ja";

// A directory is much taller than a viewport. Require a positive intersection
// rather than a percentage of the entire list, and never count a background tab.
function onceVisible(element: HTMLElement, threshold: number, seen: () => void) {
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
    if (surface === "exploded" && e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) return;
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
