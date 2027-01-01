import Link from "next/link";
import catalogue from "@/components/catalogue/catalogue.module.css";
import ui from "@/components/ui.module.css";
import { jsonForScript, SEO_SITE_URL } from "@/lib/seo-schema";
import type { Locale } from "@/lib/ui/nav";
import { dayLabel, groupByWeek, KINDS, newItems, weekLabel, type NewItem } from "@/lib/whats-new";
import { COPY, FEED_PATH } from "@/lib/whats-new/copy";
import { ArrivalTracking } from "./ArrivalTracking";
import styles from "./whats-new.module.css";

const arrow = <span aria-hidden="true">→</span>;

type Layout = "current" | "archive" | "home";

function NewCard({ item, locale, layout }: { item: NewItem; locale: Locale; layout: Layout }) {
  const copy = COPY[locale];
  const titleId = `arrival-${item.kind}-${item.id}`;
  const action = item.level ? copy.steps : item.kind === "article" || item.kind === "guide" ? copy.read : copy.see;
  const plan = layout !== "home" && item.kind === "device" && !item.referenceModel && `${locale === "ja" ? "/ja" : ""}/build/${item.id}`;
  const english = locale === "ja" && !item.href.startsWith("/ja/");
  return (
    <article className={styles.card}>
      <Link href={item.href} className={styles.link} prefetch={false} aria-labelledby={titleId}
        hrefLang={english ? "en" : undefined} data-arrival={`${item.kind}:${item.id}`}>
        {item.picture && (
          <div className={styles.media}>
            <img src={item.picture.src} srcSet={item.picture.srcSet} alt="" loading="lazy" decoding="async"
              width={item.picture.width} height={item.picture.height}
              sizes={layout === "current" ? "(max-width: 599px) 94vw, (max-width: 899px) 46vw, 360px" : "132px"} />
            <span>{item.picture.concept ? (locale === "ja" ? "イメージ画像" : "Concept image") : copy.render}</span>
          </div>
        )}
        <div className={styles.body}>
          <p className={styles.meta}>
            <span>{KINDS[item.kind][locale]}{english ? "（英語）" : ""}</span>
            <time dateTime={item.added}>{copy.added(dayLabel(item.added, locale))}</time>
          </p>
          <h3 id={titleId} lang={item.titleLang}>{item.title}</h3>
          {layout !== "home" && <p className={styles.summary} lang={item.textLang}>{item.text}</p>}
          {layout !== "archive" && (
            <div className={styles.action}>
              <span>{action} {arrow}</span>
              {item.level && <span>{item.level}</span>}
            </div>
          )}
        </div>
      </Link>
      {item.picture?.credit && <a className={styles.credit} href={item.picture.credit.href} rel="license">{item.picture.credit.label}</a>}
      {item.referenceModel && layout !== "home" && <Link href={(locale === "ja" ? "/ja" : "") + "/gallery#view=" + item.id}
        prefetch={false} className={styles.plan} aria-describedby={titleId}>{locale === "ja" ? "3Dで見る" : "Inspect in 3D"} {arrow}</Link>}
      {plan && <Link href={plan} prefetch={false} className={styles.plan} data-plan-preview="new"
        data-arrival={`plan:${item.id}`} aria-describedby={titleId}>{copy.plan} {arrow}</Link>}
    </article>
  );
}

function Cards({ items, locale, layout }: { items: NewItem[]; locale: Locale; layout: Layout }) {
  return (
    <div className={`${styles.grid} ${styles[layout]}`}>
      {items.map((item) => <NewCard item={item} locale={locale} layout={layout} key={`${item.kind}:${item.id}`} />)}
    </div>
  );
}

/** The /new page's content. Dates follow the UTC publication stamps used by RSS. */
export function WhatsNew({ locale, now = new Date() }: { locale: Locale; now?: Date }) {
  const copy = COPY[locale];
  const prefix = locale === "ja" ? "/ja" : "";
  const items = newItems(locale, now);
  const { thisWeek, earlier } = groupByWeek(items, now);
  const schema = {
    "@context": "https://schema.org", "@type": "ItemList", name: copy.title, numberOfItems: thisWeek.length,
    itemListElement: thisWeek.map((item, index) => ({
      "@type": "ListItem", position: index + 1, name: item.title, url: SEO_SITE_URL + item.href,
    })),
  };
  return (
    <div className={`${ui.shell} ${catalogue.shell}`}>
      {thisWeek.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(schema) }} />}
      <ArrivalTracking surface="new" locale={locale}>
        <header className={styles.hero}>
          <div>
            <h1>{copy.title}</h1>
            <p>{copy.intro}</p>
          </div>
          <nav className={styles.browse} aria-label={copy.browse}>
            <Link href={prefix + "/uses"} data-arrival="browse:projects">{copy.projects} {arrow}</Link>
            <Link href={prefix + "/gadgets"} data-arrival="browse:gadgets">{copy.gadgets} {arrow}</Link>
            <Link href={prefix + "/gallery"} data-arrival="browse:gallery">{copy.gallery} {arrow}</Link>
          </nav>
        </header>
        <section aria-labelledby="this-week">
          <div className={styles.head}>
            <h2 id="this-week">{copy.lastSevenDays} <span>{thisWeek.length}</span></h2>
            {earlier.length > 0 && <a href="#earlier">{copy.archive} <span aria-hidden="true">↓</span></a>}
          </div>
          {thisWeek.length > 0 ? <Cards items={thisWeek} locale={locale} layout="current" /> : <p>{copy.quiet}</p>}
        </section>
        {!thisWeek.length && !earlier.length && items.length > 0 && (
          <section aria-labelledby="most-recent">
            <h2 id="most-recent">{copy.recent}</h2>
            <Cards items={items.slice(0, 3)} locale={locale} layout="current" />
          </section>
        )}
        <div className={styles.actions}>
          <a href={FEED_PATH[locale]} data-arrival="browse:rss">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="2.5" cy="13.5" r="1.6" fill="currentColor" />
              <path d="M1 7a8 8 0 0 1 8 8M1 1a14 14 0 0 1 14 14" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            {copy.subscribe}
          </a>
          <Link href={prefix + "/devices#suggest"} data-arrival="browse:suggest">{copy.suggest} {arrow}</Link>
        </div>
        {earlier.length > 0 && (
          <section className={styles.earlier} aria-labelledby="earlier">
            <h2 id="earlier">{copy.archive}</h2>
            {earlier.map((week, index) => (
              <details key={week.start} open={thisWeek.length === 0 && index === 0}>
                <summary id={`week-${week.start}`}>
                  {weekLabel(week.start, locale, week.end)} <span>{week.items.length}</span>
                </summary>
                <Cards items={week.items} locale={locale} layout="archive" />
              </details>
            ))}
          </section>
        )}
      </ArrivalTracking>
    </div>
  );
}

/** The home page is generated per deploy, so it uses absolute publication dates. */
export function NewArrivals({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  const items = newItems(locale).slice(0, 3);
  if (!items.length) return null;
  return (
    <section className={styles.band} aria-labelledby="new-arrivals">
      <ArrivalTracking surface="home" locale={locale}>
        <div className={styles.head}>
          <div>
            <h2 id="new-arrivals">{copy.bandTitle}</h2>
            <p>{copy.bandIntro}</p>
          </div>
          <Link href={locale === "ja" ? "/ja/new" : "/new"} data-arrival="browse:all">{copy.all} {arrow}</Link>
        </div>
        <Cards items={items} locale={locale} layout="home" />
      </ArrivalTracking>
    </section>
  );
}
