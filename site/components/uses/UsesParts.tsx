import { SharePublic } from "@/components/SharePublic";
import Link from "next/link";
import type { ReactNode } from "react";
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
  deviceId,
  className,
  children,
}: {
  href: string;
  cta: UsesCta;
  target?: string;
  deviceId?: string;
  className?: string;
  children: ReactNode;
}) {
  const data = { "data-uses-cta": cta, ...(target ? { "data-uses-target": target } : {}) };
  if (isExternal(href)) {
    return (
      <a href={href} data-shop-device={cta === "buy" ? deviceId : undefined} data-shop-kind={cta === "buy" ? "board" : undefined} className={className} rel="noopener" {...data}>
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

export function ShareRow({ path, text, campaign, locale }: { path: string; text: string; campaign: string; locale: UsesLocale }) {
  const links = shareLinks(path, text, campaign);
  const ja = locale === "ja";
  return (
    <section className={styles.share} aria-labelledby="share-heading">
      <h2 id="share-heading">{ja ? "シェアする" : "Share this"}</h2>
      <div className={styles.shareLinks}>
        <SharePublic path={path} label={ja ? "リンクを共有" : "Share link"} />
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
