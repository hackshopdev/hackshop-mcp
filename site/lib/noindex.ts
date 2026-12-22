import type { Metadata } from "next";

// Pages kept out of search: personal tools that live in this browser (My
// builds, inventory), the ideas board, and the English-only 3D studio's
// Japanese wrapper. Each section's layout.tsx exports this, so every page
// under it inherits noindex unless the page sets robots itself. They are
// also left out of the sitemap (app/sitemap.ts, NOT_IN_SITEMAP).
export const NOINDEX: Metadata = { robots: { index: false, follow: true } };

/** English paths of the sections above; the sitemap skips them and their /ja twins. */
export const NOINDEX_SECTIONS = ["/inventory", "/ideas", "/projects", "/search"] as const;

/** English pages whose /ja twin is noindex (the English page stays indexed). */
export const NOINDEX_JA_TWINS = ["/studio"] as const;
