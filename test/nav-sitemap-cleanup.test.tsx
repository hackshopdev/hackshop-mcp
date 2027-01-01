import { existsSync, readFileSync } from "node:fs";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import sitemap from "../site/app/sitemap";
import robots from "../site/app/robots";
import nextConfig from "../site/next.config";
import { JapaneseHeader } from "../site/components/japanese/JapaneseNavigation";
import { SiteFooter } from "../site/components/SiteFooter";
import { SiteHeader } from "../site/components/SiteHeader";
import { MakeThis } from "../site/components/uses/MakeThis";
import { StopwatchGuide } from "../site/components/stopwatch/StopwatchGuide";
import { CalendarGuide } from "../site/components/kitchen-calendar/CalendarGuide";
import { deviceMetadata } from "../site/components/device-feedback/DevicePages";
import { allBuildDeviceIds, platformBuildDeviceIds } from "../site/lib/build-plan-data";
import { buildCanonicalDeviceIds, duplicatesBuildPage } from "../site/lib/devices/canonical";
import { kitsSitemapXml } from "../site/lib/kits/sitemap";
import { NOINDEX } from "../site/lib/noindex";
import { FOOTER_GROUPS } from "../site/lib/ui/footer";
import { COMMUNITY_LINK, HEADER_CTA, NAV_GROUPS, navCurrent, navGroupFor, navHref, navLabelFor } from "../site/lib/ui/nav";
import { HomeLinks } from "@/components/hero/HomeLinks";
import { navClick, navLinkAttrs, notFoundProperties, sendNavClick, sendNotFound } from "../site/lib/ui/nav-analytics";
import { ARTICLE_PROJECTS, projectsForDevice, USE_CASES } from "../site/lib/uses";
import { createProjectLinksTracker, usesClick } from "../site/lib/uses/analytics";
import * as enInventory from "../site/app/(en)/inventory/layout";
import * as enIdeas from "../site/app/(en)/ideas/layout";
import * as enProjects from "../site/app/(en)/projects/layout";
import * as jaInventory from "../site/app/ja/inventory/layout";
import * as jaIdeas from "../site/app/ja/ideas/layout";
import * as jaProjects from "../site/app/ja/projects/layout";
import * as jaStudio from "../site/app/ja/studio/page";
import * as enStudio from "../site/app/(en)/studio/page";

const route = vi.hoisted(() => ({ pathname: "/muse/stopwatch" }));
vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));
// By file: the bare name does not resolve from test/, so it would leave the real hooks in place.
vi.mock("../site/node_modules/next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => route.pathname,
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

type Locale = "en" | "ja";
const LOCALES: Locale[] = ["en", "ja"];
const hrefsOf = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replaceAll("&amp;", "&"));
/** Opening tags of links into one part of the site chrome. */
const linkTags = (html: string, location: string) => [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]).filter((tag) => tag.includes(`data-nav-location="${location}"`));
function header(locale: Locale, pathname: string): string {
  route.pathname = pathname;
  try {
    return renderToStaticMarkup(locale === "ja" ? createElement(JapaneseHeader) : createElement(SiteHeader));
  } finally {
    route.pathname = "/muse/stopwatch";
  }
}
/** The file that serves a page path, or null: site/app/(en)/uses/page.tsx, site/app/ja/uses/page.tsx. */
function pageFile(href: string): string | null {
  const path = href.split("#")[0].replace(/\/$/, "");
  const ja = path === "/ja" || path.startsWith("/ja/");
  const file = ja ? `site/app${path}/page.tsx` : `site/app/(en)${path}/page.tsx`;
  return existsSync(file) ? file : null;
}

describe("header", () => {
  it("has three groups and Community, in English and Japanese", () => {
    const labels = (locale: Locale) => [...NAV_GROUPS, COMMUNITY_LINK].map((item) => item.label[locale]);
    expect(labels("en")).toEqual(["Projects", "Hardware", "Tools & guides", "Community"]);
    expect(labels("ja")).toEqual(["プロジェクト", "機器と部品", "ツールとガイド", "みんなの作例"]);
    expect(NAV_GROUPS.map((group) => group.links.map((link) => link.href))).toEqual([
      ["/use-cases", "/uses", "/guides", "/workbench", "/templates", "/kits", "/body"],
      ["/muse", "/gadgets", "/store", "/devices", "/gallery", "/displays", "/new"],
      ["/tools", "/lessons", "/learn", "/resources", "/reverse-engineering", "/firmware"],
    ]);
    for (const link of NAV_GROUPS.flatMap((group) => group.links)) {
      for (const locale of LOCALES) {
        expect(link.label[locale], link.href).toBeTruthy();
        expect(link.description[locale], link.href).toBeTruthy();
        expect(link.label[locale] + link.description[locale], link.href).not.toContain("—");
      }
      expect(link.label.ja + link.description.ja, link.href).toMatch(/[ぁ-んァ-ヶ一-龠]/);
    }
  });

  it("links only to pages that exist, in both languages", () => {
    for (const locale of LOCALES) {
      const hrefs = hrefsOf(header(locale, "/about")).filter((href) => href.startsWith("/"));
      expect(hrefs.length).toBeGreaterThan(30);
      for (const href of hrefs) expect(pageFile(href), href).not.toBeNull();
    }
    expect(header("ja", "/ja/about")).toContain('href="/ja/kits"');
    expect(NAV_GROUPS.flatMap((group) => group.links).filter((link) => link.englishOnly).map((link) => [link.href, link.label.ja.includes("英語")])).toEqual([["/workbench", true]]);
  });

  it("puts every panel, closed, in the server HTML with a button that controls it", () => {
    for (const locale of LOCALES) {
      const html = header(locale, locale === "ja" ? "/ja/about" : "/about");
      for (const group of NAV_GROUPS) {
        const id = `nav-panel-${group.id}`;
        expect(html, id).toMatch(new RegExp(`<button type="button"[^>]*aria-expanded="false" aria-controls="${id}"`));
        const start = html.indexOf(`<div id="${id}"`);
        expect(start, id).toBeGreaterThan(-1);
        expect(html.slice(start, html.indexOf(">", start)), id).toContain('hidden=""');
        const panel = html.slice(start, html.indexOf("</ul>", start));
        expect(hrefsOf(panel), id).toEqual(group.links.map((link) => navHref(link, locale)));
        for (const link of group.links) {
          expect(panel).toContain(`>${link.label[locale].replaceAll("&", "&amp;")}<`);
          expect(panel).toContain(`>${link.description[locale]}<`);
        }
      }
      expect(html).toMatch(/<button type="button"[^>]*aria-expanded="false" aria-controls="site-menu"/);
      expect(html).toMatch(/<div id="site-menu"[^>]*hidden=""/);
      expect(html).not.toContain('aria-expanded="true"');
      const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("puts saved builds first in the phone menu and preserves every tracked header link", () => {
    for (const locale of LOCALES) {
      const html = header(locale, "/about");
      const links = (location: string) => linkTags(html, location)
        .map((tag) => [hrefsOf(tag)[0], /data-nav-label="([^"]+)"/.exec(tag)![1].replaceAll("&amp;", "&"), /data-nav-locale="([^"]+)"/.exec(tag)![1]]);
      const expected = [...NAV_GROUPS.flatMap((group) => group.links), COMMUNITY_LINK].map((link) => [navHref(link, locale), link.label.en, locale]);
      const builds = [locale === "ja" ? "/ja/projects" : "/projects", "My builds", locale];
      expect(links("menu")).toEqual([builds, ...expected]);
      if (locale === "ja") expect(html).toContain(">保存した工作<");
      expect(links("header")).toEqual([...expected, builds, [navHref(HEADER_CTA, locale), "Start a build", locale]]);
      for (const [href, label] of expected) expect(navLabelFor(href)).toBe(label);
    }
  });

  it("says Start a build on every page and keeps it on the planner", () => {
    expect(HEADER_CTA).toEqual({ href: "/#start", label: { en: "Start a build", ja: "作り始める" } });
    expect(header("en", "/community")).toMatch(/href="\/#start"[^>]*>Start a build</);
    expect(header("ja", "/ja/community")).toMatch(/href="\/ja#start"[^>]*>作り始める</);
    // Pages can leave the button out, but not change it; sharing an idea lives in the page.
    for (const file of ["community/page.tsx", "community/[slug]/page.tsx"]) {
      expect(read(`site/app/(en)/${file}`), file).toContain("<SiteHeader />");
    }
    expect(read("site/components/SiteHeader.tsx")).toContain("cta?: null");
    expect(read("site/components/community/CommunityContent.tsx").match(/href="\/community\/new">Share an idea</g)).toHaveLength(2);
  });

  it("marks the current page and its group, the same way in both languages", () => {
    for (const [locale, path] of [["en", "/learn"], ["ja", "/ja/learn"]] as const) {
      const html = header(locale, path);
      const current = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>/g)].map((m) => hrefsOf(m[0])[0]);
      expect(current).toEqual([path, path]);
      expect([...html.matchAll(/<button[^>]*data-current="true"[^>]*data-disclosure-button="([^"]+)"/g)].map((m) => m[1])).toEqual(["tools"]);
    }
    expect(navCurrent("/ja/uses/desk-buddy", "/uses")).toBe("true");
    expect(navCurrent("/users", "/uses")).toBeUndefined();
    expect(navGroupFor("/build/m5stack-stopwatch")).toBe("hardware");
    expect(navGroupFor("/ja/builds/desk-orb")).toBe("projects");
    // Vercel can report the home page as "/index" on the server: neither form marks anything, so hydration agrees.
    for (const home of ["/", "/index", "/ja", null]) expect(navGroupFor(home), String(home)).toBeNull();
    expect(header("en", "/index")).toBe(header("en", "/"));
  });

  it("switches language from the bar and from the phone menu on every /uses page", () => {
    for (const path of ["/uses", ...USE_CASES.map((useCase) => `/uses/${useCase.slug}`)]) {
      for (const [locale, from, to, other] of [["en", path, `/ja${path}`, "ja"], ["ja", `/ja${path}`, path, "en"]] as const) {
        const html = header(locale, from);
        const [bar, menu] = [html.slice(0, html.indexOf('id="site-menu"')), html.slice(html.indexOf('id="site-menu"'))];
        for (const part of [bar, menu]) {
          const switches = [...part.matchAll(/<a [^>]*data-language-switch="([^"]+)"[^>]*>/g)];
          expect(switches.map((m) => [hrefsOf(m[0])[0], m[1]]), from).toEqual([[to, other]]);
        }
      }
    }
  });
});

describe("footer", () => {
  it("repeats the header's groups in the same order with the same labels", () => {
    expect(FOOTER_GROUPS.map((group) => group.title.en)).toEqual(["Projects", "Hardware", "Tools & guides", "Hackshop", "For developers"]);
    NAV_GROUPS.forEach((group, i) => {
      expect(FOOTER_GROUPS[i].title).toEqual(group.label);
      const links = FOOTER_GROUPS[i].links.slice(0, group.links.length);
      expect(links.map((link) => [link.href, link.label])).toEqual(group.links.map((link) => [link.href, link.label]));
      const extra = FOOTER_GROUPS[i].links.slice(group.links.length).map((link) => link.label.en);
      expect(extra).toEqual({ projects: ["Community builds"], hardware: ["3D models"], tools: [] }[group.id]);
    });
    expect(FOOTER_GROUPS[3].links.map((link) => link.href)).toEqual(["/about", "/contact"]);
    // No page is listed twice.
    const hrefs = FOOTER_GROUPS.flatMap((group) => group.links.map((link) => link.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(FOOTER_GROUPS[4].links.map((link) => link.label.en)).toEqual(["MCP connector", "npm", "agents.md", "llms.txt"]);
  });

  it("links only to pages and files that exist, in both languages", () => {
    for (const locale of LOCALES) {
      const html = renderToStaticMarkup(createElement(SiteFooter, { locale }));
      for (const href of hrefsOf(html).filter((h) => h.startsWith("/"))) {
        expect(pageFile(href) ?? (existsSync(`site/public${href}`) || null), href).not.toBeNull();
      }
    }
    for (const home of ["site/app/(en)/page.tsx", "site/app/ja/page.tsx"]) {
      for (const id of ["start", "use-with-your-agent"]) expect(read(home), `${home} #${id}`).toContain(`id="${id}"`);
    }
  });

  it("names its social icons", () => {
    const html = renderToStaticMarkup(createElement(SiteFooter, { locale: "en" }));
    for (const name of ["X", "Facebook", "GitHub"]) {
      expect(html).toMatch(new RegExp(`<a [^>]*rel="me"[^>]*aria-label="${name}"[^>]*><svg`));
    }
  });

  it("keeps a home for pages outside the first menu level, in both languages", () => {
    const en = renderToStaticMarkup(createElement(SiteFooter, { locale: "en" }));
    const ja = renderToStaticMarkup(createElement(SiteFooter, { locale: "ja" }));
    for (const href of ["/body", "/learn", "/devices", "/kits", "/uses", "/muse", "/store", "/firmware"]) {
      expect(hrefsOf(en), href).toContain(href);
    }
    for (const href of ["/ja/body", "/ja/learn", "/ja/devices", "/ja/kits", "/ja/uses", "/ja/firmware", "/ja#use-with-your-agent"]) {
      expect(hrefsOf(ja), href).toContain(href);
    }
    expect(ja).not.toContain('href="/kits"');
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
    expect(attrs["data-attr"]).toBe("nav-header-all-projects");
    const click = navClick(linkWith({ ...attrs, href: "/ja/uses" }));
    sendNavClick(send, click!);
    expect(sent).toEqual([["nav_link_clicked", { location: "header", label: "All projects", href: "/ja/uses", locale: "ja" }]]);
  });

  it.each(["ja", "en"] as const)("keeps the three home destinations distinct in %s", locale => {
    const html = renderToStaticMarkup(createElement(HomeLinks, { locale }));
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links).toHaveLength(3);
    for (const path of ["/use-cases", "/gadgets", "/gallery"]) {
      const href = (locale === "ja" ? "/ja" : "") + path;
      const link = links.find(row => row.includes(`href="${href}"`));
      expect(link).toBeDefined();
      const attrs = Object.fromEntries(Array.from(link!.matchAll(/([a-z-]+)="([^"]*)"/g), item => [item[1], item[2]]));
      expect(navClick(linkWith(attrs))).toEqual({ location: "hero", label: navLabelFor(path), locale, href });
    }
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

  it("leaves personal tools out and pairs the two interactive Studio editions", () => {
    for (const path of ["/inventory", "/ja/inventory", "/ideas", "/ja/ideas", "/projects", "/ja/projects"]) {
      expect(urls.has(site + path), path).toBe(false);
    }
    expect([...urls].some((url) => /\/(?:ideas|inventory|projects)(?:\/|$)/.test(url))).toBe(false);
    for (const path of ["/studio", "/ja/studio"]) {
      expect(entries.find(e => e.url === site + path)?.alternates?.languages).toEqual({
        en: site + "/studio", ja: site + "/ja/studio", "x-default": site + "/studio",
      });
    }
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

  it("dates device pages from the catalog or a later editorial change, without changing the hardware checks", () => {
    for (const device of catalog.filter((d) => !duplicatesBuildPage(d.id))) {
      const entry = entries.find((e) => e.url === `${site}/devices/${device.id}`);
      const date = device.last_verified < "2027-01-01" ? "2027-01-01" : device.last_verified;
      expect(entry?.lastModified, device.id).toEqual(new Date(`${date}T00:00:00Z`));
      expect(entries.find(e => e.url === `${site}/ja/devices/${device.id}`)?.lastModified).toEqual(entry?.lastModified);
    }
    for (const id of buildCanonicalDeviceIds()) {
      for (const pre of ["", "/ja"]) {
        const item = entries.find(e => e.url === `${site}${pre}/build/${id}`);
        expect(new Date(item!.lastModified!).getTime()).toBeGreaterThanOrEqual(Date.parse("2027-01-01"));
      }
    }
    const latest = ["2027-01-01", ...catalog.map((d) => d.last_verified)].sort().at(-1);
    for (const path of ["/devices", "/gadgets"]) {
      expect(entries.find((e) => e.url === site + path)?.lastModified).toEqual(new Date(`${latest}T00:00:00Z`));
    }
  });

  it("dates edited stories by edition, separately from hardware verification", () => {
    const updated = (path: string) => entries.find(e => e.url === site + path)?.lastModified;
    for (const pre of ["", "/ja"]) {
      for (const path of ["/studio", "/guides/camera-rover", "/guides/twin-arm-table",
        "/firmware/techo5-echo-spot-1", "/reverse-engineering/echo-dot-and-echo-2-local-assist"]) {
        expect(updated(pre + path), pre + path).toEqual(new Date("2027-01-01"));
      }
      expect(updated(pre + "/reverse-engineering/skylight-calendar-15-local-dashboard")).toEqual(new Date("2026-12-31"));
    }
    for (const path of ["/reverse-engineering", "/reverse-engineering/hue-bridge-v2-local-api"]) {
      expect(updated("/ja" + path)).toEqual(new Date("2026-12-31"));
      expect(updated(path)).not.toEqual(new Date("2026-12-31"));
    }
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
    expect(urls.has(site + "/ja/kits")).toBe(true);
    expect([...urls].some((url) => url.startsWith(site + "/kits/"))).toBe(false);
    const xml = kitsSitemapXml(
      [{ slug: "plant-thirst-light", published_at: null }],
      [{ slug: "plant-thirst-light", published_at: "2026-12-01T00:00:00.000Z" }, { slug: "desk-orb", published_at: "2026-12-02T10:00:00.000Z" }],
    );
    expect(xml.match(/<url>/g)).toHaveLength(3);
    expect(xml).toContain("<loc>https://www.hackshop.dev/ja/kits/plant-thirst-light</loc>");
    expect(xml).not.toContain("/ja/kits/desk-orb");
    expect(xml).toContain("<loc>https://www.hackshop.dev/kits/plant-thirst-light</loc><changefreq>");
    expect(xml).toContain("<loc>https://www.hackshop.dev/kits/desk-orb</loc><lastmod>2026-12-02</lastmod>");
  });
});

describe("noindex", () => {
  it("keeps personal tools and ideas private while making both localized workshops discoverable", () => {
    for (const layout of [enInventory, enIdeas, enProjects, jaInventory, jaIdeas, jaProjects]) {
      expect(layout.metadata).toEqual(NOINDEX);
    }
    expect(NOINDEX.robots).toEqual({ index: false, follow: true });
    for (const [canonical, { metadata }] of [["/studio", enStudio], ["/ja/studio", jaStudio]] as const) {
      expect(metadata.robots).toBeUndefined();
      expect(metadata.alternates).toEqual({
        canonical, languages: { en: "/studio", ja: "/ja/studio", "x-default": "/studio" },
      });
    }
    const layout = "site/app/ja/studio/layout.tsx";
    if (existsSync(layout)) expect(readFileSync(layout, "utf8")).not.toMatch(/noindex|index:\s*false/i);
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
  it("only routes untranslated kit files and authoring to the original edition", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects.filter(r => ["/ja/kits", "/ja/kits/:path*"].includes(r.source))).toHaveLength(0);
    for (const file of ["format.md", ":slug/kit.md"]) {
      expect(redirects).toContainEqual({ source: "/ja/kits/" + file, destination: "/kits/" + file, permanent: true });
    }
    expect(read("site/app/ja/kits/new/page.tsx")).toContain("permanentRedirect(");
    const { languagePaths } = await import("@/lib/japanese/paths");
    expect(languagePaths("/kits/plant-thirst-light")?.ja).toBe("/ja/kits/plant-thirst-light");
    expect(languagePaths("/kits/new")).toBeNull();
    expect(languagePaths("/kits/desk-orb")).toBeNull();
    expect(languagePaths("/kits/plant-thirst-light/kit.md")).toBeNull();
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
