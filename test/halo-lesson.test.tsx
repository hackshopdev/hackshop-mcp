import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Halo } from "@/components/lessons/Halo";
import { browserMeasure, fitNotice, noticeWidth, reminders } from "@/components/lessons/halo-notice";
import { lessonEvent } from "@/components/lessons/events";

vi.mock("@/components/lessons/events", () => ({ lessonEvent: vi.fn() }));

describe("Halo one-line fitting", () => {
  it.each(["", "  ", "\n\t", "\u200b\u200d", "\u202e\u2066", "\u0000", "\u3099"])("leaves no visible glyph for %j", text => {
    expect(fitNotice(text)).toEqual({ state: "empty", display: "", prefix: "" });
  });
  it("keeps text on one line without disturbing Japanese characters", () => {
    expect(fitNotice("\n   印刷\r\n完了　\t  ").display).toBe("印刷 完了");
    expect(fitNotice("\u202ahello\u202c").display).toBe("hello");
  });
  it("keeps an exact fit and budgets the ellipsis when trimming a wider line", () => {
    const measure = (text: string) => text.length * (noticeWidth / 4);
    expect(fitNotice("HALO", measure).state).toBe("fits");
    expect(fitNotice("HALO!", measure)).toEqual({ state: "overflow", display: "HAL…", prefix: "HAL" });
  });
  it.each(["か\u3099", "👩🏽‍💻", "🇯🇵", "👨‍👩‍👦‍👦", "✳️", "e\u0301"])("keeps %s intact at the last visible position", cluster => {
    const raw = "A" + cluster + "123456789";
    const measure = (line: string) => line.length * noticeWidth / (cluster.length + 2);
    expect(fitNotice(raw, measure).display).toBe("A" + cluster + "…");
  });
  it("respects measured width instead of counting characters", () => {
    const measure = (text: string) => [...text].reduce((sum, char) => sum + (char === "i" ? 5 : 24), 0);
    expect(fitNotice("i".repeat(23), measure).state).toBe("fits");
    expect(fitNotice("W".repeat(23), measure).state).toBe("overflow");
  });
  it("can fall back to deterministic sizing without a DOM", () => {
    expect(fitNotice("印刷完了", browserMeasure())).toEqual(fitNotice("印刷完了"));
  });
});

describe.each(["en", "ja"] as const)("Halo notice in %s", locale => {
  const base = locale === "ja" ? "/ja" : "";
  const html = () => renderToStaticMarkup(createElement(Halo, { locale, initialDevice: "brilliant-labs-halo" }));

  it.each(reminders)("offers a long and a readable short $id example", item => {
    expect(fitNotice(item.long[locale]).state).toBe("overflow");
    expect(fitNotice(item.short[locale]).state).toBe("fits");
    expect(html()).toContain('data-halo-example="' + item.id + '"');
  });

  it("starts with the long print example and explains the next action", () => {
    const markup = html();
    expect(markup).toContain(reminders[0].long[locale]);
    expect(markup).toContain('data-halo-state="overflow"');
    expect(markup).toContain(fitNotice(reminders[0].long[locale]).display);
    expect(markup).toContain(locale === "ja" ? "短くする" : "Shorten");
    expect(markup).toContain(locale === "ja" ? "通知を試す" : "Preview notice");
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain("data-halo-clear");
    expect(markup).toContain("data-halo-reset");
    expect(markup).toContain("data-halo-line");
  });

  it("keeps both surfaces private and omits forms, saved projects and device connections", () => {
    const markup = html();
    expect(markup.match(/ph-no-capture ph-mask/g)?.length).toBeGreaterThanOrEqual(3);
    expect(markup.match(/data-private=/g)?.length).toBeGreaterThanOrEqual(3);
    expect(markup).toMatch(/<input[^>]+autoComplete="off"/i);
    expect(markup).toMatch(/<input[^>]+autoCorrect="off"/i);
    expect(markup).toMatch(/<input[^>]+autoCapitalize="off"/i);
    expect(markup).toMatch(/<input[^>]+spellCheck="false"/i);
    expect(markup).not.toMatch(/<form|<input[^>]+\bname=|\/build\/|StartBuild|\/projects\//);
    expect(lessonEvent).not.toHaveBeenCalled();
  });

  it("opens the actual microdisplay drawing and identifies the manufacturer's software surface", () => {
    const markup = html();
    expect(markup).toContain('href="' + base + '/models/brilliant-labs-halo#drawing=microdisplay"');
    expect(markup).toContain("https://docs.brilliant.xyz/halo/hardware/");
    expect(markup).toContain("https://docs.brilliant.xyz/halo/halo-sdk-lua/");
    expect(markup).toContain("256 × 256");
    expect(markup).toContain(locale === "ja" ? "書体" : "font");
  });
});
