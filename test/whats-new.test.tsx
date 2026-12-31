import { existsSync, readFileSync } from "node:fs";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { SOURCES, stampAdded } from "../scripts/stamp-added.mjs";
import { NewArrivals, WhatsNew } from "../site/components/whats-new/WhatsNew";
import { arrivalTarget } from "../site/components/whats-new/ArrivalTracking";
import { SETUP_BUILDS, buildLevel } from "../site/lib/community/builds";
import { SETUPS_JA } from "../site/lib/community/setups-ja";
import { allBuildDeviceIds } from "../site/lib/build-plan-data";
import { japaneseOriginals } from "../site/lib/japanese/originals";
import { groupByWeek, newItems, weekLabel, type NewItem } from "../site/lib/whats-new";
import { newRss } from "../site/lib/whats-new/rss";

type Entry = { id: string; last_verified?: string };
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const dates: Record<string, Record<string, string>> = read("site/lib/whats-new/added.json");
const item = (added: string, id = added): NewItem => ({ kind: "device", id, added, title: id, href: "/devices/" + id, text: "" });

describe("added dates", () => {
  it("dates every library entry (run `npm run sync-data` in site/ after adding one)", () => {
    for (const [kind, file] of Object.entries(SOURCES) as [string, string][]) {
      const entries: Entry[] = read(file);
      // Teardowns merged by the discovery publisher fall back to last_verified.
      const missing = entries.filter((entry) => !dates[kind][entry.id] && !(kind === "hack" && entry.last_verified));
      expect(missing.map((entry) => entry.id), file).toEqual([]);
      for (const date of Object.values(dates[kind])) expect(date).toMatch(/^20\d\d-\d\d-\d\d$/);
    }
  });

  it("stamps new entries, keeps old dates and drops removed entries", () => {
    const none = { device: [], hack: [], community: [], guide: [], firmware: [] };
    const next = stampAdded(
      { ...none, device: [{ id: "b", last_verified: "2026-12-01" }, { id: "a" }], hack: [{ id: "h", last_verified: "2027-01-02" }] },
      { device: { a: "2026-05-04", gone: "2026-05-04" } }, "2027-01-05");
    expect(next.device).toEqual({ a: "2026-05-04", b: "2027-01-05" });
    expect(next.hack).toEqual({ h: "2027-01-02" });
  });
});

describe("the feed", () => {
  it("measures public item IDs and rejects page text, queries and private paths", () => {
    expect(arrivalTarget("device:esp32-c5")).toEqual({ arrival_kind: "device", arrival_id: "esp32-c5" });
    expect(arrivalTarget("browse:all")).toEqual({ arrival_kind: "browse", arrival_id: "all" });
    for (const value of [null, "device:/projects/private", "community:write something", "device:id?token=abc", "guide:x@y.com"]) {
      expect(arrivalTarget(value)).toBeNull();
    }
  });

  it("splits the last seven days from earlier calendar weeks and stops after eight weeks", () => {
    const items = ["2026-12-31", "2026-12-30", "2026-12-24", "2026-12-23", "2026-12-22", "2026-12-21",
      "2026-12-20", "2026-11-05", "2026-11-04"].map((d) => item(d));
    const { thisWeek, earlier } = groupByWeek(items, new Date("2026-12-30T23:00:00Z"));
    expect(thisWeek.map((i) => i.added)).toEqual(["2026-12-30", "2026-12-24"]);
    expect(earlier.map((week) => [week.start, week.end, week.items.length])).toEqual([
      ["2026-12-21", "2026-12-23", 3], ["2026-12-14", "2026-12-20", 1], ["2026-11-05", "2026-11-08", 1],
    ]);
    expect(weekLabel("2026-12-21", "ja", "2026-12-21")).toBe("12月21日");
    expect(weekLabel("2026-12-14", "en")).toBe("December 14 to 20");
    expect(weekLabel("2026-12-28", "en")).toBe("December 28 to January 3");
    expect(weekLabel("2026-12-14", "ja")).toBe("12月14日～20日");
  });

  it("lists shared entries in both languages, newest first, with Japanese pages for the Japanese edition", () => {
    const en = newItems("en");
    const originals = new Set(japaneseOriginals.map((post) => "/ja/resources/" + post.slug));
    const ja = newItems("ja").filter((i) => !originals.has(i.href));
    expect(ja.map((i) => i.kind + i.id)).toEqual(en.map((i) => i.kind + i.id));
    expect(new Set(en.map((i) => i.kind + i.id)).size).toBe(en.length);
    en.forEach((entry, i) => {
      if (i) expect(entry.added <= en[i - 1].added).toBe(true);
      expect(entry.title && entry.text, entry.id).toBeTruthy();
      expect(entry.href, entry.id).toMatch(/^\/(?!ja)/);
      expect(ja[i].href, entry.id).toBe(entry.href.startsWith("/workbench") ? entry.href : "/ja" + entry.href);
    });
  });

  it("includes Japanese originals on publication, never on an edit date or in English", () => {
    const now = new Date("2026-12-31T00:00Z");
    const en = newItems("en", now);
    const ja = newItems("ja", now);
    for (const post of japaneseOriginals.filter((post) => post.publishedAt <= "2026-12-31")) {
      const found = ja.find((i) => i.href === "/ja/resources/" + post.slug);
      expect(found).toMatchObject({ title: post.title, text: post.summary, added: post.publishedAt });
      expect(en.some((i) => i.href === "/resources/" + post.slug)).toBe(false);
    }
    expect(ja.find((i) => i.id === "sticks3-muse")?.picture?.src).toBe("/renders/m5stack-sticks3/poster.webp");
    expect(newRss("ja", now)).toContain("/ja/resources/sticks3-muse</link>");
    expect(newRss("ja", new Date("2026-12-29T23:59Z"))).not.toContain("/ja/resources/sticks3-muse");
  });

  it("offers a localized outcome and real setup steps for each full project", () => {
    for (const locale of ["en", "ja"] as const) {
      const feed = newItems(locale);
      for (const build of SETUP_BUILDS) {
        const setup = feed.find((i) => i.id === build.id);
        expect(setup, build.id).toMatchObject({
          href: (locale === "ja" ? "/ja" : "") + "/community/builds/" + build.id,
          level: buildLevel(build, locale),
          text: locale === "ja" ? SETUPS_JA[build.id].result : build.setup.result,
        });
      }
    }
  });

  it("serves every local poster and responsive image variant linked by both editions", () => {
    const files = new Set<string>();
    for (const entry of [...newItems("en"), ...newItems("ja")]) {
      if (!entry.picture) continue;
      files.add(entry.picture.src);
      for (const variant of entry.picture.srcSet?.split(",") ?? []) files.add(variant.trim().split(" ")[0]);
    }
    expect(files.size).toBeGreaterThan(0);
    expect([...files].filter((src) => !existsSync("site/public" + src))).toEqual([]);
  });

  it("links the picture and title together and keeps discovery links in the selected language", () => {
    for (const locale of ["en", "ja"] as const) {
      const prefix = locale === "ja" ? "/ja" : "";
      const now = new Date("2026-12-31T00:00Z");
      const page = renderToStaticMarkup(createElement(WhatsNew, { locale, now }));
      const home = renderToStaticMarkup(createElement(NewArrivals, { locale }));
      for (const path of ["/gallery", "/gadgets", "/uses", "/new/feed.xml", "/devices#suggest"]) {
        expect(page).toContain(`href="${prefix}${path}"`);
      }
      expect(home).toContain(`href="${prefix}/new"`);
      expect(page).toContain(`href="${prefix}/build/waveshare-esp32-c5-touch-lcd-3-5"`);
      const planIds = new Set(allBuildDeviceIds());
      for (const [, id] of page.matchAll(/href="(?:\/ja)?\/build\/([^"]+)"/g)) expect(planIds.has(id)).toBe(true);
      expect(page).toContain('data-plan-preview="new"');
      expect(page).toContain('data-arrival="community:esp-claw-chat-programmed-board"');
      expect(home).toContain('data-arrival="browse:all"');
      const schema = JSON.parse(page.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1] ?? "{}");
      const current = groupByWeek(newItems(locale, now), now).thisWeek;
      expect(schema["@type"]).toBe("ItemList");
      expect(schema.itemListElement.map((entry: { url: string }) => entry.url))
        .toEqual(current.map((item) => "https://www.hackshop.dev" + item.href));
      expect(page).toContain(locale === "ja" ? "製作手順を見る" : "See setup steps");
      expect(page).toContain(locale === "ja" ? "3Dレンダリング" : "3D render");
      for (const html of [page, home]) {
        const links = html.match(/<a [^>]+>[\s\S]*?<\/a>/g) ?? [];
        expect(links.some((link) => link.includes("<img ") && link.includes("<h3"))).toBe(true);
      }
    }
  });

  it("still offers the last dated cards when all eight weeks were quiet", () => {
    const now = new Date(Date.parse(newItems("en")[0].added) + 65 * 86_400_000);
    const html = renderToStaticMarkup(createElement(WhatsNew, { locale: "en", now }));
    expect(html).toContain("Nothing was added");
    expect(html).toContain("Most recent additions");
    expect(html).toContain(newItems("en")[0].href);
  });

  it("says so when a week was quiet, and still shows earlier additions", () => {
    const newest = Date.parse(newItems("en")[0].added);
    const quiet = new Date(newest + 9 * 86_400_000);
    expect(renderToStaticMarkup(createElement(WhatsNew, { locale: "en", now: quiet }))).toContain("Nothing was added in the last 7 days");
    const ja = renderToStaticMarkup(createElement(WhatsNew, { locale: "ja", now: quiet }));
    expect(ja).toContain("この7日間に追加したものはありません");
    expect(ja).toContain("<article");
    expect(renderToStaticMarkup(createElement(WhatsNew, { locale: "en", now: new Date(newest) }))).not.toContain("Nothing was added");
  });

  it("publishes escaped RSS with stable ids", () => {
    for (const locale of ["en", "ja"] as const) {
      const xml = newRss(locale);
      expect(xml.match(/<item>/g)).toHaveLength(50);
      expect(new Set(xml.match(/<guid[^>]*>[^<]+/g)).size).toBe(50);
      expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
      expect(xml).toContain(`<link>https://www.hackshop.dev${locale === "ja" ? "/ja" : ""}/new</link>`);
    }
  });
});
