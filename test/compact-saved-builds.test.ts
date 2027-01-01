import { describe, expect, it, vi } from "vitest";
import { compactSavedHref, HEADER_CTA, navHref } from "@/lib/ui/nav";
import { navLinkAttrs, navClick, visibleActions } from "@/lib/ui/nav-analytics";

describe("Saved builds on a narrow screen", () => {
  it.each(["en", "ja"] as const)("keeps the localized planner and links to the list in %s", locale => {
    const prefix = locale === "ja" ? "/ja" : "";
    const article = prefix + "/resources/muse-on-a-raspberry-pi";
    expect(compactSavedHref(locale, article, { count: 1, atEntry: true }, true)).toBe(prefix + "/projects");
    expect(compactSavedHref(locale, prefix || "/", { count: 20, atEntry: true }, true)).toBe(prefix + "/projects");
    expect(navHref(HEADER_CTA, locale)).toBe((prefix || "/") + "#start");
    // Saving can update localStorage just before the router opens the checklist.
    // That transition should not count as a view of a return shortcut.
    expect(compactSavedHref(locale, article, { count: 1, atEntry: false }, true)).toBeNull();
    for (const current of ["/projects", "/projects/", "/projects/synthetic-id", "/admin/review"]) {
      expect(compactSavedHref(locale, prefix + current, { count: 1, atEntry: true }, true)).toBeNull();
    }
    expect(compactSavedHref(locale, article, { count: 0, atEntry: true }, true)).toBeNull();
    expect(compactSavedHref(locale, article, { count: 1, atEntry: true }, false)).toBeNull();
    expect(compactSavedHref(locale, null, { count: 1, atEntry: true }, true)).toBeNull();
  });

  it.each(["en", "ja"] as const)("measures one visible list link without copying personal metadata in %s", locale => {
    const prefix = locale === "ja" ? "/ja" : "";
    const send = vi.fn();
    const observe = visibleActions(send, prefix + "/use-cases");
    const attrs: Record<string, string> = {
      ...navLinkAttrs("header", "Saved builds", locale), "data-compact-saved": "yes",
      "aria-label": "private name", href: prefix + "/projects/private"
    };
    const link = { getAttribute: (key: string) => attrs[key] ?? null };
    observe(link, 1);
    attrs.href = prefix + "/projects";
    observe(link, 0.49);
    expect(send).not.toHaveBeenCalled();
    observe(link, 0.5);
    observe(link, 1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("saved_builds_link_viewed", { locale, cta_surface: "compact_header" });
    expect(navClick({ closest: () => link })).toEqual({ location: "header", label: "Saved builds", href: prefix + "/projects", locale });
  });
});
