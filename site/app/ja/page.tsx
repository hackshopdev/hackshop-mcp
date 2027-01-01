import Image from "next/image";
import Link from "next/link";
import { GadgetPlanner } from "@/components/GadgetPlanner";
import { ResumeBuild } from "@/components/home/ResumeBuild";
import { LessonInvite } from "@/components/lessons/LessonLinks";
import { HomeProjects } from "@/components/home/HomeProjects";
import { UseCaseLinks } from "@/components/use-cases/UseCases";
import { TellMyAgent } from "@/components/TellMyAgent";
import { HomeLinks } from "@/components/hero/HomeLinks";
import { RotatingHero } from "@/components/hero/RotatingHero";
import { heroCopy, heroItems } from "@/components/hero/hero-items";
import { NewArrivals } from "@/components/whats-new/WhatsNew";
import styles from "@/components/japanese/japanese.module.css";
import { boardPath } from "@/lib/board-slugs";
import { generalPromptJa, testPromptJa } from "@/lib/japanese/PlannerCopy";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { getMusePageData } from "@/lib/muse-page";
import { difficultyMap } from "@/lib/ui/difficulty";
import home from "../(en)/home.module.css";

export const metadata = japaneseMetadata("/", "Hackshop｜AIを、冷蔵庫に。机の上に。ポケットに。", "AI を置きたい場所を選ぶと、使えるボード、部品、組み立て手順が見つかります。冷蔵庫のカレンダー、机の相棒、キーホルダー、ポケット、古い Echo まで。");

const examples = [
  { id: "m5stack-sticks3", title: "持ち歩ける音声リモコン" },
  { id: "waveshare-esp32-s3-touch-amoled-1-75c", title: "机に置く丸型タッチディスプレイ" },
  { id: "seeed-sensecap-indicator", title: "部屋の空気を見守るモニター" },
];

export default function JapaneseHome() {
  const { esp32 } = getMusePageData();
  return (
    <div className={styles.page}>
      <ResumeBuild locale="ja" />
      <RotatingHero
        items={heroItems("ja")}
        lead={heroCopy.ja.lead}
        accessible={heroCopy.ja.accessible}
        labels={{ pause: heroCopy.ja.pause, play: heroCopy.ja.play, list: heroCopy.ja.listLabel, see: heroCopy.ja.see }}
        lang="ja"
        before={<HomeLinks locale="ja" />}
      >
        <p className={home.lede}>作例を選ぶと、おすすめのボード、部品表、組み立て手順、AIに渡せる指示書が見つかります。</p>
        <div className={styles.actions}>
          <a className={styles.primary} href="#start">ボードを探す</a>
          <Link className={styles.secondary} href="/ja/uses">作例を見る</Link>
        </div>
        <p className={styles.meta}>無料・オープンソース。アカウントなしで始められます。</p>
      </RotatingHero>
      <LessonInvite locale="ja" />
      <UseCaseLinks locale="ja" source="home" />
      <HomeProjects locale="ja" />
      <NewArrivals locale="ja" />
      <section className={styles.section}>
        <TellMyAgent locale="ja" variant="hero" surface="home_hero_ja" badge="AI と一緒に作る"
          title="使い慣れた AI に製作を相談する" blurb="依頼文を渡すと、AI がまず「AIに何をしてほしいか、どこで使いたいか」を聞き、合う使い方とボード、必要な部品を日本語で提案します。"
          prompt={generalPromptJa} showPrompt={false} />
      </section>
      <section className={`${styles.section} ${home.plannerSection}`} id="start">
        <GadgetPlanner locale="ja" source="home_ja" readQuery difficulties={difficultyMap()} />
      </section>
      <section className={styles.section} id="boards">
        <h2>作りたいものからボードを見る</h2>
        <p>Museで使える{esp32.boards.length}種類のESP32ボードと<Link href="/ja/muse#linux">対応するRaspberry Pi</Link>を比較できます。</p>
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
      <section className={styles.section} id="use-with-your-agent">
        <h2>MCP で Hackshop に接続する</h2>
        <p>MCP 対応クライアントでリモートサーバーを追加し、下記の URL を入力してください。接続後は、AIに何をしてほしいか（冷蔵庫に家族のカレンダー、机の上の相棒など）から話し始めると、合う<Link href="/ja/uses">使い方のページ</Link>とボード、製作プランが見つかります。</p>
        <p><code>https://www.hackshop.dev/mcp</code></p>
        <h3>動作を確認する</h3>
        <p>新しいチャットで Hackshop コネクタがオンになっていることを確かめてから、次のように頼んでください（Claude Code なら先に <code>claude mcp list</code> で hackshop が接続済みと表示されるか確認できます）。</p>
        <p><code>{testPromptJa}</code></p>
        <p>正しく動いていれば、AI が hackshop のツール（<code>intake_gadget</code> や <code>plan_gadget</code>）を呼び出し、まず「AIに何をしてほしいですか？」と、冷蔵庫のカレンダーや机の相棒などの例を挙げて聞いてきます。答えると、合う使い方のページとボードを示し、そのあと話しかけ方・センサー・予算のうち未定のものだけを質問します。ツールを使わずに AI 自身の知識だけで答える場合は、そのチャットでコネクタがオフになっているか、アプリを再起動する必要があります。サーバーが動いているかは、ブラウザで <a href="/mcp">https://www.hackshop.dev/mcp</a> を開いて確認できます。</p>
        <a href="/agents.md">エージェント向けの利用ガイド（英語）</a>
      </section>
    </div>
  );
}
