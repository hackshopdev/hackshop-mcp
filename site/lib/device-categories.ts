const categories: Record<string, [string, string]> = {
  display: ["Display", "ディスプレイ"], sbc: ["Single-board computer", "シングルボードコンピューター"],
  bulb: ["Lighting", "照明"], router: ["Router", "ルーター"], sensor: ["Sensor", "センサー"],
  wearable: ["Wearable", "ウェアラブル"], "mini-pc": ["Mini PC", "ミニPC"],
  handheld: ["Handheld", "携帯機器"], speaker: ["Speaker", "スピーカー"],
  watch: ["Watch", "腕時計"], robot: ["Robot", "ロボット"], glasses: ["Smart glasses", "スマートグラス"],
  camera: ["Camera", "カメラ"], compute: ["Compute module", "演算モジュール"], board: ["Board", "開発ボード"], audio: ["Audio", "オーディオ"],
  input: ["Input device", "入力機器"], other: ["Other hardware", "その他の機器"],
};

/** What a catalog category is called on the page. */
export function categoryName(category: string, locale: "en" | "ja"): string {
  return categories[category]?.[locale === "ja" ? 1 : 0] ?? category;
}
