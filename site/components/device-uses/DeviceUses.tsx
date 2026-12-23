import Link from "next/link";
import type { DeviceUses as Uses, PersonBuild } from "@/lib/device-uses";
import { deviceUsesLinks } from "@/lib/device-uses";
import type { UsesLocale } from "@/lib/uses/community";
import styles from "./device-uses.module.css";

/** Cards shown before "Show more". */
const SHOWN = 6;

function linkLabel(url: string, ja: boolean): string {
  const { hostname } = new URL(url);
  if (hostname === "github.com") return ja ? "GitHubで見る ↗" : "See it on GitHub ↗";
  if (hostname === "x.com" || hostname === "bsky.app") return ja ? "元の投稿 ↗" : "Original post ↗";
  return ja ? "作者の記事を読む ↗" : "Read the maker's write-up ↗";
}

function BuildCards({ builds, locale }: { builds: PersonBuild[]; locale: UsesLocale }) {
  const ja = locale === "ja";
  return <ul className={styles.builds}>
    {builds.map((build) => <li key={build.id}>
      <p className={styles.what}>{build.what}</p>
      <p className={styles.by}>
        <strong>{build.by}</strong>
        <span lang={build.hardware.lang === locale ? undefined : build.hardware.lang}>{build.hardware.text}</span>
      </p>
      <a href={build.url} rel="noopener">{linkLabel(build.url, ja)}</a>
    </li>)}
  </ul>;
}

/** "See how this device has been used": other people's builds, then the pages Hackshop has. */
export function DeviceUses({ uses, locale }: { uses: Uses | null; locale: UsesLocale }) {
  if (!uses) return null;
  const ja = locale === "ja";
  const { name, builds, pages } = uses;
  const more = builds.slice(SHOWN);
  return <section id="uses" className={styles.section} aria-labelledby="device-uses-title">
    <h2 id="device-uses-title">{ja ? `${name}の使用例`
      : uses.plural ? `See how ${name} have been used` : `See how the ${name} has been used`}</h2>
    {builds.length > 0 && <>
      <h3>{ja ? "ほかの人が作ったもの" : "Made by other people"}</h3>
      <p className={styles.note}>{ja ? "Hackshopの作品ではなく、Hackshopでの動作確認もしていません。作者のページにリンクしています。" : "Not made or tested by Hackshop. Each one links to the maker's own page."}</p>
      <BuildCards builds={builds.slice(0, SHOWN)} locale={locale} />
      {more.length > 0 && <details className={styles.more}>
        <summary>{ja ? `ほかの${more.length}件を見る` : `Show ${more.length} more`}</summary>
        <BuildCards builds={more} locale={locale} />
      </details>}
    </>}
    {pages.length > 0 && <>
      <h3>{ja ? "Hackshopの記録とガイド" : "Projects and write-ups on Hackshop"}</h3>
      <ul className={styles.pages}>
        {pages.map((page) => <li key={page.id}>
          <Link href={page.href} prefetch={false}>
            {page.image && <img src={page.image.src} srcSet={page.image.srcSet} sizes="(max-width: 640px) 94vw, 360px"
              width={page.image.width} height={page.image.height} alt="" loading="lazy" decoding="async" />}
            <span className={styles.label}>{page.label}</span>
            <strong>{page.title}</strong>
            <span className={styles.text}>{page.text}</span>
          </Link>
        </li>)}
      </ul>
    </>}
  </section>;
}

/** The way back from an example to its device: one line per device that has other examples. */
export function DeviceUsesLinks({ deviceIds, locale, from, className }: {
  deviceIds: readonly string[];
  locale: UsesLocale;
  /** This page's English path, left out of the count. */
  from?: string;
  className?: string;
}) {
  const links = deviceUsesLinks(deviceIds, locale, from);
  if (links.length === 0) return null;
  const ja = locale === "ja";
  return <ul className={[styles.links, className].filter(Boolean).join(" ")} data-device-uses-links>
    {links.map((link) => <li key={link.id}>
      <Link href={link.href} prefetch={false}>
        <span>{ja ? `${link.name}の使用例を見る` : `See how the ${link.name} has been used`}</span>
        <small>{ja ? `${link.count}件 →` : `${link.count} ${link.count === 1 ? "example" : "examples"} →`}</small>
      </Link>
    </li>)}
  </ul>;
}
