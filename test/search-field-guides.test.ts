import { describe, expect, it } from "vitest";
import { editorialPosts as fieldGuides } from "@/lib/editorial";
import { searchEntries } from "@/lib/search/entries";
import { prepare, search } from "@/lib/search/match";

const topics = [
  [1, ["check used hardware","中古機器の見分け方"]],
  [2, ["FCC ID search","FCC ID 検索","技適番号を調べる"]],
  [3, ["avoid bricking","文鎮化を防ぐ"]],
  [4, ["project maintenance","ファームウェアの保守"]],
  [5, ["reuse an old Android phone","old phone ideas","古い端末 再利用","古い android 使い道","古いスマホの使い道","使わなくなったスマホ"]],
  [6, ["what to ask the seller","出品者に聞くこと"]],
  [7, ["Zigbee vs MQTT","ZigbeeとMatterの違い"]],
  [8, ["before flashing firmware","書き込み前の確認"]],
  [9, ["unsupported smart devices","サポート終了後の使い方"]],
  [10, ["Pi 5 dashboard","ラズパイ ダッシュボード","ラズパイ5で掲示板","room sign","空き表示"]],
  ["calendar-displays", ["family calendar display","devices for a calendar","家族の予定を表示","カレンダーを表示"]],
  ["print-your-calendar", ["print my morning calendar","receipt printer calendar","朝の予定を印刷","レシートに予定を印刷"]],
  ["muse-assistant", ["where can I run Muse","Museを使える機種","Muse対応端末"]],
  ["reuse-an-echo", ["reuse old echo","古いエコーの使い道","Echo Dotを再利用"]],
] as const;

describe.each(["en", "ja"] as const)("Finding guides by what I want to do in %s", locale => {
  const index = prepare(searchEntries(locale));
  const root = locale === "ja" ? "/ja" : "";
  for (const [topic, phrases] of topics) {
    const target = typeof topic === "string"
      ? root + "/use-cases/" + topic
      : root + "/resources/" + fieldGuides.find(g => g.number === topic)!.slug;
    it.each([...phrases])("shows a practical first result for %s", query => {
      const result = search(index, query);
      expect(result.entries[0]?.href).toBe(target);
      expect(result.exact).toBe(true);
    });
  }

  it.each([
    ["スマホを再利用するには", "twenty-useful-second-lives-for-an-old-android-phone"],
    ["予定を印刷したいです", "print-your-calendar"],
    ["手元の機器の技適番号を調べたい", "how-to-read-an-fcc-id-and-identify-the-hardware-inside"],
    ["不要なエコーを再利用する", "reuse-an-echo"],
  ])("finds topics in a Japanese sentence without spaces (%s)", (question, slug) => {
    const result = search(index, question);
    expect(result.entries[0]?.href.endsWith("/" + slug)).toBe(true);
    expect(result.exact).toBe(false);
  });

  it("keeps the model search strict even when a task mentions a different Pi", () => {
    const unknown = search(index, "Pi Zero W dashboard");
    expect(unknown.exact).toBe(false);
    expect(unknown.entries.some(row => row.href.includes("pi-5"))).toBe(false);
  });
});
