import Link from "next/link";
import type { ReactNode } from "react";
import { FOOTER_GROUPS } from "@/lib/ui/footer";
import { navLinkAttrs } from "@/lib/ui/nav-analytics";
import styles from "./SiteFooter.module.css";

function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  return <div className={styles.group}><h2>{title}</h2>{children}</div>;
}

export function SiteFooter({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const local = (path: string) => ja ? (path.startsWith("/#") ? "/ja" + path.slice(1) : "/ja" + path) : path;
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
          {FOOTER_GROUPS.map((group) => (
            <FooterGroup key={group.title.en} title={group.title[locale]}>
              {group.links.map((link) => {
                const href = link.external || link.englishOnly ? link.href : local(link.href);
                const attrs = navLinkAttrs("footer", link.label.en, locale);
                const text = link.label[locale];
                return link.external
                  ? <a key={link.href} href={href} {...attrs}>{text}</a>
                  : <Link key={link.href} href={href} hrefLang={ja && link.englishOnly ? "en" : undefined} {...attrs}>{text}</Link>;
              })}
            </FooterGroup>
          ))}
        </nav>
        <div className={styles.legal}><span>{ja ? "オープンソース · MIT ライセンス" : "Open source · MIT license"}</span>
          <Link href={local("/privacy")}>{ja ? "プライバシー" : "Privacy"}</Link>
          <Link href={local("/terms")}>{ja ? "利用規約" : "Terms"}</Link>
        </div>
      </div>
    </footer>
  );
}
