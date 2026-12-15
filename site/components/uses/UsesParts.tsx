import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageSwitchLink } from "@/components/lang/LanguageSwitchLink";
import {
  isExternal,
  shareLinks,
  type UsesLocale,
} from "@/lib/uses";
import type { UsesCta } from "@/lib/uses/analytics";
import styles from "./uses.module.css";

/** An internal or external link that the page tracker records. */
export function TrackedLink({
  href,
  cta,
  target,
  className,
  children,
}: {
  href: string;
  cta: UsesCta;
  target?: string;
  className?: string;
  children: ReactNode;
}) {
  const data = { "data-uses-cta": cta, ...(target ? { "data-uses-target": target } : {}) };
  if (isExternal(href)) {
    return (
      <a href={href} className={className} rel="noopener" {...data}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} prefetch={false} {...data}>
      {children}
    </Link>
  );
}

export function LanguageSwitch({ en, ja, locale }: { en: string; ja: string; locale: UsesLocale }) {
  return (
    <nav aria-label={locale === "ja" ? "表示言語" : "Page language"} className={styles.languages}>
      <LanguageSwitchLink href={en} to="en" current={locale === "en"}>English</LanguageSwitchLink>
      <LanguageSwitchLink href={ja} to="ja" current={locale === "ja"}>日本語</LanguageSwitchLink>
    </nav>
  );
}

export function ShareRow({ path, text, campaign, locale }: { path: string; text: string; campaign: string; locale: UsesLocale }) {
  const links = shareLinks(path, text, campaign);
  const ja = locale === "ja";
  return (
    <section className={styles.share} aria-labelledby="share-heading">
      <h2 id="share-heading">{ja ? "シェアする" : "Share this"}</h2>
      <div className={styles.shareLinks}>
        <TrackedLink href={links.line} cta="share_line" className={styles.shareLine}>
          {ja ? "LINEで送る" : "Send on LINE"}
        </TrackedLink>
        <TrackedLink href={links.x} cta="share_x" className={styles.shareX}>
          {ja ? "Xでポスト" : "Post on X"}
        </TrackedLink>
      </div>
    </section>
  );
}
