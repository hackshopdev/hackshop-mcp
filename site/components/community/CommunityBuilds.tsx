import { More } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { HashOpen } from "@/components/catalogue/HashOpen";
import Link from "next/link";
import { BUILD_GROUPS, buildHref, buildLevel, COMMUNITY_BUILDS, groupOf, SETUP_BUILDS, type CommunityBuild } from "@/lib/community/builds";
import { formatUsdRange } from "@/lib/tools/sources";
import { SETUPS_JA } from "@/lib/community/setups-ja";
import type { Locale } from "@/lib/ui/nav";
import { SetupThumb } from "./SetupPicture";
import styles from "./builds.module.css";

const COPY = {
  en: {
    demo: "Shown by its author, few written steps",
    more: "Parts, licence and safety", parts: "Main parts", safety: "Before you start", cost: "Cost",
    licence: (name: string, date: string) => `Licence: ${name}. We last checked the project on ${date}.`,
    unlicensed: "none stated", docs: "Read the instructions ↗",
    setups: "Full setups", setupsText: "Which software runs on which hardware, each step, and videos and photos from people who built it.", open: "See the full setup",
  },
  ja: {
    demo: "作者による実演（手順の記載は少なめ）",
    more: "部品・ライセンス・安全", parts: "主な部品", safety: "始める前に", cost: "費用",
    licence: (name: string, date: string) => `ライセンス：${name}。最終確認日：${date}`,
    unlicensed: "記載なし", docs: "手順を読む（英語）↗",
    setups: "セットアップの詳細あり", setupsText: "どのソフトがどの機器で動くか、手順、実際に作った人の動画や写真をまとめています。", open: "セットアップを見る",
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
  const setupJa = locale === "ja" ? SETUPS_JA[build.id] : undefined;
  if (build.setup) return (
    <article className={styles.card} id={build.id}>
      <Link className={styles.picture} href={buildHref(build, locale)} tabIndex={-1} aria-hidden="true"><SetupThumb id={build.id} className={styles.thumb} /></Link>
      <h3><Link href={buildHref(build, locale)}>{setupJa?.title ?? build.title}</Link></h3>
      <p className={styles.meta}><span>{buildLevel(build, locale)}</span>{cost && <span>{cost}</span>}</p>
      <p>{setupJa?.summary ?? build.summary}</p>
      <p><Link href={buildHref(build, locale)} aria-label={`${t.open}: ${setupJa?.title ?? build.title}`}>{t.open} →</Link></p>
    </article>
  );
  return (
    <article className={styles.card} id={build.id}>
      {locale === "ja" && <p className={styles.nameJa}>{build.keywords_ja.slice(0, 2).join("・")}</p>}
      <h3 lang={lang}><a href={build.project_url} rel="noopener">{build.title} <span aria-hidden="true">↗</span></a></h3>
      <p className={styles.meta}>
        <span>{buildLevel(build, locale)}</span>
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
/** Builds with a full setup sit in their own section, so a group can be empty here. */
function groupBuilds(id: string): CommunityBuild[] {
  return COMMUNITY_BUILDS.filter((build) => !build.setup && groupOf(build) === id);
}

export function BuildGroupLinks({ locale }: { locale: Locale }) {
  return (
    <nav className={styles.jump} aria-label={locale === "ja" ? "分野" : "Groups"}>
      <a href="#setups">{COPY[locale].setups}</a>
      {BUILD_GROUPS.filter((group) => groupBuilds(group.id).length > 0).map((group) => <a href={`#${group.id}`} key={group.id}>{group.title[locale]}</a>)}
    </nav>
  );
}

export function CommunityBuildList({ locale }: { locale: Locale }) {
  return (
    <>
      <HashOpen />
      <section className={catalogue.section} id="setups" aria-labelledby="setups-title">
        <div className={catalogue.head}>
          <h2 id="setups-title">{COPY[locale].setups} <span>{SETUP_BUILDS.length}</span></h2>
          <p>{COPY[locale].setupsText}</p>
        </div>
        <div className={`${styles.grid} ${styles.even}`}>{SETUP_BUILDS.map((build) => <BuildCard build={build} locale={locale} key={build.id} />)}</div>
      </section>
      {BUILD_GROUPS.map((group) => {
        const builds = groupBuilds(group.id);
        if (builds.length === 0) return null;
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
