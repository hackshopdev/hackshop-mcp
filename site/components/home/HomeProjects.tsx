import Link from "next/link";
import { USES_INDEX, USE_CASES, homeProjectCards, type ProjectCard, type UsesLocale } from "@/lib/uses";
import { HomeProjectsTracking } from "./HomeProjectsTracking";
import styles from "./HomeProjects.module.css";

const COPY = {
  en: {
    eyebrow: "Projects",
    heading: "Pick a project",
    intro: "Start with what you want your AI to do. Each project has the board, the price and the steps to build it.",
    render: "Concept image",
    experimental: "Experimental",
    build: "Build it",
    buy: "Buy",
    source: "Source",
    note: "Pictures are computer-generated concept images, not photos of finished builds.",
    all: (n: number) => `See all ${n} projects`,
  },
  ja: {
    eyebrow: "プロジェクト",
    heading: "作りたいものから選ぶ",
    intro: "AIに何をしてほしいかから始めましょう。各プロジェクトに、ボード、価格、作り方をまとめました。",
    render: "イメージ画像",
    experimental: "試験的",
    build: "作り方",
    buy: "購入",
    source: "ソース",
    note: "画像はコンピューターで作成したイメージで、完成品の写真ではありません。",
    all: (n: number) => `${n}のプロジェクトをすべて見る`,
  },
} as const;

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/**
 * The project grid under the home hero: verb-first project cards built from
 * the /uses data (lib/uses), each linking to its /uses page, the featured
 * board's seller and the firmware source when the data has them.
 */
export function HomeProjects({ locale }: { locale: UsesLocale }) {
  const copy = COPY[locale];
  const cards = homeProjectCards(locale);
  return (
    <HomeProjectsTracking locale={locale} className={styles.section} labelledBy="projects-heading">
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h2 id="projects-heading" className={styles.heading} lang={locale}>{copy.heading}</h2>
          <p className={styles.intro}>{copy.intro}</p>
        </div>
        <Link className={styles.all} href={USES_INDEX[locale]} prefetch={false} data-uses-cta="see_all">
          {copy.all(USE_CASES.length)} <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ul className={styles.grid}>
        {cards.map((card, index) => (
          <li key={card.slug} className={styles.item}>
            <ProjectTile card={card} locale={locale} eager={index < 4} />
          </li>
        ))}
      </ul>
      <p className={styles.note}>{copy.note}</p>
    </HomeProjectsTracking>
  );
}

function ProjectTile({ card, locale, eager }: { card: ProjectCard; locale: UsesLocale; eager: boolean }) {
  const copy = COPY[locale];
  const ja = locale === "ja";
  const target = { "data-uses-target": card.slug };
  return (
    <article className={styles.card} lang={locale}>
      <figure className={styles.figure}>
        {/* eslint-disable-next-line @next/next/no-img-element -- same static poster the /uses cards use */}
        <img
          className={styles.image}
          src={card.image.src}
          alt={card.image.alt}
          width={card.image.width}
          height={card.image.height}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
        />
        <figcaption className={styles.renderLabel}>{copy.render}</figcaption>
      </figure>
      <div className={styles.body}>
        <h3 className={styles.title}>
          <Link className={styles.titleLink} href={card.href} prefetch={false} data-uses-cta="card" {...target}>
            {card.title}
          </Link>
        </h3>
        <p className={styles.sentence}>{card.sentence}</p>
        <p className={styles.meta}>
          <span className={styles.board}>{card.board}</span>
          <span className={styles.price}>{card.price}</span>
          {card.experimental ? <span className={styles.badge}>{copy.experimental}</span> : null}
        </p>
        {card.credit ? (
          <p className={styles.credit}>
            <a href={card.credit.href} rel="license noopener">{card.credit.text}</a>
          </p>
        ) : null}
        <div className={styles.links}>
          <Link
            className={styles.build}
            href={card.href}
            prefetch={false}
            data-uses-cta="build"
            aria-label={ja ? `${copy.build}を見る：${card.title}` : `${copy.build}: ${card.title}`}
            {...target}
          >
            {copy.build} <span aria-hidden="true">→</span>
          </Link>
          {card.buy ? (
            <a
              className={styles.external}
              href={card.buy.href}
              rel="noopener"
              data-uses-cta="buy"
              aria-label={ja ? `${card.board}を${card.buy.seller}で${copy.buy}（外部サイト）` : `${copy.buy} the ${card.board} at ${card.buy.seller} (external site)`}
              {...target}
            >
              {copy.buy} <span aria-hidden="true">↗</span>
            </a>
          ) : null}
          {card.source ? (
            <a
              className={styles.external}
              href={card.source}
              rel="noopener"
              data-uses-cta="source"
              aria-label={ja ? `「${card.title}」の${copy.source}コード（${host(card.source)}）` : `${copy.source} code for ${card.title} (${host(card.source)})`}
              {...target}
            >
              {copy.source} <span aria-hidden="true">↗</span>
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
