import { describe, expect, it } from "vitest";
import { loadBuildGuides } from "../src/build-guides/load.js";
import { findBuildGuides, type BuildGuideKind } from "../src/core/build-guides.js";
import { coreToolDefinitions, executeCoreTool } from "../src/core/tools.js";
import { executeCoreTool as executeSiteTool } from "../site/lib/core/tools";
import { GUIDES, guidePath } from "../site/lib/use-cases/guides";

const site = "https://preview.example";
const ctx = { siteUrl: site + "/", buildGuides: loadBuildGuides() };
const search = (query: string, kind?: BuildGuideKind, limit = 10) =>
  findBuildGuides({ query, limit, kind }, ctx);

describe("find_build_guides task comparisons", () => {
  it.each([
    "Can I reuse my old Echo Dot as a Bluetooth speaker?",
    "use an old Echo as a kitchen timer",
    "How do I reuse an old Echo?",
  ])("does not rank unrelated devices for generic reuse wording in %s", query => {
    const context = { ...ctx, catalog: [], platforms: [], printablesFor: () => [] };
    for (const execute of [executeCoreTool, executeSiteTool]) {
      expect(execute("find_build_guides", { query }, context)).toMatchObject({
        output: { matches: [], returned: 0, comparisons: [{ slug: "reuse-an-echo" }] },
      });
    }
  });
  it("still finds supported reuse tasks by model and phrase", () => {
    expect(search("How can I reuse an old Kindle?").matches[0].id).toBe("kindle-home-assistant-dashboard");
    expect(search("古いKindleを再利用").matches[0].id).toBe("kindle-home-assistant-dashboard");
    expect(search("Reuse my old phone as a camera").matches[0].id).toBe("camera-rover");
  });
  it.each([
    ["Can I reuse my old Echo Dot as a Bluetooth speaker?", "reuse-an-echo"],
    ["How do I use an Echo with Home Assistant?", "reuse-an-echo"],
    ["What can I do with an old Amazon Echo?", "reuse-an-echo"],
    ["古いEchoをスピーカーにしたい", "reuse-an-echo"],
    ["エコードットを再利用したい", "reuse-an-echo"],
    ["Ｅｃｈｏ Ｄｏｔ を再利用", "reuse-an-echo"],
    ["Where should I display my family calendar?", "calendar-displays"],
    ["What devices could I put a calendar on?", "calendar-displays"],
    ["Where should our family calendar live?", "calendar-displays"],
    ["Where can I put a calendar?", "calendar-displays"],
    ["Google Calendar display options", "calendar-displays"],
    ["家族の予定を冷蔵庫に表示したい", "calendar-displays"],
    ["家族のカレンダーをどこに置く？", "calendar-displays"],
    ["カレンダーを表示できる端末を比べたい", "calendar-displays"],
    ["Which devices can print my morning calendar?", "print-your-calendar"],
    ["Printing morning schedules on a receipt printer", "print-your-calendar"],
    ["Print my morning schedule from my calendar app", "print-your-calendar"],
    ["My daily agenda on paper", "print-your-calendar"],
    ["毎朝の予定を印刷したい", "print-your-calendar"],
    ["予定 印刷", "print-your-calendar"],
    ["レシートプリンターでカレンダーを印刷", "print-your-calendar"],
    ["朝のスケジュールを紙に出す", "print-your-calendar"],
    ["What devices can I put Muse Assistant on?", "muse-assistant"],
    ["What can run a Muse assistant?", "muse-assistant"],
    ["Where can I run Muse?", "muse-assistant"],
    ["Compare boards for Muse", "muse-assistant"],
    ["Museは何に載せられますか？", "muse-assistant"],
    ["Museアシスタント対応機器の選び方", "muse-assistant"],
    ["Muse対応端末を買う予定です。どれがおすすめ？", "muse-assistant"],
    ["Ｍｕｓｅを使える端末は？", "muse-assistant"],
  ] as const)("pairs %s with the public HTML and Markdown editions", (query, slug) => {
    const en = site + guidePath(slug, "en");
    const ja = site + guidePath(slug, "ja");
    const anchor = slug === "reuse-an-echo" ? "#speaker-test" : slug === "muse-assistant" ? "#reply-desk" : "#sample";
    expect(search(query).comparisons).toEqual([{
      slug, title: GUIDES[slug].title.en, title_ja: GUIDES[slug].title.ja,
      page_url: en, page_url_ja: ja, sample_url: en + anchor, sample_url_ja: ja + anchor,
      markdown_url: en + "/guide.md", markdown_url_ja: ja + "/guide.md",
    }]);
  });

  it.each([
    "echo firmware reset", "remove echo from my Bluetooth speaker", "fix Echo Dot Bluetooth",
    "echo cancellation on a speaker", "スピーカーのエコーを消す", "Echo Dotのファームウェア", "Echo dot pinout",
    "", "calendar", "Muse", "Google Calendar API", "sync a family calendar",
    "Change the calendar display in my React app", "Google カレンダーの表示設定",
    "3D print a calendar stand", "3D print a wall calendar mount",
    "show my schedule in Outlook", "schedule a print job", "schedule printer maintenance",
    "display calendar events in Python", "Display my calendar in Google Sheets",
    "What devices can sync my calendar?", "Which devices run Muse firmware?",
    "Muse firmware for a CoreS3 board", "Which Muse board driver fixes this error?",
    "What's wrong with my Muse board?", "What if my Muse board won't boot?", "What is the pinout on my Muse board?",
    "レシートプリンターを購入予定です", "タブレットを買い替える予定",
    "Does my CoreS3 board run Muse?", "Muse対応ボードが起動しない", "Museのファームウェアを更新",
    "Muse concert schedule", "おすすめの音声アシスタントは？",
  ])("leaves out unrelated, software and support questions: %s", (query) => {
    expect(search(query)).not.toHaveProperty("comparisons");
  });

  it("keeps comparisons separate even with no builds, limited results or explicit filters", () => {
    const query = "Compare calendar displays for privateToken482";
    const empty = findBuildGuides({ query, limit: 1 }, { ...ctx, buildGuides: [] });
    expect(empty).toMatchObject({ total: 0, returned: 0, matches: [], comparisons: [{ slug: "calendar-displays" }] });
    expect(JSON.stringify(empty)).not.toContain("privateToken482");
    const entries = ctx.buildGuides.filter(entry => entry.id === "sticky-calendar" || entry.id === "tracking-camera");
    const phrase = "family calendar display or tracking camera";
    const limited = findBuildGuides({ query: phrase, limit: 1 }, { ...ctx, buildGuides: entries });
    expect(limited).toMatchObject({
      total: 2, returned: 1, matches: [{ id: "sticky-calendar", tested_by_hackshop: false }],
      comparisons: [{ slug: "calendar-displays" }],
    });
    for (const kind of ["hackshop_guide", "community_build"] as const) {
      const result = search(phrase, kind);
      expect(result).not.toHaveProperty("comparisons");
      expect(result.matches.every(entry => entry.kind === kind)).toBe(true);
    }
  });

  it("links only supported digital prototypes to their exact Studio assembly in both languages", () => {
    const hashes = new Map([
      ["tracking-camera", "assemble"], ["voice-assistant", "voice-assistant/1"],
      ["camera-rover", "camera-rover/1"], ["twin-arm-table", "twin-arm-table/1"],
    ]);
    const { matches } = search("", undefined, 50);
    expect(matches.filter(match => match.studio_url)).toHaveLength(hashes.size);
    for (const match of matches) {
      const hash = hashes.get(match.id);
      if (hash) {
        expect(match).toMatchObject({
          url: site + "/guides/" + match.id, status: "digital_prototype", tested_by_hackshop: false,
          studio_url: site + "/studio#" + hash, studio_url_ja: site + "/ja/studio#" + hash,
        });
      } else {
        expect(match).not.toHaveProperty("studio_url");
        expect(match).not.toHaveProperty("studio_url_ja");
      }
    }
  });

  it("preserves community provenance and the two full setups even with a lookalike id", () => {
    const source = ctx.buildGuides.find(entry => entry.kind === "community_build" && entry.setup)!;
    const buildGuides = ["voice-assistant", "second", "third"].map(id => ({
      ...source, id, keywords: ["calendar display"],
    }));
    const result = findBuildGuides({ query: "calendar display", limit: 3 }, { ...ctx, buildGuides });
    expect(result.comparisons).toHaveLength(1);
    expect(result.matches.map(entry => Boolean(entry.setup))).toEqual([true, true, false]);
    for (const match of result.matches) {
      expect(match).toMatchObject({
        setup_url: site + "/community/builds/" + match.id, status: "community_project", tested_by_hackshop: false,
      });
      expect(match).not.toHaveProperty("studio_url");
    }
  });

  it("advertises optional comparisons and simulations separately from the builds", () => {
    const tool = coreToolDefinitions().find(({ name }) => name === "find_build_guides")!;
    expect(tool.description).toContain("comparisons");
    expect(tool.description).toContain("studio_url");
    expect(tool.description).toContain("sample_url");
    expect(tool.annotations.readOnlyHint).toBe(true);
  });

  it("returns the same public links through both tool runners without copying private input", () => {
    const context = { ...ctx, catalog: [], platforms: [], printablesFor: () => [] };
    const args = { query: "毎朝の予定を印刷したい privateToken482", limit: 1 };
    const result = executeCoreTool("find_build_guides", args, context);
    expect(result).toMatchObject({ output: { comparisons: [{ slug: "print-your-calendar" }] } });
    expect(JSON.stringify(result)).not.toContain("privateToken482");
    expect(executeSiteTool("find_build_guides", args, context)).toEqual(result);
  });
});
