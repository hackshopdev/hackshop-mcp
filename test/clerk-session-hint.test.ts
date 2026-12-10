import { describe, expect, it } from "vitest";
import {
  hasClerkRedirectMarker,
  hasClerkSessionCookie,
  shouldLoadClerk,
} from "../site/lib/auth/session-hint";

describe("hasClerkSessionCookie", () => {
  it("is false with no Clerk cookie or a signed-out one", () => {
    expect(hasClerkSessionCookie("")).toBe(false);
    expect(hasClerkSessionCookie("_ga=GA1.1.1; ph_x=1")).toBe(false);
    expect(hasClerkSessionCookie("__client_uat=0")).toBe(false);
    expect(hasClerkSessionCookie("__client_uat_AbC123=0; __client_uat=0")).toBe(false);
    expect(hasClerkSessionCookie("__client_uat=")).toBe(false);
  });

  it("is true for a signed-in timestamp, plain or suffixed", () => {
    expect(hasClerkSessionCookie("a=1; __client_uat=1765000000")).toBe(true);
    expect(hasClerkSessionCookie("__client_uat_AbC123=1765000000; b=2")).toBe(true);
  });

  it("ignores lookalike cookie names", () => {
    expect(hasClerkSessionCookie("my__client_uat=1765000000")).toBe(false);
    expect(hasClerkSessionCookie("__client_uatx=1765000000")).toBe(false);
  });
});

describe("hasClerkRedirectMarker", () => {
  it("spots Clerk callback params and virtual routes", () => {
    expect(hasClerkRedirectMarker("?__clerk_status=verified", "")).toBe(true);
    expect(hasClerkRedirectMarker("?a=1&__clerk_ticket=x", "")).toBe(true);
    expect(hasClerkRedirectMarker("", "#/sso-callback")).toBe(true);
  });

  it("ignores ordinary pages and anchors", () => {
    expect(hasClerkRedirectMarker("", "")).toBe(false);
    expect(hasClerkRedirectMarker("?board=xiao-esp32s3", "#parts")).toBe(false);
  });
});

describe("shouldLoadClerk", () => {
  const loggedOut = { cookie: "__client_uat=0", search: "", hash: "", signInIntent: false };

  it("skips Clerk for a logged-out visitor", () => {
    expect(shouldLoadClerk(loggedOut)).toBe(false);
  });

  it("loads Clerk after a Sign in click carried across a redirect", () => {
    expect(shouldLoadClerk({ ...loggedOut, signInIntent: true })).toBe(true);
  });

  it("loads Clerk for a session or a callback", () => {
    expect(shouldLoadClerk({ ...loggedOut, cookie: "__client_uat=1765000000" })).toBe(true);
    expect(shouldLoadClerk({ ...loggedOut, hash: "#/sso-callback" })).toBe(true);
  });
});
