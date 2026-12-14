import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { ERROR_GUIDES, ERROR_ORDER, FAILED_TO_CONNECT_SOURCES, FIXES } from "@/lib/tools/esptool-errors";
import { ESPTOOL_BOOT_MODE_URL } from "@/lib/tools/sources";
import { ConnectFixer } from "@/app/(en)/tools/esp32-failed-to-connect/ConnectFixer";
import { toolCopy, UtilitiesDirectory } from "../UtilitiesDirectory";

const slug = "esp32-failed-to-connect";
const [, description] = toolCopy[slug]!;
const title = "ESP32 に書き込めない：Failed to connect の原因をエラーから調べる";
export const metadata = japaneseMetadata("/tools/" + slug, title, description);

const faq: Array<[string, string]> = [
  [
    "「Failed to connect to ESP32: No serial data received」とはどういう意味ですか？",
    "esptool がチップに応答を求めたものの、1 バイトも返ってこなかったという意味です。Espressif は、多くの場合ハードウェア側の問題だとしています。ボードが動作していない、RX/TX の信号線がつながっていない、ダウンロードモードへの自動リセットに失敗している、のいずれかです。まず BOOT を押したまま RESET を 1 回押し、BOOT を離してから、もう一度書き込んでください。",
  ],
  [
    "Arduino IDE で「Timed out waiting for packet header」と出るのはなぜですか？",
    "同じ不具合の古い表記です。esptool v2.8 はチップからの応答が止まると「Timed out waiting for packet header」と表示し、esptool v3.2 以降は代わりに「No serial data received.」と表示します。対処は同じです。Arduino IDE で ESP32 のボードパッケージを更新すると、より分かりやすいメッセージを出す新しい esptool が入ります。",
  ],
  [
    "ESP32 をダウンロードモード（書き込みモード）にするには？",
    "BOOT ボタンを押したまま、RESET（多くのボードでは EN と表記）を押して離し、そのあと BOOT を離します。初代 ESP32 では、BOOT は GPIO0 を Low にするボタンで、チップはリセット時の GPIO0 の状態を見て、シリアルブートローダーを起動するかどうかを決めます。ESP32-C3 や ESP32-C6 などのチップでは別のピンを使います。ダウンロードモードに入ると、ROM は 115200 baud で DOWNLOAD_BOOT を含む起動メッセージを出力します。",
  ],
  [
    "書き込みのたびに BOOT ボタンを押す必要がありますか？",
    "多くの開発ボードでは不要です。esptool は USB チップの DTR と RTS を使ってボードを自動でリセットします。この 2 本は GPIO0 と EN につながっています。毎回 BOOT を押さないと書き込めない場合は、この自動リセットが働いていません。Espressif は、EN のコンデンサーを省いた他社製ボードでは自動リセットが不安定になり、特に Windows で起きやすいと説明しています。",
  ],
  [
    "「Wrong boot mode detected (0x13)」とはどういう意味ですか？",
    "esptool はチップの起動ログを読み取れているので、シリアル通信はできています。ただし、チップがダウンロードモードで起動していません。かっこ内の数値は起動ログの boot: の値で、起動モードを決めるピンの状態を 16 進数で表したものです。Espressif の資料にあるログの例では、boot:0x13 は SPI_FAST_FLASH_BOOT（フラッシュからの通常起動）と一緒に表示されています。BOOT と RESET を使って、手動でダウンロードモードに入れてください。",
  ],
  [
    "「Invalid head of packet」が出るのはなぜですか？",
    "esptool はデータを受け取りましたが、正しい応答の先頭ではありませんでした。Espressif は主な原因として、品質の悪い USB ケーブル、ブレッドボードによる SPI フラッシュ用ピンの短絡、書き込み中の電圧低下の 3 つを挙げています。ケーブルを替え、ボードをブレッドボードから外し、3.3 V 電源を確認したうえで、9600 baud のような低速で試してください。",
  ],
  [
    "ESP32-S3 や C3 で、書き込んだあとに USB ポートが消えるのはなぜですか？",
    "USB Serial/JTAG ポートを内蔵したチップでは、ポートをチップ自身が動かしています。Espressif は ESP32-S3 について、プログラムが USB のピン設定を変えた場合、USB コントローラーを無効にした場合、ディープスリープに入った場合に、ポートがパソコンから見えなくなると説明しています。復帰させるには、BOOT を押したまま（ESP32-S3 では GPIO0 が Low になります）チップをリセットし、ダウンロードモードで起動させてから、修正したプログラムを書き込みます。",
  ],
  [
    "自動リセットの不具合は、どのコンデンサーで直りますか？",
    "Espressif は、自動リセット回路を安定して動作させるには、EN ピンと GND の間に 1 µF〜10 µF のコンデンサーが必要だとしています。回路はあるのに EN のコンデンサーがない他社製ボードについては、1 µF 以上を追加すると自動リセットが安定する場合があると説明しています。",
  ],
  [
    "USB ケーブルが原因で「Failed to connect」になることはありますか？",
    "あります。Espressif は「Invalid head of packet」の主な原因の最初に品質の悪い USB ケーブルを挙げており、書き込み中のタイムアウトについても、短くてシールドのしっかりしたケーブルを使い、USB ハブを外すよう勧めています。ポート自体が現れない場合は別の問題です。「ESP32 のポートを探す」で確認してください。",
  ],
];

export default function Page() {
  return <div className={styles.page}>
    <header className={styles.hero}><Link href="/ja/tools">工作ツール一覧</Link><h1>{title}</h1><p>Arduino IDE、PlatformIO、esptool のエラーを貼り付けます。<code>Failed to connect to ESP32: No serial data received</code> や <code>Timed out waiting for packet header</code> など、メッセージごとの意味と、上から順に試す対処を、Espressif の資料への出典付きで表示します。Chrome では、ボードの起動メッセージを読み取って、ダウンロードモードに入れているかも確認できます。</p></header>
    <ConnectFixer locale="ja" />
    <section className={styles.section}><h2>esptool の書き込みエラーと意味の早見表</h2>
      <table className={styles.table}><thead><tr>{["メッセージ", "意味", "最初に試すこと"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{ERROR_ORDER.map(id => { const guide = ERROR_GUIDES[id]; return <tr key={id}><th scope="row"><code>{guide.message}</code></th><td>{guide.title.ja}</td><td>{FIXES[guide.fixes[0]!].title.ja}</td></tr>; })}</tbody></table>
      <p className={styles.prose}><code>Timed out waiting for packet header</code> が表にないのは、<code>No serial data received.</code> と同じ不具合の古い表記だからです。esptool v2.8 は前者を、esptool v3.2 以降は後者を表示します。</p>
    </section>
    <section className={styles.section}><h2>ESP32 を手動でダウンロードモードにする手順</h2>
      <div className={styles.prose}>
        <ol className={styles.list}>
          <li><strong>BOOT</strong> ボタンを押したままにします。初代 ESP32 では GPIO0 が Low になります。</li>
          <li><strong>RESET</strong>（多くのボードでは <strong>EN</strong> と表記）を押して離します。</li>
          <li><strong>BOOT</strong> を離し、書き込みを始めます。</li>
        </ol>
        <p>それでも失敗する場合は、書き込みが始まるまで BOOT を押し続けます。初代 ESP32 では、シリアルブートローダーに入るには GPIO2 も未接続か Low である必要があります。書き込みの間は、GPIO2 につないだ部品を外してください。ESP32-C3 や ESP32-C6 などのチップでは起動モードを決めるピンが異なります。チップごとのピンは <a href={ESPTOOL_BOOT_MODE_URL} target="_blank" rel="noopener noreferrer">Espressif の起動モードのページ</a>で確認できます。</p>
        <h3>起動メッセージの読み方</h3>
        <p>ESP32 の ROM は、リセットのたびに 115200 baud で起動メッセージを出力します。Espressif の資料にあるダウンロードモードの例は <code>rst:0x1 (POWERON_RESET),boot:0x3 (DOWNLOAD_BOOT(UART0/UART1/SDIO_REI_REO_V2))</code> です。<code>DOWNLOAD_BOOT</code> は、チップが esptool からの通信を待っている状態です。<code>SPI_FAST_FLASH_BOOT</code> は、フラッシュに書き込まれたプログラムを起動した状態です。上の読み取り機能は、この 2 つの語を手がかりに判定します。</p>
      </div>
    </section>
    <section className={styles.section}><h2>書き込み先のポートがないとき</h2>
      <p className={styles.prose}>このページの対処は、ボードのシリアルポートが見えていることを前提にしています。接続してもポートが現れない場合は、<Link href="/ja/tools/esp32-port-finder">ESP32 のポートを探す</Link>でケーブルとポートを確認してください。Windows の「ほかのデバイス」にボードが表示される場合は、<Link href="/ja/tools/esp32-usb-driver-finder">ESP32 の USB ドライバーを調べる</Link>でチップと必要なドライバーがわかります。</p>
    </section>
    <section className={styles.section}><h2>このツールの仕組み</h2>
      <div className={styles.prose}>
        <p>ログの貼り付け欄は、esptool が表示するエラーメッセージを探します。メッセージの文言は esptool のソースコードから、原因と対処は Espressif の esptool トラブルシューティングと起動モードの資料から取っています。1 つのログに複数のメッセージがある場合は、より具体的なものを優先します。シリアルポートのエラーや「Wrong boot mode」の行は、一般的な「Failed to connect」よりも多くの手がかりになるためです。</p>
        <p>起動メッセージの読み取りは、デスクトップ版 Chrome 89 以降の Web Serial API を使います。選んだポートを 115200 baud で開き、最長 10 秒間受信して閉じます。ボードには 1 バイトも送信せず、書き込みもできません。リセットはボードのボタンで行います。</p>
        <p>ただし、シリアルポートを開くこと自体はボードに影響します。ポートを開くと、シリアルモニターを開いたときと同じように DTR と RTS の信号が有効になります。Espressif の自動リセット回路を備えたボードでは、通常これでチップがリセットされることはありません。<a href={ESPTOOL_BOOT_MODE_URL} target="_blank" rel="noopener noreferrer">Espressif の起動モードのページ</a>は、2 本の信号が同時に有効になった場合、この回路はチップをリセットしないと説明しています。一方、この 2 本が EN と GPIO0 に直接つながっているボードでは、このページが受信している間、チップがリセット状態のままになり、何も出力されないことがあります。ポートを開いたあと、このページがこの 2 本の信号を変更することはありません。</p>
        <p>ポートがチップ内蔵の USB（USB ベンダー ID <code>303a</code>）の場合は、RESET を押すとそのポートが切断されるため、読み取りはその時点で終わります。このページは読み取りを始める前にその旨を表示し、ポートが切断されても想定どおりの動作として扱います。</p>
        <p>このツールでわからないこともあります。配線の不良を直接調べることはできません。また、何も出力しないボードが壊れているとは限りません。初代 ESP32 では、GPIO15 を Low にすると ROM の起動メッセージが出なくなります。</p>
      </div>
    </section>
    <section className={styles.section}><h2>よくある質問</h2>
      {faq.map(([question, answer]) => <div className={styles.prose} key={question}><h3>{question}</h3><p>{answer}</p></div>)}
    </section>
    <section className={styles.section}><h2>出典</h2>
      <ul className={styles.list}>{FAILED_TO_CONNECT_SOURCES.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label.ja}</a></li>)}</ul>
    </section>
    <section className={styles.section}><h2>次の工作に進む</h2><div className={styles.actions}><Link className={styles.primary} href="/ja/tools/does-my-board-run-muse">手持ちのボードの対応状況を調べる</Link><Link className={styles.secondary} href="/ja/muse">Muse 対応ボードを見る</Link></div></section>
    <UtilitiesDirectory except={slug} />
  </div>;
}
