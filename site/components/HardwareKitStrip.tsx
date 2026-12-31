import Link from "next/link";
import { affiliateTagsFromEnv, kitCards, type HardwareKit } from "@/lib/hardware-kits";
import { sellerSelection } from "@/lib/store-links";
import { KitStoreLink } from "./KitStoreLink";
import styles from "./HardwareKitStrip.module.css";

export function HardwareKitStrip({
  locale = "en",
  heading,
  intro,
  items,
  surface,
}: {
  locale?: "en" | "ja";
  heading: string;
  intro: string;
  items: HardwareKit;
  /** Where the strip sits, for click counts, such as "tool:esp32-port-finder". */
  surface: string;
}) {
  const ja = locale === "ja";
  const tags = affiliateTagsFromEnv();
  // Japanese links carry no affiliate tag: Amazon.co.jp needs its own.
  const tagged = !ja && Object.values(tags).some(Boolean);
  return (
    <section className={styles.kitSection} aria-labelledby="hardware-kit-heading">
      <div className={styles.kitHeader}>
        <h2 id="hardware-kit-heading">{heading}</h2>
        <p>{intro}</p>
      </div>
      <div className={styles.kitGrid}>
        {kitCards(items, locale, tags).map((card) => {
          const kind = card.page?.kind === "board" ? "board" : "part";
          const hint = kind === "board" && sellerSelection(card.id, locale);
          const offer = { item: card.id, kind, surface } as const;
          return (
            <article key={card.id} className={styles.kitCard}>
              <div className={styles.kitCardHead}>
                <h3>{card.name}</h3>
                {card.priceLabel ? <span className={styles.kitPrice}>{card.priceLabel}</span> : null}
              </div>
              <p className={styles.kitWhy}>{card.why}{hint && <> {hint}</>}</p>
              <div className={styles.kitActions}>
                {card.seller ? (
                  <KitStoreLink href={card.seller.url} {...offer} retailer="seller" className={styles.kitBuyPrimary}>
                    {ja ? `${card.seller.label} で見る ↗` : `${hint ? "View at" : "Buy from"} ${card.seller.label} ↗`}
                  </KitStoreLink>
                ) : null}
                <KitStoreLink href={card.amazonUrl} {...offer} retailer="amazon" className={card.seller ? styles.kitBuySecondary : styles.kitBuyPrimary}>
                  {ja ? "Amazon.co.jp で探す ↗" : "Search Amazon ↗"}
                </KitStoreLink>
                {ja ? card.overseas ? (
                  <KitStoreLink href={card.overseas.url} {...offer} retailer="seller" className={styles.kitBuySecondary}>
                    {`${card.overseas.label}（海外） ↗`}
                  </KitStoreLink>
                ) : null : (
                  <KitStoreLink href={card.ebayUrl} {...offer} retailer="ebay" className={styles.kitBuySecondary}>
                    Search eBay ↗
                  </KitStoreLink>
                )}
                {card.page && surface !== card.page.href.slice(1).replace("tools/", "tool:") ? (
                  <Link href={(ja ? "/ja" : "") + card.page.href} className={styles.kitBuildLink}>
                    {card.page.kind === "tool" ? (ja ? "ポートを調べる" : "Port finder") : ja ? "ボードの詳細" : "Board details"} →
                  </Link>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
      <p className={styles.kitDisclosure}>
        {ja
          ? "円の価格は国内ショップで確認した税込価格、米ドルの価格はボードの参考価格です。Amazon.co.jp のリンクは検索結果を開くため、型番と販売者を確認してから購入してください。"
          : "Prices are catalog estimates for the board. Amazon and eBay links open search results, so check the exact model and seller before you buy."}
        {tagged
          ? " Some of these store links may be affiliate links. If you buy, Hackshop may earn a small commission at no cost to you."
          : null}
      </p>
    </section>
  );
}
