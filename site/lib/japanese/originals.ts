import type { EditorialCluster } from "../editorial";
import data from "./originals.json";

/**
 * An article written for the Japanese edition, with no English page.
 * Its slug must also be in original-slugs.json, which the language switch reads.
 */
export type JapaneseOriginal = {
  slug: string;
  title: string;
  summary: string;
  /** Topic group on the Japanese resources index. */
  cluster: EditorialCluster;
  publishedAt: string;
  updatedAt: string;
  /** The day the sources were last loaded and compared with the text. */
  sourcesCheckedAt: string;
  /** English terms, read by the build guide matcher (for example "ESP32"). */
  tags: string[];
  primaryKeyword: string;
  /** Checked-in editorial HTML. Internal links start with /ja/. */
  bodyHtml: string;
  /** Plain text. Shown on the page and as FAQPage data. */
  faq: Array<{ q: string; a: string }>;
  sources: Array<{ label: string; url: string }>;
  /** Slugs of translated articles or other originals. */
  relatedSlugs: string[];
};

export const japaneseOriginals = data as JapaneseOriginal[];

export const getJapaneseOriginal = (slug: string) => japaneseOriginals.find((article) => article.slug === slug);

export const originalsInCluster = (cluster: EditorialCluster) =>
  japaneseOriginals
    .filter((article) => article.cluster === cluster)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
