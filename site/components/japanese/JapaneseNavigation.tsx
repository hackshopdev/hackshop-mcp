import Link from "next/link";
import { SiteFooter } from "../SiteFooter";
import { JapaneseMenu } from "./JapaneseMenu";
import { ProjectNav } from "../ProjectNav";
import { LanguageLink } from "./LanguageLink";
import styles from "./japanese.module.css";
import { HEADER_CTA, JA_NAV_LINKS, navLabelFor } from "@/lib/ui/nav";
import { navLinkAttrs } from "@/lib/ui/nav-analytics";

const mainLinks = JA_NAV_LINKS;
const cta = HEADER_CTA.ja;

export function JapaneseHeader() {
  return <header className={styles.header}>
    <a href="#ja-content" className={styles.skip}>本文に移動</a>
    <div className={styles.navbar}>
      <Link className={styles.brand} href="/ja">hackshop</Link>
      <nav className={styles.wideNav} aria-label="メインナビゲーション">
        {mainLinks.map(([href, label]) => <Link key={href} href={href} {...navLinkAttrs("header", navLabelFor(href) ?? label, "ja")}>{label}</Link>)}
        <ProjectNav locale="ja" />
      </nav>
      <LanguageLink to="en" />
      <Link className={styles.headerCta} href={cta.href} {...navLinkAttrs("header", HEADER_CTA.en.label, "ja")}>
        <span className={styles.ctaLong}>{cta.label}</span><span className={styles.ctaShort}>作り始める</span>
      </Link>
      <JapaneseMenu links={mainLinks} />
    </div>
  </header>;
}

export function JapaneseFooter() {
  return <SiteFooter locale="ja" />;
}
