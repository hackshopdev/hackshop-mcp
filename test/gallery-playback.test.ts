import { afterEach, describe, expect, it, vi } from "vitest";
import { startRotation } from "../site/components/gallery/rotation-playback";

function clip() {
  const video = Object.assign(new EventTarget(), {
    play: vi.fn(() => new Promise<void>(() => {})),
    pause: vi.fn(),
  });
  return { video, update: vi.fn() };
}

afterEach(() => { vi.useRealTimers(); });

describe("starting a silent device rotation", () => {
  it("offers a retry if playback never starts, then clears it if the video catches up", () => {
    vi.useFakeTimers();
    const { video, update } = clip();
    const stop = startRotation(video, update);
    expect(video.play).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(5999);
    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(update).toHaveBeenLastCalledWith("slow");
    video.dispatchEvent(new Event("playing"));
    expect(update).toHaveBeenLastCalledWith("ready");
    stop();
  });

  it("distinguishes a required tap from a missing file and a deliberate pause", async () => {
    vi.useFakeTimers();
    const { video, update } = clip();
    video.play.mockRejectedValueOnce(new DOMException("Requires a tap", "NotAllowedError"));
    const stop = startRotation(video, update);
    await vi.advanceTimersByTimeAsync(7000);
    expect(update.mock.calls).toEqual([["blocked"]]);
    stop();

    const again = startRotation(video, update);
    video.dispatchEvent(new Event("playing"));
    video.dispatchEvent(new Event("pause"));
    vi.advanceTimersByTime(12000);
    expect(update.mock.calls).toEqual([["blocked"], ["ready"]]);
    video.dispatchEvent(new Event("error"));
    expect(update).toHaveBeenLastCalledWith("failed");
    again();
  });

  it("leaves a subsequent device alone when a late error arrives", async () => {
    vi.useFakeTimers();
    const { video, update } = clip();
    video.play.mockRejectedValueOnce(new Error("No decoder"));
    const stop = startRotation(video, update);
    stop();
    video.dispatchEvent(new Event("playing"));
    video.dispatchEvent(new Event("error"));
    await vi.advanceTimersByTimeAsync(10000);
    expect(update).not.toHaveBeenCalled();
    expect(video.pause).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
