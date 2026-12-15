import { GuideShelf } from "@/components/robot-guides/Guides";
import Image from "next/image";
import Link from "next/link";
import { BenchProjectLinks } from "@/components/bench/BenchProjectLinks";
import { GadgetPlanner } from "@/components/GadgetPlanner";
import { TellMyAgent } from "@/components/TellMyAgent";
import styles from "@/components/japanese/japanese.module.css";
import { boardPath } from "@/lib/board-slugs";
import { generalPromptJa } from "@/lib/japanese/PlannerCopy";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { getMusePageData } from "@/lib/muse-page";
import { difficultyMap } from "@/lib/ui/difficulty";
import home from "../(en)/home.module.css";

export const metadata = japaneseMetadata("/", "Hackshop｜AI ガジェットを作ろう", "Muse を机やポケットで使うためのボードを探せます。欲しい機能と予算で候補を比べ、部品と組み立て手順を保存しましょう。");

const examples = [
  { id: "m5stack-sticks3", title: "持ち歩ける音声リモコン" },
  { id: "waveshare-esp32-s3-touch-amoled-1-75c", title: "机に置く丸型タッチディスプレイ" },
  { id: "seeed-sensecap-indicator", title: "部屋の空気を見守るモニター" },
];

export default function JapaneseHome() {
  const { esp32 } = getMusePageData();
  return (
    <div className={styles.page}>
      <section className={`${styles.hero} ${home.hero}`}>
        <div className={home.heroCopy}>
          <p className={styles.eyebrow}>Muse Gadgets SDK で始める電子工作</p>
          <h1>机の上に、<br />自分だけの AI を。</h1>
          <p className={home.lede}>話しかけるリモコン、予定が見える小さな画面。作りたいものからボードを選び、必要な部品をそろえて、Muse を身近な道具にしてみませんか。</p>
          <div className={styles.actions}>
            <a className={styles.primary} href="#start">条件からボードを探す</a>
            <Link className={styles.secondary} href="/ja/projects">保存した製作プラン</Link>
          </div>
          <p className={styles.meta}>無料・オープンソース。アカウントなしで始められます。</p>
        </div>
        <figure style={{ margin: 0 }}>
          <Link href="/ja/muse/waveshare-amoled-1-75c">
            <Image src="/renders/waveshare-esp32-s3-touch-amoled-1-75c/hero.webp" width={960} height={720}
              sizes="(max-width: 760px) 92vw, 510px" priority alt="Waveshare の丸型タッチディスプレイのレンダリング" />
          </Link>
          <figcaption className={styles.meta}>Waveshare ESP32-S3 Touch AMOLED 1.75C · 3D レンダリング</figcaption>
        </figure>
      </section>
      <section className={`${styles.section} ${home.plannerSection}`} id="start">
        <GadgetPlanner locale="ja" source="home_ja" readQuery difficulties={difficultyMap()} />
      </section>
      <GuideShelf locale="ja" />
        <BenchProjectLinks locale="ja" />
      <p><Link href="/ja/displays/kitchen-calendar">古いiPad mini 4でキッチン用の家族カレンダーを作る →</Link></p>
      <section className={styles.section} id="boards">
        <h2>作りたいものからボードを見る</h2>
        <div className={styles.grid}>
          {examples.map(({ id, title }) => {
            const row = esp32.boards.find(({ device }) => device.id === id);
            if (!row) return null;
            return <article className={styles.card} key={id}>
              <Link href={`/ja${boardPath(id) ?? `/build/${id}`}`}>
                <Image src={`/renders/${id}/hero.webp`} width={540} height={405} sizes="(max-width: 700px) 90vw, 340px" alt={`${row.device.name} のレンダリング`} />
                <h3>{title}</h3><p>{row.device.name}</p>
              </Link>
              {row.docsUrl && <a href={row.docsUrl}>SDK の対応資料（英語）</a>}
            </article>;
          })}
        </div>
        <Link className={styles.secondary} href="/ja/muse">Muse 対応ボードを比較する</Link>
      </section>
      <section className={styles.section}>
        <TellMyAgent locale="ja" variant="hero" surface="home_hero_ja" badge="AI と一緒に作る"
          title="使い慣れた AI に製作を相談する" blurb="依頼文を渡すと、用途に合うボードや必要な部品について日本語で相談できます。"
          prompt={generalPromptJa} />
      </section>
      <section className={styles.section} id="use-with-your-agent">
        <h2>MCP で Hackshop に接続する</h2>
        <p>MCP 対応クライアントでリモートサーバーを追加し、下記の URL を入力してください。接続後、作りたい端末と予算を伝えると、ボードの検索や製作プランの取得ができます。</p>
        <p><code>https://www.hackshop.dev/mcp</code></p>
        <h3>動作を確認する</h3>
        <p>新しいチャットで Hackshop コネクタがオンになっていることを確かめてから、次のように頼んでください（Claude Code なら先に <code>claude mcp list</code> で hackshop が接続済みと表示されるか確認できます）。</p>
        <p><code>hackshopのツールを使って、机に置ける音声アシスタントを計画して</code></p>
        <p>正しく動いていれば、AI が hackshop のツール（<code>plan_gadget</code> など）を呼び出し、価格付きのボード候補を返すか、置き場所・話しかけ方・センサー・予算について質問してきます。ツールを使わずに AI 自身の知識だけで答える場合は、そのチャットでコネクタがオフになっているか、アプリを再起動する必要があります。サーバーが動いているかは、ブラウザで <a href="/mcp">https://www.hackshop.dev/mcp</a> を開いて確認できます。</p>
        <a href="/agents.md">エージェント向けの利用ガイド（英語）</a>
      </section>
    </div>
  );
}
