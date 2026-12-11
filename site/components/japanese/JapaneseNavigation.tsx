import Link from "next/link";
import { JapaneseMenu } from "./JapaneseMenu";
import { ProjectNav } from "../ProjectNav";
import { LanguageLink } from "./LanguageLink";
import styles from "./japanese.module.css";

const mainLinks = [
  ["/ja/muse", "ボードを選ぶ"], ["/ja/tools", "工作ツール"],
  ["/ja/reverse-engineering", "解析事例"], ["/ja/community", "作例"],
  ["/ja/store", "部品を探す"],
];
const moreLinks = [
  ["/ja/projects", "マイプロジェクト"],
  ["/ja/learn", "工作を始める"], ["/ja/firmware", "ファームウェア資料"],
  ["/ja/models", "3Dモデル"], ["/ja/displays", "ディスプレイ"],
  ["/ja/templates", "工作テンプレート"], ["/ja/resources", "技術ガイド"],
  ["/ja/inventory", "手持ちの部品"], ["/ja/ideas", "アイデア"],
  ["/ja/about", "Hackshopについて"], ["/ja/contact", "お問い合わせ"],
  ["/ja/privacy", "プライバシー"], ["/ja/terms", "利用規約"],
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
  return <footer className={styles.footer}>
    <Link href="/ja" className={styles.brand}>hackshop</Link>
    <nav aria-label="サイトマップ">{[...mainLinks, ...moreLinks].map(([href, label]) =>
      <Link key={href} href={href}>{label}</Link>)}</nav>
    <p><a href="https://x.com/hackshopdev">X</a> · <a href="https://github.com/hackshopdev/hackshop-mcp">GitHub</a></p>
  </footer>;
}
