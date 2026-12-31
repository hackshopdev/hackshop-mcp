import type { Metadata } from "next";

// Keep personal tools, ideas and search results out of search indexes.
// The public, localized Studio is separate from saved builds.
export const NOINDEX: Metadata = { robots: { index: false, follow: true } };

/** English paths of the sections above; the sitemap skips them and their /ja twins. */
export const NOINDEX_SECTIONS = ["/inventory", "/ideas", "/projects", "/search"] as const;
