import Link from "next/link";
import { SiteFooter } from "../SiteFooter";
import { JapaneseMenu } from "./JapaneseMenu";
import { ProjectNav } from "../ProjectNav";
import { LanguageLink } from "./LanguageLink";
import styles from "./japanese.module.css";

const mainLinks = [
  ["/ja/muse", "ボードを選ぶ"], ["/ja/tools", "工作ツール"],
  ["/ja/reverse-engineering", "解析事例"], ["/ja/community", "作例"],
  ["/ja/store", "部品を探す"], ["/ja/devices", "機器とレビュー"],
];
export function JapaneseHeader() {
  return <header className={styles.header}>
    <a href="#ja-content" className={styles.skip}>本文に移動</a>
    <div className={styles.navbar}>
      <Link className={styles.brand} href="/ja">hackshop</Link>
      <nav className={styles.wideNav} aria-label="メインナビゲーション">
        {mainLinks.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        <ProjectNav locale="ja" />
      </nav>
      <LanguageLink to="en" />
      <JapaneseMenu links={mainLinks} />
    </div>
  </header>;
}

export function JapaneseFooter() {
  return <SiteFooter locale="ja" />;
}
