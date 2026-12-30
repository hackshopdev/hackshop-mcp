import { readFileSync } from "node:fs";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { SOURCES, stampAdded } from "../scripts/stamp-added.mjs";
import { WhatsNew } from "../site/components/whats-new/WhatsNew";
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
  it("splits the last seven days from earlier calendar weeks and stops after eight weeks", () => {
    const items = ["2026-12-30", "2026-12-23", "2026-12-22", "2026-12-21", "2026-12-20", "2026-10-01"].map((d) => item(d));
    const { thisWeek, earlier } = groupByWeek(items, new Date("2026-12-30T23:00:00Z"));
    expect(thisWeek.map((i) => i.added)).toEqual(["2026-12-30", "2026-12-23"]);
    expect(earlier.map((week) => [week.start, week.items.length])).toEqual([["2026-12-21", 2], ["2026-12-14", 1]]);
    expect(weekLabel("2026-12-14", "en")).toBe("December 14 to 20");
    expect(weekLabel("2026-12-28", "en")).toBe("December 28 to January 3");
    expect(weekLabel("2026-12-14", "ja")).toBe("12月14日～20日");
  });

  it("lists the same entries in both languages, newest first, with Japanese pages for the Japanese edition", () => {
    const en = newItems("en");
    const ja = newItems("ja");
    expect(ja.map((i) => i.kind + i.id)).toEqual(en.map((i) => i.kind + i.id));
    expect(new Set(en.map((i) => i.kind + i.id)).size).toBe(en.length);
    en.forEach((entry, i) => {
      if (i) expect(entry.added <= en[i - 1].added).toBe(true);
      expect(entry.title && entry.text, entry.id).toBeTruthy();
      expect(entry.href, entry.id).toMatch(/^\/(?!ja)/);
      expect(ja[i].href, entry.id).toBe(entry.href.startsWith("/workbench") ? entry.href : "/ja" + entry.href);
    });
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
