import { More } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import { BUILD_GROUPS, COMMUNITY_BUILDS, groupOf, type CommunityBuild } from "@/lib/community/builds";
import { formatUsdRange } from "@/lib/tools/sources";
import type { Locale } from "@/lib/ui/nav";
import styles from "./builds.module.css";

const COPY = {
  en: {
    levels: ["", "Easy", "Some experience", "Intermediate", "Advanced", "Expert"],
    demo: "Shown by its author, few written steps",
    more: "Parts, licence and safety", parts: "Main parts", safety: "Before you start", cost: "Cost",
    licence: (name: string, date: string) => `Licence: ${name}. We last checked the project on ${date}.`,
    unlicensed: "none stated", docs: "{t.docs}",
  },
  ja: {
    levels: ["", "入門", "やや経験が必要", "中級", "上級", "熟練者向け"],
    demo: "作者による実演（手順の記載は少なめ）",
    more: "部品・ライセンス・安全", parts: "主な部品", safety: "始める前に", cost: "費用",
    licence: (name: string, date: string) => `ライセンス：${name}。最終確認日：${date}`,
    unlicensed: "記載なし", docs: "手順を読む（英語）↗",
  },
};

function money(build: CommunityBuild): string {
  const cost = build.est_cost_usd as [number, number] | null;
  return cost ? formatUsdRange(cost[0], cost[1]) : "";
}

function BuildCard({ build, locale }: { build: CommunityBuild; locale: Locale }) {
  const t = COPY[locale];
  // Titles, summaries and notes are the projects' own, in English.
  const lang = locale === "ja" ? "en" : undefined;
  const cost = money(build);
  return (
    <article className={styles.card} id={build.id}>
      {locale === "ja" && <p className={styles.nameJa}>{build.keywords_ja.slice(0, 2).join("・")}</p>}
      <h3 lang={lang}><a href={build.project_url} rel="noopener">{build.title} <span aria-hidden="true">↗</span></a></h3>
      <p className={styles.meta}>
        <span>{t.levels[build.difficulty]}</span>
        {cost && <span>{cost}</span>}
        {build.evidence === "author_demo" && <span>{t.demo}</span>}
      </p>
      <p lang={lang}>{build.summary}</p>
      <More label={t.more}>
        <h4>{t.parts}</h4>
        <ul lang={lang}>{build.hardware.map((part) => <li key={part.name}>{part.name}</li>)}</ul>
        {build.safety_notes.length > 0 && <><h4>{t.safety}</h4><ul lang={lang}>{build.safety_notes.map((note) => <li key={note}>{note}</li>)}</ul></>}
        {build.cost_note && <><h4>{t.cost}</h4><p lang={lang}>{build.cost_note}</p></>}
        <p>{t.licence(build.license ?? t.unlicensed, build.checked_at)}</p>
        {build.docs_url && build.docs_url !== build.project_url && <p><a href={build.docs_url} rel="noopener">{t.docs}</a></p>}
      </More>
    </article>
  );
}

/** Links to the groups, for the page's hero. */
export function BuildGroupLinks({ locale }: { locale: Locale }) {
  return (
    <nav className={styles.jump} aria-label={locale === "ja" ? "分野" : "Groups"}>
      {BUILD_GROUPS.map((group) => <a href={`#${group.id}`} key={group.id}>{group.title[locale]}</a>)}
    </nav>
  );
}

export function CommunityBuildList({ locale }: { locale: Locale }) {
  return (
    <>
      <HashOpen />
      {BUILD_GROUPS.map((group) => {
        const builds = COMMUNITY_BUILDS.filter((build) => groupOf(build) === group.id);
        return (
          <section className={catalogue.section} id={group.id} aria-labelledby={`${group.id}-title`} key={group.id}>
            <div className={catalogue.head}>
              <h2 id={`${group.id}-title`}>{group.title[locale]} <span>{builds.length}</span></h2>
              <p>{group.text[locale]}</p>
            </div>
            <div className={styles.grid}>{builds.map((build) => <BuildCard build={build} locale={locale} key={build.id} />)}</div>
          </section>
        );
      })}
    </>
  );
}
