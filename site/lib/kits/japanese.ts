import { JAPANESE_STARTER_SLUG } from "./editions";
import { kitMdUrl } from "./present";
import { PURCHASE_CONFIRM_PHRASE } from "../build-plan/index";
import type { KitCategory, KitEntry, KitHeader, KitSection, KitStatus } from "./types";

export const starterTitleJa = "水やりのタイミングを知らせるライト";
export const starterSummaryJa = "鉢の土が湿っているときは緑、乾いて水やりが必要になるとオレンジに光る、土壌水分センサー付きのライトです。";

export function hasJapaneseKit(entry: KitEntry): boolean {
  return entry.source === "seed" && entry.slug === JAPANESE_STARTER_SLUG;
}

export const categoryJa: Record<KitCategory, string> = {
  home: "暮らし", desk: "デスク", kitchen: "キッチン", garden: "園芸",
  wearable: "ウェアラブル", workshop: "工作室", other: "その他",
};
export const difficultyJa: Record<KitHeader["difficulty"], string> = {
  beginner: "初級", intermediate: "中級", advanced: "上級",
};
export const statusJa: Record<KitStatus, string> = {
  idea: "構想段階・実機未確認", prototype: "試作機", running: "日常で使用中",
};

const partsJa: Record<string, { name?: string; role: string }> = {
  board: { role: "センサーの値を読み取り、LED の色を切り替えます。" },
  "soil-sensor": { name: "静電容量式土壌水分センサー v1.2", role: "土に挿して水分の変化を測ります。" },
  led: { name: "WS2812B LED（1 灯の基板）", role: "湿っているときは緑、乾いたときはオレンジに光ります。" },
  "jumper-wires": {
    name: "ジャンパー線（メス・メス、6 本以上のセット）",
    role: "センサーと LED にそれぞれ 3 本使います。先にボードにピンヘッダーをはんだ付けします。",
  },
  "usb-power": { name: "USB-C 充電器（5 V、1 A 以上）", role: "コンセントからボードに給電します。手持ちのものも使えます。" },
};

export const diagramNodesJa: Record<string, string> = {
  board: "XIAO ESP32C3", "soil-sensor": "土壌水分センサー", led: "WS2812B LED",
  "usb-power": "USB-C 充電器", wifi: "Wi-Fi",
};
export const diagramLinksJa: Record<string, string> = {
  "3 jumper wires": "ジャンパー線 3 本", "Data pin D6": "信号 D6", "Wi-Fi (optional)": "Wi-Fi（任意）",
};

export const headingsJa: Record<string, string> = {
  "What it does": "できること",
  "How it works": "仕組み",
  Steps: "作り方",
  "Safety and privacy": "安全とプライバシー",
  Wiring: "配線表",
  Tips: "ESPHome の設定例",
};

// Display-only overlay for the committed starter. Prices, quantities, source
// URLs, connection endpoints and the downloadable kit.md remain authoritative.
export function starterHeaderJa(entry: KitEntry): KitHeader {
  const { header } = entry.kit;
  if (!hasJapaneseKit(entry)) return header;
  return {
    ...header,
    title: starterTitleJa,
    summary: starterSummaryJa,
    build_time: header.build_time === "1 evening" ? "ひと晩" : header.build_time,
    parts: header.parts.map(part => ({ ...part, ...partsJa[part.id] })),
  };
}

const stepsJa = `1. **ボードに書き込む。** ESPHome をインストールし、[設定例](#tips)を使って ESP32-C3 用のデバイスを作成します。USB 経由でボードに書き込みます。
   **確認**　ESPHome の画面でボードがオンラインになり、ログに 1 分ごとに電圧が表示されます。
2. **センサーをつなぐ。** [配線表](#wiring)に沿って、電源を 3V3、グラウンドを GND、信号を D1 につなぎます。D0（A0）は起動に影響するため使いません。
   **確認**　センサーの先端だけをコップの水に浸すと、ログの電圧が変わります。
3. **LED をつなぐ。** LED の信号入力を D6、電源を 5V、グラウンドを GND につなぎます。
   **確認**　センサーの先端が乾いた状態でボードを再起動すると、約 1 分後にオレンジに光ります。先端を水に浸すと緑に変わります。
4. **鉢に合わせてしきい値を決める。** 水やりが必要なときの電圧と、水やりの 1 時間後の電圧を記録します。乾いているときのほうが高い値になります。\`dry_volts\` は乾いたときの値より少し低く、\`damp_volts\` は 2 つの値の中間に設定し、もう一度書き込みます。
   **確認**　土が乾くとオレンジに光り、水やりから数分以内に緑に変わります。`;

export function starterSectionJa(section: KitSection): string {
  switch (section.heading) {
    case "What it does":
      return "観葉植物のそばに置くと、家族の誰でもライトの色で水やりの目安がわかります。水やり前と水やり後の電圧を測り、その鉢に合わせて色が変わるタイミングを調整します。";
    case "How it works":
      return "静電容量式センサーは、土が湿るほど出力電圧が下がります。ボードが 1 分ごとに値を読み、乾いたときと湿ったときの 2 つのしきい値で色を切り替えます。しきい値に差をつけることで、境目で色が頻繁に変わるのを防ぎます。";
    case "Steps":
      return stepsJa;
    case "Safety and privacy":
      return "電源は USB の 5 V です。ボードと充電器は、鉢の受け皿や水のかかる場所から離してください。カメラやマイクは使いません。設定例では Wi-Fi を使って Home Assistant から値を確認できます。Wi-Fi の接続情報は手元で管理し、公開するファイルや AI への依頼文には含めないでください。";
    case "Wiring":
      return section.markdown.replace("| From | To |", "| 接続元 | 接続先 |")
        .replaceAll("Sensor ", "センサー ").replaceAll("Board ", "ボード ");
    case "Tips": {
      // Reuse the original YAML exactly, including pin numbers and !secret keys.
      const start = section.markdown.indexOf("```yaml");
      const note = "Hackshop では ESPHome が設定を受け付けることまで確認しています。実機での動作は未確認です。電圧は仮の値なので、手順 4 で測った値に置き換えてください。";
      return start < 0 ? note : note + " コード内のコメントは英語です。\n\n" + section.markdown.slice(start);
    }
    default:
      return section.markdown;
  }
}

export function starterPromptJa(slug: string): string {
  return `${kitMdUrl(slug)} の英語の工作プランを読み、日本語で案内してください。実機未確認の案です。まず安全上の注意と、手持ちの部品を確認してください。不足する部品だけを販売先、価格、合計額とともに示し、購入前に「${PURCHASE_CONFIRM_PHRASE}」と尋ねて明確な同意を待ってください。自動購入できない場合は販売店へのリンクを案内してください。各手順を一つずつ進め、動作確認ができたら次に進んでください。Wi-Fi のパスワードや個人情報は聞かないでください。`;
}
