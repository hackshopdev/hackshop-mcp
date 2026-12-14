import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { DRIVER_FINDER_SOURCES, DRIVER_REFERENCE_ROWS, NEED_LABEL, usbDriverAnswer } from "@/lib/tools/usb-drivers";
import { DriverFinder } from "@/app/(en)/tools/esp32-usb-driver-finder/DriverFinder";
import { toolCopy, UtilitiesDirectory } from "../UtilitiesDirectory";

const slug = "esp32-usb-driver-finder";
const [, description] = toolCopy[slug]!;
const title = "CH340・CP2102 のドライバーはどれ？ ESP32 の USB チップを判別";
export const metadata = japaneseMetadata("/tools/" + slug, title, description);

const rows = DRIVER_REFERENCE_ROWS.map((row) => {
  const [vid, pid] = row.vidPid.split(":").map((part) => parseInt(part, 16));
  return { ...row, byOs: usbDriverAnswer(vid, pid).byOs };
});

const faq: Array<[string, string]> = [
  [
    "ESP32 に CH340 のドライバーは必要ですか？",
    "ボードに CH340 が載っている場合だけ必要です。CH340 の USB ID は 1a86:7523 です。Linux では追加するものはありません。カーネルの ch341 ドライバーがこの ID を登録しており、WCH もカーネル 2.6.24 から標準で入っていると説明しています。Windows と macOS では、ボードを接続してもポートが出ないときに WCH のドライバーを入れます。ESP32 内蔵の USB ポート（303a:1001）を使うボードには、CH340 は載っていません。",
  ],
  [
    "CH340 の公式ドライバーはどこから入手しますか？",
    "CH340 を製造しているのは WCH（Nanjing Qinheng Microelectronics）です。公式の入手先は WCH 自身のサイトで、英語版が wch-ic.com、中国語版が wch.cn です。macOS 用と Linux 用のドライバーは、GitHub の WCHSoftGroup でも公開されています。このページからのリンクは、これらに限っています。",
  ],
  [
    "CP2102 と CP210x は、どちらのドライバーを入れればよいですか？",
    "同じドライバーです。CP210x は Silicon Labs のチップ系列の名前で、CP2102、CP2102N、CP2104 はその一員です。いずれも Silicon Labs の CP210x VCP（Virtual COM Port）ドライバーを使います。Linux ではカーネルの cp210x ドライバーがこの系列に対応し、10c4:ea60 を出荷時の ID として登録しています。",
  ],
  [
    "Windows 11 で CP2102 のドライバーを入れるには？",
    "先にボードを接続します。Espressif は、ドライバーは通常 OS に含まれており、接続時に自動で入ると説明しています。次にデバイス マネージャーを開き、ボードが「ポート (COM と LPT)」にあれば完了です。「ほかのデバイス」にある場合は、Silicon Labs から CP210x VCP ドライバーを入手してインストールし、ボードを抜き差しします。",
  ],
  [
    "Mac で CH340 にドライバーは必要ですか？",
    "ボードを接続し、ターミナルで /dev/cu.* の一覧を確認します。新しいポートが増えない場合は、WCH の macOS 用ドライバーを入れます。WCH は対応環境を OS X 10.9〜10.15 と macOS 11 以降としており、導入後のポート名は wchusbserial に番号が付いた形になります。macOS に CH340 のドライバーが含まれていると明記した WCH や Apple の資料は確認できなかったため、このページでは「標準で入っている」とは説明していません。",
  ],
  [
    "CH9102 とは何ですか？ どのドライバーを使いますか？",
    "CH9102 は WCH の USB シリアル変換チップで、USB ID は 1a86:55d4 です。WCH は CH342・CH343 と同じ系列として扱い、USB CDC 規格に準拠していると説明しています。そのため Linux では標準の cdc-acm ドライバーで /dev/ttyACM* として動作します。WCH の macOS 用ドライバーも CH9102 に対応しています。Windows では、WCH のダウンロードページでこのチップ用のドライバーを探してください。",
  ],
  [
    "ESP32-S3 や C3 のボードに CH340 も CP2102 も載っていません。ドライバーは必要ですか？",
    "多くの場合は不要です。これらのチップは USB-Serial/JTAG ポートを内蔵しており、USB ID は 303a:1001 です。Espressif によると、Linux と macOS ではドライバーを手動で入れる必要はなく、Windows 10 以降ではインターネットに接続していれば自動で入ります。手動での導入が必要なのは Windows 7 と 8 だけです。",
  ],
  [
    "デバイス マネージャーの「ほかのデバイス」に「USB2.0-Serial」や「CP2102 USB to UART Bridge Controller」と表示されます。どうすればよいですか？",
    "Windows はボードを認識していますが、対応するドライバーがありません。ケーブルには問題がない状態です。その項目を右クリックして「プロパティ」を開き、「詳細」タブで「ハードウェア ID」を選んで、1 行目をこのページに貼り付けてください。チップ名と、メーカーのドライバーへのリンクが表示されます。インストール後にボードを抜き差しします。",
  ],
  [
    "ブラウザーの一覧にボードが出ないのはなぜですか？",
    "ブラウザーの一覧に出るのはシリアルポートです。パソコンがそのボードのシリアルポートを作っていない場合や、ボード自体を検出できていない場合は、一覧に出ません。OS 側の一覧（Windows はデバイス マネージャー、Linux は lsusb、macOS は「システム情報」）を確認し、ボードがあればその ID をこのページに貼り付けてください。OS 側にもなければ、ケーブルと差し込み口を確認します。",
  ],
  [
    "CH340 のドライバーを配布サイトなどから入手しても大丈夫ですか？",
    "ドライバーはチップのメーカーから入手してください。CH340・CH343・CH9102 は WCH、CP210x は Silicon Labs、FTDI のチップは FTDI です。Espressif の公式資料も、Silicon Labs と FTDI に直接リンクしています。このページからのリンクは、各メーカーのサイトと GitHub の公式アカウントに限っています。",
  ],
];

export default function Page() {
  return <div className={styles.page}>
    <header className={styles.hero}><Link href="/ja/tools">工作ツール一覧</Link><h1>{title}</h1><p>ESP32 を接続してブラウザーで USB の ID を読み取るか、デバイス マネージャー、<code>lsusb</code>、「システム情報」で確認した ID を貼り付けます。チップの名前（CH340、CP2102、CH9102、FTDI、または ESP32 内蔵の USB ポート）、お使いの OS でドライバーが必要かどうか、チップメーカーの入手先がわかります。</p></header>
    <DriverFinder locale="ja" />
    <section className={styles.section}><h2>USB ID とチップ別のドライバー早見表</h2>
      <p className={styles.prose}>USB 機器は、4 桁の 16 進数で表されるベンダー ID とプロダクト ID を持っています。この 2 つの番号から、USB の差し込み口と ESP32 の間にあるチップがわかり、チップによって必要なドライバーが決まります。チップ名は、各メーカーのドライバーに含まれる ID 表に合わせています。</p>
      <table className={styles.table}><thead><tr>{["USB ID", "チップ", "Windows", "macOS", "Linux"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.vidPid}><th scope="row"><code>{row.vidPid}</code></th><td>{row.chip}</td>
          {(["windows", "mac", "linux"] as const).map(os => <td key={os}>{NEED_LABEL[row.byOs[os].need].ja}</td>)}</tr>)}</tbody></table>
      <p className={styles.prose}>「ポートが出ないときだけ追加」は、先にボードを接続し、COM ポートや <code>/dev/cu.*</code> が現れない場合にだけメーカーのドライバーを入れる、という意味です。「ボードの資料で確認」は、チップメーカーの記載を確認できなかった組み合わせです。</p>
    </section>
    <section className={styles.section}><h2>ドライバーの次に確認すること</h2>
      <p className={styles.prose}>このページで確認できるのは、どのドライバーが必要かという点です。ポートが現れたら、<Link href="/ja/tools/esp32-port-finder">ESP32 のポートを探す</Link>で、どの COM ポートや <code>/dev/cu.*</code> を選ぶかを確認できます。ポートはあるのに書き込みが <code>Failed to connect</code> で止まる場合は、<Link href="/ja/tools/esp32-failed-to-connect">ESP32 に書き込めない原因を調べる</Link>にエラーを貼り付けてください。</p>
    </section>
    <section className={styles.section}><h2>このツールの仕組み</h2>
      <div className={styles.prose}>
        <p>読み取りボタンは Web Serial API を使います。Chrome ではバージョン 89 から、デスクトップ版（ChromeOS、Linux、macOS、Windows）で利用できます。ボタンを押すとブラウザーがシリアルポートの一覧を表示し、選んだポートについて <code>port.getInfo()</code> が USB のベンダー ID とプロダクト ID を返します。このページはポートを開かないため、ボードをリセットしたり、書き込んだりすることはありません。</p>
        <p>貼り付け欄は、同じ 2 つの番号をテキストから読み取ります。Windows のハードウェア ID は <code>USB\VID_xxxx&amp;PID_xxxx</code>、<code>lsusb</code> は <code>ID xxxx:xxxx</code>、macOS の「システム情報」は Vendor ID と Product ID の行で表示されます。Linux のカーネルログ（<code>idVendor=1a86, idProduct=7523</code>）、udev の <code>ID_VENDOR_ID</code> と <code>ID_MODEL_ID</code>、Arduino IDE の「ボード情報を取得」に出る <code>VID</code> と <code>PID</code> の行も読み取れます。</p>
        <p>読み取った ID を、チップメーカー自身のドライバーのソースコードと Espressif の資料から作成した表と照合し、各メーカーが OS ごとに説明している内容を表示します。貼り付けた内容がページの外に送信されることはありません。</p>
      </div>
    </section>
    <section className={styles.section}><h2>よくある質問</h2>
      {faq.map(([question, answer]) => <div className={styles.prose} key={question}><h3>{question}</h3><p>{answer}</p></div>)}
    </section>
    <section className={styles.section}><h2>出典</h2>
      <ul className={styles.list}>{DRIVER_FINDER_SOURCES.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label.ja}</a></li>)}</ul>
    </section>
    <section className={styles.section}><h2>次の工作に進む</h2><div className={styles.actions}><Link className={styles.primary} href="/ja/tools/esp32-port-finder">ESP32 のポートを探す</Link><Link className={styles.secondary} href="/ja/tools/esp32-failed-to-connect">書き込めない原因を調べる</Link></div></section>
    <UtilitiesDirectory except={slug} />
  </div>;
}
