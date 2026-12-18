import Image from "next/image";
import { loadPlatforms } from "@/lib/platforms";
import { copyFor, guidePath, indexPath, indexTitle, type Locale } from "@/lib/robot-guides";
import { guideLinkMatch, relatedGuides, type GuideContext, type GuideMatch } from "@/lib/robot-guides/related";
import { GuideLink, type GuideLinkEvent } from "./GuideLink";
import s from "./related.module.css";

// A heading may name the hardware only when the guides below were picked for it.
// The fallback uses the plain index title.
const headings: Record<Exclude<GuideMatch, "fallback">, [en: string, ja: string]> = {
  device: ["Build guides that use this hardware", "この機器を使う製作ガイド"],
  esp32: ["Build guides that use an ESP32 board", "ESP32ボードを使う製作ガイド"],
  "raspberry-pi": ["Build guides that use a Raspberry Pi", "Raspberry Piを使う製作ガイド"],
  "esp32-raspberry-pi": ["Build guides for ESP32 and Raspberry Pi boards", "ESP32とRaspberry Piの製作ガイド"],
  "print-files": ["Build guides with 3D print files", "3Dプリント用データ付きの製作ガイド"],
};

/** Two build guide cards for pages outside /guides. Server-rendered links. */
export function RelatedGuides({
  locale,
  from,
  device,
  family,
  article,
  contained,
  matchedOnly,
}: {
  locale: Locale;
  from: GuideLinkEvent["from"];
  /** Set where the page around the block has no width limit of its own. */
  contained?: boolean;
  /** Render nothing rather than the generic fallback guides, e.g. on a device page no guide uses. */
  matchedOnly?: boolean;
} & Pick<GuideContext, "device" | "family" | "article">) {
  const ja = locale === "ja";
  const chip = device
    ? loadPlatforms()
        .flatMap((p) => p.boards)
        .find((b) => b.device_id === device)?.chip
    : undefined;
  const { guides, match } = relatedGuides({ device, chip, family, article });
  if (!guides.length || (matchedOnly && match === "fallback")) return null;
  const event = { from, match: guideLinkMatch(match) } as const;
  return (
    <section className={contained ? `${s.block} ${s.contained}` : s.block} aria-labelledby="related-build-guides">
      <div className={s.head}>
        <h2 id="related-build-guides">{match === "fallback" ? indexTitle[locale] : headings[match][ja ? 1 : 0]}</h2>
        <GuideLink href={indexPath(locale)} event={{ ...event, guide: "index" }}>
          {ja ? "すべて見る" : "All build guides"} →
        </GuideLink>
      </div>
      <div className={s.cards}>
        {guides.map((g) => {
          const c = copyFor(g, locale);
          return (
            <GuideLink key={g.slug} href={guidePath(g, locale)} event={{ ...event, guide: g.slug }}>
              <Image
                src={g.proof.demo_video.poster_href}
                alt={c.alt}
                width={640}
                height={360}
                sizes="(max-width: 740px) 100vw, 560px"
              />
              <span className={s.eyebrow}>{c.subject}</span>
              <h3>{c.title}</h3>
              <p>{c.activity}</p>
              <small>{ja ? "全10工程 · 3Dモデル · 実機未検証" : "10 steps · Interactive 3D · Digital prototype"}</small>
            </GuideLink>
          );
        })}
      </div>
    </section>
  );
}
