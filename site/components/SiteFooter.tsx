import Link from "next/link";
import { Fragment } from "react";
import { hasAffiliateLinks } from "@/lib/affiliate";
import { MODEL_CREDITS } from "@/lib/render-credits";
import { FOOTER_GROUPS } from "@/lib/ui/footer";
import { navHref } from "@/lib/ui/nav";
import { navLinkAttrs } from "@/lib/ui/nav-analytics";
import styles from "./SiteFooter.module.css";

// Simple Icons (CC0), 24x24.
const SOCIALS = [
  {
    name: "X",
    href: "https://x.com/hackshopdev",
    icon: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
  },
  {
    name: "Facebook",
    href: "https://www.facebook.com/profile.php?id=61597458300658",
    icon: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
  },
  {
    name: "GitHub",
    href: "https://github.com/hackshopdev/hackshop-mcp",
    icon: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
  },
];

export function SiteFooter({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.about}>
          <Link className={styles.brand} href={ja ? "/ja" : "/"}>
            <span className={styles.mark} aria-hidden="true" />hackshop
          </Link>
          <p>{ja ? "手元の機器で何を作れる？ 型番から、作例、部品、製作手順を探せます。" : "Find a use for the hardware on your workbench. Explore exact models, maker projects and build guides."}</p>
          <div className={styles.socials}>
            {SOCIALS.map(({ name, href, icon }) => (
              <a key={name} href={href} rel="me" aria-label={name} title={name}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={icon} /></svg>
              </a>
            ))}
          </div>
        </div>
        <nav className={styles.cols} aria-label={ja ? "サイトマップ" : "Footer"}>
          {FOOTER_GROUPS.map((group) => (
            <div key={group.id} className={styles.group} data-footer-group={group.id}>
              <h2>{group.title[locale]}</h2>
              {group.links.map((link) => {
                const attrs = navLinkAttrs("footer", link.label.en, locale);
                const text = link.label[locale];
                return link.external
                  ? <a key={link.href} href={link.href} {...attrs}>{text}</a>
                  : <Link key={link.href} href={navHref(link, locale)} hrefLang={ja && link.englishOnly ? "en" : undefined} {...attrs}>{text}</Link>;
              })}
            </div>
          ))}
        </nav>
        <div className={styles.legal}><span>{ja ? "オープンソース · MIT ライセンス" : "Open source · MIT license"}</span>
          <Link href={navHref({ href: "/privacy" }, locale)}>{ja ? "プライバシー" : "Privacy"}</Link>
          <Link href={navHref({ href: "/terms" }, locale)}>{ja ? "利用規約" : "Terms"}</Link>
        </div>
        {hasAffiliateLinks() ? (
          <p className={styles.credits}>
            {ja
              ? "一部の販売店リンクはアフィリエイトリンクです。購入すると Hackshop に紹介料が入る場合があります（購入者の負担はありません）。"
              : "Some store links are affiliate links. If you buy, Hackshop may earn a small commission at no cost to you."}
            {process.env.AMAZON_ASSOCIATE_TAG?.trim() ? (ja ? " Amazon.com のアソシエイトとして、Hackshop は適格販売により収入を得ています。" : " As an Amazon Associate, Hackshop earns from qualifying purchases.") : null}
          </p>
        ) : null}
        <p className={styles.credits}>
          {ja ? "一部の 3D 画像はメーカー公開のモデルをもとに制作：" : "Some 3D pictures are adapted from makers’ own models: "}
          {MODEL_CREDITS.map(({ models, maker, license, href }, i) => (
            <Fragment key={maker}>
              {i > 0 ? (ja ? "、" : "; ") : ""}
              {ja ? `${models.ja}（${maker}、` : `${models.en} by ${maker} (`}
              <a href={href} rel="license noopener">{license}</a>{ja ? "）" : ")"}
            </Fragment>
          ))}{ja ? "" : "."}
        </p>
      </div>
    </footer>
  );
}
