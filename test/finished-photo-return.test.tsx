import { createElement, type ReactNode } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BuildCard, DeviceBuilds } from "@/components/device-builds/DeviceBuilds";
import { photoSignIn } from "@/lib/device-builds/photo-sign-in";

const auth = vi.hoisted(() => ({ isLoaded: true, userId: null as string | null }));
vi.mock("@/lib/auth-config", () => ({ clerkEnabled: true }));
vi.mock("@/components/auth/ClientAuth", () => ({
  useUser: () => auth,
  SignInButton: ({ forceRedirectUrl, children }: { forceRedirectUrl?: string; children: ReactNode }) =>
    createElement("span", { "data-return": forceRedirectUrl }, children),
}));

const id = "m5stack-stopwatch";
function controls() {
  const focus = vi.fn();
  const form = {
    open: false, scrollIntoView: vi.fn(),
    querySelector: (selector: string) => selector === "summary" ? { focus } : null,
  };
  return { form: form as unknown as HTMLDetailsElement, focus };
}

describe("Return from signing in to share a reader photo", () => {
  beforeEach(() => { auth.isLoaded = true; auth.userId = null; });
  it.each(["en", "ja"] as const)("provides a fixed public %s device path and a dedicated form anchor", locale => {
    const path = `${locale === "ja" ? "/ja" : ""}/devices/${id}`;
    const out = renderToStaticMarkup(createElement(DeviceBuilds, { id, locale }));
    expect(out).toContain(`data-return="${path}#built-this-form"`);
    expect(out).not.toContain('type="file"');
    expect(out).toContain("data-clip-help");
    expect(out).toContain("YouTube");
    expect(out).toContain("Vimeo");
    auth.userId = "synthetic-user";
    const signedIn = renderToStaticMarkup(createElement(DeviceBuilds, { id, locale }));
    expect(signedIn).toContain('id="built-this"');
    expect(signedIn).toContain('id="built-this-form"');
    expect(signedIn).not.toMatch(/<details[^>]*\bopen\b|\bchecked=|synthetic-user/);
    expect(signedIn).toContain('name="consent"');
    expect(signedIn).toContain('type="file"');
    expect(signedIn).toContain('aria-describedby="built-this-link"');
    expect(signedIn).toContain(locale === "ja" ? "一般公開の HTTPS リンク" : "One public HTTPS link");
    expect(signedIn).not.toMatch(/<video|<iframe|video\//);
    auth.isLoaded = false;
    expect(renderToStaticMarkup(createElement(DeviceBuilds, { id, locale }))).not.toContain('id="built-this-form"');
  });
  it.each(["en", "ja"] as const)("renders author, model, date and reader clip without implying a verified result in %s", locale => {
    const build = {
      id: "test", maker_name: "Aki", title: "Desk timer", body: "Works", locale,
      link_url: "https://youtu.be/abc1234_-xy?si=discard", photos: [{ w: 480, h: 360 }],
      reviewed_at: "2026-12-15T14:00:00.000Z",
      report: { revision: "C152 Rev. 2", tested_on: "2026-12-11", worked: "Ready", firmware: "", issue: "", fix: "" },
    };
    const props = { build, locale, deviceName: "M5Stack StopWatch" };
    const html = renderToStaticMarkup(createElement(BuildCard, props));
    expect(html).toContain("Aki");
    expect(html).toContain("M5Stack StopWatch");
    expect(html).toContain("C152 Rev. 2");
    expect(html).toContain(build.report.tested_on);
    expect(html).toContain(build.reviewed_at);
    expect(html).toContain(locale === "ja" ? "掲載日" : "Published");
    expect(html).toContain(locale === "ja" ? "YouTube で投稿者の動画を見る" : "Watch the reader’s clip on YouTube");
    expect(html).toContain('data-build-clip="youtube"');
    expect(html).toContain('data-report-evidence="reader"');
    expect(html).toContain('rel="nofollow ugc noopener noreferrer"');
    expect(html).not.toMatch(/<iframe|<video|discard|photo_checked|verified|確認済み/);
    build.link_url = "https://workshop.example/bench";
    const page = renderToStaticMarkup(createElement(BuildCard, props));
    expect(page).toContain(build.link_url);
    expect(page).not.toContain("data-build-clip");
  });
  it.each(["en", "ja"] as const)("returns to the form once in %s with keyboard focus on the summary", locale => {
    const path = `${locale === "ja" ? "/ja" : ""}/devices/${id}`;
    const flow = photoSignIn(id, locale)!;
    const { form, focus } = controls();
    flow.resume(path, "#built-this-form", form);
    expect(form.open).toBe(true);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(form.scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
    form.open = false;
    flow.resume(path, "#built-this-form", form);
    expect(form.open).toBe(false);
    expect(focus).toHaveBeenCalledOnce();
  });
  it("accepts one explicit in-place modal completion without needing a redirect", () => {
    const flow = photoSignIn(id, "ja")!;
    const { form } = controls();
    flow.request();
    flow.resume("/ja/devices/" + id, "#built-this", form);
    expect(form.open).toBe(true);
    const nextAccount = controls();
    flow.resume("/ja/devices/" + id, "#built-this", nextAccount.form);
    expect(nextAccount.form.open).toBe(false);
  });
  it.each(["", "#built-this", "#built-this-form?next=something", "#built-this-form-more"])(
    "keeps ordinary browsing closed on %j", hash => {
      const { form, focus } = controls();
      photoSignIn(id, "en")!.resume("/devices/" + id, hash, form);
      expect(form.open).toBe(false);
      expect(focus).not.toHaveBeenCalled();
      expect(form.scrollIntoView).not.toHaveBeenCalled();
    });
  it.each(["/devices/" + id, "/ja/devices/other", "/ja/projects/synthetic", "//other.test"])(
    "does not move an explicit request to another path %j", path => {
      const { form } = controls();
      const flow = photoSignIn(id, "ja")!;
      flow.request();
      flow.resume(path, "#built-this-form", form);
      expect(form.open).toBe(false);
    });
  it.each(["", "..", "a/b", "a?next=something", "x#built-this", "//other.test"])(
    "does not build a return URL from a non-device slug %j", value => {
      expect(photoSignIn(value, "ja")).toBeNull();
    });
});
