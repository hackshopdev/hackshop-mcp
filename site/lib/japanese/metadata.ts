import type { Metadata } from "next";
import { pageMetadata } from "../page-metadata";
import { japaneseOnlyPath, languagePaths } from "./paths";

export function japaneseMetadata(englishPath: string, title: string, description: string): Metadata {
  const paths = languagePaths(englishPath);
  if (!paths) throw new Error(`Missing public Japanese page for ${englishPath}`);
  return pageMetadata(title, description, paths.ja);
}

/** Metadata for an article that exists only in Japanese: no English alternate, x-default or English Open Graph locale. */
export function japaneseOriginalMetadata(slug: string, title: string, description: string): Metadata {
  const path = japaneseOnlyPath("/ja/resources/" + slug);
  if (!path) throw new Error(`${slug} is not a Japanese original article`);
  const meta = pageMetadata(title, description, path);
  const openGraph: Record<string, unknown> = { ...meta.openGraph };
  delete openGraph.alternateLocale;
  return { ...meta, openGraph };
}
