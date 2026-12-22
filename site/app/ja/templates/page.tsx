import { formatUsd } from "@/lib/tools/sources";
import Link from "next/link";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import styles from "@/components/japanese/japanese.module.css";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { TEMPLATES } from "@/lib/templates";
import { templatePicture } from "@/lib/template-pictures";

export const metadata = japaneseMetadata("/templates", "工作テンプレート", "手持ちの機器を活かせる工作を、部品の予算と難易度から選べます。");
const titles: Record<string, string> = {
  "muse-pocket-remote": "ポケットに入る Muse の音声リモコン", "muse-epaper-status-board": "Muse の情報を電子ペーパーに表示",
  "muse-air-quality-reporter": "Muse で空気の状態を確認", "muse-printer-watcher": "3D プリンターを見守るカメラ",
  "muse-linux-mini-pc": "ミニ PC を Muse のホームサーバーに", "old-phone-as-clock": "使わなくなったスマートフォンを置き時計に",
  "epaper-family-calendar": "電子ペーパーで家族の予定表", "ipad-smart-home-panel": "iPad を家電の操作パネルに",
  "tidbyt-now-playing": "Tidbyt に Spotify の曲名を表示", "pebble-time-dashboard": "Pebble Time に通知を表示",
  "boox-recipe-display": "BOOX Poke 3 を台所のレシピ画面に", "old-phone-baby-monitor": "手持ちのスマートフォンでベビーモニター",
  "old-phone-doorbell": "スマートフォンで玄関の呼び出しカメラ", "dslr-as-webcam": "デジタル一眼をウェブカメラに",
  "pi-zero-wildlife-cam": "Pi Zero W で野生動物の観察カメラ", "phone-spotify-speaker": "スマートフォンを Spotify Connect の再生機に",
  "laptop-music-server": "ノート PC を家庭用の音楽サーバーに", "roomba-as-robot": "Roomba の公開インターフェースで移動ロボット",
  "wyse-proxmox-node": "Wyse 5070 に Proxmox 環境を構築", "pi-print-server": "Pi Zero W でプリンターをネットワーク共有",
  "echo-dot-aux-speaker": "Echo Dot の音声を手持ちのスピーカーで再生",
  "router-as-pihole": "OpenWrt 対応ルーターで家庭用 DNS フィルター",
  "esp32-conference-badge": "ESP32 と電子ペーパーでイベント名札",
};
const notes: Record<string, string> = {
  "muse-pocket-remote": "本体のボタンを押して話しかけ、小さな画面で返事を読みます。",
  "muse-epaper-status-board": "壁掛け表示に向いた構成です。購入前にパネルの色数と型番を確認してください。",
  "muse-air-quality-reporter": "計測したい項目が搭載センサーに含まれるか、Indicator の型番を確認してください。",
  "muse-printer-watcher": "カメラでプリンターの様子を確認する案です。設置位置と対応する SDK の設定を確認してください。",
  "muse-linux-mini-pc": "使わなくなったミニ PC を再利用します。OS と Bluetooth LE の対応状況が選定条件です。",
  "old-phone-as-clock": "余っている端末を台に置き、大きな文字で時刻を表示します。",
  "epaper-family-calendar": "キッチンなど家族がよく通る場所に、予定を表示する構成です。",
  "ipad-smart-home-panel": "使いたい家電アプリが手持ちの iPadOS で動くか、最初に確かめます。",
  "tidbyt-now-playing": "再生中の曲名を小さなピクセルディスプレイで確認できます。",
  "pebble-time-dashboard": "時計とスマートフォンの組み合わせで使える通知機能を確認します。",
  "boox-recipe-display": "調理中に読みやすい文字サイズでレシピを表示します。",
  "old-phone-baby-monitor": "手持ちの端末を家庭内モニターとして利用する案です。",
  "old-phone-doorbell": "来訪者の呼び出しを確認する端末として再利用します。",
  "dslr-as-webcam": "対応する映像出力とキャプチャー機器を確認してから接続します。",
  "pi-zero-wildlife-cam": "カメラモジュールを使い、庭に来る動物を観察します。",
  "phone-spotify-speaker": "再生用の端末と普段操作する端末を分けて使います。",
  "laptop-music-server": "自分の音楽ライブラリーを家庭内の端末で再生する構成です。",
  "roomba-as-robot": "対象機種がメーカーの Open Interface に対応しているか確認します。",
  "wyse-proxmox-node": "余った小型端末に仮想環境を用意します。メモリーとストレージの容量を確認してください。",
  "pi-print-server": "USB プリンターを家庭内で共有します。先にプリンターのドライバー対応を確認してください。",
  "esp32-conference-badge": "イベントで使う名前やプロフィールを電子ペーパーに表示します。",
  "echo-dot-aux-speaker": "3.5 mm 音声出力のある第 2・第 3 世代モデルからアンプに接続する構成です。",
  "router-as-pihole": "OpenWrt の対応表で本体のリビジョンと容量を確認します。この構成には OpenWrt の adblock パッケージを使います。",
};
const labels = { official: "公式 SDK 対応", verified: "コミュニティの製作資料あり", iffy: "条件あり", experimental: "試作案" };

export default function Page() {
  return <div className={styles.page}><header className={styles.hero}><h1>工作テンプレート</h1><p>作りたいものから選んで、部品と手順を自分の工作に保存できます。金額は送料と工具を除いた米ドルの概算です。</p></header>
    <div className={styles.grid}>{TEMPLATES.map(t => {
      const recipe = hardwareRecipeCopy[t.slug];
      const title = recipe?.title ?? titles[t.slug];
      if (!title) return null;
      const picture = templatePicture(t);
      return <article key={t.slug} className={styles.card}>{picture && <ProductTile deviceId={picture} name="" className={styles.cardPicture} sizes="(max-width: 640px) 92vw, 360px" />}<h2>{title}</h2>{recipe ? <p>{recipe.intro} {recipe.limit}</p> : <p>{notes[t.slug]}</p>}
        <p>{labels[t.viability]} · 難易度 {t.difficulty}/5 · {formatUsd(t.est_cost_usd.min)}～{formatUsd(t.est_cost_usd.max)}</p>
        {t.est_setup_hours_max && <p>準備時間の目安　{t.est_setup_hours_min}～{t.est_setup_hours_max} 時間</p>}
        <div className={styles.actions}>
          {recipe && <Link href={`/ja/builds/${t.slug}`}>詳しい作り方</Link>}
          {t.device_id && <StartBuildButton deviceId={t.device_id} idea={title} source="template" label="この工作を保存" busyLabel="保存中…" className={styles.secondary} />}
          {t.category === "agents" ? <Link href={`/ja?idea=${encodeURIComponent(title)}#start`}>ボードを比較する</Link> :
            <Link href={`/?scout=${encodeURIComponent(t.prompt)}#scout`}>この案で機器を探す（英語）</Link>}
        </div></article>;
    })}</div></div>;
}
