import { amazonSearchUrl, ebayNewestUrl, type AffiliateTags } from "@/lib/build-plan/buy-links";
import { HardwareKitActions } from "./HardwareKitActions";
import styles from "./HardwareKitStrip.module.css";

export interface HardwareKitItem {
  name: string;
  why: string;
  amazonQuery: string;
  ebayQuery?: string;
  buildHref?: string;
  buildLabel?: string;
  estPrice?: string;
}

export function affiliateTagsFromEnv(
  env: Record<string, string | undefined> = process.env,
): AffiliateTags {
  return {
    amazonTag: env.AMAZON_ASSOCIATE_TAG?.trim() || undefined,
    ebayCampaignId: env.EBAY_CAMPAIGN_ID?.trim() || undefined,
  };
}

export function HardwareKitStrip({
  heading,
  intro,
  items,
  surface = "hardware_kit",
  eyebrow = "Bench & starter gear",
  id = "hardware-kit",
  compact = false,
}: {
  heading: string;
  intro: string;
  items: HardwareKitItem[];
  surface?: string;
  eyebrow?: string;
  id?: string;
  compact?: boolean;
}) {
  if (items.length === 0) return null;
  const tags = affiliateTagsFromEnv();
  const headingId = `${id}-heading`;

  return (
    <section
      id={id}
      className={compact ? styles.kitSectionCompact : styles.kitSection}
      aria-labelledby={headingId}
      data-hardware-kit-strip
    >
      <div className={styles.kitHeader}>
        <div className={styles.kitTopRow}>
          <span className={styles.kitEyebrow}>{eyebrow}</span>
        </div>
        <h2 id={headingId}>{heading}</h2>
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
            <HardwareKitActions
              itemName={item.name}
              surface={surface}
              amazonUrl={amazonSearchUrl(item.amazonQuery, tags)}
              ebayUrl={ebayNewestUrl(item.ebayQuery ?? item.amazonQuery, tags)}
              amazonTagged={Boolean(tags.amazonTag)}
              ebayTagged={Boolean(tags.ebayCampaignId)}
              buildHref={item.buildHref}
              buildLabel={item.buildLabel}
            />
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
