import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BOARDS, lookupBoard, searchBoards, sureMatch } from "@/lib/tools/board-lookup";
import { BoardChecker, BoardResult } from "@/app/(en)/tools/does-my-board-run-muse/BoardChecker";
import { resolvedLinks, sdkListBoards } from "@/app/(en)/tools/does-my-board-run-muse/UtilitiesInputs";

const sdk = sdkListBoards();
const boards = [...BOARDS, ...sdk];
const links = resolvedLinks();
const codes: Record<string, string> = {
  "sticks3": "K150",
  "stickc-plus2": "K016-P2",
  "stopwatch": "C152",
  "cardputer-adv": "K132-ADV",
  "sdk-m5stack-cardputer-v1-1": "K132-V11",
  "m5stack-stackchan": "K151"
};

describe("Confirm the revision on a board or its box", () => {
  it.each([
    ["K150","sticks3"],
    ["Ｍ５Ｓｔａｃｋ Ｋ１５０","sticks3"],
    ["K150 (M5StickS3)","sticks3"],
    ["StickS3 K150","sticks3"],
    ["K016-P2","stickc-plus2"],
    ["Ｍ５ＳｔｉｃｋＣ Ｐｌｕｓ２","stickc-plus2"],
    ["M5StickC+2","stickc-plus2"],
    ["K016-P2 StickC Plus2","stickc-plus2"],
    ["C152","stopwatch"],
    ["ストップウォッチ（Ｃ１５２）","stopwatch"],
    ["StopWatch C152","stopwatch"],
    ["K132-Adv","cardputer-adv"],
    ["カードピューターＡＤＶ","cardputer-adv"],
    ["Cardputer ADV K132-ADV","cardputer-adv"],
    ["K132-V11","sdk-m5stack-cardputer-v1-1"],
    ["カードピューターｖ１．１","sdk-m5stack-cardputer-v1-1"],
    ["Cardputer v1.1","sdk-m5stack-cardputer-v1-1"],
    ["M5Stack K132-V11","sdk-m5stack-cardputer-v1-1"],
    ["K151","m5stack-stackchan"],
    ["スタックチャン（K151）","m5stack-stackchan"],
  ])("accepts %s as %s", (query, id) => {
    expect(searchBoards(query, boards)[0]?.id).toBe(id);
    expect(sureMatch(query, boards)?.id).toBe(id);
    expect(lookupBoard(query, boards)?.id).toBe(id);
  });

  it.each([
    "StickC+",
    "K016-C",
    "Ｋ０１６ーＰ",
    "K016-P",
    "StickC Plus",
    "M5StickC Plus",
    "K132",
    "Cardputer K132",
    "K151-R",
    "K151-R StackChan",
    "C152-X",
    "K150B",
    "K132-V10",
    "K132-ADV-KIT",
    "Cardputer ADV K132-V11",
    "M5StickC Plus2 K150",
    "StickS3 K016-P2",
    "StopWatch C152X",
    "K150 K016-P2",
  ])("does not suggest a different firmware for %s", query => {
    expect(sureMatch(query, boards)).toBeNull();
    expect(lookupBoard(query, boards)).toBeNull();
    expect(searchBoards(query, boards)).toEqual([]);
  });

  it.each(["M5StickC","StickC","M5Stack StickC","cardputer","M5 Cardputer","M5Stack Cardputer","カードピューター"])("requires a choice for %s", query => {
    expect(sureMatch(query, boards)).toBeNull();
    expect(lookupBoard(query, boards)).toBeNull();
    const names = searchBoards(query, boards).map(b => b.id);
    if (/stick/i.test(query)) expect(names).toContain("stickc-plus2");
    else expect(names.sort()).toEqual(["cardputer-adv", "sdk-m5stack-cardputer-v1-1"].sort());
    expect(sureMatch(query)).toBeNull();
  });

  it.each(["ja", "en"] as const)("identifies the revision before the first command in %s", locale => {
    const browse = renderToStaticMarkup(createElement(BoardChecker, { locale, links, sdkBoards: sdk }));
    expect(browse).toMatch(/<input[^>]*data-private=""/);
    for (const [id, code] of Object.entries(codes)) {
      const entry = boards.find(row => row.id === id)!;
      const html = renderToStaticMarkup(createElement(BoardResult, {
        entry, links: links[id] ?? [], locale, headingRef: { current: null },
      }));
      expect(browse).toContain(code);
      expect(html.split("tools/")[0]).toContain(code);
      if (id === "sdk-m5stack-cardputer-v1-1") {
        expect(html).not.toContain("/build/m5stack-cardputer-adv");
        expect(html).toContain("cardputer-v11");
      } else expect(html).toContain('data-plan-preview="board_checker"');
    }
  });

  it("does not substitute ADV when the optional row list is unavailable", () => {
    expect(sureMatch("K132-V11")).toBeNull();
    expect(lookupBoard("Cardputer v1.1")).toBeNull();
    expect(searchBoards("K132-V11")).toEqual([]);
  });
});
