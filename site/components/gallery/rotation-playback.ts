type Player = EventTarget & Pick<HTMLVideoElement, "play" | "pause">;
export type RotationPhase = "starting" | "slow" | "blocked" | "failed" | "ready";

/** Watch the first frame, not just the play promise. Keep listening for decoder errors after startup. */
export function startRotation(video: Player, update: (phase: RotationPhase) => void) {
  let active = true;
  let started = false;
  const slow = setTimeout(() => {
    if (active && !started) update("slow");
  }, 6000);

  function playing() {
    if (!active || started) return;
    started = true;
    clearTimeout(slow);
    update("ready");
  }
  function failed() {
    if (!active) return;
    clearTimeout(slow);
    active = false;
    update("failed");
  }
  video.addEventListener("playing", playing);
  video.addEventListener("error", failed);
  void video.play().catch((error: unknown) => {
    // A superseded request can still settle after closing or switching devices.
    if (!active || started) return;
    if (error instanceof DOMException && error.name === "AbortError") return;
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      clearTimeout(slow);
      update("blocked");
    } else {
      failed();
    }
  });
  return () => {
    active = false;
    clearTimeout(slow);
    video.removeEventListener("playing", playing);
    video.removeEventListener("error", failed);
    video.pause();
  };
}
