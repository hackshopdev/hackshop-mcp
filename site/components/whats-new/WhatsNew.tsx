import Link from "next/link";
import { CardList } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import ui from "@/components/ui.module.css";
import type { Locale } from "@/lib/ui/nav";
import { dayLabel, groupByWeek, KINDS, newItems, weekLabel, type NewItem } from "@/lib/whats-new";
import { COPY, FEED_PATH } from "@/lib/whats-new/copy";
import styles from "./whats-new.module.css";

function NewCard({ item, locale }: { item: NewItem; locale: Locale }) {
  return (
    <article className={`${catalogue.card} ${item.picture ? "" : styles.plain}`}>
      {item.picture ? (
        <div className={`${ui.tile} ${catalogue.thumb}`}>
          <img className={ui.originalArtwork} src={item.picture.src} srcSet={item.picture.srcSet} sizes="92px" alt=""
            width={item.picture.width} height={item.picture.height} loading="lazy" decoding="async" />
        </div>
      ) : null}
      <div className={catalogue.body}>
        <p className={catalogue.pills}>
          <span className={item.kind === "device" ? ui.pillAccent : ui.pill}>{KINDS[item.kind][locale]}</span>
        </p>
        <h3 className={catalogue.title} lang={item.titleLang}><Link href={item.href} prefetch={false}>{item.title}</Link></h3>
        <p className={catalogue.meta} lang={item.textLang}>{item.text}</p>
        <p className={catalogue.meta}><time dateTime={item.added}>{COPY[locale].added(dayLabel(item.added, locale))}</time></p>
      </div>
    </article>
  );
}

const cards = (items: NewItem[], locale: Locale) =>
  items.map((item) => <NewCard item={item} locale={locale} key={`${item.kind}:${item.id}`} />);

/** The /new page's content. */
export function WhatsNew({ locale, now = new Date() }: { locale: Locale; now?: Date }) {
  const copy = COPY[locale];
  const { thisWeek, earlier } = groupByWeek(newItems(locale), now);
  return (
    <div className={`${ui.shell} ${catalogue.shell}`}>
      <header className={catalogue.hero}>
        <p className={ui.eyebrow}>{copy.eyebrow}</p>
        <h1>{copy.title}</h1>
        <p className={catalogue.lede}>{copy.intro}</p>
        <div className={catalogue.heroActions}>
          <a className={ui.btnSecondary} href={FEED_PATH[locale]}>{copy.subscribe}</a>
          <Link className={ui.btnSecondary} href={`${locale === "ja" ? "/ja" : ""}/devices#suggest`}>{copy.suggest}</Link>
        </div>
      </header>
      <section className={catalogue.section} aria-labelledby="this-week">
        <div className={catalogue.head}>
          <h2 id="this-week">{copy.lastSevenDays} {thisWeek.length > 0 ? <span>{thisWeek.length}</span> : null}</h2>
          {thisWeek.length === 0 ? <p>{copy.quiet}</p> : null}
        </div>
        {thisWeek.length > 0 ? <CardList label={copy.lastSevenDays} locale={locale} cards={cards(thisWeek, locale)} /> : null}
      </section>
      {earlier.map((week) => {
        const label = weekLabel(week.start, locale);
        return (
          <section className={catalogue.section} aria-labelledby={`week-${week.start}`} key={week.start}>
            <div className={catalogue.head}><h2 id={`week-${week.start}`}>{label} <span>{week.items.length}</span></h2></div>
            <CardList label={label} locale={locale} cards={cards(week.items, locale)} />
          </section>
        );
      })}
    </div>
  );
}

/** The newest entries on the home page. That page is built once per deploy, so it shows dates, not "this week". */
export function NewArrivals({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  return (
    <section className={`${styles.band} ${styles.tokens}`} aria-labelledby="new-arrivals">
      <div className={styles.bandHead}>
        <div>
          <h2 id="new-arrivals">{copy.bandTitle}</h2>
          <p>{copy.bandIntro}</p>
        </div>
        <Link className={styles.all} href={locale === "ja" ? "/ja/new" : "/new"}>{copy.all} <span aria-hidden="true">→</span></Link>
      </div>
      <div className={catalogue.list}>{cards(newItems(locale).slice(0, 3), locale)}</div>
    </section>
  );
}
