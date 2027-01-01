import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { fieldGuides, fieldMarkdown, fieldResponse, signDevice } from "@/lib/field-guides";
import { signPath, roomSignHTML } from "@/lib/room-sign";
import { RoomSign, roomSignAction } from "@/components/editorial/RoomSign";
import { ResourceStarts } from "@/components/editorial/ResourceStarts";
import { FieldContents } from "@/components/editorial/FieldContents";
import translations from "@/lib/japanese/editorial-bodies.json";
import { guideMarkdown } from "@/lib/use-cases/guides";

const host = "https://www.hackshop.dev";
const phone = "twenty-useful-second-lives-for-an-old-android-phone";
const pi = "raspberry-pi-5-beginner-project-a-local-first-home-dashboard";

describe("Portable room sign", () => {
  it.each(["ja", "en"] as const)("puts reachable projects next to the guide index in %s", locale => {
    const pre = locale === "ja" ? "/ja" : "";
    const html = renderToStaticMarkup(createElement(ResourceStarts, { locale }));
    for (const slug of [phone, pi]) expect(html).toContain('href="' + pre + '/resources/' + slug + '#room-sign"');
    expect(html).toContain('href="' + pre + '/muse"');
  });
  it.each(["ja", "en"] as const)("offers the same offline file that runs inside the sandbox in %s", locale => {
    const html = roomSignHTML(locale);
    expect(html).toContain('<html lang="' + locale + '">');
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/https?:|localStorage|sessionStorage|fetch\s*\(|sendBeacon|navigator\.|XMLHttpRequest|<iframe|<form|<input|<script\s+src/i);
    for (const seconds of [10, 300, 1500, 2700]) expect(html).toContain('data-seconds="' + seconds + '"');
    expect(html).toContain(locale === "ja" ? "空いています" : "Available");
    for (const device of ["phone", "pi"] as const) {
      const block = renderToStaticMarkup(createElement(RoomSign, { locale, device }));
      expect(block.split(signPath(locale))).toHaveLength(4);
      expect(block).toContain('sandbox="allow-scripts"');
      expect(block).toContain('href="#' + (device === "phone" ? "screen" : "parts") + '"');
      expect(block).not.toMatch(/srcDoc|[?&]utm_/i);
    }
  });

  it("accepts only known actions from the specific opaque frame and ignores other payload fields", () => {
    const child = {} as Window;
    const data = { type: "hackshop-room-sign", action: "start", seconds: 10, text: "never report" };
    const msg = { origin: "null", source: child, data } as MessageEvent;
    for (const action of ["start", "stop", "elapsed"]) {
      const event = { ...msg, data: { ...data, action } } as MessageEvent;
      expect(roomSignAction(event, child)).toEqual({ action, seconds: 10 });
    }
    expect(roomSignAction(msg, {} as Window)).toBeNull();
    expect(roomSignAction(msg, null)).toBeNull();
    expect(roomSignAction({ ...msg, origin: host } as MessageEvent, child)).toBeNull();
    for (const invalid of [{ seconds: 15 }, { seconds: "10" }, { type: "other" }, { action: "paid" }]) {
      expect(roomSignAction({ ...msg, data: { ...data, ...invalid } } as MessageEvent, child)).toBeNull();
    }
  });
});

describe("Hardware articles in both languages", () => {
  it.each(["en", "ja"] as const)("offers 20 distinct Android projects in %s", locale => {
    const md = fieldMarkdown(phone, locale)!;
    const items = [...md.matchAll(/^(\d+)\. \*\*(.+?)\*\* (.+)$/gm)];
    expect(items.map(m => Number(m[1]))).toEqual(Array.from({ length: 20 }, (_, i) => i+1));
    expect(new Set(items.map(m => m[2])).size).toBe(20);
    for (const item of items) expect(item[3].length).toBeGreaterThan(24);
    const root = host + (locale === "ja" ? "/ja" : "");
    expect(guideMarkdown("calendar-displays", locale)).toContain(root + "/resources/" + phone + "#screen");
    expect(md).toContain(root + "/use-cases/calendar-displays#sample");
    expect(md).toContain(root + "/resources/" + pi + ")");
    expect(fieldMarkdown(pi, locale)).toContain(root + "/resources/" + phone + ")");
    expect(fieldMarkdown(pi, locale)).toContain(root + "/devices/raspberry-pi-5");
    for (const id of [phone, pi]) {
      const page = fieldMarkdown(id, locale)!;
      expect(page).toContain(root + "/resources/" + id + "#room-sign");
      expect(page).toContain(host + signPath(locale));
      expect(page).toContain(locale === "ja" ? "10秒テスト" : "ten-second test");
    }
  });

  it("never serves unrelated guides at guessed addresses", () => {
    expect(fieldResponse("__proto__", "ja").status).toBe(404);
    expect(fieldResponse("muse-on-a-raspberry-pi", "en").status).toBe(404);
    expect(fieldGuides).toHaveLength(10);
    const paragraphs = new Set<string>();
    for (const post of fieldGuides) {
      for (const match of post.bodyHtml.matchAll(/<p>(.*?)<\/p>/g)) {
        expect(paragraphs.has(match[1]), post.slug).toBe(false);
        paragraphs.add(match[1]);
      }
    }
    expect(fieldGuides.map(g => g.slug)).toEqual(expect.arrayContaining([pi,phone]));
  });
  for (const post of fieldGuides) {
    it.each(["en", "ja"] as const)(post.slug + " has the same sections, FAQs, sources and language in %s", async locale => {
      const ja = translations[post.slug as keyof typeof translations];
      const content = locale === "ja" ? ja : post;
      expect(content.bodyHtml).not.toMatch(/utm_source|evidence ledger|根拠を一覧にまとめる/i);
      const contents = renderToStaticMarkup(createElement(FieldContents, { locale, guide: post.number, bodyHtml: content.bodyHtml }));
      const ids = [...content.bodyHtml.matchAll(/<h2 id="([^"]+)"/g)].map(m => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeGreaterThanOrEqual(4);
      for (const id of ids) expect(contents).toContain('href="#' + id + '"');
      const response = fieldResponse(post.slug, locale);
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toContain("text/markdown");
      expect(response.headers.get("Content-Language")).toBe(locale);
      expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
      const md = await response.text();
      expect(md).not.toMatch(/<\/?[a-z]|\]\(\/|\]\(#|utm_source/);
      for (const faq of content.faq ?? []) expect(md).toContain(faq.q);
      for (const source of post.sources) expect(md).toContain(source.url);
      for (const link of md.matchAll(/\]\((https:\/\/www\.hackshop\.dev[^)]+)\)/g)) {
        const url = new URL(link[1]);
        if (url.pathname.startsWith("/room-sign/")) continue;
        expect(url.pathname.startsWith("/ja/"), link[1]).toBe(locale === "ja");
        if (url.pathname.endsWith("/resources/" + post.slug) && url.hash) {
          expect([...ids, ...(signDevice(post.number) ? ["room-sign"] : [])]).toContain(url.hash.slice(1));
        }
      }
    });
  }
});
