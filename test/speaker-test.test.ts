import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { playTestTone } from "@/lib/use-cases/test-tone";
import { useEditorial } from "@/lib/uses/build";

function fakeAudio() {
  const gain = { connect: vi.fn(), gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() } };
  const source = { frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    onended: null as (() => void) | null };
  const context = {
    currentTime: 7, destination: {}, createGain: () => gain, createOscillator: () => source,
    state: "running", resume: vi.fn().mockResolvedValue(undefined), close: vi.fn().mockResolvedValue(undefined),
  };
  return { source, gain, context, factory: () => context as unknown as AudioContext };
}
afterEach(() => vi.useRealTimers());

describe("optional speaker check", () => {
  it("schedules a single quiet fading test signal only when requested, then closes the context", async () => {
    const { source, gain, context, factory } = fakeAudio();
    const played = playTestTone(new AbortController().signal, factory);
    await Promise.resolve();
    expect(source.start).toHaveBeenCalledTimes(1);
    expect(source.connect).toHaveBeenCalledWith(gain);
    expect(gain.connect).toHaveBeenCalledWith(context.destination);
    expect(source.stop.mock.calls[0][0] - source.start.mock.calls[0][0]).toBeLessThan(1);
    expect(gain.gain.linearRampToValueAtTime.mock.calls.at(-1)?.[0]).toBe(0);
    expect(gain.gain.linearRampToValueAtTime.mock.calls[0][0]).toBeLessThanOrEqual(0.05);
    expect(context.close).not.toHaveBeenCalled();
    source.onended?.();
    expect(await played).toBe("ended");
    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it("handles blocked, suspended, unmounted and missing audio without a false positive", async () => {
    const a = new AbortController();
    expect(await playTestTone(a.signal, () => { throw Error("unsupported"); })).toBe("unavailable");
    const blocked = fakeAudio();
    blocked.context.state = "suspended";
    blocked.context.resume.mockRejectedValueOnce(Error("denied"));
    expect(await playTestTone(a.signal, blocked.factory)).toBe("unavailable");
    expect(blocked.context.close).toHaveBeenCalledOnce();
    const pending = fakeAudio();
    const active = playTestTone(a.signal, pending.factory);
    a.abort();
    expect(await active).toBe("aborted");
    expect(pending.context.close).toHaveBeenCalledOnce();
    expect(await playTestTone(a.signal, () => { throw Error("not called"); })).toBe("aborted");
    vi.useFakeTimers();
    const idle = fakeAudio();
    idle.context.state = "suspended";
    idle.context.resume.mockImplementation(() => new Promise(() => {}));
    const play = playTestTone(new AbortController().signal, idle.factory);
    await vi.advanceTimersByTimeAsync(6000);
    expect(await play).toBe("unavailable");
    expect(idle.context.close).toHaveBeenCalledOnce();
  });

  it("offers an output-only alternative from both Echo projects and excludes audio input and device enumeration", () => {
    for (const locale of ["ja", "en"] as const) {
      expect(useEditorial("old-echo-muse-speaker", locale)?.path)
        .toBe((locale === "ja" ? "/ja" : "") + "/use-cases/reuse-an-echo#speaker-test");
    }
    for (const f of ["lib/use-cases/test-tone.ts", "components/use-cases/SpeakerTest.tsx"]) {
      const source = readFileSync("site/" + f,"utf8");
      expect(source).not.toMatch(/getUserMedia|enumerateDevices|speechSynthesis|localStorage|\.setSinkId|fetch\(/);
    }
  });
});
