import Link from "next/link";
import { DocumentLanguage } from "./DocumentLanguage";
import { EmailBuildChecklist } from "@/components/EmailBuildChecklist";
import { StopwatchGuide, stopwatchMetadata } from "@/components/stopwatch/StopwatchGuide";
import styles from "@/components/stopwatch/stopwatch.module.css";
import ui from "@/components/ui.module.css";

export const metadata = stopwatchMetadata("ja");

export default function JapaneseStopwatchPage() {
  return (
    <main className={ui.page} lang="ja">
      <DocumentLanguage />
      <div className={ui.shell}>
        <header className={styles.jpHeader}>
          <Link href="/" aria-label="Hackshop ホーム">hackshop</Link>
          <a href="#quickstart">セットアップ手順 ↓</a>
        </header>
        <StopwatchGuide locale="ja" />
        <section className={styles.detail}>
          <h2>ボタンの使い方</h2>
          <p>Muse用ファームウェアでは、黄色いボタンを押しながら話します。「今日の予定は？」と聞いて、画面の返事を確認してみましょう。青いボタンはスリープ、設定の操作はタッチスクリーンで行います。</p>
        </section>
        <section className={styles.detail}>
          <h2>書き込みの前に</h2>
          <p>StopWatchの型番はC152です。外部端子の仕様が異なるハードウェア版があるため、電源や拡張端子を使う場合は、製品のバージョンとメーカーの注意事項を確認してください。USB接続でのセットアップにはデータ通信対応ケーブルを使います。</p>
          <p>Muse SDKのトークンは自分のパソコンで設定し、チャットに貼り付けないでください。ペアリングは信頼できるネットワークで行います。自宅のネットワークに接続する機能を使うと、Museからローカル機器にアクセスできます。</p>
          <ul>
            <li><a href="https://docs.m5stack.com/ja/core/StopWatch">M5Stack公式の仕様・ハードウェア版の違い ↗</a></li>
            <li><Link href="/tools/esp32-port-finder">USBポートが見つからないとき（英語） →</Link></li>
            <li><a href="https://github.com/facebookincubator/muse-gadget-sdk/blob/main/esp32/devices/README.md">Muse Gadgets SDKの対応機種と手順（英語） ↗</a></li>
            <li><Link href="/build/m5stack-stopwatch/build.md">AIに渡せるビルド手順（Markdown・英語） →</Link></li>
          </ul>
        </section>
        <section className={styles.detail} aria-label="部品リストをメールで受け取る">
          <EmailBuildChecklist deviceId="m5stack-stopwatch" deviceName="M5Stack StopWatch" uiSurface="board_page_ja" locale="ja" />
        </section>
      </div>
    </main>
  );
}
