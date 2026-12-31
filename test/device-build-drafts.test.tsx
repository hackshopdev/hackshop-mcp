import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeviceBuilds } from "@/components/device-builds/DeviceBuilds";
import { shrinkPhoto } from "@/components/device-builds/shrink";
import { finishedBuildMetrics } from "@/lib/device-builds/metrics";

const auth = vi.hoisted(() => ({ userId: null as string | null, isLoaded: true }));
vi.mock("@/components/auth/ClientAuth", () => ({
  useUser: () => auth,
  SignInButton: ({ children }: { children: unknown }) => children,
}));

afterEach(() => {
  auth.userId = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("private finished-build drafts", () => {
  it.each([
    ["?qa=true", {}], ["", { globalPrivacyControl: true }], ["", { doNotTrack: "1" }],
  ] as const)("respects measurement exclusions without blocking submission (%s, %j)", async (search, privacy) => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { location: new URL("https://www.hackshop.dev/ja/devices/m5stack-sticks3" + search), gtag });
    vi.stubGlobal("document", { referrer: "" });
    vi.stubGlobal("navigator", privacy);
    const events = finishedBuildMetrics("m5stack-sticks3", "ja", true);
    events.view();
    events.open();
    events.selected(1, 3);
    events.prepared(1);
    expect(await events.submit(1, async () => Response.json({ received: true }))).toBe("sent");
    expect(gtag).not.toHaveBeenCalled();
  });

  it("isolates form state across devices and accounts, and hides it after sign-out", () => {
    const panel = (id = "m5stack-sticks3") => {
      // React omits keys from HTML. Inspect the returned boundary during a
      // server render so that the real component's hooks have a dispatcher.
      let key: string | null = null;
      function InspectPanel() {
        const element = DeviceBuilds({ id, locale: "ja" });
        key = element.key;
        return element;
      }
      const html = renderToStaticMarkup(createElement(InspectPanel));
      return { key, html };
    };
    auth.userId = "sample-a";
    const first = panel();
    expect(first.html).toContain("200ピクセル");
    expect(first.html).toContain("ph-no-capture ph-mask");
    expect(first.html).toContain("data-private");
    expect(first.html).not.toContain("sample-a");
    expect(first.key).not.toBeNull();
    expect(panel().key).toBe(first.key);
    expect(panel("m5stack-cores3").key).not.toBe(first.key);
    auth.userId = "sample-b";
    expect(panel().key).not.toBe(first.key);
    auth.userId = null;
    expect(panel().key).not.toBe(first.key);
    expect(panel().html).not.toContain('type="file"');
  });

  it.each([
    [199, 300, false],
    [4000, 450, false],
    [450, 4000, false],
    [4000, 500, true],
    [200, 200, true],
    [3072, 4096, true],
  ] as const)("checks the resized short edge for a %i × %i photo", async (width, height, accepted) => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.stubGlobal("Image", class {
      naturalWidth = width;
      naturalHeight = height;
      async decode() {}
    });
    const canvas = {
      width: 0, height: 0,
      getContext: () => ({ fillRect() {}, drawImage() {} }),
      toBlob: (callback: BlobCallback) => callback(new Blob(["jpeg"], { type: "image/jpeg" })),
    };
    const createElement = vi.fn(() => canvas);
    vi.stubGlobal("document", { createElement });
    const result = shrinkPhoto(new File(["synthetic"], "photo.png", { type: "image/png" }));
    if (accepted) {
      await expect(result).resolves.toMatchObject({ type: "image/jpeg" });
      expect(Math.min(canvas.width, canvas.height)).toBeGreaterThanOrEqual(200);
      expect(Math.max(canvas.width, canvas.height)).toBeLessThanOrEqual(1600);
    } else {
      await expect(result).rejects.toThrow("too_small");
      expect(createElement).not.toHaveBeenCalled();
    }
    expect(revoke).toHaveBeenCalledWith("blob:test");
  });
});
