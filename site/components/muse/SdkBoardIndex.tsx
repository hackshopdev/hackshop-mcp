import Link from "next/link";
import type { MuseSdkIndex, MuseSdkIndexRow } from "@/lib/muse-page";
import styles from "./SdkBoardIndex.module.css";

type Locale = "en" | "ja";

const COPY = {
  en: {
    summary: (index: MuseSdkIndex) =>
      `Meta's SDK lists ${index.total} boards: ${index.total - index.experimental} official and ${index.experimental} experimental. ${index.webFlasher} of them install from your browser.`,
    flasher: "Install from your browser",
    flasherNote: "Meta's web flasher runs in Chrome or Edge on a desktop computer. Its images leave out the wake word.",
    official: "Official",
    experimental: "Experimental",
    sdkNote: "SDK note",
    build: "Build",
    docs: "SDK docs",
    hackshop: "Hackshop page",
    listLabel: (group: string) => `${group} boards in the Muse SDK`,
  },
  ja: {
    summary: (index: MuseSdkIndex) =>
      `Meta の SDK には ${index.total} 種類のボードが載っています（公式 ${index.total - index.experimental}、試験対応 ${index.experimental}）。そのうち ${index.webFlasher} 種類はブラウザーから書き込めます。`,
    flasher: "ブラウザーから書き込む",
    flasherNote: "Meta の Web フラッシャーはパソコンの Chrome か Edge で動きます。書き込まれるイメージにウェイクワードは入っていません。",
    official: "公式対応",
    experimental: "試験対応",
    sdkNote: "SDK の注記（英語）",
    build: "ビルド",
    docs: "SDK の説明",
    hackshop: "Hackshop のページ",
    listLabel: (group: string) => `Muse SDK の${group}ボード`,
  },
} as const;

/** Every board on the Muse SDK's own list, with its status and caveat in the SDK's words. */
export function SdkBoardIndex({ index, locale = "en" }: { index: MuseSdkIndex; locale?: Locale }) {
  const t = COPY[locale];
  const groups = [
    { id: "official", title: t.official, rows: index.official },
    { id: "experimental", title: t.experimental, rows: index.experimentalRows },
  ];
  return (
    <div className={styles.index}>
      <p className={styles.summary}>{t.summary(index)}</p>
      {index.webFlasherUrl ? (
        <p className={styles.flasher}>
          <a href={index.webFlasherUrl} rel="noopener">
            {t.flasher}
          </a>{" "}
          <span>{t.flasherNote}</span>
        </p>
      ) : null}
      {groups.map((group) => (
        <section key={group.id} className={styles.group} aria-labelledby={`sdk-index-${group.id}`}>
          <h3 id={`sdk-index-${group.id}`}>
            {group.title} <span className={styles.count}>{group.rows.length}</span>
          </h3>
          <ul className={styles.grid} aria-label={t.listLabel(group.title)}>
            {group.rows.map((row) => (
              <IndexRow key={`${row.sdk}-${row.name}`} row={row} locale={locale} flasherUrl={index.webFlasherUrl} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function IndexRow({ row, locale, flasherUrl }: { row: MuseSdkIndexRow; locale: Locale; flasherUrl: string | null }) {
  const t = COPY[locale];
  const href = row.hackshopPath ? (locale === "ja" ? `/ja${row.hackshopPath}` : row.hackshopPath) : null;
  return (
    <li className={styles.row}>
      <div className={styles.rowTop}>
        <strong className={styles.name} lang="en">
          {row.name}
        </strong>
        <span className={row.status === "official" ? styles.official : styles.experimental}>
          {row.status === "official" ? t.official : t.experimental}
        </span>
      </div>
      <p className={styles.meta} lang="en">
        {row.sdk} · {row.chip} · {row.display}
      </p>
      {row.caveat ? (
        <p className={styles.caveat}>
          <span className={styles.label}>{t.sdkNote}:</span> <span lang="en">{row.caveat}</span>
        </p>
      ) : null}
      {row.build ? (
        <p className={styles.buildLine}>
          <span className={styles.label}>{t.build}:</span> <code>{row.build}</code>
        </p>
      ) : null}
      <p className={styles.links}>
        {href ? <Link href={href}>{t.hackshop}</Link> : null}
        <a href={row.doc_url} rel="noopener">
          {t.docs}
        </a>
        {row.web_flasher && flasherUrl ? (
          <a href={flasherUrl} rel="noopener" className={styles.flasherLink}>
            {t.flasher}
          </a>
        ) : null}
      </p>
    </li>
  );
}
