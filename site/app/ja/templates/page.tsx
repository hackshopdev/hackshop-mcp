import Link from "next/link";
import { StartBuildButton } from "@/components/StartBuildButton";
import styles from "@/components/japanese/japanese.module.css";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { TEMPLATES } from "@/lib/templates";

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
  "esp32-conference-badge": "ESP32 と電子ペーパーでイベント名札",
};
const labels = { official: "公式 SDK 対応", verified: "コミュニティの製作資料あり", iffy: "条件あり", experimental: "試作案" };

export default function Page() {
  return <div className={styles.page}><header className={styles.hero}><h1>工作テンプレート</h1><p>作りたいものから選んで、部品と手順を自分の工作に保存できます。金額は送料と工具を除いた米ドルの概算です。</p></header>
    <div className={styles.grid}>{TEMPLATES.map(t => {
      const recipe = hardwareRecipeCopy[t.slug];
      const title = recipe?.title ?? titles[t.slug];
      if (!title) return null;
      return <article key={t.slug} className={styles.card}><h2>{title}</h2>{recipe && <p>{recipe.intro} {recipe.limit}</p>}
        <p>{labels[t.viability]} · 難易度 {t.difficulty}/5 · ${t.est_cost_usd.min}～${t.est_cost_usd.max}</p>
        {t.est_setup_hours_max && <p>準備時間の目安　{t.est_setup_hours_min}～{t.est_setup_hours_max} 時間</p>}
        <div className={styles.actions}>
          {recipe && <Link href={`/ja/builds/${t.slug}`}>詳しい作り方</Link>}
          {t.device_id && <StartBuildButton deviceId={t.device_id} idea={title} source="template" label="この工作を保存" busyLabel="保存中…" className={styles.secondary} />}
          {t.category === "agents" ? <Link href={`/ja/?idea=${encodeURIComponent(title)}#start`}>ボードを比較する</Link> :
            <Link href={`/?scout=${encodeURIComponent(t.prompt)}#scout`}>この案で機器を探す（英語）</Link>}
        </div></article>;
    })}</div></div>;
}
