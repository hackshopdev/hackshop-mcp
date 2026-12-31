import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BOARDS, boardById, lookupBoard, searchBoards, sureMatch, type BoardEntry } from "@/lib/tools/board-lookup";
import { BoardChecker, BoardResult } from "@/app/(en)/tools/does-my-board-run-muse/BoardChecker";
import { resolvedLinks, sdkListBoards } from "@/app/(en)/tools/does-my-board-run-muse/UtilitiesInputs";
import CheckerPage from "@/app/(en)/tools/does-my-board-run-muse/page";

const sdk = sdkListBoards();
const boards = [...BOARDS, ...sdk];
const links = resolvedLinks();
const result = (entry: BoardEntry, locale: "ja" | "en") => renderToStaticMarkup(
  createElement(BoardResult, { entry, locale, links: links[entry.id] ?? [], headingRef: { current: null } })
);

describe("Muse board search in Japanese and English", () => {
  it.each([
    ["ラズパイ５", "raspberry-pi-5"],
    ["ﾗｽﾞﾊﾟｲ ５", "raspberry-pi-5"],
    ["ラズベリーパイ　４Ｂ", "raspberry-pi-4"],
    ["ラズパイ４", "raspberry-pi-4"],
    ["ラズパイ ３Ｂ＋", "raspberry-pi-3b-plus"],
    ["Raspberry Pi 3 B+", "raspberry-pi-3b-plus"],
    ["Raspberry Pi 3 Model B+", "raspberry-pi-3b-plus"],
    ["ラズパイ Zero W", "raspberry-pi-zero-w"],
    ["ラズパイ Zero W (original)", "raspberry-pi-zero-w"],
    ["初代ラズパイ Zero W", "raspberry-pi-zero-w"],
    ["ラズパイ ゼロ Ｗ", "raspberry-pi-zero-w"],
    ["Pi Zero W", "raspberry-pi-zero-w"],
    ["Zero W", "raspberry-pi-zero-w"],
    ["ラズパイ Zero ２ Ｗ", "raspberry-pi-zero-2w"],
    ["ＲＰｉ　Ｚｅｒｏ２Ｗ", "raspberry-pi-zero-2w"],
    ["スタックチャン", "m5stack-stackchan"],
    ["ｽﾀｯｸﾁｬﾝ", "m5stack-stackchan"],
    ["Ｍ５Ｓｔａｃｋ ストップウォッチ", "stopwatch"],
    ["ストップウォッチ", "stopwatch"],
    ["Ｗａｖｅｓｈａｒｅ　１．７５Ｃ", "waveshare-amoled-1-75c"],
    ["Waveshare ESP32-S3-Touch-AMOLED-1.75", "waveshare-amoled-1-75"],
  ])("resolves %s to one deliberate board", (query, id) => {
    expect(sureMatch(query, boards)?.id).toBe(id);
    expect(searchBoards(query, boards)[0]?.id).toBe(id);
    expect(lookupBoard(query, boards)?.id).toBe(id);
  });

  it("distinguishes an empty browse query from unknown Japanese input", () => {
    expect(searchBoards("", boards)).toHaveLength(boards.length);
    for (const query of ["未登録の機種", "カレンダー", "。！？", "あいうえお"]) {
      expect(searchBoards(query, boards), query).toEqual([]);
      expect(sureMatch(query, boards), query).toBeNull();
      expect(lookupBoard(query, boards), query).toBeNull();
    }
  });

  it("keeps every full board name resolvable when opening an SDK listing", () => {
    for (const entry of boards) {
      expect(sureMatch(entry.name, boards)?.id, entry.name).toBe(entry.id);
      expect(boardById(entry.id, boards)).toBe(entry);
    }
  });

  it.each([
    "Pi Zero", "ラズパイ ゼロ", "Raspberry Pi Zero 2", "Pi Zero W 2", "Pi 3", "ラズパイ３",
    "Raspberry Pi 3 Model B", "Pi 3 B", "Pi 3A+", "Pi 2", "Pi 4B+", "ラズパイ 5 未対応版",
    "Pi 500", "Pi Pico", "Waveshare LCD 1.75C", "Waveshare ESP32-S3-Touch-LCD-1.75",
    "Waveshare ESP32-S3-Touch-AMOLED-1.75B", "Waveshare 17.5C", "reTerminal E1005",
  ])("never asserts compatibility for a different model (%s)", query => {
    expect(sureMatch(query, boards)).toBeNull();
    expect(lookupBoard(query, boards)).toBeNull();
  });

  it("keeps the typed panel type and suffix intact while suggesting other models", () => {
    expect(searchBoards("Waveshare LCD 1.75C", boards)).toEqual([]);
    expect(searchBoards("Waveshare 17.5C", boards)).toEqual([]);
    const candidates = searchBoards("Waveshare ESP32-S3-Touch-LCD-1.85", boards);
    expect(candidates.map(b => b.name).sort()).toEqual([
      "Waveshare ESP32-S3-Touch-LCD-1.85B", "Waveshare ESP32-S3-Touch-LCD-1.85C",
    ]);
    expect(sureMatch("Waveshare ESP32-S3-Touch-LCD-1.85", boards)).toBeNull();
    expect(sureMatch("ESP32-C3 0.42 OLED", boards)?.name).toContain("0.42");
  });

  it("asks for a precise Pi variant with no other board families suggested", () => {
    expect(searchBoards("ラズパイ Zero", boards).map(b => b.id).sort()).toEqual(["raspberry-pi-zero-2w", "raspberry-pi-zero-w"]);
    expect(searchBoards("Pi 3", boards).map(b => b.id)).toEqual(["raspberry-pi-3b-plus"]);
    expect(searchBoards("Pi 2", boards)).toEqual([]);
    expect(searchBoards("ラズパイ", boards).every(b => b.id.startsWith("raspberry-pi-"))).toBe(true);
  });

  it("shows real Japanese examples in the input hint and lists both Zero models before hydration", () => {
    const html = renderToStaticMarkup(createElement(BoardChecker, { locale: "ja", links, sdkBoards: sdk }));
    expect(html).toContain("ラズパイ");
    expect(html).toContain("スタックチャン");
    expect(html).toContain("Raspberry Pi Zero W");
    expect(html).toContain("Raspberry Pi Zero 2 W");
  });
});

describe("Linux checker follow-through", () => {
  it.each(["ja", "en"] as const)("explains privileges and optional voice features before an interactive installer in %s", locale => {
    const ja = locale === "ja";
    for (const board of boards.filter(b => b.family === "linux")) {
      expect(board.build, board.id).toBe("bash install.sh --run-as USER");
      const html = result(board, locale);
      const before = html.split("bash install.sh")[0];
      expect(before).toContain("USER");
      expect(before).toContain("sudo");
      expect(before).toContain(ja ? "専用" : "dedicated");
      expect(before).toContain(ja ? "削除" : "delete");
      expect(before).toContain(ja ? "非表示" : "hidden");
      expect(before).toContain("voice-call");
      expect(before).toContain("PortAudio");
      expect(before).toContain("musegadget[voice]");
      expect(before).toContain(ja ? "任意" : "Optional");
      expect(html).toContain("bash install.sh --run-as USER");
      expect(html).toContain(ja ? "インストールコマンド" : "Install command");
      expect(html).toContain("https://gadgets.muse.ai/settings/sdk-tokens");
      expect(html).not.toMatch(/--sdk-token|--yes|--no-pair|mgst_|Not part of the Linux SDK|Linux SDK に含まれません/);
      expect(html.includes("/resources/muse-on-a-raspberry-pi#setup")).toBe(board.id.startsWith("raspberry-pi-"));
      if (board.id.startsWith("raspberry-pi-")) {
        const prefix = ja ? "/ja" : "";
        expect(html).toContain('href="' + prefix + '/resources/muse-on-a-raspberry-pi#setup"');
        if (["raspberry-pi-3b-plus", "raspberry-pi-zero-w"].includes(board.id)) {
          expect(links[board.id]).toEqual([]);
          expect(html).not.toMatch(/href="\/(ja\/)?(muse|build)\//);
        } else {
          expect(html).toContain('href="' + prefix + '/build/' + board.deviceIds[0] + '"');
        }
      }
    }
  });

  it("reserves the ARMv6 OS restriction for the original Zero W", () => {
    const original = boardById("raspberry-pi-zero-w")!;
    expect(original?.deviceIds).toEqual([]);
    for (const locale of ["ja", "en"] as const) {
      const html = result(original, locale);
      expect(html).toContain("ARMv6");
      expect(html).toContain(locale === "ja" ? "32ビット" : "32-bit");
      expect(html).toContain("Raspberry Pi OS");
      expect(html).not.toMatch(/raspberry-pi-zero-2w|Ubuntu/);
      expect(result(boardById("raspberry-pi-zero-2w")!, locale)).not.toContain("ARMv6");
    }
  });

  it.each(["en", "ja"] as const)("keeps product links and backup commands on the matched board (%s)", locale => {
    const prefix = locale === "ja" ? "/ja" : "";
    for (const [query, product] of [["スタックチャン", "m5stack-stackchan"], ["ストップウォッチ", "m5stack-stopwatch"]]) {
      const html = result(sureMatch(query, boards)!, locale);
      expect(html).toContain('href="' + prefix + '/build/' + product + '"');
      if (locale === "ja") expect(html).toContain("製作手順と部品表");
      expect(html).not.toContain("bash install.sh");
    }
    const watcher = result(sureMatch("SenseCAP Watcher", boards)!, locale);
    expect(watcher).toContain("watcher-nvsfactory");
    expect(watcher).toContain("0x9000 0x32000");
  });

  it("also clarifies the original Zero W in the English intro and FAQ", () => {
    const html = renderToStaticMarkup(createElement(CheckerPage));
    expect((html.match(/32-bit Raspberry Pi OS/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
