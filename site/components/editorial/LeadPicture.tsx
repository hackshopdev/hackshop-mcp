import type { ReactNode } from "react";
import type { ArticleLead, PictureLocale } from "@/lib/article-pictures";
import { originalTile } from "@/lib/tile-media";
import styles from "./article-pictures.module.css";

/** The large picture beside a page's title. */
export function LeadPicture({ lead, locale = "en" }: { lead: ArticleLead; locale?: PictureLocale }) {
  return <figure className={styles.lead}>
    <img src={lead.src} srcSet={lead.srcSet} sizes="(max-width: 900px) 94vw, 440px" width={lead.width} height={lead.height}
      alt={lead.alt[locale]} fetchPriority="high" decoding="async" />
    <figcaption>{lead.caption[locale]}{lead.seeedCredit && <>{" "}{locale === "ja" ? "reSpeaker Lite と XIAO のモデル：Seeed Studio（" : "reSpeaker Lite and XIAO models: Seeed Studio, "}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>{locale === "ja" ? "）" : "."}</>}</figcaption>
  </figure>;
}

/** The catalogue render of a device, or nothing when it has none. */
export function DevicePicture({ deviceId, name, locale = "en" }: { deviceId: string; name: string; locale?: PictureLocale }) {
  const tile = originalTile(deviceId);
  if (!tile) return null;
  return <LeadPicture locale={locale} lead={{ ...tile,
    alt: { en: `3D render: ${name}`, ja: `${name}の3Dレンダリング画像` },
    caption: { en: "3D render, not a photo.", ja: "3Dレンダリング画像です。" } }} />;
}

/**
 * Title on the left, picture on the right; stacked on a phone. Without a picture the title keeps its own layout.
 * `action` is the page's next step: under both on a wide screen, between title and picture on a phone.
 */
export function LeadSplit({ picture, action, children }: { picture: ReactNode; action?: ReactNode; children: ReactNode }) {
  return picture ? <div className={styles.split}><div>{children}</div>{action && <div className={styles.action}>{action}</div>}{picture}</div> : <>{children}{action}</>;
}
