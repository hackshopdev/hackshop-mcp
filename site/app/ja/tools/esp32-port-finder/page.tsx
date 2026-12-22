import { PORT_FIX_KIT } from "@/lib/hardware-kits";
import { HardwareKitStrip } from "@/components/HardwareKitStrip";
import { UtilitiesPortReference } from "./UtilitiesPortReference";
import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { toolCopy, UtilitiesDirectory } from "../UtilitiesDirectory";
import { UsbSocketPicture } from "@/components/tools/UsbSocketPicture";
import { PortFinder } from "@/app/(en)/tools/esp32-port-finder/PortFinder";

const slug = "esp32-port-finder";
const [, description] = toolCopy[slug]!;
const title = "ESP32 はどのポート？ Arduino IDE で接続先を確認";
export const metadata = japaneseMetadata("/tools/" + slug, title, description);

export default function Page() {
  return <div className={styles.page}>
    <header className={styles.hero}><Link href="/ja/tools">工作ツール一覧</Link><h1>{title}</h1><p>ESP32 を抜いた状態でポートの一覧を表示し、USB データケーブルで接続してもう一度確認します。新しく現れたポートを Arduino IDE の「ツール」→「ポート」で選びます。OS 側にはあるのに IDE に表示されない場合は、このメニューをいったん閉じて開き直してください。</p></header>
    <PortFinder locale="ja" />
    <details className={styles.section}>
      <summary>Windows で接続前後のポートを比べる（サンプルデータ・15 秒）</summary>
      <video controls playsInline preload="none" width={900} height={720} style={{ maxWidth: "100%", height: "auto" }} poster="/media/esp32-port-finder/poster.webp" aria-label="Windows で ESP32 のポートを確認する例">
        <source src="/media/esp32-port-finder/windows-ja.mp4" type="video/mp4" />
        <track kind="captions" src="/media/esp32-port-finder/windows-ja.vtt" srcLang="ja" label="日本語" default />
        <track kind="captions" src="/media/esp32-port-finder/windows-en.vtt" srcLang="en" label="English" />
      </video>
      <p>ボードを抜いて PowerShell でポート一覧を表示し、「接続前」に貼り付けます。ボードを接続してもう一度一覧を取得し、「接続後」と比較します。動画では COM3 だけだった一覧に COM14 が加わります。ポートの番号はパソコンごとに異なります。</p>
    </details>
    <section className={styles.section}><h2>次の工作に進む</h2><div className={styles.actions}><Link className={styles.primary} href="/ja/#start">製作プランを作る</Link><Link className={styles.secondary} href="/ja/store">必要な部品を探す</Link></div></section>
    <section className={styles.section}><h2>ボードのどのソケットに接続する？</h2><UsbSocketPicture locale="ja" /></section>
    <UtilitiesPortReference />
    <HardwareKitStrip locale="ja" heading="必要な機器と部品を探す" intro="手持ちの機器で足りるか確認してから、型番・付属品・価格を販売店で比較してください。" items={PORT_FIX_KIT} surface="tool:esp32-port-finder" />
    <UtilitiesDirectory except={slug} />
  </div>;
}
