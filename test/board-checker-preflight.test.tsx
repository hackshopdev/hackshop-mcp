import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { BoardResult } from "@/app/(en)/tools/does-my-board-run-muse/BoardChecker";
import { resolvedLinks, sdkListBoards } from "@/app/(en)/tools/does-my-board-run-muse/UtilitiesInputs";
import { BOARDS, boardById, sdkBoardRows, type BoardEntry } from "@/lib/tools/board-lookup";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { hardwareWarnings } from "@/lib/japanese/HardwareWarnings";
import { JAPANESE_SETUP_GUIDES } from "@/lib/start-here";
import { previewClick } from "@/lib/ui/nav-analytics";
import platforms from "@/platforms.json";

const links = resolvedLinks();
const sdk = sdkListBoards();
const boards = [...BOARDS, ...sdk];
const render = (entry: BoardEntry, locale: "ja" | "en", related = links[entry.id] ?? []) =>
  renderToStaticMarkup(createElement(BoardResult, { entry, locale, links: related, headingRef: { current: null } }));
const beforeCopy = (html: string) => html.split("<pre>")[0];
const visible = (html: string) => html.replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'")
  .replaceAll("&quot;", '"').replaceAll("&gt;", ">").replaceAll("&amp;", "&");

describe.each(["ja", "en"] as const)("Board checker setup · %s", locale => {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";

  it("gives every matched plan before the first command and tags only its public preview", () => {
    for (const board of boards) {
      const html = render(board, locale);
      const plans = (links[board.id] ?? []).flatMap(link => link.buildPage ? [prefix + link.buildPage] : []);
      const annotated = Array.from(beforeCopy(html).matchAll(/<a\b[^>]*data-plan-preview="board_checker"[^>]*>/g),
        ([tag]) => tag.match(/href="([^"]+)"/)?.[1]);
      expect(annotated, board.name).toEqual(plans);
      for (const href of plans) expect(previewClick(href, "board_checker")).toEqual({
        device_id: href.split("/").pop(), locale, cta_surface: "board_checker",
      });
      expect(html.match(/data-plan-preview=/g)?.length ?? 0).toBe(plans.length);
      if (board.status === "not-listed") expect(html).not.toMatch(/<pre>|href="\/(ja\/)?(build|muse|resources)\//);
    }
  });

  it("keeps the setup guide tied to the exact model, including the 1.75C suffix and Pi exceptions", () => {
    for (const entry of boards) {
      const html = render(entry, locale);
      const expected = entry.id.startsWith("raspberry-pi-")
        ? prefix + "/resources/muse-on-a-raspberry-pi#setup"
        : ja ? entry.deviceIds.map(id => JAPANESE_SETUP_GUIDES[id]).find(Boolean) : undefined;
      const found = Array.from(html.matchAll(/href="(\/(?:ja\/)?resources\/[^"]+)"/g), m => m[1]);
      expect(found, entry.name).toEqual(expected ? [expected] : []);
      if (expected) expect(beforeCopy(html)).toContain(expected);
    }
  });

  it("shows prerequisites, plan warnings, board notes and the port before copying, backup before build", () => {
    for (const entry of boards.filter(board => board.build && board.family !== "linux")) {
      const html = render(entry, locale);
      const before = beforeCopy(html);
      const text = visible(before);
      expect(before).not.toContain("<details");
      expect(text, entry.name).toContain(ja ? "バックアップ" : "back up");
      expect(text, entry.name).toContain(ja ? "復旧" : "recover");
      for (const note of [entry.buildNote, ...entry.flashNotes]) {
        if (note) expect(text, entry.name).toContain(note);
      }
      if (entry.port) expect(before).toContain(prefix + "/tools/esp32-port-finder?board=" + entry.id);
      for (const link of links[entry.id] ?? []) {
        for (const warning of buildPlanForDevice(link.deviceId)?.warnings ?? []) {
          expect(text, entry.name).toContain(ja ? hardwareWarnings[warning] ?? warning : warning);
        }
      }
      if (entry.backup) {
        expect(visible(html)).toContain(entry.backup);
        expect(visible(html).indexOf(entry.backup)).toBeLessThan(visible(html).indexOf(entry.build!));
        if (entry.backup.includes("PORT")) expect(text).toContain("PORT");
      }
      expect(visible(html)).toContain(entry.build!);
      if (entry.family === "esp32") {
        expect(text).toContain("esp32");
        expect(text).toContain(ja ? "SDK トークン" : "SDK token");
        expect(text).toContain("~/.config/muse-gadgets/sdkconfig.sdk_token");
        if (entry.chip === "ESP32-S31") {
          expect(text).toContain("Vibe Mode");
          expect(text).toContain("ESP-IDF master");
          expect(text).not.toContain("ESP-IDF 6.0.3");
        } else expect(text).toContain("ESP-IDF 6.0.3");
      } else expect(text).not.toContain("ESP-IDF");
    }
  });

  it("avoids another model’s plan on an unsupported or ambiguous input", () => {
    for (const id of ["other-esp32-chips", "raspberry-pi-zero-w", "waveshare-amoled-1-75"]) {
      const html = render(boardById(id)!, locale, links["waveshare-amoled-1-75c"]);
      expect(html).not.toMatch(/\/build\/|muse-charm-jisaku|data-plan-preview/);
    }
  });

  it("distinguishes first-time C5 token setup from its short rebuild command", () => {
    const html = render(boardById("esp32-c5-devkitc-1")!, locale);
    const before = beforeCopy(html);
    expect(before).toContain("macOS");
    expect(before).toContain("Linux");
    expect(before).toContain("SDKCONFIG_DEFAULTS");
    expect(before).toContain("/esp32/README.md#2-build");
    expect(before).toContain(ja ? "再ビルド" : "Rebuild");
    expect(html).not.toContain("mgst_");
  });
});

it("labels the English technical notes in Japanese and retains SDK-only caveats ahead of copy controls", () => {
  const rows = sdkBoardRows(platforms);
  for (const board of sdk) {
    const caveat = rows.find(row => row.name === board.name)?.caveat;
    if (!caveat) continue;
    const before = beforeCopy(render(board, "ja"));
    expect(visible(before), board.name).toContain(caveat);
    expect(before).toContain('lang="en"');
    expect(before).toContain("英語");
  }
  const watcher = beforeCopy(render(boardById("sensecap-watcher")!, "ja"));
  expect(watcher).toMatch(/末尾が 3 の CH342.*中断しない/);
  expect(watcher).toContain("nvsfactory");
  expect(watcher).toContain('lang="en"');
  expect(beforeCopy(render(boardById("beken-bk7258-ai-toy")!, "ja"))).toMatch(/SD NAND.*初期化/);
});
