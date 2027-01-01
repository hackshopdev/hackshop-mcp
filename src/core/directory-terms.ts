// Browser-safe model terms shared by the directory, site search and hosted tools.
// Keep the full server catalog out of the client bundle.
import { DEVICE_NICKNAMES } from "./device-names.js";
import type { HardwareForm } from "./directory.js";

export const modelAliases: Readonly<Record<string, readonly string[]>> = {
  ...DEVICE_NICKNAMES,
  "m5stack-stackchan": ["スタックチャン", "K151"],
  "m5stack-stopwatch": ["ストップウォッチ", "C152"],
  "m5stack-sticks3": ["K150", "M5StickS3"],
  "m5stack-stickc-plus2": ["K016-P2", "M5StickC Plus2"],
};
export const aliasIds = new Map(Object.entries(modelAliases).flatMap(([id, names]) =>
  names.map(name => [name.normalize("NFKC").toLowerCase(), id] as const)));

// Include Japanese form names even when the short editorial description only
// explains a project and never repeats the type of device.
export const formKeywords: Record<HardwareForm, string> = {
  glasses: "wearables smart glasses スマートグラス 眼鏡 メガネ", watch: "wearables watches 腕時計",
  ring: "wearables rings 指輪 リング", pendant: "wearables pendants ペンダント",
  earbuds: "wearables イヤホン", clip: "wearables clips クリップ", wristband: "wearables リストバンド",
  humanoid: "robots ヒューマノイド ロボット", desktop: "desk robots 卓上ロボット",
  arm: "robots robot arms ロボットアーム", dog: "robots robot dogs 四足歩行ロボット",
  rover: "robots 移動ロボット", walker: "robots 歩行ロボット", board: "boards 開発ボード",
  screen: "displays 画面 ディスプレイ", camera: "cameras カメラ", speaker: "speakers スピーカー",
  keyboard: "keyboards キーボード", handheld: "handhelds 携帯端末", box: "boxes ボックス",
  sensor: "sensors センサー", other: "その他",
};

// Keep numeric labels intact before free-text matching removes punctuation.
// 1.75, 1.75C and 17.5C describe different hardware. Accept "1.75 C".
export function joinModelSuffix(value: string): string {
  return value.normalize("NFKC").toLowerCase()
    .replace(/(\d\.\d+)[\s‐‑–-]+([a-z])(?![a-z0-9])/g, "$1$2");
}

export function decimalModels(value: string): string[] {
  return joinModelSuffix(value).match(/\d+(?:\.\d+)+(?:[a-z](?![a-z0-9]))?\+?/g) ?? [];
}

// K016-P is itself an order code. Prefix matching it to K016-P2 would
// suggest a different board's setup. Only route unambiguous older labels.
export function earlierStickC(value: string) {
  const name = value.normalize("NFKC").toLowerCase().replace(/[\s_‐‑–-]+/gu, " ").trim();
  const plus = /^(?:m5stack )?(?:k016 ?p|(?:m5)?stickc ?(?:plus|\+))$/.test(name);
  if (!plus && !/^(?:m5stack )?k016 ?c$/.test(name)) return null;
  const slug = plus ? "StickC-Plus" : "StickC";
  return {
    model: plus ? "M5StickC Plus" : "M5StickC",
    code: plus ? "K016-P" : "K016-C",
    en: "https://docs.m5stack.com/en/core/" + slug,
    ja: "https://docs.m5stack.com/ja/core/" + slug,
  };
}

// See the model exclusions in buy-links. Without this check an "H" or "+"
// suffix is lost by keyword matching or corrected to the original RG35XX.
export function isLaterRg35xx(value: string): boolean {
  return /\brg35xx[\s_(‐‑–-]*(?:\+|(?:plus|2024|h|sp)\b)/i.test(value);
}
