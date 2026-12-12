import Link from "next/link";
import styles from "./ipad-mini-dashboard.module.css";

export const ipadDashboardSlug = "ipad-mini-4-browser-dashboard";
const original = "https://x.com/fhlcreative/status/2131134259947581730";

export function IpadMiniDashboard({ locale }: { locale: "en" | "ja" }) {
  const ja = locale === "ja";
  const steps = ja ? [
    "背面の型番を確認します。iPad mini 4はWi-Fi版がA1538、セルラー対応版がA1550です。",
    "iPadのSafariで下の作例を開き、時計が進むことを確認します。",
    "よく使うカレンダーか稼働状況のページを一つ登録します。タップして開き、戻って再読み込みしてもリンクが残ることを確認します。",
  ] : [
    "Check the number on the back. A1538 is the Wi-Fi iPad mini 4, and A1550 is the Wi-Fi + Cellular model.",
    "Open the starter below in Safari on the iPad and watch the clock advance.",
    "Add a link to a calendar or status page you use. Tap it, return to the starter, then reload to check that the shortcut is still there.",
  ];
  return <section className={styles.project} aria-labelledby="dashboard-starter">
    <figure><img src="/renders/apple-ipad-mini-4/hero.webp" alt={ja ? "横向きのiPad mini 4に卓上パネルを表示した3Dイメージ" : "Illustrated iPad mini 4 in landscape with a desk dashboard"} width={960} height={720} />
      <figcaption>{ja ? "Hackshopによる3Dレンダリング" : "Hackshop concept render"}</figcaption>
    </figure>
    <div>
      <h2 id="dashboard-starter">{ja ? "手持ちのiPadで試す" : "Try a browser dashboard on your iPad"}</h2>
      <p>{ja ? "Philさん（@fhlcreative）は2015年のiPad mini 4に、時計・天気・予定表・サイトの稼働状況・エージェントの画面・顧客からの変更依頼を集めました。本人はOpusでOmarchyを導入し、自分の端末ではiPadOSに代えてLinuxを動かしたと説明しています。" : "Phil (@fhlcreative) brought his old tablet back into use as a desk display. He credits Opus and Omarchy. In a follow-up, he says his iPad runs Linux in place of iPadOS."} <a href={original}>{ja ? "Philさんの投稿を見る" : "See Phil’s original dashboard"}</a></p>
      <p>{ja ? "PhilさんはOrchard Linuxチームにも謝意を示しています。Hackshopでこの導入手順の実機検証は行っていません。" : "Phil also credits the Orchard Linux team. Hackshop has yet to reproduce his installation on this model."} <a href="https://x.com/fhlcreative/status/2131432914990895386">{ja ? "実機に関する本人の補足" : "Phil’s on-device clarification"}</a> · <a href="https://x.com/fhlcreative/status/2131349968363417607">{ja ? "Orchard Linuxへの言及" : "Orchard Linux credit"}</a></p>
      <p>{ja ? "Philさんは、iPadOSでウェブページを開く方法でも十分だと補足しています。Hackshopの作例では、時計を表示して自分で登録したリンクをこのブラウザーに保存します。" : "Phil agreed that a web page on iPadOS would also work for this purpose. Hackshop’s browser starter shows a clock and stores your own shortcuts on this device."} <a href="https://x.com/fhlcreative/status/2131464117848301933">{ja ? "ブラウザー版についての本人のコメント" : "Read Phil’s comment on the browser approach"}</a></p>
      <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
      <a className={styles.open} href={"/samples/ipad-mini-4/dashboard.html" + (ja ? "?lang=ja" : "")}>{ja ? "卓上ダッシュボードを開く" : "Open the desk dashboard"} →</a>
      <Link className={styles.device} href={(ja ? "/ja" : "") + "/displays/kitchen-calendar"}>{ja ? "家族用カレンダーの作り方とスタンドの図面" : "Build a family calendar with this iPad and print a stand"} →</Link>
      <Link className={styles.device} href={(ja ? "/ja" : "") + "/devices/apple-ipad-mini-4"}>{ja ? "機種情報とユーザーの評価" : "See device details and owner reviews"}</Link>
    </div>
  </section>;
}
