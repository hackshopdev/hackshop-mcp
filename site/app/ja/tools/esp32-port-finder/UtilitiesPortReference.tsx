import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import ports from "@/app/(en)/tools/esp32-port-finder/ports.module.css";
import { PortText } from "@/app/(en)/tools/esp32-port-finder/PortText";
import { identifyUsbSerialChip } from "@/lib/tools/serial-ports";
import { portExample } from "@/app/(en)/tools/_components/UtilitiesPortCopy";

const chips = [
  ["ESP32 ネイティブ USB", 0x303a, 0x1001], ["CH340", 0x1a86, 0x7523], ["CH342（2 ポート）", 0x1a86, 0x55d2],
  ["CH343", 0x1a86, 0x55d3], ["CH9102", 0x1a86, 0x55d4], ["CP210x", 0x10c4, 0xea60], ["FTDI", 0x0403, 0x6001],
] as const;

export function UtilitiesPortReference() {
  return <section className={styles.section}><h2>USB チップ別のポート名早見表</h2>
    <p>Arduino IDE のポート欄が空なら、まず OS の一覧を確認します。電源ランプだけが点灯する場合は、データ通信に使ったことのあるケーブルで接続し直してください。</p>
    <table className={`${styles.table} ${ports.portTable} ${ports.portTableJa}`}><thead><tr>{["チップ", "VID:PID", "macOS", "Linux", "Windows"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{chips.map(([label, vid, pid]) => {
        const match = identifyUsbSerialChip(vid, pid);
        return <tr key={label}><th scope="row">{label}</th><td><code><PortText text={`${match.vidHex}:${match.pidHex}`} /></code></td>
          {(["mac", "linux", "windows"] as const).map(os => <td key={os}><PortText text={portExample(match.portByOs[os])} /></td>)}</tr>;
      })}</tbody></table>
    <h3>Windows の「ほかのデバイス」に表示される場合</h3>
    <p>機器名に警告が付くときは、ボードの USB チップにドライバーが必要です。<Link href="/ja/tools/esp32-usb-driver-finder">ESP32 の USB ドライバーを調べる</Link>で、USB の ID からチップと OS 別のドライバーを確認できます。インストール後は USB を抜き差しし、「ポート (COM と LPT)」に割り当てられた番号を確認してください。</p>
    <p>ポートはあるのに書き込みが <code>Failed to connect</code> で止まる場合は、<Link href="/ja/tools/esp32-failed-to-connect">ESP32 に書き込めない原因を調べる</Link>にエラーを貼り付けてください。</p>
    <h3>SenseCAP Watcher で 2 つのポートが見える場合</h3>
    <p>底面の USB-C に接続すると、CH342 ブリッジがカメラ用と ESP32-S3 用のポートを公開します。macOS で末尾が 3 のポートが ESP32-S3 用です。書き込み前に機種固有のバックアップ手順を確認してください。なお、WCH 自身のドライバーでは、2 ポートの CH342 の ID は 1a86:55d2、1a86:55d3 は 1 ポートの CH343 です。当サイトでは Watcher の実機で ID を確認していないため、ID の数値ではなく、ポートが 2 つ見えることを手がかりにしてください。</p>
    <div className={styles.actions}><Link className={styles.secondary} href="/ja/models/seeed-sensecap-watcher">Watcher のコネクター位置を 3D で見る</Link><Link href="/ja/build/seeed-sensecap-watcher">Watcher の製作手順</Link><Link href="/ja/firmware">機種別のファームウェア資料</Link></div>
  </section>;
}
