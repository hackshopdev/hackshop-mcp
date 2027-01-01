import type { BoardModel, PartKind } from "@/lib/models/types";

export const MODEL_NOTE = "Simplified model. The size table identifies estimates. Internal parts and positions are illustrative.";

export const KIND_LABELS: Record<PartKind, string> = {
  "shell-front": "Case, front",
  "shell-back": "Case, back",
  glass: "Cover glass",
  screen: "Screen",
  pcb: "Circuit board",
  chip: "Chip",
  battery: "Battery",
  speaker: "Sound",
  mic: "Microphone",
  camera: "Camera",
  motor: "Motor",
  button: "Button",
  port: "Port",
  led: "Light",
  antenna: "Radio",
  cable: "Cable",
  stand: "Stand",
  sensor: "Sensor",
};

function mm(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/** "85 x 56 x 19.5 mm", or "55 mm round, 15.05 mm thick". */
export function formatOuter(model: BoardModel, ja = false): string {
  const { shape } = model.outer;
  const size = (key: "w" | "h" | "t") => (model.estimatedDimensions?.includes(key) ? (ja ? "約" : "≈") : "") + mm(model.outer[key]);
  const w = size("w"), h = size("h"), t = size("t");
  if (shape === "round" && ja) return `直径 ${w} mm、厚さ ${t} mm`;
  if (shape === "round") return `${w} mm round, ${t} mm thick`;
  return `${w} x ${h} x ${t} mm`;
}

export const JA_MODEL_NOTE = "内部の形状や配置を簡略化したモデルです。推定した寸法は明記しています。";
export const JA_KIND_LABELS: Record<PartKind, string> = {
  "shell-front": "ケース前面", "shell-back": "ケース背面", glass: "カバーガラス",
  screen: "画面", pcb: "回路基板", chip: "チップ", battery: "バッテリー",
  speaker: "音声出力", mic: "マイク", camera: "カメラ", button: "ボタン",
  port: "端子", led: "ライト", antenna: "無線", cable: "ケーブル",
  stand: "スタンド", sensor: "センサー",
  motor: "モーター",
};
