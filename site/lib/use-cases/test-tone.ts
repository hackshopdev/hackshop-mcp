type ToneResult = "ended" | "unavailable" | "aborted";

/** Call from a user gesture. "ended" describes the oscillator, never a verified speaker. */
export function playTestTone(
  signal: AbortSignal,
  factory: () => AudioContext = () => new AudioContext(),
): Promise<ToneResult> {
  if (signal.aborted) return Promise.resolve("aborted");
  return new Promise(resolve => {
    let context: AudioContext | undefined;
    let source: OscillatorNode | undefined;
    let done = false;
    const abort = () => finish("aborted");
    const timeout = setTimeout(() => finish("unavailable"), 3500);
    signal.addEventListener("abort", abort, { once: true });
    function finish(result: ToneResult) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      if (source) source.onended = null;
      if (context && context.state !== "closed") void context.close().catch(() => {});
      resolve(result);
    }
    try {
      context = factory();
      if (context.state !== "running") {
        void context.resume().catch(() => finish("unavailable"));
      }
      source = context.createOscillator();
      source.frequency.value = 620;
      const gain = context.createGain();
      const start = context.currentTime + 0.03;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.035, start + 0.035);
      gain.gain.setValueAtTime(0.035, start + 0.26);
      gain.gain.linearRampToValueAtTime(0, start + 0.41);
      source.connect(gain);
      gain.connect(context.destination);
      source.onended = () => finish("ended");
      source.start(start);
      source.stop(start + 0.41);
    } catch {
      finish("unavailable");
    }
  });
}
