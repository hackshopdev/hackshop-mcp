import { readFileSync } from "node:fs";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import sitemap from "../site/app/sitemap";
import robots from "../site/app/robots";
import nextConfig from "../site/next.config";
import { SiteFooter } from "../site/components/SiteFooter";
import { MakeThis } from "../site/components/uses/MakeThis";
import { StopwatchGuide } from "../site/components/stopwatch/StopwatchGuide";
import { CalendarGuide } from "../site/components/kitchen-calendar/CalendarGuide";
import { deviceMetadata } from "../site/components/device-feedback/DevicePages";
import { allBuildDeviceIds, platformBuildDeviceIds } from "../site/lib/build-plan-data";
import { buildCanonicalDeviceIds, duplicatesBuildPage } from "../site/lib/devices/canonical";
import { kitsSitemapXml } from "../site/lib/kits/sitemap";
import { NOINDEX } from "../site/lib/noindex";
import { FOOTER_GROUPS } from "../site/lib/ui/footer";
import { HEADER_CTA, JA_NAV_LINKS, NAV_LINKS, navLabelFor } from "../site/lib/ui/nav";
import { navClick, navLinkAttrs, notFoundProperties, sendNavClick, sendNotFound } from "../site/lib/ui/nav-analytics";
import { ARTICLE_PROJECTS, projectsForDevice } from "../site/lib/uses";
import { createProjectLinksTracker, usesClick } from "../site/lib/uses/analytics";
import * as enInventory from "../site/app/(en)/inventory/layout";
import * as enIdeas from "../site/app/(en)/ideas/layout";
import * as enProjects from "../site/app/(en)/projects/layout";
import * as jaInventory from "../site/app/ja/inventory/layout";
import * as jaIdeas from "../site/app/ja/ideas/layout";
import * as jaProjects from "../site/app/ja/projects/layout";
import * as jaStudio from "../site/app/ja/studio/layout";
import * as enStudio from "../site/app/(en)/studio/page";

vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/muse/stopwatch",
  notFound: () => { throw new Error("not found"); },
}));

const site = "https://www.hackshop.dev";
const read = (path: string) => readFileSync(path, "utf8");
const catalog: { id: string; last_verified: string }[] = JSON.parse(read("site/catalog.json"));

/** A fake element: closest() returns the link when the selector's attribute is on it. */
function linkWith(attrs: Record<string, string>) {
  const link = { getAttribute: (name: string) => attrs[name] ?? null };
  return { closest: (selector: string) => (selector.slice(1, -1) in attrs ? link : null) };
}

describe("header", () => {
  it("has six project-first links in English and Japanese, in the same order", () => {
    expect(NAV_LINKS.map((l) => [l.label, l.href])).toEqual([
      ["Projects", "/uses"],
      ["Boards", "/muse"],
      ["Parts", "/store"],
      ["Tools", "/tools"],
      ["Library", "/reverse-engineering"],
      ["Community", "/community"],
    ]);
    expect(JA_NAV_LINKS).toEqual([
      ["/ja/uses", "プロジェクト"],
      ["/ja/muse", "ボード"],
      ["/ja/store", "部品"],
      ["/ja/tools", "工作ツール"],
      ["/ja/reverse-engineering", "解析事例"],
      ["/ja/community", "みんなの作例"],
    ]);
    for (const gone of ["/body", "/learn", "/devices", "/kits"]) {
      expect(NAV_LINKS.some((l) => l.href === gone), gone).toBe(false);
    }
  });

  it("relabels the button Start a project and keeps it on the planner", () => {
    expect(HEADER_CTA).toEqual({
      en: { label: "Start a project", href: "/#start" },
      ja: { label: "プロジェクトを始める", href: "/ja#start" },
    });
    expect(read("site/components/SiteHeader.tsx")).toContain("cta = HEADER_CTA.en");
    expect(read("site/components/japanese/JapaneseNavigation.tsx")).toContain("cta.href");
    // No page overrides the header button with the old label.
    for (const file of ["firmware/page.tsx", "displays/page.tsx", "learn/page.tsx", "reverse-engineering/page.tsx"]) {
      expect(read(`site/app/(en)/${file}`), file).not.toContain('label: "Start a build"');
    }
  });

  it("renders the same links in the menu as in the header, both tagged for tracking", () => {
    const bar = read("site/components/SiteHeaderBar.tsx");
    expect(bar.match(/NAV_LINKS\.map/g)).toHaveLength(2);
    expect(bar).toContain('navLinkAttrs("header", link.label, "en")');
    expect(bar).toContain('navLinkAttrs("menu", link.label, "en")');
    expect(read("site/components/japanese/JapaneseMenu.tsx")).toContain('navLinkAttrs("menu"');
    expect(read("site/components/ProjectNav.tsx")).toContain("navLinkAttrs(variant === \"panel\" ? \"menu\" : \"header\"");
  });
});

describe("footer", () => {
  const hrefsOf = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

  it("gives the links that left the header a home, in both languages", () => {
    const en = renderToStaticMarkup(createElement(SiteFooter, { locale: "en" }));
    const ja = renderToStaticMarkup(createElement(SiteFooter, { locale: "ja" }));
    for (const href of ["/body", "/learn", "/devices", "/kits", "/uses", "/muse", "/store", "/firmware"]) {
      expect(hrefsOf(en), href).toContain(href);
    }
    for (const href of ["/ja/body", "/ja/learn", "/ja/devices", "/kits", "/ja/uses", "/ja/firmware", "/ja#use-with-your-agent"]) {
      expect(hrefsOf(ja), href).toContain(href);
    }
    expect(ja).not.toContain('href="/ja/kits"');
  });

  it("drops /inventory, /studio, /ideas and /projects", () => {
    for (const locale of ["en", "ja"] as const) {
      const hrefs = hrefsOf(renderToStaticMarkup(createElement(SiteFooter, { locale })));
      for (const gone of ["inventory", "studio", "ideas", "projects"]) {
        expect(hrefs.some((href) => href.split(/[?#]/)[0].split("/").includes(gone)), `${locale} ${gone}`).toBe(false);
      }
    }
  });

  it("tags every footer link with data-attr and the nav_link_clicked attributes", () => {
    const html = renderToStaticMarkup(createElement(SiteFooter, { locale: "ja" }));
    const count = FOOTER_GROUPS.reduce((n, g) => n + g.links.length, 0);
    expect(html.match(/data-nav-location="footer"/g)).toHaveLength(count);
    expect(html).toContain('data-attr="nav-footer-eyes-and-ears" data-nav-location="footer" data-nav-label="Eyes &amp; ears" data-nav-locale="ja"');
  });
});

describe("nav_link_clicked", () => {
  it("sends location, English label, href and locale", () => {
    const sent: [string, Record<string, string>][] = [];
    const send = (event: string, props: Record<string, string>) => void sent.push([event, props]);
    const attrs = navLinkAttrs("header", navLabelFor("/ja/uses")!, "ja");
    expect(attrs["data-attr"]).toBe("nav-header-projects");
    const click = navClick(linkWith({ ...attrs, href: "/ja/uses" }));
    sendNavClick(send, click!);
    expect(sent).toEqual([["nav_link_clicked", { location: "header", label: "Projects", href: "/ja/uses", locale: "ja" }]]);
  });

  it("ignores clicks outside nav links and drops queries and unsafe hrefs", () => {
    expect(navClick(null)).toBeNull();
    expect(navClick({})).toBeNull();
    expect(navClick(linkWith({ "data-uses-cta": "card" }))).toBeNull();
    const base = navLinkAttrs("footer", "Field guides", "en");
    expect(navClick(linkWith({ ...base, href: "javascript:alert(1)" }))).toBeNull();
    expect(navClick(linkWith({ ...base, "data-nav-location": "sidebar", href: "/resources" }))).toBeNull();
    expect(navClick(linkWith({ ...base, href: "/resources?email=a@b.c" }))?.href).toBe("/resources");
  });

  it("listens once per document, from SiteDocument", () => {
    expect(read("site/components/SiteDocument.tsx")).toContain("<NavTracking />");
    expect(read("site/components/NavTracking.tsx")).toContain("sendNavClick(track, found)");
  });
});

describe("page_not_found", () => {
  it("sends the path and referrer without query strings", () => {
    expect(notFoundProperties("/kits/new", "")).toEqual({ path: "/kits/new", referrer: "direct", locale: "en" });
    expect(notFoundProperties("/muse/nope?x=1", "https://x.com/hackshopdev/status/1?s=20")).toEqual({
      path: "/muse/nope",
      referrer: "https://x.com/hackshopdev/status/1",
      locale: "en",
    });
    expect(notFoundProperties("/a", "not a url").referrer).toBe("other");
    const sent: unknown[] = [];
    sendNotFound((event, props) => sent.push([event, props]), "/x", "");
    expect(sent).toEqual([["page_not_found", { path: "/x", referrer: "direct", locale: "en" }]]);
  });

  it("fires from every not-found page", () => {
    for (const file of ["site/app/global-not-found.tsx", "site/app/(en)/not-found.tsx", "site/app/ja/not-found.tsx"]) {
      expect(read(file), file).toContain("<NotFoundTracking />");
    }
    expect(read("site/components/NotFoundTracking.tsx")).toContain("sendNotFound(track, window.location.pathname, document.referrer)");
  });
});

describe("Make this: board pages link to their projects", () => {
  it("finds projects by featured board first, then by alternative", () => {
    const stopwatch = projectsForDevice("m5stack-stopwatch").map((p) => [p.useCase.slug, p.featured]);
    expect(stopwatch[0]).toEqual(["muse-stopwatch", true]);
    expect(stopwatch.slice(1).every(([, featured]) => featured === false)).toBe(true);
    expect(projectsForDevice("seeed-reterminal-e1002").map((p) => [p.useCase.slug, p.featured])).toContainEqual(["fridge-calendar", false]);
    expect(projectsForDevice("apple-ipad-mini-4").map((p) => p.useCase.slug)).toEqual(["fridge-calendar"]);
    expect(projectsForDevice("not-a-device")).toEqual([]);
  });

  it("shows the block on /muse/stopwatch and /ja/muse/stopwatch, linking the /uses page", () => {
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(StopwatchGuide, { locale }));
      const prefix = locale === "ja" ? "/ja" : "";
      expect(html, locale).toContain("data-make-this");
      expect(html, locale).toContain(`href="${prefix}/uses/muse-stopwatch"`);
      expect(html, locale).toContain('data-uses-target="muse-stopwatch"');
      expect(html, locale).toContain(locale === "ja" ? "StopWatchで作れるもの" : "What you can make with the StopWatch");
      // Near the top: right after the hero, before the quick start.
      expect(html.indexOf("data-make-this"), locale).toBeLessThan(html.indexOf('id="quickstart"'));
    }
  });

  it("renders nothing for a board with no project", () => {
    expect(renderToStaticMarkup(createElement(MakeThis, { deviceIds: ["not-a-device"], locale: "en", surface: "board_page" }))).toBe("");
  });

  it("is on board, build, device, firmware and library pages in both languages", () => {
    for (const file of [
      "site/app/(en)/muse/[slug]/page.tsx",
      "site/app/ja/muse/[slug]/page.tsx",
      "site/app/(en)/build/[deviceId]/page.tsx",
      "site/app/ja/build/[deviceId]/page.tsx",
      "site/components/device-feedback/DevicePages.tsx",
      "site/app/(en)/firmware/[slug]/page.tsx",
      "site/app/ja/firmware/[slug]/page.tsx",
      "site/app/(en)/firmware/amazon-echo/EchoHubContent.tsx",
      "site/app/ja/firmware/amazon-echo/page.tsx",
      "site/app/(en)/reverse-engineering/[slug]/page.tsx",
      "site/app/ja/reverse-engineering/[slug]/page.tsx",
    ]) {
      expect(read(file), file).toContain("<MakeThis ");
    }
  });

  it("sends use_case_link_clicked with the page surface", () => {
    const sent: unknown[] = [];
    const tracker = createProjectLinksTracker((event, props) => sent.push([event, props]), "ja", "board_page");
    const click = usesClick(linkWith({ "data-uses-cta": "card", "data-uses-target": "muse-stopwatch" }));
    tracker.clicked(click!);
    expect(sent).toEqual([["use_case_link_clicked", { use_case: "muse-stopwatch", locale: "ja", cta_surface: "board_page", cta: "card" }]]);
  });
});

describe("one main page per project", () => {
  it("keeps /displays/kitchen-calendar (its own iPad build) and links it to /uses/fridge-calendar", () => {
    const redirects = read("site/next.config.ts") + read("site/vercel.json");
    expect(redirects).not.toContain("kitchen-calendar");
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(CalendarGuide, { locale }));
      expect(html, locale).toContain(`href="${locale === "ja" ? "/ja" : ""}/uses/fridge-calendar"`);
    }
  });

  it("puts the family calendar project at the top of the e-paper article", () => {
    expect(ARTICLE_PROJECTS["muse-family-calendar-e-paper"]).toEqual(["fridge-calendar"]);
    expect(read("site/app/(en)/resources/[slug]/page.tsx")).toContain("ARTICLE_PROJECTS[post.slug]");
    expect(read("site/app/ja/resources/[slug]/page.tsx")).toContain("ARTICLE_PROJECTS[post.slug]");
    const html = renderToStaticMarkup(createElement(MakeThis, { projects: ["fridge-calendar"], locale: "en", surface: "article", boardName: null }));
    expect(html).toContain('href="/uses/fridge-calendar"');
  });
});

describe("sitemap", () => {
  const entries = sitemap();
  const urls = new Set(entries.map((e) => e.url));

  it("leaves out noindex pages: /ja/studio, /inventory, /ideas and /projects", () => {
    for (const path of ["/ja/studio", "/inventory", "/ja/inventory", "/ideas", "/ja/ideas", "/projects", "/ja/projects"]) {
      expect(urls.has(site + path), path).toBe(false);
    }
    expect([...urls].some((url) => /\/(?:ideas|inventory|projects)(?:\/|$)/.test(url))).toBe(false);
    const studio = entries.find((e) => e.url === site + "/studio");
    expect(studio).toBeDefined();
    expect(studio?.alternates).toBeUndefined();
  });

  it("drops /devices pages that duplicate a /build page and keeps every other device", () => {
    const duplicates = buildCanonicalDeviceIds();
    expect(duplicates).toEqual([...new Set(platformBuildDeviceIds())].sort());
    expect(duplicates.length).toBeGreaterThan(20);
    for (const id of duplicates) {
      expect(urls.has(`${site}/devices/${id}`), id).toBe(false);
      expect(urls.has(`${site}/ja/devices/${id}`), id).toBe(false);
      expect(urls.has(`${site}/build/${id}`), id).toBe(true);
    }
    const others = allBuildDeviceIds().filter((id) => !duplicatesBuildPage(id));
    expect(others.length).toBeGreaterThan(50);
    for (const id of others) {
      expect(urls.has(`${site}/devices/${id}`), id).toBe(true);
      expect(urls.has(`${site}/ja/devices/${id}`), id).toBe(true);
    }
  });

  it("dates device pages from the catalog's last_verified", () => {
    for (const device of catalog.filter((d) => !duplicatesBuildPage(d.id))) {
      const entry = entries.find((e) => e.url === `${site}/devices/${device.id}`);
      expect(entry?.lastModified, device.id).toEqual(new Date(`${device.last_verified}T00:00:00Z`));
    }
    const latest = catalog.map((d) => d.last_verified).sort().at(-1);
    expect(entries.find((e) => e.url === site + "/devices")?.lastModified).toEqual(new Date(`${latest}T00:00:00Z`));
  });

  it("never gives a /ja page a fallback date", () => {
    const launch = new Date("2026-12-11T00:00:00Z").getTime();
    let dated = 0;
    for (const entry of entries) {
      const ja = entry.alternates?.languages?.ja;
      if (entry.url !== ja || !entry.lastModified) continue;
      dated++;
      const english = entries.find((e) => e.url === entry.alternates!.languages!.en);
      const date = new Date(entry.lastModified).getTime();
      // Either the English page's own date (on or after the Japanese launch) or a documented launch date.
      expect(date, entry.url).toBeGreaterThanOrEqual(launch);
      if (english?.lastModified && new Date(english.lastModified).getTime() >= launch) {
        expect(date, entry.url).toBeGreaterThanOrEqual(new Date(english.lastModified).getTime() - 864e5);
      }
    }
    expect(dated).toBeGreaterThan(0);
    // The old fallback put 2026-12-11 on 331 URLs.
    const shared = entries.filter((e) => e.lastModified && new Date(e.lastModified).toISOString().startsWith("2026-12-11"));
    expect(shared.length).toBeLessThan(50);
  });

  it("lists each kit once: the index here, kit pages in /kits-sitemap.xml", () => {
    expect(urls.has(site + "/kits")).toBe(true);
    expect([...urls].some((url) => url.startsWith(site + "/kits/"))).toBe(false);
    const xml = kitsSitemapXml(
      [{ slug: "plant-thirst-light", published_at: null }],
      [{ slug: "plant-thirst-light", published_at: "2026-12-01T00:00:00.000Z" }, { slug: "desk-orb", published_at: "2026-12-02T10:00:00.000Z" }],
    );
    expect(xml.match(/<url>/g)).toHaveLength(2);
    expect(xml).toContain("<loc>https://www.hackshop.dev/kits/plant-thirst-light</loc><changefreq>");
    expect(xml).toContain("<loc>https://www.hackshop.dev/kits/desk-orb</loc><lastmod>2026-12-02</lastmod>");
  });
});

describe("noindex", () => {
  it("marks the personal tools, ideas and /ja/studio noindex through their layouts", () => {
    for (const layout of [enInventory, enIdeas, enProjects, jaInventory, jaIdeas, jaProjects, jaStudio]) {
      expect(layout.metadata).toEqual(NOINDEX);
    }
    expect(NOINDEX.robots).toEqual({ index: false, follow: true });
    // The English studio stays indexed, without an hreflang pair to the noindex twin.
    expect(enStudio.metadata.robots).toBeUndefined();
    expect(enStudio.metadata.alternates).toEqual({ canonical: "/studio" });
  });

  it("points Muse board device pages at their build page", () => {
    const id = "m5stack-stopwatch";
    expect(duplicatesBuildPage(id)).toBe(true);
    expect(deviceMetadata(id, "en").alternates).toEqual({
      canonical: `/build/${id}`,
      languages: { en: `/build/${id}`, ja: `/ja/build/${id}`, "x-default": `/build/${id}` },
    });
    expect(deviceMetadata(id, "ja").alternates?.canonical).toBe(`/ja/build/${id}`);
    const other = catalog.find((d) => !duplicatesBuildPage(d.id))!.id;
    expect(deviceMetadata(other, "en").alternates?.canonical).toBe(`/devices/${other}`);
  });
});

describe("robots.txt", () => {
  it("blocks /projects without the trailing slash and lists both sitemaps", () => {
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    const disallow = [rule.disallow ?? []].flat();
    expect(disallow).toEqual(expect.arrayContaining(["/projects", "/ja/projects"]));
    expect(disallow).not.toContain("/projects/");
    expect(result.sitemap).toEqual(["https://www.hackshop.dev/sitemap.xml", "https://www.hackshop.dev/kits-sitemap.xml"]);
  });
});

describe("redirects", () => {
  it("sends /ja/kits to /kits with a permanent redirect", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual({ source: "/ja/kits", destination: "/kits", permanent: true });
    expect(redirects).toContainEqual({ source: "/ja/kits/:path*", destination: "/kits/:path*", permanent: true });
    for (const file of ["page.tsx", "[slug]/page.tsx", "new/page.tsx"]) {
      const source = read(`site/app/ja/kits/${file}`);
      expect(source, file).toContain("permanentRedirect(");
      expect(source, file).not.toMatch(/\bredirect\(/);
    }
  });

  it("sends only the exact production alias hackshop-mcp.vercel.app to www with a 308", () => {
    const config: { redirects: { source: string; has?: { type: string; value: string }[]; destination: string; statusCode: number }[] } =
      JSON.parse(read("site/vercel.json"));
    const hostRules = config.redirects.filter((r) => r.has?.some((h) => h.type === "host" && h.value.includes("vercel.app")));
    expect(hostRules).toEqual([
      {
        source: "/:path*",
        has: [{ type: "host", value: "hackshop-mcp.vercel.app" }],
        destination: "https://www.hackshop.dev/:path*",
        statusCode: 308,
      },
    ]);
    // Vercel matches host values as whole-string patterns.
    const matches = (host: string) =>
      config.redirects.some((r) => r.has?.some((h) => h.type === "host" && new RegExp(`^${h.value}$`).test(host)));
    expect(matches("hackshop-mcp.vercel.app")).toBe(true);
    for (const preview of [
      "hackshop-mcp-git-claude-nav-sitemap-cleanup-hackshop.vercel.app",
      "hackshop-mcp-abc123def-hackshop.vercel.app",
      "hackshop-mcp-hackshop.vercel.app",
      "www.hackshop.dev",
    ]) {
      expect(matches(preview), preview).toBe(false);
    }
  });
});
