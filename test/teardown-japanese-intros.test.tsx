import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { recordDescription, recordTitle } from "@/app/ja/reverse-engineering/ContentEvidence";
import { generateMetadata } from "@/app/ja/reverse-engineering/[slug]/page";
import { EvidenceCard } from "@/components/reverse-engineering/EvidenceCard";
import { searchEntries } from "@/lib/search/entries";
import { prepare, search } from "@/lib/search/match";

const all = allReverseEngineeringExamples();
const pages = searchEntries("ja");
const index = prepare(pages);

describe("What can I do with this device in Japanese?", () => {
  it("gives every story a distinct introduction in search, the expanded card, and page metadata", async () => {
    expect(new Set(all.map(recordDescription)).size).toBe(all.length);
    for (const example of all) {
      const slug = example.id;
      const summary = recordDescription(example);
      expect(summary, slug).not.toBe(recordTitle(example));
      expect(summary, slug).not.toMatch(/対象と裏付け|資料の区分は/);
      expect(summary, slug).toMatch(/[ぁ-ん]/);
      const card = renderToStaticMarkup(createElement(EvidenceCard, { example, locale: "ja" })).replaceAll("&amp;", "&");
      expect(card.includes(summary), slug + " in card").toBe(true);
      expect(card.includes('href="/ja/reverse-engineering/' + slug + '"')).toBe(true);
      const row = pages.find(e => e.href === "/ja/reverse-engineering/" + slug)!;
      expect(row.text, slug).toBe(summary);
      expect(row.words, slug).toContain(example.device_name);
      const meta = await generateMetadata({ params: Promise.resolve({ slug }) });
      expect(meta.description, slug).toBe(summary);
      expect(meta.openGraph.description, slug).toBe(summary);
    }
  });

  it.each([
    ["Skylight 予定", "skylight-calendar-15-local-dashboard"],
    ["PF1007L 基板", "aimor-pf1007l-photo-frame"],
    ["AirPods 電池残量", "airpods-pro-2-librepods"],
    ["Roomba 掃除", "roomba-692-local-mqtt"],
    ["Hue 電球", "hue-bulbs-zigbee2mqtt-direct-control"],
    ["TC001 ドット時計", "ulanzi-tc001-awtrix-ng-designs"],
    ["StopWatch ネジ", "m5stack-stopwatch-bench-counter"],
  ])("finds a real project from %s", (query, slug) => {
    const results = search(index, query);
    expect(results.exact).toBe(true);
    expect(results.entries.slice(0, 5).map(e => e.href)).toContain("/ja/reverse-engineering/" + slug);
  });
  it("keeps plans, demos and saved examples distinct from validated hardware", () => {
    for (const [slug, marker] of [
      ["alexa-jukebox-personal-music-radio", "設計案"],
      ["blue-star-ac-mcp-demo", "非公開"],
      ["wii-nunchuk-i2c-capture", "保存済み"],
      ["aimor-pf1007l-photo-frame", "検証していません"],
      ["echo-dot-3rd-gen-localdot-board", "作者のデモ"],
    ]) {
      expect(recordDescription(all.find(e => e.id === slug)!)).toContain(marker);
    }
  });
});
