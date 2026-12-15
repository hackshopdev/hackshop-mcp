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
export default function Page() {
  const displays = ReverseEngineeringExampleCatalog.parse(catalog).filter(e => applications[e.id])
    .sort((a,b) => (a.price?.min_usd ?? Infinity) - (b.price?.min_usd ?? Infinity));
  return <HardwarePage title={title} intro={intro}>
    <p><Link href="/ja/displays/kitchen-calendar">古いiPad mini 4で家族の予定表を作る →</Link></p>
    <MakerLinks locale="ja" />
    <section className={styles.section}><h2>型番別の表示アイデア</h2>
    <p>価格は米ドル建ての確認時点の記録です。購入前に型番とタッチ対応の有無を販売ページで確認してください。</p>
    <div className={styles.grid}>{displays.map(e => <article id={e.id} key={e.id} className={styles.card}>
      <h3>{e.device_name}</h3><p>{applications[e.id]}</p><ul>{e.exact_models.map(m => <li key={m} lang="en">{m}</li>)}</ul>
      {e.price && <p>参考価格 US{formatUsdRange(e.price.min_usd, e.price.max_usd)}（{e.price.checked_at} 確認）<br/><a href={e.price.source_url}>価格の出典（英語）</a></p>}
      <p><Link href={`/ja/reverse-engineering/${e.id}`}>この作例を見る</Link></p>
      {e.sources.filter(s => s.kind === "primary_docs").map(s => <p key={s.url}><a href={s.url}>{s.label}（英語）</a></p>)}
    </article>)}</div></section><Link href="/ja/learn">最初の動作確認の進め方</Link></HardwarePage>;
}
