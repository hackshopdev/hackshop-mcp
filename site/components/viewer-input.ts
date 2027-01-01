import { Spherical, Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

/**
 * OrbitControls sets touch-action:none and cancels wheel on its canvas.
 * Let vertical swipes and plain wheel scroll the containing page or dialog.
 * Horizontal orbit, two-finger pinch and Ctrl/Command + wheel still reach it.
 */
export function allowViewerScroll(stage: HTMLElement, canvas: HTMLCanvasElement, hint?: () => void) {
  canvas.style.touchAction = "pan-y";
  function onWheel(event: WheelEvent) {
    if (event.ctrlKey || event.metaKey) return;
    event.stopPropagation();
    hint?.();
  }
  stage.addEventListener("wheel", onWheel, { capture: true, passive: true });
  return () => stage.removeEventListener("wheel", onWheel, { capture: true });
}

/** Handle only model controls on the focused surface, leaving browser shortcuts intact. */
export function bindViewerKeys(
  stage: HTMLElement,
  camera: PerspectiveCamera,
  controls: OrbitControls,
  onInteraction: (event: KeyboardEvent, zoom: boolean) => void,
) {
  function onKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return;
    const { key } = event;
    const zoom = key === "+" || key === "=" || key === "-";
    if (!zoom && !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) return;
    event.preventDefault();
    const offset = camera.position.clone().sub(controls.target);
    if (zoom) offset.multiplyScalar(key === "-" ? 1.12 : .89);
    else if (key === "ArrowUp" || key === "ArrowDown") {
      const pose = new Spherical().setFromVector3(offset);
      pose.phi += key === "ArrowUp" ? -.2 : .2;
      offset.setFromSpherical(pose.makeSafe());
    } else offset.applyAxisAngle(new Vector3(0, 1, 0), key === "ArrowLeft" ? -.2 : .2);
    camera.position.copy(controls.target).add(offset);
    controls.update(); // Enforces the same distance limits as pinch zoom.
    onInteraction(event, zoom);
  }
  stage.addEventListener("keydown", onKey);
  return () => stage.removeEventListener("keydown", onKey);
}

type Pointer = Pick<PointerEvent, "pointerId" | "clientX" | "clientY" | "timeStamp" | "isPrimary" | "button" | "ctrlKey" | "metaKey" | "shiftKey">;

/** Once a gesture turns into an orbit, pinch or scroll, it cannot select a part. */
export function viewerTap() {
  let start: Pointer | undefined;
  function down(event: Pointer) {
    start = event.isPrimary && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey
      ? event : undefined;
  }
  function cancel() { start = undefined; }
  function move(event: Pointer) {
    if (start && (start.pointerId !== event.pointerId ||
        Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 5)) cancel();
  }
  function up(event: Pointer) {
    move(event);
    const tapped = !!start && event.timeStamp - start.timeStamp <= 500;
    cancel();
    return tapped;
  }
  return { down, move, up, cancel };
}
