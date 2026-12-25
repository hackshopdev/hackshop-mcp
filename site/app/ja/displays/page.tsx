import { MakerLinks } from "@/components/maker-projects/MakerLinks";
import { formatUsdRange } from "@/lib/tools/sources";
import Link from "next/link";
import { HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { ReverseEngineeringExampleCatalog } from "@/lib/core/reverse-engineering";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import catalog from "../../../reverse-engineering-examples.json";

const title = "卓上ディスプレイを選ぶ";
const intro = "次の予定を一件だけ表示するカレンダー、アシスタントの返事を読む画面、天気や室内の状態を見るパネル。用途を決めてから、表示器の型番と参考価格を比べましょう。";
export const metadata = japaneseMetadata("/displays", title, intro);
// Development boards and stock tablet interfaces from the shared display catalog.
const applications: Record<string, string> = {
  "ipad-mini-4-browser-dashboard": "手持ちの2015年モデルで、時計とサイトへのショートカットを表示する卓上パネル。",
  "lilygo-t-display-s3-designs": "小さな画面に次の予定と時刻を一件ずつ表示する卓上カレンダー。",
  "waveshare-esp32-s3-touch-lcd-7-designs": "家族の予定とアシスタントの応答を別の画面に分けるタッチパネル。",
  "lilygo-t5-epaper-s3-designs": "予定や天気をまとめて一覧できる電子ペーパーの情報パネル。",
  "m5stack-coreink-designs": "一日の予定や短いメモを一つだけ表示する小さな電子ペーパー端末。",
  "sunton-cyd-native-panel": "よく確認する項目をまとめ、タッチで表示を切り替える卓上パネル。",
  "onn-7-2024-stock-kiosk": "標準のブラウザーで予定表やアシスタントの画面を開くタブレット。",
};
// Exact-model lines and source labels from the shared catalog, in Japanese.
// Part numbers and SKUs stay as they are; unlisted lines are shown as written.
const exactModels: Record<string, string> = {
  "H569 basic / H577 soldered": "H569 標準 / H577 ピンヘッダーはんだ付け済み",
  "H587 / H589 touch variants": "H587 / H589 タッチ対応モデル",
  "ESP32-S3, 170x320 LCD, 16 MB flash, 8 MB PSRAM": "ESP32-S3、170×320 液晶、16 MB フラッシュ、8 MB PSRAM",
  "Original touch SKU 27078": "初代タッチ対応モデル（SKU 27078）",
  "800x480, 16 MB flash, 8 MB PSRAM": "800×480、16 MB フラッシュ、8 MB PSRAM",
  "H578 basic / H580 soldered / H716 touch": "H578 標準 / H580 ピンヘッダーはんだ付け済み / H716 タッチ対応",
  "ESP32-S3, 960x540 grayscale e-paper": "ESP32-S3、960×540 グレースケール電子ペーパー",
  "GDEY0154D67 (GDEW0154M09 before 2024-10-25), 200x200 monochrome": "GDEY0154D67（2024年10月25日より前はGDEW0154M09）、200×200 白黒",
  "2.8-inch resistive touch": "2.8 インチ 抵抗膜式タッチ",
  "2024 7-inch 32GB model": "2024 年版 7 インチ 32 GB モデル",
  "Android 14 Go / MTK G36": "Android 14 Go / MediaTek G36",
  "A1538 (Wi-Fi)": "A1538（Wi-Fi モデル）",
  "A1550 (Wi-Fi + Cellular)": "A1550（Wi-Fi + セルラーモデル）",
};
const sourceLabels: Record<string, string> = {
  "Dated seller variants": "販売元のモデル一覧（日付入り）",
  "Factory firmware and reflashing": "出荷時ファームウェアと書き換え手順",
  "Seller hardware variants": "販売元のハードウェア構成一覧",
  "Exact seller listing": "該当モデルの販売ページ",
  "Fully Kiosk Android support and limitations": "Fully Kiosk の Android 対応状況と制限",
  "Apple model identification": "Apple のモデル識別方法",
};
export default function Page() {
  const displays = ReverseEngineeringExampleCatalog.parse(catalog).filter(e => applications[e.id])
    .sort((a,b) => (a.price?.min_usd ?? Infinity) - (b.price?.min_usd ?? Infinity));
  return <HardwarePage title={title} intro={intro}>
    <p><Link href="/ja/displays/kitchen-calendar">古いiPad mini 4で家族の予定表を作る →</Link></p>
    <p><Link href="/ja/displays/sticky-calendar">49.90ドルのStickyで家族カレンダーを作る →</Link></p>
    <MakerLinks locale="ja" />
    <section className={styles.section}><h2>型番別の表示アイデア</h2>
    <p>価格は米ドル建ての確認時点の記録です。購入前に型番とタッチ対応の有無を販売ページで確認してください。</p>
    <div className={styles.grid}>{displays.map(e => <article id={e.id} key={e.id} className={styles.card}>
      <h3>{e.device_name}</h3><p>{applications[e.id]}</p><ul>{e.exact_models.map(m => <li key={m} lang={exactModels[m] ? undefined : "en"}>{exactModels[m] ?? m}</li>)}</ul>
      {e.price && <p>参考価格 US{formatUsdRange(e.price.min_usd, e.price.max_usd)}（{e.price.checked_at} 確認）<br/><a href={e.price.source_url}>価格の出典（英語）</a></p>}
      <p><Link href={`/ja/reverse-engineering/${e.id}`}>この作例を見る</Link></p>
      {e.sources.filter(s => s.kind === "primary_docs").map(s => <p key={s.url}><a href={s.url}>{sourceLabels[s.label] ?? s.label}（英語）</a></p>)}
    </article>)}</div></section><Link href="/ja/learn">最初の動作確認の進め方</Link></HardwarePage>;
}
