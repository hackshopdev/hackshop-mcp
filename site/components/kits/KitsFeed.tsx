import Link from "next/link";
import { TellMyAgent } from "@/components/TellMyAgent";
import { LanguageSwitchLink } from "@/components/lang/LanguageSwitchLink";
import { WorkbenchBand } from "@/components/workbench/WorkbenchBand";
import ui from "@/components/ui.module.css";
import { KIT_AGENT_PROMPT } from "@/lib/agent-prompts";
import { hasJapaneseKit, starterTitleJa } from "@/lib/kits/japanese";
import { costLabel, kitPath, kitStructuredData, kitUrl, SITE_URL } from "@/lib/kits/present";
import type { KitEntry } from "@/lib/kits/types";
import { AgentPlans, type AgentPlanView } from "./AgentPlans";
import { KitCard } from "./KitCard";
import styles from "./kits.module.css";

export function kitsJsonLd(kits: ReadonlyArray<KitEntry>, locale: "en" | "ja" = "en") {
  const ja = locale === "ja";
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: ja ? "入門キット" : "Starter kits",
    inLanguage: locale,
    url: `${SITE_URL}${ja ? "/ja" : ""}/kits`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: kits.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: ja && hasJapaneseKit(entry) ? starterTitleJa : entry.kit.header.title,
        url: ja && hasJapaneseKit(entry) ? `${SITE_URL}/ja${kitPath(entry.slug)}` : kitUrl(entry.slug),
      })),
    },
  };
}

/** Let visitors inspect the actual projects before asking them to contribute. */
export function KitsFeed({
  kits,
  plans,
  source,
  now,
}: {
  kits: ReadonlyArray<KitEntry>;
  plans: ReadonlyArray<AgentPlanView>;
  source: "live" | "seed";
  now?: Date;
}) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: kitStructuredData(kitsJsonLd(kits)) }} />
      <section className={styles.hero}>
        <h1>Starter kits</h1>
        <p>
          A kit is one file, kit.md, with parts, prices, wiring and a check for each step.
          Follow along here or give the file to your coding agent.
        </p>
        <div className={styles.jump}>
          <Link href="/templates">Browse project templates</Link>
          <LanguageSwitchLink to="ja" href="/ja/kits">日本語の入門キット</LanguageSwitchLink>
        </div>
      </section>

      <section className={styles.collection} aria-labelledby="kits-heading">
        {kits.length !== 1 && (
          <div className={styles.sectionHead}>
            <h2 id="kits-heading">Choose a kit</h2>
            {kits.length > 1 && <p>{kits.length} kits, newest first</p>}
          </div>
        )}
        {source === "seed" ? (
          <p className={styles.notice} role="status">
            Community kits could not load, so this shows the starter kits only.
          </p>
        ) : null}
        {kits.length === 0 ? (
          <div className={styles.empty}>
            <h3>No kits yet</h3>
            <p>Try a <Link href="/templates">project template</Link> or turn your own project into a kit.</p>
          </div>
        ) : (
          <ol className={styles.list} aria-label="Kits, newest first">
            {kits.map((entry) => (
              <li key={entry.slug}>
                <KitCard entry={entry} single={kits.length === 1} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className={styles.actions}>
        <Link className={ui.btnSecondary} href="/kits/new">Share your kit</Link>
        <a className={ui.btnSecondary} href="/kits/format.md">Read the kit format</a>
      </div>
      <TellMyAgent
        prompt={KIT_AGENT_PROMPT}
        surface="kits_index"
        variant="hero"
        badge="Make a kit"
        title="Turn your project into a kit"
        blurb="Give this prompt to an agent that can see your project. Check its kit.md for private details before sharing."
        className={styles.promptCard}
      />
      <AgentPlans plans={plans} now={now} />
      <WorkbenchBand slug="macro-pad" />
    </>
  );
}

/** The Japanese collection starts with the translated plan. Other published
 * kits retain the maker's own title and point to their English page. */
export function JapaneseKitsFeed({ kits, source }: {
  kits: ReadonlyArray<KitEntry>;
  source: "live" | "seed";
}) {
  const starter = kits.find(hasJapaneseKit);
  const english = kits.filter(entry => !hasJapaneseKit(entry));
  const ordered = starter ? [starter, ...english] : english;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: kitStructuredData(kitsJsonLd(ordered, "ja")) }} />
      <section className={styles.hero}>
        <h1>入門キット</h1>
        <p>部品をそろえて自分で作るための工作プランです。部品表と接続図を見ながら、手順ごとに動作を確認できます。部品の販売・発送はありません。</p>
        <div className={styles.jump}>
          <Link href="/ja/templates">工作テンプレートを見る</Link>
          <LanguageSwitchLink to="en" href="/kits">Starter kits in English</LanguageSwitchLink>
        </div>
      </section>
      {starter && (
        <section className={styles.collection} aria-labelledby="kits-heading">
          <ul className={styles.list} aria-label="日本語の工作プラン">
            <li><KitCard entry={starter} single locale="ja" /></li>
          </ul>
          <p className={styles.totalNote}>部品代は米ドルでの概算です。購入前に販売店で価格と送料をご確認ください。</p>
        </section>
      )}
      {source === "seed" && (
        <p role="status" className={styles.totalNote}>投稿されたキットを読み込めませんでした。しばらくしてからもう一度お試しください。</p>
      )}
      {english.length > 0 && (
        <section className={styles.block} aria-labelledby="english-kits">
          <h2 id="english-kits">ほかの工作プラン（英語）</h2>
          <ul className={styles.plans}>
            {english.map(entry => (
              <li className={styles.plan} key={entry.slug}>
                <Link href={kitPath(entry.slug)} hrefLang="en" lang="en">{entry.kit.header.title}</Link>
                <span className={styles.planMeta}>{costLabel(entry.kit.header)} · 英語</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={styles.block}>
        <h2>自分の工作を共有する</h2>
        <p>投稿フォームとファイル形式の説明は英語です。公開前に内容を確認します。パスワードや個人情報は含めないでください。</p>
        <div className={styles.actions}>
          <Link className={ui.btnSecondary} href="/kits/new" hrefLang="en">投稿する（英語）</Link>
          <a className={ui.btnSecondary} href="/kits/format.md" hrefLang="en">kit.md の書き方（英語）</a>
        </div>
      </section>
    </>
  );
}
