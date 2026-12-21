import { SiteFooter } from "../SiteFooter";
import { SiteHeader } from "../SiteHeader";
import styles from "./japanese.module.css";

/** The shared header (components/SiteHeader.tsx) in Japanese, after a skip link. */
export function JapaneseHeader() {
  return <>
    <a href="#ja-content" className={styles.skip}>本文に移動</a>
    <SiteHeader locale="ja" />
  </>;
}

export function JapaneseFooter() {
  return <SiteFooter locale="ja" />;
}
