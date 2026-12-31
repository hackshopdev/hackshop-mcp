import type { AffiliateTags } from "./build-plan/buy-links";

const env = (name: string) => process.env[name]?.trim() || undefined;

/**
 * Affiliate details, all optional. Amazon and eBay give an ID. For Seeed and
 * Waveshare, paste what their own link generator puts after the "?" in a link.
 */
export function affiliateTagsFromEnv(): AffiliateTags {
  return {
    amazonTag: env("AMAZON_ASSOCIATE_TAG"),
    ebayCampaignId: env("EBAY_CAMPAIGN_ID"),
    seeedQuery: env("SEEED_AFFILIATE_QUERY"),
    waveshareQuery: env("WAVESHARE_AFFILIATE_QUERY"),
  };
}

/** True when any store link on the site can earn a commission, so pages must say so. */
export const hasAffiliateLinks = () => Object.values(affiliateTagsFromEnv()).some(Boolean);
