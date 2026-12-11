import type { Metadata } from "next";
import { pageMetadata } from "../page-metadata";
import { languagePaths } from "./paths";

export function japaneseMetadata(englishPath: string, title: string, description: string): Metadata {
  const paths = languagePaths(englishPath);
  if (!paths) throw new Error(`Missing public Japanese page for ${englishPath}`);
  return pageMetadata(title, description, paths.ja);
}
