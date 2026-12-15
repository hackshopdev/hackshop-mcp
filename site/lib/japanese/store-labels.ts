// Japanese for the descriptive "(…)" tags on catalog board names and seller
// link labels shown on /ja/store ("Dell Wyse 5070 (thin client)",
// "Seeed Studio (USB-C to USB-A)"). Product names, model numbers and
// variant codes ("N8R8", "v1.0", "M Series") stay as written.
const tags: Record<string, string> = {
  "Older Generations": "旧世代",
  "thin client": "シンクライアント",
  round: "丸型",
  "no PSRAM": "PSRAMなし",
  "D1 series": "D1シリーズ",
  '7.3" color e-paper': "7.3インチ カラー電子ペーパー",
  '7.5" e-paper': "7.5インチ 電子ペーパー",
  '3.5" touch': "3.5インチ タッチ画面",
  'ESP32-S3 2.8" touch': "ESP32-S3、2.8インチ タッチ画面",
  "USB-C to USB-A": "USB-C – USB-A ケーブル",
  "USB-C to USB-C": "USB-C – USB-C ケーブル",
  "USB-A to Micro-B": "USB-A – Micro-B ケーブル",
};

/** "Intel NUC (Older Generations)" → "Intel NUC（旧世代）"; unknown tags are kept. */
export function storeLabelJa(label: string): string {
  return label.replace(/\s*\(([^()]+)\)$/, (whole, tag: string) => (tags[tag] ? `（${tags[tag]}）` : whole));
}
