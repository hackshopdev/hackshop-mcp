import { readFileSync } from "node:fs";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { agendaRows, dayHeading, fitsAgenda, AGENDA_LIMIT } from "@/lib/use-cases/agenda";
import { Agenda } from "@/components/use-cases/Agenda";

describe("A personal agenda for a shared space", () => {
  it("always hides the original input in print, even when the browser drops :has() selectors", () => {
    const printCSS = readFileSync("site/components/use-cases/agenda.module.css", "utf8")
      .split("@media print")[1].replace(/\/\*[\s\S]*?\*\//g, "");
    expect(printCSS).toMatch(/(?:^|[{}])\s*\.demo \.tools\s*\{\s*display:\s*none !important;/);
  });
  it("recognizes Japanese time entry and preserves the actual labels", () => {
    expect(agendaRows("  ９：０５　東京駅（Ａ） \r\n１４:３０  受け取る\n\n 7:59  Stop\n23:59", false, "ja")).toEqual([
      { time: "9:05", label: "東京駅（Ａ）" },
      { time: "14:30", label: "受け取る" },
      { time: "7:59", label: "Stop" },
      { time: "23:59", label: "" },
    ]);
  });
  it("leaves free-form entries and non-clock values as written", () => {
    for (const text of ["24:00 翌朝", "29:00 night", "8:60 A", "10:15xyz", "02:01:02", "all day"]) {
      expect(agendaRows(text, false, "en")).toEqual([{ time: "", label: text }]);
    }
  });
  it.each(["ja", "en"] as const)("masks even untimed and malformed entries in %s", locale => {
    const hidden = locale === "ja" ? "予定あり" : "Busy";
    expect(agendaRows("11:45 Private\n 取りに行く\n9:72 Material\n　\n０９：００", true, locale)).toEqual([
      { time: "11:45", label: hidden },
      { time: "", label: hidden },
      { time: "", label: hidden },
      { time: "09:00", label: hidden },
    ]);
    expect(agendaRows("\n \t", true, locale)).toHaveLength(0);
    const html = renderToStaticMarkup(createElement(Agenda, {locale}));
    expect(html).toMatch(/<input[^>]*id="agenda-day"[^>]*data-private/);
    expect(html).toContain('data-agenda-hide');
    expect(html).toContain('id="agenda-privacy"');
    expect(html).toContain('data-agenda-sheet="sheet"');
  });
  it("prints a chosen day without shifting across time zones or normalizing impossible dates", () => {
    expect(dayHeading("2027-01-01", "ja")).toContain("1月1日");
    expect(dayHeading("2027-01-01", "en")).toContain("Jan 1, 2027");
    expect(dayHeading("2028-02-29", "ja")).toContain("2月29日");
    expect(dayHeading("2027-02-29", "ja")).toBe("今日の予定");
    expect(dayHeading("", "en")).toBe("Today’s plan");
    expect(dayHeading("2027-01-01T00:00", "en")).toBe("Today’s plan");
  });
  it("checks paste size after replacing the selection and normalizing newlines", () => {
    expect(fitsAgenda(AGENDA_LIMIT, 3, "A\r\nB")).toBe(true);
    expect(fitsAgenda(AGENDA_LIMIT, 2, "A\r\nB")).toBe(false);
    expect(fitsAgenda(0, 0, "X".repeat(AGENDA_LIMIT + 1))).toBe(false);
    expect(fitsAgenda(0, 0, "字".repeat(AGENDA_LIMIT))).toBe(true);
  });
});
