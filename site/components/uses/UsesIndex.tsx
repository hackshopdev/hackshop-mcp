import { UseCaseLinks } from "@/components/use-cases/UseCases";
import { withStock } from "@/lib/ui/stock";
import { BenchProjectLinks } from "@/components/bench/BenchProjectLinks";
import { GuideShelf } from "@/components/robot-guides/Guides";
import { jsonForScript } from "@/lib/seo-schema";
import {
  BODY_PATHS,
  DIFFICULTY_TEXT,
  INDEX_COPY,
  USES_INDEX,
  USE_CASES,
  useCaseHardware,
  priceStock,
  useCampaign,
  useCasePriceLabel,
  usePath,
  usesIndexJsonLd,
  type UsesLocale,
} from "@/lib/uses";
import { ShareRow, TrackedLink } from "./UsesParts";
import { UsesTracking } from "./UsesTracking";
import styles from "./uses.module.css";

export function UsesIndex({ locale }: { locale: UsesLocale }) {
  const ja = locale === "ja";
  const copy = INDEX_COPY[locale];
  return (
    <UsesTracking useCase="index" locale={locale} surface="uses_index" className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(usesIndexJsonLd(locale)) }} />
      <div className={styles.toolbar}>
        <p className={styles.crumbs}>{ja ? "プロジェクト" : "Projects"}</p>
      </div>
      <div className={styles.indexHead}>
        <h1>{copy.title}</h1>
        <p>{copy.intro}</p>
      </div>
      <UseCaseLinks locale={locale} source="projects" />
      <ul className={styles.grid}>
        {USE_CASES.map((useCase) => {
          const hardware = useCaseHardware(useCase, locale);
          // Same price source as the use-case page: checked Japanese shop
          // price on /ja when there is one, otherwise the labelled US$ figure.
          const price = useCasePriceLabel(useCase, locale);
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
                    {hardware.name} · {useCase.referenceBoard ? price : withStock(price, priceStock(useCase.featured, locale), locale)} · {DIFFICULTY_TEXT[useCase.difficulty.level][locale]}
                  </span>
                </span>
              </TrackedLink>
            </li>
          );
        })}
        <li className={styles.bodyPanel}>
          <h2>{ja ? "AIに、体を。" : "Give your AI a body."}</h2>
          <p>
            {ja
              ? "カメラ、マイク、スピーカー、画面。部品ごとに、AIができるようになることをまとめました。"
              : "A camera, a microphone, a speaker, a screen. See what each part lets your AI do."}
          </p>
          <TrackedLink href={BODY_PATHS[locale]} cta="body" className={styles.secondary}>
            {ja ? "部品とできることを見る →" : "See the parts →"}
          </TrackedLink>
        </li>
      </ul>
      <p className={`${styles.note} ${styles.pictureNote}`}>
        {ja
          ? "画像はコンピューターで作成したイメージで、完成品の写真ではありません。"
          : "Pictures are computer-generated concept images, not photos of finished builds."}
      </p>
      <GuideShelf locale={locale} />
      <BenchProjectLinks locale={locale} />
      <ShareRow path={USES_INDEX[locale]} text={copy.title} campaign={useCampaign("index")} locale={locale} />
    </UsesTracking>
  );
}
