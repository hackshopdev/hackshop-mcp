import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./SiteFooter.module.css";

function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  return <div className={styles.group}><h2>{title}</h2>{children}</div>;
}

export function SiteFooter({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const local = (path: string) => ja ? "/ja" + path : path;
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.about}>
          <Link className={styles.brand} href={ja ? "/ja" : "/"}>
            <span className={styles.mark} aria-hidden="true" />hackshop
          </Link>
          <p>{ja ? "手元の機器で何を作れる？ 型番から、作例、部品、製作手順を探せます。" : "Find a use for the hardware on your workbench. Explore exact models, maker projects and build guides."}</p>
          <div className={styles.socials}>
            <a href="https://x.com/hackshopdev" rel="me">X</a>
            <a href="https://www.facebook.com/profile.php?id=61597458300658" rel="me">Facebook</a>
            <a href="https://github.com/hackshopdev/hackshop-mcp" rel="me">GitHub</a>
          </div>
        </div>
        <nav className={styles.cols} aria-label={ja ? "サイトマップ" : "Footer"}>
          <FooterGroup title={ja ? "機器を探す" : "Hardware"}>
            <Link href={local("/gallery")}>{ja ? "機器ギャラリー" : "Hardware gallery"}</Link>
            <Link href={local("/devices")}>{ja ? "機器とレビュー" : "Devices & reviews"}</Link>
            <Link href={local("/uses")}>{ja ? "活用例" : "Use cases"}</Link>
            <Link href={local("/body")}>{ja ? "AIの感覚" : "What AI can sense"}</Link>
            <Link href={local("/muse")}>{ja ? "Muse ボード" : "Muse boards"}</Link>
            <Link href={local("/store")}>{ja ? "部品と販売店" : "Parts & sellers"}</Link>
            <Link href={local("/models")}>{ja ? "3Dモデル" : "3D models"}</Link>
            <Link href={local("/displays")}>{ja ? "ディスプレイ" : "Displays"}</Link>
            <Link href={local("/inventory")}>{ja ? "手持ちの部品" : "My inventory"}</Link>
          </FooterGroup>
          <FooterGroup title={ja ? "工作する" : "Build"}>
            <Link href={local("/studio")} prefetch={false}>{ja ? "3Dスタジオ（英語）" : "Hackshop Studio"}</Link>
            <Link href={local("/guides")}>{ja ? "ロボット製作ガイド" : "Robot build guides"}</Link>
            <Link href={local("/learn")}>{ja ? "工作を始める" : "Learn to build"}</Link>
            <Link href={local("/reverse-engineering")}>{ja ? "解析事例" : "Reverse engineering"}</Link>
            {ja ? <Link href="/ja/firmware">ファームウェア資料</Link> : <Link href="/firmware">Firmware playbooks</Link>}
            <Link href={local("/tools")}>{ja ? "工作ツール" : "Workbench tools"}</Link>
            <Link href={local("/templates")}>{ja ? "工作テンプレート" : "Templates"}</Link>
            <Link href={local("/projects")}>{ja ? "マイプロジェクト" : "My builds"}</Link>
          </FooterGroup>
          <FooterGroup title={ja ? "コミュニティ" : "Community"}>
            <Link href={local("/community")}>{ja ? "みんなの作例" : "Community builds"}</Link>
            <Link href={local("/ideas")}>{ja ? "アイデア" : "Ideas"}</Link>
            <Link href={local("/resources")}>{ja ? "技術ガイド" : "Field guides"}</Link>
            <Link href={local("/about")}>{ja ? "Hackshopについて" : "About Hackshop"}</Link>
            <Link href={local("/contact")}>{ja ? "お問い合わせ" : "Contact"}</Link>
          </FooterGroup>
          <FooterGroup title={ja ? "エージェント向け" : "For agents"}>
            <Link href={ja ? "/ja#use-with-your-agent" : "/#use-with-your-agent"}>{ja ? "MCP 接続" : "MCP connector"}</Link>
            <a href="https://www.npmjs.com/package/hackshop-mcp">npm</a>
            <a href="/agents.md">agents.md</a>
            <a href="/llms.txt">llms.txt</a>
          </FooterGroup>
        </nav>
        <div className={styles.legal}><span>{ja ? "オープンソース · MIT ライセンス" : "Open source · MIT license"}</span>
          <Link href={local("/privacy")}>{ja ? "プライバシー" : "Privacy"}</Link>
          <Link href={local("/terms")}>{ja ? "利用規約" : "Terms"}</Link>
        </div>
      </div>
    </footer>
  );
}
