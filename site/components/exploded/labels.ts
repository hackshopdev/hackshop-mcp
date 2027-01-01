import type { BoardModel, PartKind } from "@/lib/models/types";

export const MODEL_NOTE = "Simplified model. Outer size to scale; inside parts are approximate.";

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
  const { w, h, t, shape } = model.outer;
  if (shape === "round" && ja) return `直径 ${mm(w)} mm、厚さ ${mm(t)} mm`;
  if (shape === "round") return `${mm(w)} mm round, ${mm(t)} mm thick`;
  return `${mm(w)} x ${mm(h)} x ${mm(t)} mm`;
}

export const JA_MODEL_NOTE = "簡略化したモデルです。外形は実寸に基づき、内部の配置は概略です。";
export const JA_KIND_LABELS: Record<PartKind, string> = {
  "shell-front": "ケース前面", "shell-back": "ケース背面", glass: "カバーガラス",
  screen: "画面", pcb: "回路基板", chip: "チップ", battery: "バッテリー",
  speaker: "音声出力", mic: "マイク", camera: "カメラ", button: "ボタン",
  port: "端子", led: "ライト", antenna: "無線", cable: "ケーブル",
  stand: "スタンド", sensor: "センサー",
  motor: "モーター",
};
