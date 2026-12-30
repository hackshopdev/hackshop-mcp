import Link from "next/link";
import { EmailBuildChecklist } from "@/components/EmailBuildChecklist";
import { RelatedGuides } from "@/components/robot-guides/RelatedGuides";
import { StopwatchGuide, stopwatchMetadata } from "@/components/stopwatch/StopwatchGuide";
import styles from "@/components/stopwatch/stopwatch.module.css";
import ui from "@/components/ui.module.css";

export const metadata = stopwatchMetadata("ja");

export default function JapaneseStopwatchPage() {
  return (
    <div className={ui.page}>
      <div className={ui.shell}>
        <StopwatchGuide locale="ja" />
        <section className={styles.detail}>
          <h2>ボタンの使い方</h2>
          <p>USB端子を下に持つと、標準のWi-Fi版では右上の青ボタンで話し、左上の黄ボタンでスピーカーを切り替えます。通話版とBLE版では青と黄の役割が逆です。左下の赤ボタンを短く押すと画面がスリープまたは復帰します。設定はタッチ画面で操作できます。</p>
        </section>
        <section className={styles.detail}>
          <h2>書き込みの前に</h2>
          <p>StopWatchの型番はC152です。外部端子の仕様が異なるハードウェア版があるため、電源や拡張端子を使う場合は、製品のバージョンとメーカーの注意事項を確認してください。USB接続でのセットアップにはデータ通信対応ケーブルを使います。</p>
          <p>Muse SDKのトークンは自分のパソコンで設定し、チャットに貼り付けないでください。ペアリングは信頼できるネットワークで行います。自宅のネットワークに接続する機能を使うと、Museからローカル機器にアクセスできます。</p>
          <ul>
            <li><Link href="/ja/resources/stopwatch-muse">日本語表示、バックアップ、元に戻す手順 →</Link></li>
            <li><a href="https://docs.m5stack.com/ja/core/StopWatch">M5Stack公式の仕様・ハードウェア版の違い ↗</a></li>
            <li><Link href="/ja/tools/esp32-port-finder">USBポートが見つからないとき →</Link></li>
            <li><a href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md">Muse Gadgets SDKの対応機種と手順（英語） ↗</a></li>
            <li><Link href="/build/m5stack-stopwatch/build.md">AIに渡せるビルド手順（Markdown・英語） →</Link></li>
          </ul>
        </section>
        <section className={styles.detail} id="email-checklist" aria-label="部品リストをメールで受け取る">
          <EmailBuildChecklist deviceId="m5stack-stopwatch" deviceName="M5Stack StopWatch" uiSurface="board_page_ja" locale="ja" />
        </section>
        <RelatedGuides locale="ja" from="muse" device="m5stack-stopwatch" />
      </div>
    </div>
  );
}
