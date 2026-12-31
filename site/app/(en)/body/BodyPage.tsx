import { formatUsd } from "@/lib/tools/sources";
import Link from "next/link";
import { RotatingHero, type RotatingHeroItem } from "@/components/hero/RotatingHero";
import { boardPath } from "@/lib/board-slugs";
import {
  REACHY_MINI,
  SENSES,
  USE_NAMES,
  bodyCopy,
  bodyPath,
  boardsForSense,
  usesPath,
  type BodyLocale,
  type SenseBoardInput,
} from "@/lib/body/senses";
import { copyFor, guidePath, guides } from "@/lib/robot-guides";
import { SEO_SITE_URL as origin } from "@/lib/seo-schema";
import styles from "./body.module.css";

/** Boards listed before the "Show more" control. */
const BOARDS_SHOWN = 6;

export function bodyHeroItems(locale: BodyLocale): RotatingHeroItem[] {
  return SENSES.map((sense) => ({
    slug: sense.id,
    phrase: locale === "ja" ? `${sense.word.ja}を。` : `${sense.word.en}.`,
    label: sense.part[locale],
    device: sense.imageDevice[locale],
    image: { src: sense.image.src, width: sense.image.width, height: sense.image.height },
    alt: sense.image.alt[locale],
    imageKind: sense.image.kind[locale],
    ...(sense.image.credit ? { credit: { label: sense.image.credit.text[locale], href: sense.image.credit.href } } : {}),
    href: `#${sense.id}`,
  }));
}

function boardHref(id: string, locale: BodyLocale) {
  const path = boardPath(id) ?? `/devices/${id}`;
  return locale === "ja" ? `/ja${path}` : path;
}

export function bodyJsonLd(locale: BodyLocale) {
  const copy = bodyCopy[locale];
  const url = origin + bodyPath(locale);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: copy.breadcrumbHome, item: origin + (locale === "ja" ? "/ja" : "/") },
          { "@type": "ListItem", position: 2, name: copy.accessible, item: url },
        ],
      },
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: copy.title,
        description: copy.description,
        inLanguage: locale,
        isPartOf: { "@id": origin + "/#site" },
        hasPart: SENSES.map((sense) => ({
          "@type": "WebPageElement",
          name: sense.part[locale],
          description: sense.does[locale],
          url: `${url}#${sense.id}`,
          mainEntity: { "@type": "WebPage", name: sense.first.title[locale], url: origin + (locale === "ja" ? "/ja" : "") + sense.first.path },
        })),
      },
    ],
  };
}

export function BodyPage({ locale, rows }: { locale: BodyLocale; rows: SenseBoardInput[] }) {
  const copy = bodyCopy[locale];
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const guideBySlug = new Map(guides.map((g) => [g.slug, g]));

  return (
    <div className={styles.body} lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(bodyJsonLd(locale)) }} />
      <RotatingHero
        items={bodyHeroItems(locale)}
        lead={copy.lead}
        accessible={copy.accessible}
        labels={{ pause: copy.pause, play: copy.play, list: copy.list, see: copy.see }}
        lang={locale}
        before={<p className={styles.eyebrow}>{ja ? "AI 工作の入門ガイド" : "AI hardware projects"}</p>}
      >
        <p className={styles.lede}>{copy.lede}</p>
        <div className={styles.actions}>
          <a className={styles.primary} href="#projects">
            {ja ? "作例を選ぶ" : "Choose a project"}
          </a>
          <Link className={styles.secondary} href={`${prefix}/use-cases/muse-assistant`}>
            {ja ? "Muse 端末を比較する" : "Compare Muse devices"}
          </Link>
        </div>
      </RotatingHero>

      <nav id="projects" className={styles.projects} aria-labelledby="projects-h">
        <h2 id="projects-h">{ja ? "最初に何を試したいですか？" : "What would you like to try first?"}</h2>
        <ul>
          {SENSES.map(sense => (
            <li key={sense.id}>
              <a href={`#${sense.id}`}>
                <span className={styles.eyebrow}>{sense.part[locale]} <span aria-hidden="true">↓</span></span>
                <strong>{sense.first.title[locale]}</strong>
              </a>
            </li>
          ))}
        </ul>
        <Link className={styles.planner} href={`${prefix}/#start`}>
          {ja ? "必要な機能や予算からボードを探す" : "Find a board by features and budget"} →
        </Link>
      </nav>

      {SENSES.map((sense) => {
        const firstHref = prefix + sense.first.path;
        const boards = boardsForSense(sense.id, rows).filter(board => boardHref(board.id, locale) !== firstHref);
        return (
          <section key={sense.id} id={sense.id} className={styles.sense} aria-labelledby={`${sense.id}-h`}>
            <div className={styles.senseHead}>
              <div>
                <p className={styles.eyebrow}>{sense.part[locale]}</p>
                <h2 id={`${sense.id}-h`}>{sense.first.title[locale]}</h2>
                <p className={styles.does}>{sense.does[locale]}</p>
                <Link className={styles.primary} href={firstHref}>
                  {sense.first.action[locale]} →
                </Link>
              </div>
              <div className={styles.status}>
                <h3>{ja ? "Muse で使うには" : "Using this with Muse"}</h3>
                <p>{sense.status[locale]}</p>
                <a href={sense.sdkDoc} rel="noopener" target="_blank">
                  {ja ? "Muse SDK の資料（英語）" : "Muse SDK documentation"} ↗
                </a>
              </div>
            </div>
            {sense.id === "body" ? <StackChan locale={locale} /> : null}
            {boards.length ? (
              <div className={styles.boardBlock}>
                <h3>{sense.id === "voice" ? copy.speakerOutput : copy.boardsHave}</h3>
                <BoardList boards={boards.slice(0, BOARDS_SHOWN)} locale={locale} />
                {boards.length > BOARDS_SHOWN ? (
                  <details className={styles.more}>
                    <summary>
                      {ja ? `ほか${boards.length - BOARDS_SHOWN}枚のボードを見る` : `Show ${boards.length - BOARDS_SHOWN} more boards`}
                    </summary>
                    <BoardList boards={boards.slice(BOARDS_SHOWN)} locale={locale} />
                  </details>
                ) : null}
              </div>
            ) : null}
            <div className={styles.grid}>
              <div className={styles.panel}>
                <h3>{copy.add}</h3>
                <ul className={styles.addOns}>
                  {sense.addOns.map((part) => (
                    <li key={part.name.en}>
                      <strong>{part.name[locale]}</strong>
                      <span>{part.note[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className={styles.panel}>
                <h3>{copy.related}</h3>
                <ul className={styles.related}>
                  {sense.uses.map((slug) => (
                    <li key={slug}>
                      <span className={styles.kind}>{copy.useLabel}</span>
                      <Link href={usesPath(slug, locale)}>{USE_NAMES[slug]?.[locale] ?? slug}</Link>
                    </li>
                  ))}
                  {sense.guides.map((slug) => {
                    const guide = guideBySlug.get(slug);
                    if (!guide) return null;
                    return (
                      <li key={slug}>
                        <span className={styles.kind}>{copy.guideLabel}</span>
                        <Link href={guidePath(guide, locale)}>{copyFor(guide, locale).title}</Link>
                      </li>
                    );
                  })}
                  {sense.community.map((link) => (
                    <li key={link.url}>
                      <span className={styles.kind}>{copy.communityLabel}</span>
                      <a href={link.url} rel="noopener" target="_blank">
                        {link.title[locale]} ↗
                      </a>
                      <span className={styles.by}>{ja ? `作者: ${link.by}` : `by ${link.by}`}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {sense.id === "body" ? <ReachyMini locale={locale} /> : null}
            <a className={styles.back} href="#projects">↑ {ja ? "作例の一覧に戻る" : "Back to projects"}</a>
          </section>
        );
      })}
      <nav className={styles.actions} aria-label={ja ? "ほかの作例とガイド" : "More projects and guides"}>
        <Link className={styles.secondary} href={`${prefix}/uses`}>{ja ? "すべての作例" : "All projects"} →</Link>
        <Link className={styles.secondary} href={`${prefix}/guides`}>{ja ? "製作ガイド一覧" : "All build guides"} →</Link>
      </nav>
    </div>
  );
}

function BoardList({ boards, locale }: { boards: ReturnType<typeof boardsForSense>; locale: BodyLocale }) {
  const copy = bodyCopy[locale];
  return (
    <ul className={styles.boards}>
      {boards.map((board) => (
        <li key={board.id}>
          <Link href={boardHref(board.id, locale)}>{board.name}</Link>
          {!board.museUses ? <span className={styles.tag}>{copy.museUsesNot}</span> : null}
          {!board.official ? <span className={styles.tag}>{copy.experimental}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** The robot in the hero picture, so the page shows and explains the same robot. */
function StackChan({ locale }: { locale: BodyLocale }) {
  const copy = bodyCopy[locale];
  const ja = locale === "ja";
  return (
    <aside className={styles.reachy} id="stackchan" aria-labelledby="stackchan-h">
      <h3 id="stackchan-h">{copy.stackchanHeading}</h3>
      <p>{copy.stackchanBody}</p>
      <div className={styles.actions}>
        {ja && <Link className={styles.secondary} href="/ja/resources/stackchan-muse">日本語で導入・復旧手順を読む →</Link>}
        <Link className={styles.secondary} href={`${ja ? "/ja" : ""}/reverse-engineering/m5stack-stackchan-muse-body`}>
          {copy.stackchanLink} →
        </Link>
      </div>
    </aside>
  );
}

function ReachyMini({ locale }: { locale: BodyLocale }) {
  const copy = bodyCopy[locale];
  const ja = locale === "ja";
  return (
    <aside className={styles.reachy} id="reachy-mini" aria-labelledby="reachy-mini-h">
      <h3 id="reachy-mini-h">{copy.reachyHeading}</h3>
      <p>{copy.reachyBody}</p>
      <table className={styles.models}>
        <caption className={styles.srOnly}>{copy.priceNote}</caption>
        <thead>
          <tr>
            <th scope="col">{ja ? "モデル" : "Model"}</th>
            <th scope="col">{copy.priceNote}</th>
            <th scope="col">{ja ? "頭脳と接続" : "Brain and connection"}</th>
          </tr>
        </thead>
        <tbody>
          {REACHY_MINI.models.map((model) => (
            <tr key={model.name}>
              <th scope="row">{model.name}</th>
              <td>{formatUsd(model.priceUsd)}</td>
              <td>{model.brain[locale]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.muted}>{REACHY_MINI.shared[locale]}</p>
      <p className={styles.source}>
        {ja
          ? `${copy.reachySource} ${REACHY_MINI.checked}）・${REACHY_MINI.maker.ja}・ライセンス ${REACHY_MINI.license.ja}`
          : `${copy.reachySource} ${REACHY_MINI.checked} · ${REACHY_MINI.maker.en} · ${REACHY_MINI.license.en}`}
      </p>
      <a className={styles.secondary} href={REACHY_MINI.url} rel="noopener" target="_blank">
        {copy.reachyLink} ↗
      </a>
    </aside>
  );
}
