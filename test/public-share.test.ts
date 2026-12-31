import { afterEach, describe, expect, it, vi } from "vitest";
import { publicShareTarget, sharePublicPage } from "@/lib/public-share";
import { track } from "@/lib/analytics";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const path = "/ja/build/raspberry-pi-4b";
const link = "https://www.hackshop.dev" + path + "?utm_source=hackshop_share&utm_medium=referral&utm_campaign=build";

describe("sharing a public starting point", () => {
  it("creates a fixed public link from the board, with no private project details", () => {
    expect(publicShareTarget(path)).toEqual({ url: link, surface: "build", locale: "ja" });
    expect(publicShareTarget("/gallery#view=m5stack-stopwatch")?.url).toMatch(/gallery\?.*#view=m5stack-stopwatch$/);
    for (const url of ["/uses", "/uses/desk-buddy", "/ja/muse/stopwatch", "/tools/esp32-port-finder", "/resources/muse-on-a-raspberry-pi"]) {
      expect(publicShareTarget(url)?.locale).toBe(url.startsWith("/ja") ? "ja" : "en");
    }
  });
  it("rejects unknown paths, query strings, private URLs and text", async () => {
    const share = vi.fn();
    for (const bad of ["//example.com", "/projects/private", "/ja/inventory", "/ja/build/id?notes=text",
      "/ja/build/../../../case", "/build/private#secret", "/uses/desk-buddy%23secret", "/gallery#view=me@example.com", "/gallery#view=../x", "/build/abc\n"]) {
      expect(publicShareTarget(bad)).toBeNull();
      expect(await sharePublicPage(bad, { share })).toBe("invalid");
    }
    expect(share).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });
  it("counts a completed native handoff only after the share resolves", async () => {
    const share = vi.fn(async () => expect(track).toHaveBeenCalledTimes(1));
    expect(await sharePublicPage(path, { share })).toBe("native");
    expect(share).toHaveBeenCalledWith({ url: link });
    expect(vi.mocked(track).mock.calls).toEqual([
      ["share_started", { locale: "ja", surface: "build", method: "native" }],
      ["share_native_completed", { locale: "ja", surface: "build", method: "native" }],
    ]);
  });
  it("does not overwrite the clipboard or count a share after cancellation", async () => {
    const writeText = vi.fn();
    const share = vi.fn().mockRejectedValue({ name: "AbortError" });
    expect(await sharePublicPage(path, { share, clipboard: { writeText } })).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
    expect(track).toHaveBeenLastCalledWith("share_cancelled", expect.objectContaining({ method: "native" }));
  });
  it("records a confirmed copy separately from a manual fallback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await sharePublicPage(path, { clipboard: { writeText } })).toBe("copied");
    expect(writeText).toHaveBeenCalledWith(link);
    expect(track).toHaveBeenLastCalledWith("share_link_copied", expect.objectContaining({ method: "clipboard" }));
    writeText.mockRejectedValueOnce(new Error("blocked"));
    expect(await sharePublicPage(path, { share: vi.fn().mockRejectedValue({ name: "NotAllowedError" }), clipboard: { writeText } })).toBe("manual");
    expect(track).toHaveBeenLastCalledWith("share_manual", expect.objectContaining({ method: "manual" }));
    expect(JSON.stringify(vi.mocked(track).mock.calls)).not.toContain("raspberry");
  });
});

it("retains only the three public StopWatch project anchors on a tagged share", async () => {
  for (const slug of ["counter", "trackpad", "globe"]) {
    const url = publicShareTarget("/ja/muse/stopwatch#project-" + slug);
    expect(url?.url).toBe("https://www.hackshop.dev/ja/muse/stopwatch?utm_source=hackshop_share&utm_medium=referral&utm_campaign=muse#project-" + slug);
  }
  expect(publicShareTarget("/ja/muse/stopwatch#project-private")).toBeNull();
  expect(publicShareTarget("/ja/muse/other#project-globe")).toBeNull();
});
it("lets an editor share a published guide without leaking a private schedule or fragment", () => {
  const article = "/ja/use-cases/print-your-calendar";
  expect(publicShareTarget(article)).toEqual({
    url: "https://www.hackshop.dev" + article + "?utm_source=hackshop_share&utm_medium=referral&utm_campaign=use-cases",
    surface: "use-cases", locale: "ja",
  });
  expect(publicShareTarget("/use-cases/muse-assistant")?.locale).toBe("en");
  for (const path of [article + "?events=private", article + "#sample", article + "/guide.md", "/use-cases/unpublished", "/ja/use-cases/123"]) {
    expect(publicShareTarget(path)).toBeNull();
  }
});
