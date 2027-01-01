import { createElement, type ReactElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeviceReviews, DeviceSuggestion } from "@/components/device-feedback/FeedbackForms";

const session = vi.hoisted(() => ({ isLoaded: true, isSignedIn: true, userId: "first-private-user" as string | null }));
vi.mock("@/components/auth/ClientAuth", () => ({
  useUser: () => session,
  SignInButton: ({ children }: { children: ReactElement }) => children,
}));

// Check the identity boundary responsible for retaining or discarding the form.
// Server markup alone omits React keys, so capture the element during rendering.
function panel(render: () => ReactElement) {
  let key: string | null = null;
  function Inspect() {
    const child = render();
    key = child.key;
    return child;
  }
  const html = renderToStaticMarkup(createElement(Inspect));
  return { key, html };
}

const review = (id = "m5stack-stopwatch") => panel(() => DeviceReviews({ id, locale: "en" }));
const suggestion = () => panel(() => DeviceSuggestion({ locale: "ja" }));

beforeEach(() => {
  Object.assign(session, { isLoaded: true, isSignedIn: true, userId: "first-private-user" });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("private feedback drafts", () => {
  it.each([["review", review], ["suggestion", suggestion]] as const)(
    "isolates the %s form on direct signed-in account changes", (_, render) => {
      const first = render();
      expect(first.html).toContain("<textarea");
      expect(first.html).not.toContain("first-private-user");
      expect(render().key).toBe(first.key);
      session.userId = "second-private-user";
      const second = render();
      expect(second.key).not.toBe(first.key);
      expect(second.html).not.toContain("second-private-user");
      expect(second.html).toContain("data-private");
      expect(second.html).toContain("ph-no-capture");
    },
  );

  it("does not keep a rating, pending response or delete control when switching devices", () => {
    expect(review("m5stack-stopwatch").key).not.toBe(review("m5stack-cores3").key);
  });

  it("hides editors while Clerk is resolving the active account, even if signed-in state lags", () => {
    session.isLoaded = false;
    expect(review().html).not.toContain("<textarea");
    expect(suggestion().html).not.toContain("<textarea");
    session.isLoaded = true;
    session.userId = null;
    expect(review().html).not.toContain("<textarea");
    expect(suggestion().html).not.toContain("<textarea");
  });

  it("does not let a stale auth render edit the next account's reviews or suggestions", () => {
    vi.stubGlobal("window", { Clerk: { user: { id: "second-private-user" } } });
    expect(review().html).not.toContain("<textarea");
    expect(suggestion().html).not.toContain("<textarea");
  });
});
