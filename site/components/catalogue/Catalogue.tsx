import type { ReactNode } from "react";
import styles from "./catalogue.module.css";

/** How many cards a long section shows before "Show all". */
export const FIRST_CARDS = 12;

type Locale = "en" | "ja";

/** A card's folded details. A #link to the card opens it (see HashOpen). */
export function More({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <details className={styles.more} data-hash-open="">
      <summary>{label}</summary>
      <div className={styles.moreBody}>{children}</div>
    </details>
  );
}

/** A folded reference section. `id` goes on the heading, so #links open it. */
export function Fold({ id, title, level = 2, children }: { id?: string; title: string; level?: 2 | 3; children: ReactNode }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <details className={styles.fold}>
      <summary>
        <Heading id={id}>{title}</Heading>
      </summary>
      <div className={styles.foldBody}>{children}</div>
    </details>
  );
}

/** The first cards, then the rest behind "Show all". Every card stays in the HTML. */
export function CardList({
  cards,
  first = FIRST_CARDS,
  label,
  locale = "en",
}: {
  cards: ReactNode[];
  first?: number;
  /** Accessible name for the list. */
  label: string;
  locale?: Locale;
}) {
  // One or two leftovers are not worth a button.
  const cut = cards.length > first + 2 ? first : cards.length;
  const rest = cards.slice(cut);
  const ja = locale === "ja";
  return (
    <>
      <div className={styles.list} role="group" aria-label={label}>
        {cards.slice(0, cut)}
      </div>
      {rest.length > 0 ? (
        <details className={styles.showAll}>
          <summary>
            <span className={styles.whenClosed}>
              {ja ? `${cards.length} 件すべて表示` : `Show all ${cards.length}`}
            </span>
            <span className={styles.whenOpen}>{ja ? "表示を減らす" : "Show fewer"}</span>
          </summary>
          <div className={styles.list}>{rest}</div>
        </details>
      ) : null}
    </>
  );
}
