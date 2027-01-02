import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import * as article from "../site/app/ja/resources/[slug]/page";
import { getJapaneseOriginal } from "@/lib/japanese/originals";
import { BatteryEvidence, intervalChange } from "@/components/lessons/BenchEvidence";

vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

const slug = "muse-battery-shouhi";
const props = { params: Promise.resolve({ slug }) };
const entry = getJapaneseOriginal(slug)!;

describe("Japanese Muse power checks", () => {
  it("answers the phone question before discussing Charm, DIY and maker trials", async () => {
    const markup = renderToStaticMarkup(await article.default(props));
    const markers = ['id="phone"', 'id="charm"', 'id="diy"', 'id="battery-observations"', 'id="battery-readings"'];
    const offsets = markers.map(marker => {
      expect(markup.split(marker), marker).toHaveLength(2);
      return markup.indexOf(marker);
    });
    expect(offsets).toEqual([...offsets].sort((a,b) => a-b));
    expect(markup).toContain('href="#phone"');
    expect(markup).toContain('href="/ja/resources/muse-battery-shouhi#battery-readings"');
    expect(markup).toContain('href="/ja/uses/ai-charm"');
    expect(markup).toContain('href="/ja/resources/muse-charm-jisaku"');
    expect(markup).toContain('スマホとMuse Charmの設定手順');
    const metadata = await article.generateMetadata(props);
    expect(metadata.title).toContain("スマホ");
    expect(metadata.description).toContain("Muse");
  });

  it("uses the current support paths and identifies every source", () => {
    const body = entry.bodyHtml;
    for (const href of [
      "https://support.apple.com/ja-jp/120745",
      "https://support.google.com/pixelphone/answer/6090599?hl=ja",
      "https://www.meta.com/ja-jp/help/muse-charm/1452849569606414/",
      "https://www.meta.com/jp/muse-charm/",
    ]) {
      expect(body).toContain('href="' + href + '"');
      expect(entry.sources.some(item => item.url === href), href).toBe(true);
    }
    expect(body).toContain("すべてのバッテリー使用状況を表示");
    expect(body).toContain("アプリ別に表示");
    expect(body).toContain("Museアプリで「設定」→「デバイス」→「Muse Charm」");
    expect(body).toContain("ポートが濡れている間は充電しません");
    expect(body).toContain("最長24時間");
    expect(body).toContain("米国に限られます");
    expect(JSON.stringify(entry.faq) + body).not.toMatch(/Meta AIアプリ|Meta AI アプリ/);
  });

  it.each(["ja","en"] as const)("offers two private intervals without capturing measurements in %s", locale => {
    const html = renderToStaticMarkup(createElement(BatteryEvidence, { locale }));
    expect(html).toContain('id="battery-readings"');
    expect(html).toContain('data-battery-readings=""');
    expect(html).toContain('data-private=""');
    expect(html).toContain("ph-no-capture ph-mask");
    expect(html).toContain(locale === "ja" ? "2回分" : "two intervals");
    expect(html).not.toContain("data-battery-reference");
    expect(html).not.toContain("data-battery-compare");
    expect(html.match(/data-reading=/g)).toHaveLength(3);
    expect(html.match(/data-battery-example=/g)).toHaveLength(1);
    expect(html).not.toMatch(/<form|<input[^>]*name=/);
  });
});

describe("comparing two recorded intervals", () => {
  const first = { start: "72", end: "70", minutes: "60" };
  const other = (end: string, minutes = "60") => ({ ...first, end, minutes });
  it("compares the hourly rates even when the second test was shorter", () => {
    expect(intervalChange(first, other("７０", "３０"), "ja")).toContain("2.00ポイント多く");
    expect(intervalChange(first, other("69", "180"), "en")).toContain("1.00 percentage point less");
    expect(intervalChange(first, other("68", "120"), "en")).toContain("same hourly");
    expect(intervalChange(first, other("70", "60"), "ja")).toContain("同じ");
    expect(intervalChange(other("70", "600"), other("70", "601"), "en")).toContain("under 0.01");
  });
  it.each([["101", "60"], ["70", "0"], ["72", "30"], ["", "10"], ["73", "90"]])(
    "requires a measured drop in both intervals (%s after %s minutes)", (end, minutes) => {
      expect(intervalChange(first, other(end, minutes), "en")).toBeNull();
      expect(intervalChange(other(end, minutes), first, "ja")).toBeNull();
    },
  );
});
