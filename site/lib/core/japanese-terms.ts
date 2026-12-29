// Device and project words the English-only libraries (firmware playbooks,
// reverse-engineering examples) are searched for in Japanese. Longest first,
// so ロボット掃除機 becomes "robot vacuum", not "robot" and "vacuum cleaner".
const TERMS: Array<[string, string]> = ([
  ["ロボット掃除機", "robot vacuum"],
  ["デジタルフォトフレーム", "photo frame"],
  ["フォトフレーム", "photo frame"],
  ["ストップウォッチ", "stopwatch"],
  ["スタックチャン", "stack-chan"],
  ["スマートスピーカー", "speaker"],
  ["スマートフォン", "phone"],
  ["ラズベリーパイ", "raspberry pi"],
  ["ラズパイ", "raspberry pi"],
  ["電子ペーパー", "e-paper"],
  ["電子インク", "e-ink"],
  ["ディスプレイ", "display"],
  ["スピーカー", "speaker"],
  ["カレンダー", "calendar"],
  ["プリンター", "printer"],
  ["ゲートウェイ", "gateway"],
  ["タブレット", "tablet"],
  ["センサー", "sensor"],
  ["リモコン", "remote"],
  ["ルーター", "router"],
  ["ロボット", "robot"],
  ["キンドル", "kindle"],
  ["アレクサ", "alexa"],
  ["スマホ", "phone"],
  ["エコー", "echo"],
  ["ルンバ", "roomba"],
  ["カメラ", "camera"],
  ["テレビ", "tv"],
  ["掃除機", "vacuum"],
  ["電球", "bulb"],
  ["時計", "clock"],
  ["画面", "display"],
] satisfies Array<[string, string]>).sort((a, b) => b[0].length - a[0].length);

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]+/gu;

/**
 * The query with its known Japanese device words in English and the remaining
 * Japanese dropped ("古いエコーを再利用" becomes "echo"); null when it has no
 * known Japanese word.
 */
export function englishQuery(query: string): string | null {
  let text = query.normalize("NFKC");
  let found = false;
  for (const [ja, en] of TERMS) {
    if (!text.includes(ja)) continue;
    found = true;
    text = text.replaceAll(ja, ` ${en} `);
  }
  return found ? text.replace(JAPANESE, " ").replace(/\s+/g, " ").trim() : null;
}

// Remove only the refused hardware, keeping the next request in the same clause.
// Shared between the planner and the site's Japanese chip preprocessor.
export const REFUSED_JAPANESE_FEATURES =
  /(?:(?:カメラ|マイク|音声入力|音声|タッチ画面|画面|タッチ|電池|バッテリー|ラズパイ|ラズベリーパイ)(?:や|と|も|、|・)?)+(?:は|が|を)?(?:なし|無し|不要|いらない|要らない|使わない|なくても|なくて)/g;
