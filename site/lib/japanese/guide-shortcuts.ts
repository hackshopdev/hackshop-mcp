// Shared by the rendered links and analytics. Only the fixed keys are reported.
type Destination = { choice: string; href: string; text: string };
type Shortcuts = { guide: string; title: string; links: Destination[] };

const charm = { choice: "charm_build", href: "/ja/uses/ai-charm", text: "丸型AIチャームを自作する →" };

export const guideShortcuts = new Map<string, Shortcuts>([
  ["/ja/resources/muse-battery-shouhi", {
    guide: "battery", title: "どの電池が気になりますか？",
    links: [
      { choice: "charm", href: "#charm", text: "純正のMuse Charm" },
      { choice: "diy", href: "#diy", text: "自作ボード" },
      { choice: "phone", href: "#phone", text: "スマホ" },
      { choice: "usb", href: "#start-here-end", text: "USB給電で作る" },
      charm,
    ],
  }],
  ["/ja/resources/muse-gadgets-hajimekata", {
    guide: "starter", title: "どこから始めますか？",
    links: [
      { choice: "compatibility", href: "/ja/tools/does-my-board-run-muse", text: "手持ちの型番で調べる →" },
      { choice: "settings", href: "#settings", text: "アプリの設定" },
      { choice: "pairing", href: "#pairing", text: "ペアリング" },
      charm,
    ],
  }],
  ["/ja/resources/cardputer-adv-muse", {
    guide: "cardputer", title: "Cardputer ADVで確認すること",
    links: [
      { choice: "support", href: "#support", text: "できることと制限" },
      { choice: "backup", href: "#backup", text: "バックアップ" },
      { choice: "restore", href: "#restore", text: "復旧方法" },
      { choice: "plan", href: "/ja/build/m5stack-cardputer-adv", text: "部品と注意点を見る →" },
    ],
  }],
]);
