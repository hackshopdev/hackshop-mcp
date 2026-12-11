import type { Metadata } from "next";

import { languageAlternates } from "./japanese/paths";

export interface ShareImage {
  url: string;
  width: number;
  height: number;
  alt: string;
  type?: string;
}

const DEFAULT_SHARE_IMAGE: ShareImage = { url: "/opengraph-image", width: 1200, height: 630, alt: "Hackshop" };

/**
 * Title, description, canonical and social cards for a page. `image` replaces
 * the site-wide /opengraph-image card (used for boards with a studio render).
 */
export function pageMetadata(title: string, description: string, path: string, image?: ShareImage): Metadata {
  const share = image ?? DEFAULT_SHARE_IMAGE;
  return {
    title,
    description,
    alternates: { canonical: path, languages: languageAlternates(path) },
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      images: [share],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [{ url: share.url, alt: share.alt, width: share.width, height: share.height }] : ["/opengraph-image"],
    },
  };
}
