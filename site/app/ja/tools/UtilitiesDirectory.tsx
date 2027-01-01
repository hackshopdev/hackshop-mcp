import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { ToolPicture } from "@/components/tools/ToolPicture";
import { TOOLS } from "@/lib/tools/catalog";

export const toolCopy: Record<string, [string, string]> = {
  "esp32-port-finder": ["ESP32 の USB ポートを探す", "Windows、macOS、Linux で USB 接続前後の一覧を比べ、Arduino IDE で選ぶ ESP32 のポートを確認。COM ポートが表示されない場合のケーブルやドライバーの確認手順も紹介します。"],
  "esp32-usb-driver-finder": ["ESP32 の USB ドライバーを調べる", "ESP32 を接続してブラウザーで USB の ID を読み取り、CH340・CP2102・CH9102・FTDI のどのチップかを判別。Windows・macOS・Linux で必要なドライバーと、チップメーカーの入手先を確認できます。"],
  "esp32-failed-to-connect": ["ESP32 に書き込めない原因を調べる", "ESP32 への書き込みが「Failed to connect」で止まるときに、esptool や Arduino IDE のエラーを貼り付けて原因と対処を確認。ブラウザーで起動メッセージを読み取ることもできます。"],
  "does-my-board-run-muse": ["手持ちのボードは Muse に対応？", "型番から Muse Gadgets SDK の対応状況を調べ、機種別の資料に進めます。"],
  "muse-board-picker": ["用途から Muse ボードを選ぶ", "置き場所、操作方法、センサー、予算の4項目で、最大3機種の特徴と部品代を比較します。条件に合うボードがなければ、どこを変えれば選べるか分かります。"],
  "3d-print-cost-calculator": ["3D プリントの費用を比較", "部品数と重量から、プリンター購入、外注、図書館、工作施設での初年度費用を比較します。金額は米ドルで、施設料金には米国の例を使います。"],
};

export function UtilitiesDirectory({ except }: { except?: string }) {
  return <div className={styles.grid}>{TOOLS.filter(tool => tool.slug !== except).map(tool =>
    <article key={tool.slug} className={styles.card}>
      {except ? null : <ToolPicture slug={tool.slug} spaced />}
      <h2><Link href={"/ja" + tool.path}>{toolCopy[tool.slug]?.[0]}</Link></h2>
      <p>{toolCopy[tool.slug]?.[1]}</p>
    </article>)}</div>;
}
