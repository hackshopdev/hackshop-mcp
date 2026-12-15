import { jsonForScript } from "@/lib/seo-schema";
import {
  BODY_PATHS,
  DIFFICULTY_TEXT,
  INDEX_COPY,
  USES_INDEX,
  USE_CASES,
  boardPriceLabel,
  hardwareFor,
  useCampaign,
  usePath,
  usesIndexJsonLd,
  type UsesLocale,
} from "@/lib/uses";
import { LanguageSwitch, ShareRow, TrackedLink } from "./UsesParts";
import { UsesTracking } from "./UsesTracking";
import styles from "./uses.module.css";

export function UsesIndex({ locale }: { locale: UsesLocale }) {
  const ja = locale === "ja";
  const copy = INDEX_COPY[locale];
  return (
    <UsesTracking useCase="index" locale={locale} surface="uses_index" className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(usesIndexJsonLd(locale)) }} />
      <div className={styles.toolbar}>
        <p className={styles.crumbs}>{ja ? "活用例" : "Uses"}</p>
        <LanguageSwitch en={USES_INDEX.en} ja={USES_INDEX.ja} locale={locale} />
      </div>
      <div className={styles.indexHead}>
        <h1>{copy.title}</h1>
        <p>{copy.intro}</p>
      </div>
      <ul className={styles.grid}>
        {USE_CASES.map((useCase) => {
          const hardware = hardwareFor(useCase.featured, locale);
          // Same price source as the use-case page: checked Japanese shop
          // price on /ja when there is one, otherwise the labelled US$ figure.
          const price = boardPriceLabel(useCase.featured, locale);
          return (
            <li key={useCase.slug}>
              <TrackedLink href={usePath(useCase.slug, locale)} cta="card" target={useCase.slug} className={styles.card}>
                <img
                  src={useCase.image.poster}
                  alt={useCase.image.alt[locale]}
                  width={useCase.image.posterWidth}
                  height={Math.round(useCase.image.posterWidth * 0.75)}
                  loading="lazy"
                />
                <span className={styles.cardBody}>
                  <span className={styles.cardTitle}>{useCase.title[locale]}</span>
                  <span className={styles.cardTagline}>{useCase.tagline[locale]}</span>
                  <span className={styles.cardMeta}>
                    {hardware.name} · {price} · {DIFFICULTY_TEXT[useCase.difficulty.level][locale]}
                  </span>
                </span>
              </TrackedLink>
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>{ja ? "画像はすべて3Dレンダリングで、写真ではありません。" : "All images are 3D renders, not photos."}</p>
      <aside className={styles.bodyPanel}>
        <h2>{ja ? "AIに、体を。" : "Give your AI a body."}</h2>
        <p>
          {ja
            ? "カメラ、マイク、スピーカー、画面。部品ごとに、AIができるようになることをまとめました。"
            : "A camera, a microphone, a speaker, a screen. See what each part lets your AI do."}
        </p>
        <TrackedLink href={BODY_PATHS[locale]} cta="body" className={styles.secondary}>
          {ja ? "部品とできることを見る →" : "See the parts →"}
        </TrackedLink>
      </aside>
      <ShareRow path={USES_INDEX[locale]} text={copy.title} campaign={useCampaign("index")} locale={locale} />
    </UsesTracking>
  );
}
