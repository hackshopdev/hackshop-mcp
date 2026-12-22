import Link from "next/link";
import { affiliateTagsFromEnv, kitCards, type HardwareKit } from "@/lib/hardware-kits";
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
  const tagged = Boolean(tags.amazonTag || tags.ebayCampaignId);
  return (
    <section className={styles.kitSection} aria-labelledby="hardware-kit-heading">
      <div className={styles.kitHeader}>
        <h2 id="hardware-kit-heading">{heading}</h2>
        <p>{intro}</p>
      </div>
      <div className={styles.kitGrid}>
        {kitCards(items, locale, tags).map((card) => (
          <article key={card.id} className={styles.kitCard}>
            <div className={styles.kitCardHead}>
              <h3>{card.name}</h3>
              {card.priceLabel ? <span className={styles.kitPrice}>{card.priceLabel}</span> : null}
            </div>
            <p className={styles.kitWhy}>{card.why}</p>
            <div className={styles.kitActions}>
              {card.seller ? (
                <KitStoreLink href={card.seller.url} item={card.id} retailer="seller" surface={surface} className={styles.kitBuyPrimary}>
                  {ja ? `${card.seller.label} で見る ↗` : `Buy from ${card.seller.label} ↗`}
                </KitStoreLink>
              ) : null}
              <KitStoreLink href={card.amazonUrl} item={card.id} retailer="amazon" surface={surface} className={card.seller ? styles.kitBuySecondary : styles.kitBuyPrimary}>
                {ja ? "Amazon で探す ↗" : "Search Amazon ↗"}
              </KitStoreLink>
              <KitStoreLink href={card.ebayUrl} item={card.id} retailer="ebay" surface={surface} className={styles.kitBuySecondary}>
                {ja ? "eBay で探す ↗" : "Search eBay ↗"}
              </KitStoreLink>
              {card.page && surface !== card.page.href.slice(1).replace("tools/", "tool:") ? (
                <Link href={(ja ? "/ja" : "") + card.page.href} className={styles.kitBuildLink}>
                  {card.page.kind === "tool" ? (ja ? "ポートを調べる" : "Port finder") : ja ? "ボードの詳細" : "Board details"} →
                </Link>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      <p className={styles.kitDisclosure}>
        {ja
          ? "価格はボードの参考価格（米ドル）です。Amazon と eBay のリンクは検索結果を開くため、型番と販売者を確認してから購入してください。"
          : "Prices are catalog estimates for the board. Amazon and eBay links open search results, so check the exact model and seller before you buy."}
        {tagged
          ? ja
            ? " Amazon と eBay のリンクはアフィリエイトリンクの場合があります。購入すると Hackshop に紹介料が入る場合がありますが、追加の負担はありません。"
            : " The Amazon and eBay links may be affiliate links. If you buy, Hackshop may earn a small commission at no cost to you."
          : null}
      </p>
    </section>
  );
}
