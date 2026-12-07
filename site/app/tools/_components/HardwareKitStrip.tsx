import Link from "next/link";
import { amazonSearchUrl, ebayNewestUrl, type AffiliateTags } from "@/lib/build-plan/buy-links";
import styles from "../tools.module.css";

export interface HardwareKitItem {
  name: string;
  why: string;
  amazonQuery: string;
  ebayQuery?: string;
  buildHref?: string;
  buildLabel?: string;
  estPrice?: string;
}

function affiliateTags(): AffiliateTags {
  return {
    amazonTag: process.env.AMAZON_ASSOCIATE_TAG?.trim() || undefined,
    ebayCampaignId: process.env.EBAY_CAMPAIGN_ID?.trim() || undefined,
  };
}

export function HardwareKitStrip({
  heading,
  intro,
  items,
}: {
  heading: string;
  intro: string;
  items: HardwareKitItem[];
}) {
  const tags = affiliateTags();
  return (
    <section className={styles.kitSection} aria-labelledby="hardware-kit-heading">
      <div className={styles.kitHeader}>
        <h2 id="hardware-kit-heading">{heading}</h2>
        <p>{intro}</p>
      </div>
      <div className={styles.kitGrid}>
        {items.map((item) => (
          <article key={item.name} className={styles.kitCard}>
            <div className={styles.kitCardHead}>
              <h3>{item.name}</h3>
              {item.estPrice ? <span className={styles.kitPrice}>{item.estPrice}</span> : null}
            </div>
            <p className={styles.kitWhy}>{item.why}</p>
            <div className={styles.kitActions}>
              <a
                href={amazonSearchUrl(item.amazonQuery, tags)}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className={styles.kitBuyPrimary}
              >
                Buy on Amazon ↗
              </a>
              <a
                href={ebayNewestUrl(item.ebayQuery ?? item.amazonQuery, tags)}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className={styles.kitBuySecondary}
              >
                Check eBay ↗
              </a>
              {item.buildHref ? (
                <Link href={item.buildHref} className={styles.kitBuildLink}>
                  {item.buildLabel ?? "Build plan"} →
                </Link>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      <p className={styles.kitDisclosure}>
        Affiliate disclosure: Hackshop may earn a small commission from qualifying Amazon or eBay purchases at no extra
        cost to you. Links open retailer search results so you can verify seller stock and pricing.
      </p>
    </section>
  );
}
