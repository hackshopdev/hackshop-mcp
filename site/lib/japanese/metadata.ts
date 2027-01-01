import type { Metadata } from "next";
import { pageMetadata, type ShareImage } from "../page-metadata";
import { japaneseOnlyPath, languagePaths } from "./paths";

/** Adds the " · Hackshop" suffix the English titles carry, unless the title already names Hackshop. */
export function japaneseTitle(title: string): string {
  return /hackshop/i.test(title) ? title : `${title} · Hackshop`;
}

export function japaneseMetadata(englishPath: string, title: string, description: string, image?: ShareImage): Metadata {
  const paths = languagePaths(englishPath);
  if (!paths) throw new Error(`Missing public Japanese page for ${englishPath}`);
  return pageMetadata(japaneseTitle(title), description, paths.ja, image);
}

/** Metadata for an article that exists only in Japanese: no English alternate, x-default or English Open Graph locale. */
export function japaneseOriginalMetadata(slug: string, title: string, description: string): Metadata {
  const path = japaneseOnlyPath("/ja/resources/" + slug);
  if (!path) throw new Error(`${slug} is not a Japanese original article`);
  const meta = pageMetadata(japaneseTitle(title), description, path);
  const openGraph: Record<string, unknown> = { ...meta.openGraph };
  delete openGraph.alternateLocale;
  return { ...meta, openGraph };
}
