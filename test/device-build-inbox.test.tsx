import { createElement, type ReactNode } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DiscoveryAccess } from "@/components/discoveries/DiscoveryAccess";
import { previewState } from "@/components/device-builds/ReviewPreviews";
import FeedbackInbox from "@/app/(en)/admin/device-feedback/page";
import { encodeNote } from "@/lib/device-builds/report";

const mocks = vi.hoisted(() => ({ access: vi.fn(), db: vi.fn(), sign: vi.fn(), range: vi.fn(), cleanup: vi.fn() }));
vi.mock("@/lib/discoveries/auth", () => ({ requireDiscoveryReviewer: mocks.access }));
vi.mock("@/lib/device-feedback/store", () => ({ feedbackWriter: mocks.db }));
vi.mock("@/lib/auth-config", () => ({ clerkEnabled: true }));
vi.mock("@/components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("@/components/auth/ClientAuth", () => ({
  SignInButton: ({ forceRedirectUrl, children }: { forceRedirectUrl?: string; children: ReactNode }) =>
    createElement("span", { "data-return": forceRedirectUrl }, children),
}));

const pending = {
  id: "0b9f7a52-6a0e-4a57-9d3c-0a8d3f3f8a11", title: "Private queue fixture", device_id: "test-model",
  author_id: "private-author", link_url: null as string | null, maker_name: "Reader", locale: "en", reviewed_at: null,
  status: "pending", photos: [{ w: 400, h: 320, sha256: "1".repeat(64) }],
  body: encodeNote("Text here", { revision: "Bench revision A", tested_on: "2026-12-11", firmware: "", worked: "Ready", issue: "", fix: "" }),
};

describe("Reviewer entry and access", () => {
  beforeEach(() => {
    pending.link_url = null;
    vi.clearAllMocks();
    mocks.range.mockReturnValue({ error: null, data: [] });
    mocks.cleanup.mockReturnValue({ error: null, data: [] });
    mocks.sign.mockResolvedValue({ error: null, data: [{ path: pending.id + "/0.webp", signedUrl: "https://private.invalid/test-asset" }] });
    mocks.db.mockReturnValue({
      from: (name: string) => {
        let isPending = false, isCleanup = false;
        let selected = "";
        const query = {
          select: (columns: string) => { selected = columns; return query; },
          eq: (key: string, value: string) => {
            isPending = value === "pending";
            if (key === "photos->0->>cleanup_pending" && value === "true") isCleanup = true;
            return query;
          },
          order: () => query,
          range: mocks.range,
          limit: () => isCleanup ? mocks.cleanup(selected) : ({ error: null, data: name === "device_builds" && isPending ? [pending] : [] }),
        };
        return query;
      },
      storage: { from: () => ({ createSignedUrls: mocks.sign }) },
    });
  });

  it.each([401, 403, 503])("requires reviewer access before signing or loading private feedback (%d)", async status => {
    mocks.access.mockResolvedValue(new Response(null, { status }));
    const html = renderToStaticMarkup(await FeedbackInbox({}));
    if (status === 401) {
      expect(html).toContain('data-return="/admin/device-feedback"');
      expect(html).toContain("Sign in to review device feedback");
    } else expect(html).not.toContain("data-return");
    expect(html).not.toContain("/admin/discoveries");
    expect(html).not.toContain(pending.title);
    expect(mocks.db).not.toHaveBeenCalled();
    expect(mocks.sign).not.toHaveBeenCalled();
  });

  it("keeps the discovery inbox as the default and never trusts a user-supplied path", () => {
    const html = renderToStaticMarkup(createElement(DiscoveryAccess, {
      state: "sign_in_required", signInEnabled: true,
    }));
    expect(html).toContain('data-return="/admin/discoveries"');
    const unexpected = renderToStaticMarkup(createElement(DiscoveryAccess, {
      state: "sign_in_required", signInEnabled: true, inbox: "//redirect.invalid" as never,
    }));
    expect(unexpected).toContain('data-return="/admin/discoveries"');
    expect(unexpected).not.toContain("redirect.invalid");
  });

  it("waits for every preview and disables publication for a missing or failed photo", async () => {
    const loaded = new Map([["first", true]]);
    expect(previewState([], loaded)).toBe("unavailable");
    expect(previewState(["first", null], loaded)).toBe("unavailable");
    expect(previewState(["first", "next"], loaded)).toBe("loading");
    expect(previewState(["first", "next"], loaded.set("next", true))).toBe("ready");
    expect(previewState(["first", "next"], loaded.set("next", false))).toBe("unavailable");
    mocks.access.mockResolvedValue({ userId: "private-reviewer" });
    mocks.sign.mockResolvedValueOnce({ error: null, data: [] })
      .mockResolvedValueOnce({ error: { message: "missing" }, data: null })
      .mockRejectedValueOnce(new Error("outage"));
    for (let i = 0; i < 3; i++) {
      const html = renderToStaticMarkup(await FeedbackInbox({}));
      expect(html).toContain('data-photo-previews="unavailable"');
      expect(html).toContain("Photo 1 is missing");
      expect(html).toMatch(/<button[^>]+value="publish-build"[^>]+disabled/);
      expect(html).toContain('value="decline-build"');
    }
  });

  it("lists only a private retry ID and date and pages published builds independently", async () => {
    mocks.access.mockResolvedValue({ userId: "private-reviewer" });
    mocks.cleanup.mockReturnValueOnce({ error: null, data: [{ id: "pending-cleanup", reviewed_at: "2026-12-21T09:00:00Z",
      maker_name: "never-render", title: "never-render", photos: [{ url: "never-render" }] }] });
    mocks.range.mockReturnValueOnce({ error: null, data: Array.from({ length: 61 }, (_, index) =>
      ({ ...pending, title: "Published item " + index, id: "id-" + index, status: "published" })) });
    const html = renderToStaticMarkup(await FeedbackInbox({ searchParams: Promise.resolve({ published: "2" }) }));
    expect(mocks.cleanup).toHaveBeenCalledWith("id,reviewed_at");
    expect(mocks.range).toHaveBeenCalledWith(60, 120);
    expect(html).toContain('value="cleanup-build"');
    expect(html).toContain("pending-cleanup");
    expect(html).not.toContain("never-render");
    expect(html).toContain("Published item 59");
    expect(html).not.toContain("Published item 60");
    expect(html).toContain("published=1#published-builds");
    expect(html).toContain("published=3#published-builds");
    expect(mocks.sign).toHaveBeenCalledWith([pending.id + "/0.webp"], 3600);
  });

  it("distinguishes clip approval from checking a revision, with no embed or private link", async () => {
    pending.link_url = "https://youtu.be/abc1234_-xy?si=discard";
    mocks.access.mockResolvedValue({ userId: "private-reviewer" });
    const html = renderToStaticMarkup(await FeedbackInbox({}));
    expect(html).toContain("Watch reader clip on YouTube");
    expect(html).toContain("https://www.youtube.com/watch?v=abc1234_-xy");
    expect(html).toContain('name="review_link"');
    expect(html).toContain('name="photo_check"');
    expect(html).toContain("while signed out");
    expect(html).not.toMatch(/discard|<iframe|<video/);
    mocks.access.mockResolvedValue({ userId: pending.author_id });
    expect(renderToStaticMarkup(await FeedbackInbox({}))).not.toContain('name="review_link"');
    pending.link_url = "https://vimeo.com/123456/private-hash";
    mocks.access.mockResolvedValue({ userId: "private-reviewer" });
    const unsafe = renderToStaticMarkup(await FeedbackInbox({}));
    expect(unsafe).toContain("Publication is disabled");
    expect(unsafe).not.toMatch(/private-hash|name="review_link"/);
    expect(unsafe).toContain('value="decline-build"');
  });

  it("offers a specific check only to a different reviewer and hides all account IDs", async () => {
    for (const actor of ["private-author", "private-reviewer"]) {
      mocks.access.mockResolvedValue({ userId: actor });
      const html = renderToStaticMarkup(await FeedbackInbox({}));
      expect(html).toContain("data-private");
      expect(html).toContain("Bench revision A");
      expect(html).toContain("Publish as a reader report");
      expect(html.includes("I matched the device")).toBe(actor !== pending.author_id);
      expect(html).not.toMatch(/private-author|private-reviewer|revision_check|sha256/);
    }
    expect(mocks.sign).toHaveBeenCalledWith([pending.id + "/0.webp"], 3600);
  });
});
