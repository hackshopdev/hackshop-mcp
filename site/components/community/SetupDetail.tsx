import Link from "next/link";
import catalogue from "@/components/catalogue/catalogue.module.css";
import ui from "@/components/ui.module.css";
import { buildLevel, type SetupBuild } from "@/lib/community/builds";
import { SETUPS_JA } from "@/lib/community/setups-ja";
import { formatUsdRange } from "@/lib/tools/sources";
import type { Locale } from "@/lib/ui/nav";
import { LeadSplit } from "@/components/editorial/LeadPicture";
import { SetupPicture } from "./SetupPicture";
import { SetupVideo } from "./SetupVideo";
import styles from "./setup.module.css";

const COPY = {
  en: {
    eyebrow: "Full setup", untested: "Hackshop has not built this. Each step links to the page it came from.",
    get: "What you end up with", software: "The software", pairs: "Which hardware it runs on",
    pairsText: "Each pair below was shown working, either in the project’s own documentation or by someone else who built it.",
    project: "Documented by the project", owner: "Shown by someone who built it", source: "Source",
    steps: "Set it up", examples: "See it working", maker: "from the maker", other: "independent",
    noOther: "We found no independent example yet, only the maker’s own.",
    problems: "Problems people hit", parts: "Parts and cost", safety: "Before you start", projectLink: "Open the project",
    docs: "Read its documentation", all: "All open-source builds",
    licence: (name: string, date: string) => `Licence: ${name}. Checked on ${date}.`, unlicensed: "none stated",
  },
  ja: {
    eyebrow: "セットアップの詳細", untested: "Hackshop では実機で試していません。各手順には、もとになったページへのリンクがあります。",
    get: "できあがるもの", software: "使うソフトウェア", pairs: "動作するハードウェア",
    pairsText: "以下の組み合わせは、プロジェクトの公式資料か、実際に作った人の投稿で動作が示されています。",
    project: "プロジェクトの資料に記載", owner: "作った人が公開", source: "出典",
    steps: "セットアップ手順", examples: "動いている例", maker: "開発元による公開", other: "第三者による公開",
    noOther: "第三者の作例はまだ見つかっていません。開発元によるもののみです。",
    problems: "つまずきやすい点", parts: "部品と費用", safety: "始める前に", projectLink: "プロジェクトを開く",
    docs: "公式資料を読む（英語）", all: "オープンソース作品の一覧",
    licence: (name: string, date: string) => `ライセンス：${name}。確認日：${date}`, unlicensed: "記載なし",
  },
};

export function SetupDetail({ build, locale }: { build: SetupBuild; locale: Locale }) {
  const t = COPY[locale];
  const setup = build.setup;
  const ja = locale === "ja" ? SETUPS_JA[build.id] : undefined;
  const cost = build.est_cost_usd;
  const source = (url: string) => <a href={url} rel="noopener">{t.source} <span aria-hidden="true">↗</span></a>;
  return (
    <div className={`${ui.shell} ${catalogue.shell}`}>
      <header className={`${catalogue.hero} ${styles.hero}`}>
        <LeadSplit picture={<SetupPicture build={build} locale={locale} />}>
        <p className={ui.eyebrow}>{t.eyebrow}</p>
        <h1>{ja?.title ?? build.title}</h1>
        <p className={catalogue.lede}>{ja?.summary ?? build.summary}</p>
        <ul className={styles.facts}>
          <li>{buildLevel(build, locale)}</li>
          {cost && <li>{formatUsdRange(cost[0], cost[1])}</li>}
          <li>{build.license ?? t.unlicensed}</li>
        </ul>
        <p className={catalogue.note}>{t.untested}</p>
        </LeadSplit>
      </header>

      <section className={styles.section}><h2>{t.get}</h2><p>{ja?.result ?? setup.result}</p></section>

      <section className={styles.section} id="software">
        <h2>{t.software}</h2>
        <div className={styles.grid}>{setup.software.map((item, index) => (
          <div className={styles.card} key={item.name}>
            <h3><a href={item.url} rel="noopener">{item.name} <span aria-hidden="true">↗</span></a></h3>
            <p>{ja?.software[index] ?? item.role}</p>
          </div>
        ))}</div>
      </section>

      <section className={styles.section} id="hardware">
        <h2>{t.pairs}</h2><p>{t.pairsText}</p>
        <div className={styles.grid}>{setup.pairings.map((pair, index) => (
          <div className={styles.card} key={pair.hardware}>
            <h3>{pair.hardware}</h3>
            <p className={styles.with}>+ {pair.software}</p>
            <p>{ja?.pairings[index] ?? pair.result}</p>
            <p className={styles.tag}>{pair.shown_by === "owner" ? t.owner : t.project} · {source(pair.source_url)}</p>
          </div>
        ))}</div>
      </section>

      <section className={styles.section} id="steps">
        <h2>{t.steps}</h2>
        <ol className={styles.list}>{setup.steps.map((step, index) => (
          <li key={step.text}>{ja?.steps[index] ?? step.text} {source(step.source_url)}</li>
        ))}</ol>
      </section>

      {setup.examples.length > 0 && <section className={styles.section} id="examples">
        <h2>{t.examples}</h2>
        {setup.examples.every((example) => example.by_maker) && <p>{t.noOther}</p>}
        <div className={styles.grid}>{setup.examples.map((example, index) => (
          <article className={styles.card} key={example.url}>
            {example.kind === "video" && <SetupVideo url={example.url} title={example.title} locale={locale} />}
            <h3><a href={example.url} rel="noopener">{example.title} <span aria-hidden="true">↗</span></a></h3>
            <p>{ja?.examples[index] ?? example.shows}</p>
            <p className={styles.tag}>{example.by} · {example.by_maker ? t.maker : t.other}</p>
          </article>
        ))}</div>
      </section>}

      {setup.problems.length > 0 && <section className={styles.section} id="problems">
        <h2>{t.problems}</h2>
        <ul className={styles.list}>{setup.problems.map((problem, index) => (
          <li key={problem.text}>{ja?.problems[index] ?? problem.text} {source(problem.source_url)}</li>
        ))}</ul>
      </section>}

      <section className={styles.section} id="parts">
        <h2>{t.parts}</h2>
        <ul className={styles.list}>{build.hardware.map((part) => <li key={part.name}>{part.name}</li>)}</ul>
        {build.cost_note && <p>{ja?.cost_note ?? build.cost_note}</p>}
      </section>

      <section className={styles.section} id="safety">
        <h2>{t.safety}</h2>
        <ul className={styles.list}>{build.safety_notes.map((note, index) => <li key={note}>{ja?.safety_notes[index] ?? note}</li>)}</ul>
        <p>{t.licence(build.license ?? t.unlicensed, build.checked_at)}</p>
        <p>
          <a href={build.project_url} rel="noopener">{t.projectLink} ↗</a>
          {build.docs_url && build.docs_url !== build.project_url && <> · <a href={build.docs_url} rel="noopener">{t.docs} ↗</a></>}
          {" · "}<Link href={locale === "ja" ? "/ja/community/builds" : "/community/builds"}>{t.all}</Link>
        </p>
      </section>
    </div>
  );
}
