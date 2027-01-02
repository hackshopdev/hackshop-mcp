// Shared by the rendered links and analytics. Only the fixed keys are reported.
type Destination = { choice: string; href: string; text: string; context?: string };
type Shortcuts = { guide: string; title: string; links: Destination[] };

const charm = { choice: "charm_build", href: "/ja/uses/ai-charm", text: "丸型チャームの部品と製作プラン →" };

export const guideShortcuts = new Map<string, Shortcuts>([
  ["/ja/resources/muse-battery-shouhi", {
    guide: "battery", title: "どの電池が気になりますか？",
    links: [
      { choice: "phone", href: "#phone", text: "スマホのMuseアプリ" },
      { choice: "charm", href: "#charm", text: "純正のMuse Charm" },
      { choice: "diy", href: "#diy", text: "自作ボード" },
      { choice: "usb", href: "#start-here-end", text: "USB給電で作る" },
      { choice: "charm_guide", href: "/ja/resources/muse-charm-jisaku", text: "Muse Charm風の端末を自作（1.75C）→" },
      charm,
    ],
  }],
  ["/ja/resources/muse-gadgets-hajimekata", {
    guide: "starter", title: "どこから始めますか？",
    links: [
      { choice: "compatibility", href: "/ja/tools/does-my-board-run-muse", context: "手持ちのボード", text: "型番で調べる" },
      { choice: "by_task", href: "/ja/use-cases/muse-assistant#compare", context: "これから選ぶ", text: "用途で比べる" },
      { choice: "settings", href: "#settings", text: "アプリの設定" },
      { choice: "pairing", href: "#pairing", text: "ペアリング" },
      { ...charm, text: "丸型チャームの作例" },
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
  ["/ja/resources/sticks3-muse", {
    guide: "sticks3", title: "知りたいことを選ぶ",
    links: [
      { choice: "port", href: "#port", text: "USBで認識されない" },
      { choice: "backup", href: "#backup", text: "バックアップと書き込み" },
      { choice: "japanese", href: "#japanese", text: "日本語の表示" },
      { choice: "restore", href: "#restore", text: "UiFlow2に戻す" },
      { choice: "reply", href: "/ja/use-cases/muse-assistant#reply-remote", text: "リモコンの返事を試す →" },
      { choice: "plan", href: "/ja/build/m5stack-sticks3", text: "部品と注意点を見る →" },
    ],
  }],
  ["/ja/resources/stackchan-muse", {
    guide: "stackchan", title: "知りたいことを選ぶ",
    links: [
      { choice: "backup", href: "#backup", text: "バックアップと書き込み" },
      { choice: "japanese", href: "#japanese", text: "日本語の表示" },
      { choice: "support", href: "#support", text: "首が動かないとき" },
      { choice: "restore", href: "#restore", text: "元に戻す" },
      { choice: "plan", href: "/ja/build/m5stack-stackchan", text: "部品と注意点を見る →" },
    ],
  }],
  ["/ja/resources/muse-charm-jisaku", {
    guide: "charm", title: "知りたいことを選ぶ",
    links: [
      { choice: "model", href: "#model", text: "1.75Cと1.75の違い" },
      { choice: "flash", href: "#flash", text: "ブラウザーで書き込む" },
      { choice: "japanese", href: "#japanese", text: "日本語を表示する" },
      { choice: "pairing", href: "#pairing", text: "ペアリング" },
      { choice: "reply", href: "/ja/use-cases/muse-assistant#reply-charm", text: "丸い画面で日本語の見本を見る →" },
      { choice: "plan", href: "/ja/build/waveshare-esp32-s3-touch-amoled-1-75c", text: "部品と注意点を見る →" },
    ],
  }],
  ["/ja/resources/stopwatch-muse", {
    guide: "stopwatch", title: "知りたいことを選ぶ",
    links: [
      { choice: "buttons", href: "#buttons", text: "ボタンの使い方" },
      { choice: "backup", href: "#backup", text: "バックアップ" },
      { choice: "japanese", href: "#japanese", text: "日本語の表示" },
      { choice: "restore", href: "#restore", text: "元に戻す" },
      { choice: "reply", href: "/ja/use-cases/muse-assistant#reply-pocket", text: "曜日の返事を試す →" },
      { choice: "plan", href: "/ja/build/m5stack-stopwatch", text: "部品と注意点を見る →" },
    ],
  }],
]);
